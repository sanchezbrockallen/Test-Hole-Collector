const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({console,crypto:{randomUUID:()=>`id-${Math.random()}`},window:{addEventListener(){}},navigator:{},document:{readyState:'loading',addEventListener(){}},setTimeout,clearTimeout,assert});
ctx.MapGeometry=require('../map-geometry.js');
for(const path of ['app.js','report-layout.js','project-report.js','project-site-map.js'])vm.runInContext(fs.readFileSync(path,'utf8').replace('\ninitializeApp();',''),ctx);
(async()=>{
await vm.runInContext(`(async()=>{
applyProjectData({project:{projectName:'Map project',location:'100 Main St, Example, FL'},holes:[blankHole(1)]});activeReportPage='project-report';
assert.equal(currentProjectSiteMap(),null);
projectLocateData().siteMap={src:'data:image/png;base64,AA==',address:' 100 Main St, Example, FL ',kind:'geocoded',attribution:'Map source',matchedAddress:'100 MAIN ST'};
let output=buildReport();assert.equal((output.match(/SITE LOCATION MAP/g)||[]).length,1);assert.match(output,/Approximate address location/);
applyProjectData(JSON.parse(JSON.stringify(state)));assert.ok(currentProjectSiteMap());
projectLocateData().findings='Long findings '.repeat(400);output=buildReport();assert.equal((output.match(/SITE LOCATION MAP/g)||[]).length,1);assert.match(output,/CONTINUED/);
let calls=0;generateProjectSiteMap=async()=>{calls++;};await ensureProjectAddressMap();assert.equal(calls,0);
state.project.location='200 Other Rd, Example, FL';assert.equal(currentProjectSiteMap(),null);assert.doesNotMatch(buildReport(),/SITE LOCATION MAP/);await ensureProjectAddressMap();assert.equal(calls,1);
projectLocateData().includeSiteMap=false;await ensureProjectAddressMap();assert.equal(calls,1);
projectLocateData().includeSiteMap=true;state.project.location='';await ensureProjectAddressMap();assert.equal(calls,1);
activeReportPage='test-holes';assert.match(buildReport(),/TEST HOLE REPORT/);assert.doesNotMatch(buildReport(),/SITE LOCATION MAP/);
})()`,ctx);
console.log('Passed: first-sheet map placement, map persistence, long-report pagination, address-change invalidation, optional maps, cached exports, and test-hole isolation.');
})().catch(error=>{console.error(error);process.exitCode=1;});
