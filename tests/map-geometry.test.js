const assert=require('node:assert/strict');
const g=require('../map-geometry.js');
for(const [iw,ih,vw,vh] of [[800,400,350,390],[400,800,700,390],[1000,750,350,202],[300,300,900,300]]){
 for(const zoom of [1,2,4]){
  const r=g.fit(iw,ih,vw,vh,zoom);assert.ok(Math.abs(r.width/r.height-iw/ih)<1e-10);
  const p=g.point(r,r.left+r.width*.37,r.top+r.height*.63);assert.ok(Math.abs(p.x-37)<1e-10);assert.ok(Math.abs(p.y-63)<1e-10);
  const report=g.centered(r,vw,vh,37,63);assert.equal(report.width,r.width);assert.equal(report.height,r.height);
 }
}
const letterbox=g.fit(800,400,400,400);assert.equal(g.point(letterbox,200,20),null);
const b=g.projectedBbox(30,-82).split(',').map(Number);assert.ok(Math.abs((b[2]-b[0])/(b[3]-b[1])-4/3)<1e-9);
assert.equal(g.fit(0,100,100,100),null);
console.log('Passed: image aspect ratio, portrait/landscape geometry, zoom, marker round trips, letterbox rejection and aerial projection bounds.');

for(const size of ['1000,750','1100,800','750,1000']){
 const old=`https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=1,2,3,4&size=${size}&bboxSR=3857`;
 const upgraded=new URL(g.highResolutionUrl(old));const [w,h]=upgraded.searchParams.get('size').split(',').map(Number);const [ow,oh]=size.split(',').map(Number);
 assert.equal(Math.max(w,h),3200);assert.ok(Math.abs(w/h-ow/oh)<.001);assert.equal(upgraded.searchParams.get('bbox'),'1,2,3,4');assert.equal(g.highResolutionUrl(upgraded.href),upgraded.href);
}
assert.equal(g.highResolutionUrl('data:image/png;base64,AA=='),'data:image/png;base64,AA==');
assert.equal(g.highResolutionUrl('https://example.com/photo.jpg'),'https://example.com/photo.jpg');
console.log('Passed: legacy aerial upgrades preserve bounds and aspect, are idempotent, and leave uploaded photos unchanged.');
