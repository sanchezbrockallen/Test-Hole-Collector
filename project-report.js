/* Quick utility-locate reports share project storage and the existing PDF exporter. */
let activeReportPage = 'test-holes';
const buildTestHoleReport = buildReport;
buildReport = function () {
  return activeReportPage === 'project-report' ? buildProjectLocateReport() : buildTestHoleReport();
};
function projectLocateData() {
  if (!state.project.locateReport || typeof state.project.locateReport !== 'object') state.project.locateReport = {};
  if (!Array.isArray(state.project.locateReport.photos)) state.project.locateReport.photos = [];
  return state.project.locateReport;
}
function setReportPage(page, updateHash = false) {
  activeReportPage = page === 'project-report' ? 'project-report' : 'test-holes';
  const project = activeReportPage === 'project-report';
  document.body.classList.toggle('page-project-report', project);
  $('projectReportPageLink').setAttribute('aria-current', project ? 'page' : 'false');
  $('testHolePageLink').setAttribute('aria-current', project ? 'false' : 'page');
  document.querySelector('.topbar h1').textContent = project ? 'Project Report' : 'Test Hole Collector';
  $('projectTitle').textContent = project ? 'Who & where' : 'Project';
  const summary = document.querySelector('.project-panel details summary');
  if (summary) summary.textContent = project ? 'Report review' : 'Report references and review';
  if (updateHash) history.replaceState(null, '', `#${activeReportPage}`);
  renderProjectReportForm();
  renderReport();
  if (!project && typeof layoutMapView === 'function') requestAnimationFrame(() => { layoutMapView(); layoutReportMaps(); });
}
function renderProjectReportForm() {
  const data = projectLocateData();
  const form = $('locateReportForm');
  if (!form) return;
  form.querySelectorAll('[data-locate-field]').forEach(input => { input.value = data[input.dataset.locateField] || ''; });
  renderLocatePhotos();
  if (typeof renderProjectSiteMap === "function") renderProjectSiteMap();
}
function renderLocatePhotos() {
  const grid = $('locatePhotoGrid');
  if (!grid) return;
  grid.innerHTML = projectLocateData().photos.map((photo,index)=>`<figure>
    <img src="${photo.src}" alt="${reportValue(photo.caption || photo.name,`Project photo ${index+1}`)}">
    <figcaption><label>Photo ${index+1} caption<input data-locate-caption="${index}" value="${escapeHtml(photo.caption || '')}" placeholder="Describe the image and direction, if relevant"></label>
    <button type="button" data-remove-locate-photo="${index}">Remove photo ${index+1}</button></figcaption>
  </figure>`).join('') || '<p class="hint">No project photos added yet.</p>';
}
async function addLocatePhotos(event) {
  const files = Array.from(event.target.files || []);
  if (!files.length) return;
  const projectId = activeProjectId;
  const input = event.target;
  const status = $('locatePhotoStatus');
  input.disabled = true;
  status.textContent = `Loading ${files.length} photo${files.length===1?'':'s'}...`;
  const loaded = [], failed = [];
  try {
    for (const file of files) {
      try { loaded.push({ name:file.name, caption:'', src:await photoToStorageDataUrl(file) }); }
      catch { failed.push(file.name); }
    }
    if (activeProjectId !== projectId) {
      status.textContent = 'The selected project changed while photos loaded. Add the photos again to the intended project.';
      return;
    }
    projectLocateData().photos.push(...loaded);
    await saveActiveProjectNow();
    renderLocatePhotos(); renderReport();
    status.textContent = `Added ${loaded.length} photo${loaded.length===1?'':'s'}.${failed.length ? ` ${failed.length} could not be read; try JPG or PNG.` : ''}`;
  } catch (error) {
    status.textContent = `Photos could not be saved: ${error.message}`;
  } finally { input.disabled = false; input.value = ''; }
}
function locateReportHeader(subtitle) {
  const p = state.project;
  return `<header class="safe-header"><img class="safe-logo" src="assets/safescan-logo.png" alt="SafeScan Utility Locations" width="1527" height="1030"><div><h1>PROJECT REPORT</h1><p>${escapeHtml(subtitle)}</p><strong>${reportValue(p.projectNumber,'Project number not recorded')}</strong><div class="safe-project-name">${reportValue(p.projectName,'Utility Locate')}</div></div></header>
    <div class="safe-project-strip">${[['Client',p.client],['Site / location',p.location],['Field date',p.fieldDate],['Technician',p.crew || p.preparedBy]].map(([label,value])=>`<div><span>${label}</span><b>${reportValue(value)}</b></div>`).join('')}</div>`;
}
function locateReportFooter(page,total) {
  return `<footer class="safe-footer"><div><b>SAFESCAN UTILITY LOCATIONS</b><span>Work and observations relate to the stated scope and field date.</span></div><div>${reportValue(state.project.projectNumber,'Project')} | REV ${reportValue(state.project.reportRevision,'0')}<br>SHEET ${page} OF ${total}</div></footer>`;
}
function locateWrappedLines(value) {
  return String(value).split('\n').flatMap(line => {
    if (!line.trim()) return [''];
    const result = []; let current = '';
    const words = line.trim().split(/\s+/).flatMap(word => word.match(/.{1,95}/g) || ['']);
    words.forEach(word => {
      if (current && current.length + word.length + 1 > 95) { result.push(current); current = ''; }
      current += (current ? ' ' : '') + word;
    });
    if (current) result.push(current);
    return result;
  });
}
function locateNarrativePages(data) {
  const captions = data.photos.flatMap((photo,index) => String(photo.caption || '').length>140 || String(photo.caption || '').split('\n').length>3 ? [[`PHOTO ${index+1} - FULL CAPTION`,photo.caption]] : []);
  const sections = [
    ['WHAT WAS ASKED FOR',data.requested || 'Not recorded.'],
    ['WHAT WE DID',data.performed || 'Not recorded.'],
    ['WHAT WE FOUND',data.findings || 'Not recorded.'],
    ...(data.limitations ? [['LIMITATIONS / FOLLOW-UP',data.limitations]] : []),
    ...(state.project.projectNotes ? [['PROJECT NOTES',state.project.projectNotes]] : []),
    ...captions
  ];
  const pages = [[]];
  let used = 0;
  sections.forEach(([title,value]) => {
    const lines = locateWrappedLines(value);
    let offset = 0;
    while (offset < lines.length) {
      let budget = pages.length===1 ? (typeof currentProjectSiteMap === 'function' && currentProjectSiteMap() ? 22 : 28) : 40;
      if (budget-used < 5) { pages.push([]); used=0; budget=40; }
      const count = Math.min(lines.length-offset, Math.min(12,budget-used-3));
      pages[pages.length-1].push({title:`${title}${offset?' - CONTINUED':''}`,text:lines.slice(offset,offset+count).join('\n')});
      used += count+3; offset += count;
    }
  });
  return pages;
}
function buildProjectLocateReport() {
  const p = state.project, data = projectLocateData();
  const pages = locateNarrativePages(data);
  const photoPages = Math.ceil(data.photos.length/4);
  const total = pages.length+photoPages;
  let page = 0;
  const stories = pages.map((blocks,index) => `<article class="sheet safe-sheet locate-report-sheet"><div class="safe-frame">
    ${locateReportHeader(index===0?'Utility locate - scope, work and findings':'Utility locate - narrative continuation')}
    ${index===0 ? `<div class="locate-report-contact">${reportFacts([[["Requested by / contact",data.contact],["Service / methods",data.service]]])}</div>` : ''}
    <div class="locate-narrative">${blocks.map(block=>reportSection(escapeHtml(block.title),`<div class="locate-narrative-text">${escapeHtml(block.text)}</div>`)).join('')}</div>
    ${index===0 ? `<div class="safe-review"><span>Prepared by: <b>${reportValue(p.preparedBy || p.crew)}</b></span><span>Reviewed by: <b>${reportValue(p.reviewedBy,'Pending review')}</b></span></div>` : ''}
    ${index===0 && typeof projectSiteMapSection === "function" ? projectSiteMapSection() : ""}
    ${locateReportFooter(++page,total)}</div></article>`).join('');
  const photos = Array.from({length:photoPages},(_,index)=>`<article class="sheet safe-sheet safe-photo-sheet"><div class="safe-frame">
    ${locateReportHeader('Utility locate - photographic record')}${reportSection('PROJECT PHOTOGRAPHS','')}
    <div class="safe-photo-grid">${data.photos.slice(index*4,index*4+4).map((photo,i)=>{
      const n=index*4+i+1;
      const caption=String(photo.caption || '');
      const preview=caption.length>140 || caption.split('\n').length>3 ? `${caption.slice(0,90).replace(/\n/g,' ')}... (Full caption in narrative.)` : caption;
      return `<figure><div class="safe-photo-image"><img src="${photo.src}" alt="${reportValue(photo.caption || photo.name,'Project photo')}"><span>${String(n).padStart(2,'0')}</span></div><figcaption><b>PROJECT PHOTO ${n}</b><p>${reportValue(preview,'No caption recorded.')}</p></figcaption></figure>`;
    }).join('')}</div>${locateReportFooter(++page,total)}</div></article>`).join('');
  return stories+photos;
}
(function(){
  function installProjectReportPage() {
    ['verticalDatum','controlReference','measurementMethod','elevationUnits'].forEach(id=>$(id)?.closest('label')?.classList.add('test-hole-only'));
    $('locateReportForm').addEventListener('input',event=>{
      const input=event.target.closest('[data-locate-field]');
      if(!input)return;
      projectLocateData()[input.dataset.locateField]=input.value;
      save();renderReport();
    });
    $('locatePhotosInput').addEventListener('change',addLocatePhotos);
    $('locatePhotoGrid').addEventListener('input',event=>{
      const input=event.target.closest('[data-locate-caption]');
      if(!input)return;
      const photo=projectLocateData().photos[Number(input.dataset.locateCaption)];
      if(photo){photo.caption=input.value;save();renderReport();}
    });
    $('locatePhotoGrid').addEventListener('click',event=>{
      const button=event.target.closest('[data-remove-locate-photo]');
      if(!button)return;
      projectLocateData().photos.splice(Number(button.dataset.removeLocatePhoto),1);
      save();renderLocatePhotos();renderReport();
    });
    $('projectReportPageLink').addEventListener('click',event=>{event.preventDefault();setReportPage('project-report',true);});
    $('testHolePageLink').addEventListener('click',event=>{event.preventDefault();setReportPage('test-holes',true);});
    window.addEventListener('hashchange',()=>setReportPage(location.hash==='#project-report'?'project-report':'test-holes'));
    setReportPage(location.hash==='#project-report'?'project-report':'test-holes');
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',installProjectReportPage);else installProjectReportPage();
})();
