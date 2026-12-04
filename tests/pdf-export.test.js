const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
let maps=0,captures=0,added=0,removed=false;
const sheet={querySelectorAll:()=>[],getBoundingClientRect:()=>({width:816,height:1056}),cloneNode(){return this}};
const stage={replaceChildren(node){this.firstElementChild=node},remove(){removed=true}};
const preview={querySelectorAll:()=>[sheet,sheet]};
const doc={readyState:'loading',addEventListener(){},getElementById:id=>id==='reportPreview'?preview:null,querySelectorAll:()=>[],createElement:()=>stage,body:{appendChild(){}}};
class Pdf{addPage(){}addImage(data,type,x,y,w,h){assert.equal(type,'PNG');assert.equal(w,8.5);assert.equal(h,11);added++}output(type){assert.equal(type,'blob');return 'PDF'}}
const window={jspdf:{jsPDF:Pdf},html2canvas:async(node,options)=>{assert.equal(node,sheet);assert.equal(options.scale,300/96);assert.equal(options.width,816);assert.equal(options.height,1056);assert.equal(typeof options.onclone,'function');captures++;return{toDataURL:type=>{assert.equal(type,'image/png');return 'lossless'},width:2550,height:3300}}};
const ctx=vm.createContext({window,document:doc,requestAnimationFrame:fn=>fn(),renderReport(){},layoutReportMaps(){maps++},setTimeout,clearTimeout,console});
const source=fs.readFileSync('pdf-map-snapshot.js','utf8').replace('  function installPdfMapSnapshot() {','  window.testCreatePdfBlob=createPdfBlob;\n  function installPdfMapSnapshot() {');
vm.runInContext(source,ctx);
(async()=>{assert.equal(await window.testCreatePdfBlob(),'PDF');assert.equal(captures,2);assert.equal(added,2);assert.equal(maps,3);assert.ok(removed);console.log('Passed: original map layers, fixed letter dimensions, 300-DPI lossless pages and per-page map layout.');})().catch(e=>{console.error(e);process.exitCode=1});
