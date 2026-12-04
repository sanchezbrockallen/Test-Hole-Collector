/* Shared, aspect-preserving image geometry for the editor, reports and PDF snapshots. */
(function(root){
  function fit(iw,ih,vw,vh,zoom=1){
    if(![iw,ih,vw,vh].every(n=>Number.isFinite(n)&&n>0))return null;
    const scale=Math.min(vw/iw,vh/ih)*Math.max(1,Number(zoom)||1);
    const width=iw*scale,height=ih*scale;
    return {width,height,left:Math.max(0,(vw-width)/2),top:Math.max(0,(vh-height)/2)};
  }
  function centered(rect,vw,vh,x=50,y=50){
    if(!rect)return null;
    const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
    return {...rect,left:rect.width<=vw?(vw-rect.width)/2:clamp(vw/2-rect.width*x/100,vw-rect.width,0),top:rect.height<=vh?(vh-rect.height)/2:clamp(vh/2-rect.height*y/100,vh-rect.height,0)};
  }
  function point(rect,x,y){
    if(!rect || x<rect.left || y<rect.top || x>rect.left+rect.width || y>rect.top+rect.height)return null;
    return {x:100*(x-rect.left)/rect.width,y:100*(y-rect.top)/rect.height};
  }
  function projectedBbox(lat,lng,width=1000,height=750,span=400){
    const radius=6378137,clamped=Math.max(-85,Math.min(85,lat));
    const x=radius*lng*Math.PI/180,y=radius*Math.log(Math.tan(Math.PI/4+clamped*Math.PI/360));
    const halfWidth=span/2,halfHeight=halfWidth*height/width;
    return [x-halfWidth,y-halfHeight,x+halfWidth,y+halfHeight].join(',');
  }
  function highResolutionUrl(source){
    try{
      const url=new URL(source);
      if(url.hostname!=='services.arcgisonline.com'||!url.pathname.endsWith('/MapServer/export'))return source;
      const [w,h]=(url.searchParams.get('size')||'1000,750').split(',').map(Number);
      if(!(w>0&&h>0)||Math.max(w,h)>=3200)return source;
      const scale=3200/Math.max(w,h);
      url.searchParams.set('size',`${Math.round(w*scale)},${Math.round(h*scale)}`);
      return url.href;
    }catch{return source;}
  }
  const api={fit,centered,point,projectedBbox,highResolutionUrl};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.MapGeometry=api;
})(typeof window==='undefined'?this:window);
