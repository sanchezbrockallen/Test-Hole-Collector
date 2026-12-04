/* SafeScan deliverable layout. Shares the existing project store and PDF/map pipeline. */
function reportValue(value, fallback = "Not recorded") {
  return escapeHtml(value === null || value === undefined || String(value).trim() === "" ? fallback : value);
}
function reportMeasure(value) {
  const number = numericValue(value);
  return number === null ? "Not measured" : `${number.toFixed(2)} ${state.project.elevationUnits || "ft"}`;
}
function reportCoordinateSystem() {
  const systems = {"2236":"NAD83 / Florida East / US survey feet", "2237":"NAD83 / Florida West / US survey feet", "2238":"NAD83 / Florida North / US survey feet", "4326":"WGS84 / latitude-longitude / degrees", "3857":"Web Mercator / meters"};
  return systems[state.project.coordinateSystem] || `Custom WKID: ${state.project.customCoordinateSystem || "Not recorded"}`;
}
function reportHeader(hole, subtitle) {
  const p = state.project;
  return `<header class="safe-header"><img class="safe-logo" src="assets/safescan-logo.png" alt="SafeScan Utility Locations" width="1527" height="1030"><div><h1>TEST HOLE REPORT</h1><p>${escapeHtml(subtitle)}</p><strong>${reportValue(p.projectNumber, "Project number not recorded")}</strong><div class="safe-project-name">${reportValue(p.projectName, "Test Hole Project")}</div></div></header>
  <div class="safe-project-strip">${[["Client",p.client],["Location",p.location],["Field date",p.fieldDate],["Test hole",hole.holeName]].map(([k,v])=>`<div><span>${k}</span><b>${reportValue(v)}</b></div>`).join("")}</div>`;
}
function reportFooter(page, total) {
  const p=state.project;
  return `<footer class="safe-footer"><div><b>SAFESCAN UTILITY LOCATIONS</b><span>Measurements apply at the exposed location and field date.</span></div><div>${reportValue(p.projectNumber,"Project")} | REV ${reportValue(p.reportRevision,"0")}<br>SHEET ${page} OF ${total}</div></footer>`;
}
function reportSection(title, body, className="") {
  return `<section class="safe-section ${className}"><h2>${title}</h2>${body}</section>`;
}
function reportCrossSection(hole, pipe, utilityId) {
  if(hole.utilityType === "No Utility Found") return `<div class="safe-no-exposure"><b>No utility exposed</b><p>Excavation depth reached: ${reportMeasure(hole.excavationDepth)}</p><p>See field observations for limitations.</p></div>`;
  const ground = reportMeasure(pipe.groundElevation === "" ? hole.elevation : pipe.groundElevation);
  const top = reportMeasure(pipe.topPipeElevation);
  const depth=reportMeasure(pipe.depthTop);
  const type=pipe.utilityType || hole.utilityType || "Utility";
  return `<svg class="safe-cross-section" viewBox="0 0 350 220" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Schematic utility cross-section, not to scale">
    <rect width="350" height="220" fill="white"/><rect x="12" y="62" width="326" height="140" fill="#f4efe6"/>
    <text x="16" y="24" font-size="12" font-weight="bold">GROUND: ${escapeHtml(ground)}</text>
    <text x="16" y="44" font-size="10">${escapeHtml(hole.surfaceType || "Surface not recorded")}</text>
    <path d="M12 62H338" stroke="#222c38" stroke-width="2"/>
    <path d="M58 63V136 M54 69L58 63L62 69 M54 130L58 136L62 130" fill="none" stroke="#222c38"/>
    <text x="68" y="95" font-size="12" font-weight="bold">${escapeHtml(depth)}</text><text x="68" y="111" font-size="10">cover to top</text>
    <circle cx="126" cy="163" r="26" fill="white" stroke="${pipeColorValue(pipe)}" stroke-width="4"/>
    <text x="126" y="167" font-size="11" text-anchor="middle" fill="#222c38">${utilityId}</text>
    <path d="M126 137L245 114" stroke="#2472b8" fill="none"/>
    <text x="177" y="102" font-size="11" font-weight="bold">TOP: ${escapeHtml(top)}</text>
    <text x="175" y="158" font-size="11">${escapeHtml([pipe.utilitySize,pipe.material].filter(Boolean).join(" / ") || "Size / material not verified")}</text>
    <text x="175" y="178" font-size="10">${escapeHtml(type)}</text>
    <text x="12" y="216" font-size="9">${hole.crossSectionFacing ? `Facing ${escapeHtml(hole.crossSectionFacing)} | ` : ""}Schematic - not to scale</text>
  </svg>`;
}
function reportLocationMap(hole) {
  const mapImage=MapGeometry.highResolutionUrl(hole.mapImage || state.mapImage || "");
  const zoom=hole.mapZoom || state.mapZoom || 1;
  return `<div class="safe-map-box"><div class="north-arrow" aria-hidden="true">N</div><div class="report-map"><div class="report-map-layer" style="${reportMapLayerStyle(hole,zoom)}">
  ${mapImage ? `<img src="${mapImage}" alt="Test hole location aerial">` : `<div class="map-placeholder"><strong>No aerial attached</strong><span>Generate or upload an aerial for this hole.</span></div>`}
  ${hole.mapLabelImage ? `<img class="report-label-image" src="${MapGeometry.highResolutionUrl(hole.mapLabelImage)}" alt="Map labels">` : ""}
  ${mapImage && Number.isFinite(hole.mapX) && Number.isFinite(hole.mapY) ? `<span class="report-th-marker" style="left:${hole.mapX}%;top:${hole.mapY}%;--marker-zoom:${markerZoom(zoom)}">${hole.pipes.map(pipe=>pipeOverlay(pipe,"report-pipe-bearing","px",markerZoom(zoom),true)).join("")}<span class="report-th-crosshair" aria-hidden="true"><svg viewBox="-50 -50 100 100"><circle cx="0" cy="0" r="22"></circle><line x1="-36" y1="0" x2="36" y2="0"></line><line x1="0" y1="-36" x2="0" y2="36"></line></svg></span><span class="report-th-label">${mapPointLabel(hole)}</span></span>` : ""}
  </div></div></div><p class="safe-map-note">Location reference only - not to scale. Lines beyond exposure are illustrative.</p>`;
}
function reportFacts(rows) {
  return `<table class="safe-facts"><tbody>${rows.map(row=>`<tr>${row.map(([key,value])=>`<th>${key}</th><td>${reportValue(value)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
}
function reportObservationText(hole) {
  const longCaptions=(hole.photos || []).flatMap((photo,index)=> String(photo.caption || "").length>140 || String(photo.caption || "").split("\n").length>3 ? [`Photo ${index+1} caption: ${photo.caption}`] : []);
  return [hole.description,hole.holeNotes,state.project.projectNotes,...longCaptions].filter(Boolean).join("\n\n");
}
function reportNotesChunks(value, maxCharacters=1600) {
  // Limit both characters and physical lines so long notes continue instead of clipping.
  const lines = String(value).split("\n").flatMap(line=>line.match(/.{1,85}/g) || [""]);
  const chunks=[];let current=[];let count=0;
  for(const line of lines){if(current.length>=32 || count+line.length>maxCharacters){chunks.push(current.join("\n"));current=[];count=0;}current.push(line);count+=line.length;}
  if(current.length)chunks.push(current.join("\n"));return chunks;
}
function buildReport() {
  const hole=selectedHole() || state.holes[0] || blankHole(1);
  const pipes=hole.utilityType === "No Utility Found" ? [blankPipe()] : (hole.pipes.length ? hole.pipes : [blankPipe()]);
  const photoPages=Math.max(1,Math.ceil((hole.photos || []).length/4));
  const notes=reportObservationText(hole);
  const notePages=notes.length>400 || notes.split("\n").length>5 ? reportNotesChunks(notes) : [];
  const total=pipes.length+photoPages+notePages.length;
  let page=0;
  return pipes.map((pipe,index)=>buildSafeDataSheet(hole,pipe,index,++page,total,notePages.length>0)).join("")+
    Array.from({length:photoPages},(_,index)=>buildSafePhotoSheet(hole,index,++page,total)).join("")+
    notePages.map(note=>`<article class="sheet safe-sheet"><div class="safe-frame">${reportHeader(hole,"Field observations - continuation")}${reportSection("OBSERVATIONS",`<div class="safe-long-notes">${escapeHtml(note)}</div>`)}${reportFooter(++page,total)}</div></article>`).join("");
}
function buildSafeDataSheet(hole,pipe,index,page,total,notesContinue) {
  const p=state.project;const uid=`U-${String(index+1).padStart(2,"0")}`;
  const noUtility=hole.utilityType === "No Utility Found";
  const type=noUtility ? "No utility found" : pipe.utilityType || hole.utilityType;
  const notes=reportObservationText(hole);
  const rows=noUtility ? [[["Expected utility",hole.expectedUtility],["Excavation reached",reportMeasure(hole.excavationDepth)]],[["Method",hole.method],["Field conditions",hole.soilConditions]]] : [
    [["Owner / operator",pipe.owner || "Not verified"],["Observed condition",pipe.condition || "Not observed"]],
    [["Measured outside dia.",pipe.outsideDiameter || "Not measured"],["Bearing / direction",pipe.pipeBearing === "" ? "Not recorded" : `${pipe.pipeBearing} deg / ${pipeDirectionPair(pipe)}`]],
    [["Ground elevation",reportMeasure(pipe.groundElevation === "" ? hole.elevation : pipe.groundElevation)],["Top of utility elevation",reportMeasure(pipe.topPipeElevation)]],
    [["Northing",pipe.northing],["Easting",pipe.easting]]
  ];
  return `<article class="sheet safe-sheet"><div class="safe-frame">
  ${reportHeader(hole,`Findings, measurements and location${noUtility ? "" : ` / ${uid}`}`)}
  <div class="safe-highlights">${[["UTILITY FOUND",type],["SIZE / MATERIAL",noUtility ? "Not exposed" : [pipe.utilitySize,pipe.material].filter(Boolean).join(" / ") || "Not verified"],[noUtility ? "EXCAVATION REACHED" : "DEPTH TO TOP",reportMeasure(noUtility ? hole.excavationDepth : pipe.depthTop)]].map(([k,v])=>`<div><span>${k}</span><b>${reportValue(v)}</b></div>`).join("")}</div>
  ${reportSection(noUtility ? "EXCAVATION FINDINGS" : `EXPOSED UTILITY / ${uid}`,reportFacts(rows))}
  <div class="safe-visuals">${reportSection("UTILITY CROSS-SECTION",reportCrossSection(hole,pipe,uid))}${reportSection("LOCATION / AERIAL",reportLocationMap(hole))}</div>
  ${reportSection("SURVEY REFERENCE / FIELD RECORD",`<dl class="safe-references">${[["Horizontal reference",reportCoordinateSystem()],["Vertical reference",p.verticalDatum || "Not recorded - elevations have no stated datum"],["Control / benchmark",p.controlReference],["Measurement method",p.measurementMethod],["Excavation / conditions",[hole.method,hole.surfaceType,hole.soilConditions].filter(Boolean).join(" / ")]].map(([k,v])=>`<dt>${k}</dt><dd>${reportValue(v)}</dd>`).join("")}</dl>`)}
  ${reportSection("OBSERVATIONS",`<p class="safe-observations">${notesContinue ? "See field observations continuation sheet(s) for complete notes." : reportValue(notes,"No additional observations recorded.")}</p>`)}
  <div class="safe-review"><span>Prepared by: <b>${reportValue(p.preparedBy || p.crew)}</b></span><span>Reviewed by: <b>${reportValue(p.reviewedBy,"Pending review")}</b></span></div>
  ${reportFooter(page,total)}</div></article>`;
}
function buildSafePhotoSheet(hole,offset,page,total) {
  const photos=(hole.photos || []).slice(offset*4,offset*4+4);
  const figures=photos.map((photo,index)=>`<figure><div class="safe-photo-image"><img src="${photo.src}" alt="${reportValue(photo.caption || photo.name,"Test hole photo")}"><span>${String(offset*4+index+1).padStart(2,"0")}</span></div><figcaption><b>${reportValue(hole.holeName)} / PHOTO ${offset*4+index+1}</b><p>${reportValue(String(photo.caption || "").length>140 || String(photo.caption || "").split("\n").length>3 ? `${String(photo.caption).slice(0,90).replace(/\n/g," ")}... (Full caption in observations.)` : photo.caption,"No caption recorded.")}</p></figcaption></figure>`).join("");
  return `<article class="sheet safe-sheet safe-photo-sheet"><div class="safe-frame">${reportHeader(hole,"Photographic record")}${reportSection(`${reportValue(hole.holeName)} / FIELD PHOTOGRAPHS`,"")}<div class="safe-photo-grid">${figures || '<div class="safe-empty-photos"><b>No field photos attached.</b><p>Add photos from Camera Roll and enter captions in the field form.</p></div>'}</div>${reportFooter(page,total)}</div></article>`;
}
