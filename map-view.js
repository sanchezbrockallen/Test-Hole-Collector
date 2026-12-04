/* Image and marker coordinates always use the image's original aspect ratio. */
function positionMapLayers(rect,layers){
  if(!rect)return;
  layers.filter(Boolean).forEach(layer=>{
    for(const [key,value] of Object.entries({left:rect.left,top:rect.top,width:rect.width,height:rect.height}))layer.style.setProperty(key,`${value}px`,'important');
    layer.style.setProperty('right','auto','important');layer.style.setProperty('bottom','auto','important');
  });
}
function layoutMapView(center=true){
  const canvas=$('mapCanvas'),image=$('mapImage'),hole=selectedHole();
  if(!canvas||!image||!image.naturalWidth||!image.getAttribute('src'))return;
  const zoom=(hole&&hole.mapZoom)||state.mapZoom||1;
  const rect=MapGeometry.fit(image.naturalWidth,image.naturalHeight,canvas.clientWidth,canvas.clientHeight,zoom);
  if(!rect)return;
  positionMapLayers(rect,[image,$('mapLabelImage'),$('pinLayer')]);
  canvas.style.setProperty('--map-zoom',markerZoom(zoom));
  if(hole){hole.mapImageWidth=image.naturalWidth;hole.mapImageHeight=image.naturalHeight;}
  if(center)centerMapOnSelectedHole();
}
function renderMapImage(){
  const hole=selectedHole(),canvas=$('mapCanvas'),image=$('mapImage'),labels=$('mapLabelImage');
  const source=MapGeometry.highResolutionUrl((hole&&hole.mapImage)||state.mapImage||''),labelSource=MapGeometry.highResolutionUrl((hole&&hole.mapLabelImage)||'');
  if(image.getAttribute('src')!==source){if(source)image.src=source;else image.removeAttribute('src');}
  if(labels.getAttribute('src')!==labelSource){if(labelSource)labels.src=labelSource;else labels.removeAttribute('src');}
  canvas.classList.toggle('has-image',Boolean(source));canvas.classList.toggle('has-labels',Boolean(labelSource));
  if(image.complete)layoutMapView();
}
function centerMapOnSelectedHole(){
  const canvas=$('mapCanvas'),image=$('mapImage'),hole=selectedHole();
  if(!hole||!Number.isFinite(hole.mapX)||!Number.isFinite(hole.mapY)||!image.naturalWidth)return;
  const rect=MapGeometry.fit(image.naturalWidth,image.naturalHeight,canvas.clientWidth,canvas.clientHeight,hole.mapZoom||1);
  if(!rect)return;
  canvas.scrollLeft=Math.max(0,rect.left+rect.width*hole.mapX/100-canvas.clientWidth/2);
  canvas.scrollTop=Math.max(0,rect.top+rect.height*hole.mapY/100-canvas.clientHeight/2);
}
function placeSelectedHoleOnMap(event){
  const hole=selectedHole(),image=$('mapImage');
  if(!hole||!image.naturalWidth||!image.getAttribute('src'))return;
  const bounds=image.getBoundingClientRect();
  const point=MapGeometry.point({left:bounds.left,top:bounds.top,width:bounds.width,height:bounds.height},event.clientX,event.clientY);
  if(!point)return;
  hole.mapX=point.x;hole.mapY=point.y;save();renderPins();renderReport();
}
function layoutReportMaps(root=document){
  root.querySelectorAll('.report-map-layer').forEach(layer=>{
    const image=layer.querySelector('img:not(.report-label-image)'),map=layer.parentElement,hole=selectedHole();
    if(!image)return;
    const apply=()=>{
      const width=image.naturalWidth||(hole&&hole.mapImageWidth),height=image.naturalHeight||(hole&&hole.mapImageHeight);
      const zoom=(hole&&hole.mapZoom)||1;
      const rect=MapGeometry.centered(MapGeometry.fit(width,height,map.clientWidth,map.clientHeight,zoom),map.clientWidth,map.clientHeight,hole&&Number.isFinite(hole.mapX)?hole.mapX:50,hole&&Number.isFinite(hole.mapY)?hole.mapY:50);
      positionMapLayers(rect,[layer]);
    };
    if(image.complete)apply();else image.addEventListener('load',apply,{once:true});
  });
}
(function(){
  function install(){
    $('mapImage').addEventListener('load',()=>{layoutMapView();layoutReportMaps();});
    if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>{layoutMapView();layoutReportMaps();}).observe($('mapCanvas'));
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install);else install();
})();
