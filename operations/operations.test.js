const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
let email='owner@example.com', files=0;const properties={OWNER_EMAIL:email,SHEET_ID:'test',FOLDER_ID:'folder'};
class Range{constructor(sh,r,c,n=1,m=1){Object.assign(this,{sh,r,c,n,m});}getValues(){return Array.from({length:this.n},(_,i)=>Array.from({length:this.m},(_,j)=>this.sh.cell(this.r+i,this.c+j)));}getDisplayValue(){return String(this.getValues()[0][0]);}setValue(v){this.sh.put(this.r,this.c,v);return this;}setValues(rows){assert.equal(rows.length,this.n);rows.forEach((row,i)=>{assert.equal(row.length,this.m);row.forEach((v,j)=>this.sh.put(this.r+i,this.c+j,v));});return this;}copyTo(dest){dest.setValue(this.getValues()[0][0]);return this;}}
class Sheet{constructor(name){this.name=name;this.cells=new Map();}cell(r,c){return this.cells.get(r+','+c)??'';}put(r,c,v){this.cells.set(r+','+c,v);}getMaxRows(){return 1006;}getMaxColumns(){return 26;}getRange(r,c,n,m){return new Range(this,r,c,n,m);}getLastRow(){return Math.max(1,...[...this.cells.entries()].filter(([,v])=>v!=='').map(([k])=>Number(k.split(',')[0])));}setFrozenRows(){}}
const sheets={};const db={getSheetByName:n=>sheets[n],getUrl:()=> 'https://docs.google.com/spreadsheets/d/test',getOwner:()=>({getEmail:()=>email}),insertSheet:n=>sheets[n]=new Sheet(n)};
const ctx=vm.createContext({console,Date,JSON,Math,Number,String,Array,Object,RegExp,Buffer,Session:{getActiveUser:()=>({getEmail:()=>email}),getEffectiveUser:()=>({getEmail:()=>email})},PropertiesService:{getScriptProperties:()=>({getProperty:k=>properties[k],setProperties:p=>Object.assign(properties,p),setProperty:(k,v)=>properties[k]=v})},SpreadsheetApp:{openById:()=>db,flush(){},CopyPasteType:{PASTE_FORMULA:'FORMULA'}},LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},Utilities:{formatDate:(d,tz,fmt)=>fmt==='yyyyMMdd'?d.toISOString().slice(0,10).replaceAll('-',''):d.toISOString().slice(0,10),base64Decode:s=>[...Buffer.from(s,'base64')].map(n=>n>127?n-256:n),newBlob:(b,m,n)=>({b,m,n,setName(name){this.n=name;return this},getName(){return this.n}})},DriveApp:{getFolderById:()=>({getUrl:()=> 'https://drive.google.com/drive/folders/test',createFile:()=>{files++;return{getUrl:()=> 'https://drive.google.com/file/d/test',getId:()=> 'testfile'}}}),getFileById:()=>({setContent(){}})},ScriptApp:{getService:()=>({getUrl:()=> 'https://script.google.com/macros/s/test/exec'})}});
vm.runInContext(fs.readFileSync('operations/src/Server.js','utf8'),ctx);
const schemas=vm.runInContext('SCHEMAS_',ctx);
for(const [n,heads]of Object.entries(schemas)){sheets[n]=new Sheet(n);sheets[n].getRange(['Clients','Jobs','Items','Payments','Expenses','Rates'].includes(n)?6:1,1,1,heads.length).setValues([heads]);}

