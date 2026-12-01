/* Address maps are saved with the project as image data for reliable PDF exports. */
function normalizedSiteAddress(value) { return String(value || '').trim().replace(/\s+/g,' ').toLowerCase(); }
function currentProjectSiteMap() {
  const data=projectLocateData(),map=data.siteMap;
  return data.includeSiteMap!==false && map && map.src && normalizedSiteAddress(map.address)===normalizedSiteAddress(state.project.location) ? map : null;
}
function projectSiteMapSection() {
  const map=currentProjectSiteMap();
  if(!map)return '';
  return `<section class="safe-section locate-site-report-map"><h2>SITE LOCATION MAP</h2><div class="locate-site-image"><img src="${map.src}" alt="Map of the project address"></div><p class="locate-site-map-caption">${reportValue(map.matchedAddress || state.project.location,'Project site')}<br>${reportValue(map.attribution,'Project map image supplied by user')}${map.kind==='geocoded'?' | Approximate address location; not a surveyed point.':''}</p></section>`;
}
function renderProjectSiteMap() {
  const data=projectLocateData(),preview=$('locateSiteMapPreview'),map=currentProjectSiteMap();
  if(!preview)return;
  $('includeLocateSiteMap').checked=data.includeSiteMap!==false;
  if(data.siteMap?.span)$('locateSiteMapSpan').value=String(data.siteMap.span);
  preview.innerHTML=map ? `<img src="${map.src}" alt="Project address map preview"><p class="hint">${reportValue(map.matchedAddress || state.project.location)}<br>${reportValue(map.attribution)}</p>` : '';
  $('removeLocateSiteMap').hidden=!data.siteMap;
  const status=$('locateSiteMapStatus');
  if(data.includeSiteMap===false)status.textContent='Address map is turned off for this report.';
  else if(data.siteMap && !map)status.textContent='The project address changed. Update or upload the map before exporting.';
  else if(map)status.textContent='Map saved with this project and included on the first sheet.';
  else status.textContent='Generate from the project address, or upload an aerial or site map. A map will also be generated during PDF export when an address is entered.';
}
let censusRequestNumber=0;
function lookupProjectAddress(address) {
  return new Promise((resolve,reject)=>{
    const callback=`safeScanAddress_${Date.now()}_${++censusRequestNumber}`;
    const script=document.createElement('script');
    const timer=setTimeout(()=>{cleanup();reject(new Error('Address lookup timed out. Try again or upload a map image.'));},20000);
    function cleanup(){clearTimeout(timer);script.remove();delete window[callback];}
    window[callback]=(data)=>{
      cleanup();
      const match=data && data.result && data.result.addressMatches && data.result.addressMatches[0];
      const lng=Number(match?.coordinates?.x),lat=Number(match?.coordinates?.y);
      if(!match || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat)>85 || Math.abs(lng)>180){reject(new Error('No address match. Use a full street address, city and state, or upload a map image.'));return;}
      resolve({lat,lng,matchedAddress:match.matchedAddress});
    };
    script.onerror=()=>{cleanup();reject(new Error('Address lookup is unavailable. Try again or upload a map image.'));};
    const params=new URLSearchParams({address,benchmark:'Public_AR_Current',format:'jsonp',callback});
    script.src=`https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?${params}`;
    document.head.appendChild(script);
  });
}
function loadSiteMapRaster(url) {
  return new Promise((resolve,reject)=>{
    const image=new Image();image.crossOrigin='anonymous';
    const timer=setTimeout(()=>reject(new Error('Map loading timed out. Try again or upload a map image.')),20000);
    image.onload=()=>{clearTimeout(timer);resolve(image);};
    image.onerror=()=>{clearTimeout(timer);reject(new Error('Map imagery is unavailable. Try again or upload a map image.'));};
    image.src=url;
  });
}
async function generateProjectSiteMap() {
  const id=activeProjectId,address=String(state.project.location || '').trim(),data=projectLocateData();
  if(!address)throw new Error('Enter the full project address in Location first.');
  const status=$('locateSiteMapStatus'),button=$('generateLocateSiteMap');
  button.disabled=true;status.textContent='Finding project address...';
  try {
    const previous=data.siteMap;
    const match=previous?.kind==='geocoded' && normalizedSiteAddress(previous.address)===normalizedSiteAddress(address)
      ? {lat:previous.lat,lng:previous.lng,matchedAddress:previous.matchedAddress} : await lookupProjectAddress(address);
    status.textContent='Loading site map...';
    const width=1400,height=500,span=Number($('locateSiteMapSpan').value)||1400;
    const params=new URLSearchParams({bbox:MapGeometry.projectedBbox(match.lat,match.lng,width,height,span),bboxSR:'3857',imageSR:'3857',size:`${width},${height}`,format:'jpg',f:'image'});
    const image=await loadSiteMapRaster(`https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/export?${params}`);
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0,width,height);
    const x=width/2,y=height/2;
    ctx.fillStyle='#ec8e00';ctx.strokeStyle='#ffffff';ctx.lineWidth=5;
    ctx.beginPath();ctx.arc(x,y,15,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.fillStyle='#222c38';ctx.fillRect(x+22,y-20,70,37);ctx.fillStyle='#ffffff';ctx.font='bold 22px Arial';ctx.fillText('SITE',x+31,y+7);
    if(activeProjectId!==id || normalizedSiteAddress(state.project.location)!==normalizedSiteAddress(address))throw new Error('The project or address changed. Generate the map again for the current address.');
    projectLocateData().siteMap={src:canvas.toDataURL('image/jpeg',.88),address,span,kind:'geocoded',...match,attribution:'Basemap: USGS The National Map | Address: U.S. Census Bureau'};
    projectLocateData().includeSiteMap=true;
    await saveActiveProjectNow();renderProjectSiteMap();renderReport();
    return projectLocateData().siteMap;
  } catch(error){status.textContent=error.message;throw error;}
  finally {button.disabled=false;}
}
async function ensureProjectAddressMap() {
  if(projectLocateData().includeSiteMap===false || currentProjectSiteMap() || !String(state.project.location || '').trim())return;
  await generateProjectSiteMap();
}
(function(){
  function install(){
    $('generateLocateSiteMap').addEventListener('click',()=>generateProjectSiteMap().catch(()=>{}));
    $('includeLocateSiteMap').addEventListener('change',event=>{projectLocateData().includeSiteMap=event.target.checked;save();renderProjectSiteMap();renderReport();});
    $('location').addEventListener('input',()=>queueMicrotask(renderProjectSiteMap));
    $('removeLocateSiteMap').addEventListener('click',()=>{projectLocateData().siteMap=null;projectLocateData().includeSiteMap=false;save();renderProjectSiteMap();renderReport();});
    $('locateSiteMapInput').addEventListener('change',async event=>{
      const [file]=event.target.files;if(!file)return;
      const id=activeProjectId,address=state.project.location || '';
      try {
        const src=await photoToStorageDataUrl(file);
        if(activeProjectId!==id || normalizedSiteAddress(address)!==normalizedSiteAddress(state.project.location))throw new Error('Project or address changed. Add the map to the intended project.');
        projectLocateData().siteMap={src,address,matchedAddress:address,kind:'uploaded',attribution:'Map image supplied for this project'};
        projectLocateData().includeSiteMap=true;
        await saveActiveProjectNow();renderProjectSiteMap();renderReport();
      } catch(error){$('locateSiteMapStatus').textContent=error.message;}
      finally{event.target.value='';}
    });
    renderProjectSiteMap();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install);else install();
})();