const row=(n,r,a)=>sheets[n].getRange(r,1,1,a.length).setValues([a]);
row('Clients',7,['CLI-001','Example Client','Contact','contact@example.com','','','','']);
row('Rates',7,['Custom service',0,'unit','',1,'','Utility locating (EM + GPR)','Fixed rate',0,'Custom service','CUSTOM','']);
row('Jobs',7,['EXISTING','Example Client','Existing test job','Utility locating (EM + GPR)','2026-12-02','Approved','2026-12-02','','','Draft','','','Q-EXISTING','',600,0,0,0,'Not invoiced',0,'','CLI-001','','','','Site']);
sheets.Jobs.put(8,15,'=PRESERVE-JOB-TOTAL');sheets.Items.put(7,7,'=PRESERVE-RATE');sheets.Items.put(7,18,'=PRESERVE-LINE-TOTAL');
assert.equal(ctx.user_(),email);email='intruder@example.com';assert.throws(()=>ctx.getOperations(),/not authorized/);email='owner@example.com';
assert.equal(ctx.text_('=IMPORTXML("bad")'),"'=IMPORTXML(\"bad\")");
assert.throws(()=>ctx.date_('2026-02-31'),/valid date/);
const customer={name:'New Customer',email:'new@example.com'};const saved=ctx.createCustomer('CUSTOMER_SAVE_001',customer);assert.equal(saved.id,'CLI-002');assert.equal(ctx.createCustomer('CUSTOMER_SAVE_001',customer).id,'CLI-002');assert.equal(sheets.Clients.cell(9,1),'');
assert.throws(()=>ctx.createJob('INVALID_SAVE_001',{clientId:'CLI-001',title:'Invalid',date:'2026-12-02',lines:[{service:'Custom service',qty:1,rate:-1,description:'Test'}]}),/Check rate/);assert.equal(sheets.Jobs.cell(8,1),'');
const job=ctx.createJob('NEW_JOB_SAVE_001',{clientId:'CLI-001',title:'New test job',date:'2026-12-02',address:'Example site',scope:'Test scope',lines:[{service:'Custom service',qty:2,rate:75,description:'Custom work'}]});assert.match(job.id,/^SS-/);assert.equal(sheets.Jobs.cell(8,15),'=PRESERVE-JOB-TOTAL');assert.equal(sheets.Items.cell(7,7),'=PRESERVE-RATE');assert.equal(sheets.Items.cell(7,18),'=PRESERVE-LINE-TOTAL');assert.equal(sheets.Items.cell(7,5),2);assert.equal(sheets.Items.cell(7,6),75);
ctx.updateJob('ISSUE_INVOICE_001',{jobId:'EXISTING',action:'issue',date:'2026-12-02',due:'2026-12-16'});assert.equal(sheets.Jobs.cell(7,10),'Issued');assert.equal(sheets.Jobs.cell(7,14),'SS-I-EXISTING');
ctx.recordPayment('PAYMENT_SAVE_001',{jobId:'EXISTING',date:'2026-12-02',amount:200,method:'Check'});assert.equal(sheets.Payments.cell(7,3),'Customer payment');assert.equal(sheets.Payments.cell(7,4),200);
row('811 Inbox',2,['123-000','123','000','Black Creek','CLI-003','','','Locate','Pending']);row('Locate Visits',2,['VISIT-1','123-000','Black Creek','','','Initial','Needs review',400,'=AMOUNT','=QUARTER','','','Pending','=BILLING','']);
ctx.completeVisit('VISIT_COMPLETE_001',{visitId:'VISIT-1',date:'2026-12-02',technician:'QA',rate:400,billable:'Yes'});assert.equal(sheets['Locate Visits'].cell(2,13),'Completed');assert.equal(sheets['Locate Visits'].cell(2,9),'=AMOUNT');assert.equal(sheets['Locate Visits'].cell(2,10),'=QUARTER');assert.equal(sheets['Locate Visits'].cell(2,14),'=BILLING');assert.throws(()=>ctx.completeVisit('VISIT_REPEAT_001',{visitId:'VISIT-1'}),/already completed/);
row('811 Inbox',3,['124-000','124','000','Black Creek','CLI-003','','','Design','Pending']);row('Locate Visits',3,['VISIT-DESIGN','124-000','Black Creek','','','Initial','Needs review',400,'','','','','Pending']);assert.throws(()=>ctx.completeVisit('VISIT_DESIGN_001',{visitId:'VISIT-DESIGN'}),/ticket type/);
assert.throws(()=>ctx.saveFieldReport('REPORT_SAVE_001',{jobId:'EXISTING',version:0,snapshot:{project:{projectNumber:'OTHER'}}}),/does not match/);
row('App Jobs',3,['EXISTING','Completed','',2,'','']);assert.throws(()=>ctx.saveFieldReport('REPORT_STALE_001',{jobId:'EXISTING',version:1,snapshot:{project:{projectNumber:'EXISTING'}}}),/newer report/);
assert.throws(()=>ctx.decodeFile_({mime:'application/pdf',name:'fake.pdf',base64:Buffer.from('not a pdf').toString('base64')}),/does not match/);
ctx.saveReceipt('RECEIPT_SAVE_001',{date:'2026-12-02',vendor:'Example vendor',amount:25,category:'Fuel',paid:true,file:{name:'receipt.pdf',mime:'application/pdf',base64:Buffer.from('%PDF-1.4\n').toString('base64')}});assert.equal(files,1);ctx.saveReceipt('RECEIPT_SAVE_001',{});assert.equal(files,1);assert.equal(sheets.Expenses.cell(7,7),25);assert.match(sheets.Expenses.cell(7,10),/^https:/);


row('Clients',9,['CLI-003','Example District','Contact','','','','','']);
// District drafts must reconcile source visits and map issued invoices back to them.
sheets['Locate Visits'].put(2,14,'Ready');
row('Quarterly Draft Lines',2,['SS-DRAFT-FY27Q1-BC','VISIT-1','123-000','Black Creek','41279','2026-12-02',1,400,400,'Draft','','']);
const batches=ctx.createDistrictInvoiceJobs('DISTRICT_SAVE_001',{draftRef:'SS-DRAFT-FY27Q1-BC'});assert.equal(batches.ids.length,1);assert.equal(sheets['Quarterly Draft Lines'].cell(2,10),'Job draft');assert.equal(sheets['App District Links'].cell(2,2),'VISIT-1');assert.equal(ctx.createDistrictInvoiceJobs('DISTRICT_SAVE_001',{}).ids[0],batches.ids[0]);
const districtRow=[...sheets.Jobs.cells.entries()].find(([k,v])=>k.endsWith(',1')&&v===batches.ids[0])[0].split(',')[0];sheets.Jobs.put(Number(districtRow),15,400);sheets.Jobs.put(Number(districtRow),23,'');
ctx.updateJob('DISTRICT_ISSUE_001',{jobId:batches.ids[0],action:'issue',date:'2026-12-02',due:'2026-12-16'});assert.equal(sheets['Locate Visits'].cell(2,11),'SS-I-'+batches.ids[0]);
const visitField=ctx.fieldJob_('VISIT:VISIT-1');assert.equal(visitField.v[0],'VISIT:VISIT-1');assert.match(visitField.v[2],/123-000/);
assert.throws(()=>ctx.fieldJob_('VISIT:NONEXISTENT'),/missing/);
console.log('Passed: authorization, validation, idempotency, formula preservation, invoice/payment mapping, visit eligibility, report conflicts, receipt files, district draft conversion and invoice-to-visit reconciliation.');

// The field landing page uses the live Jobs table, including jobs just created above.
ctx.PORTAL_HTML_="let page='home';";ctx.FIELD_PORTAL_HTML_="FIELD ONLY";
ctx.HtmlService={createHtmlOutput:html=>({html,setTitle(){return this},addMetaTag(){return this}})};
assert.equal(ctx.doGet({parameter:{view:'field'}}).html,"FIELD ONLY");
assert.equal(ctx.doGet({parameter:{}}).html,"let page='home';");
for(const name of ['Quarterly Billing','District Billing'])sheets[name]=new Sheet(name);
assert.ok(ctx.getOperations().Jobs.some(r=>r.v[0]===job.id));
assert.throws(()=>ctx.doGet({parameter:{view:'field',job:'MISSING'}}),/missing/);
console.log('Passed: authorized field landing route and live availability of newly created Operations jobs.');

assert.equal(ctx.doGet({parameter:{view:'field-jobs'}}).html,"FIELD ONLY");

// Field accounts cannot call office RPCs or retrieve full job rows.
const ownerEmail=email;const crew='crew@safescanutilities.com';
ctx.saveAppUser('ADD_CREW_USER_001',{email:crew,name:'Crew',role:'field',enabled:'Yes'});
ctx.assignFieldJob('ASSIGN_CREW_001',{jobId:'EXISTING',email:crew});
email=crew;
assert.throws(()=>ctx.getOperations(),/Office access/);
assert.throws(()=>ctx.createCustomer('FORBIDDEN_CREATE_001',{name:'Forbidden'}),/Office access/);
assert.throws(()=>ctx.makeDocument('FORBIDDEN_INVOICE_001',{jobId:'EXISTING',kind:'invoice'}),/Office access/);
assert.throws(()=>ctx.saveAppUser('ESCALATE_ROLE_001',{email:crew,role:'office',enabled:'Yes'}),/Owner access/);
assert.throws(()=>ctx.assignFieldJob('SELF_ASSIGN_001',{jobId:job.id,email:crew}),/Office access/);
assert.throws(()=>ctx.getFieldContext(job.id),/not assigned/);
assert.throws(()=>ctx.saveFieldReport('CROSS_JOB_SAVE_001',{jobId:job.id,version:0}),/not assigned/);
assert.equal(ctx.doGet({parameter:{}}).html,'FIELD ONLY');
assert.equal(ctx.getFieldProjects().projects.length,1);
assert.equal(ctx.getFieldProjects().projects[0].id,'EXISTING');
sheets['App Jobs'].put(3,3,'');
const context=ctx.getFieldContext('EXISTING');
assert.equal(context.job[14],'');assert.equal(context.job[11],'');assert.equal(context.job[13],'');assert.equal(context.job[21],'');
assert.equal(context.job[0],'EXISTING');
assert.equal('Jobs' in ctx.getFieldProjects(),false);
// Two PDFs remain separately available to the office, with submitter/version recorded.
const pdf={name:'TH-1.pdf',mime:'application/pdf',base64:Buffer.from('%PDF-1.4\n').toString('base64')};
const originalInvoiceDate=sheets.Jobs.cell(7,8);
ctx.saveReportPdf('SUBMIT_HOLE_ONE_001',{jobId:'EXISTING',version:2,reportType:'Test hole',holeId:'TH-1',file:pdf});
ctx.saveReportPdf('SUBMIT_HOLE_TWO_001',{jobId:'EXISTING',version:2,reportType:'Test hole',holeId:'TH-2',file:{...pdf,name:'TH-2.pdf'}});
assert.equal(sheets['App Reports'].cell(2,5),'TH-1');assert.equal(sheets['App Reports'].cell(3,5),'TH-2');assert.equal(sheets['App Reports'].cell(2,8),crew);
assert.equal(sheets.Jobs.cell(7,8),originalInvoiceDate);
assert.throws(()=>ctx.saveReportPdf('STALE_SUBMIT_001',{jobId:'EXISTING',version:1,file:pdf}),/latest report/);
email=ownerEmail;ctx.assignFieldJob('REMOVE_CREW_001',{jobId:'EXISTING',email:crew,remove:true});
email=crew;assert.equal(ctx.getFieldProjects().projects.length,0);assert.throws(()=>ctx.getFieldContext('EXISTING'),/not assigned/);
email=ownerEmail;ctx.saveAppUser('DISABLE_CREW_001',{email:crew,name:'Crew',role:'field',enabled:'No'});
email=crew;assert.throws(()=>ctx.getFieldProjects(),/not authorized/);
email='';assert.throws(()=>ctx.getFieldProjects(),/verified identity/);
email='crew@safescanutilities.com.evil.test';assert.throws(()=>ctx.getFieldProjects(),/not authorized/);
email=ownerEmail;
console.log('Passed: field/office separation, denied financial RPCs, role escalation, assigned-job filtering, sanitized context, multi-hole submissions, stale versions, revocation and verified identity.');
