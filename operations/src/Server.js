/* SafeScan Operations: Google Apps Script V8 backend. No credentials in source. */
const DEFAULT_SHEET_ID_ = '1rHUe48eHlgNrgtKuOBDvWn61Dqa4QmybAF2Fm2HkQ5w';
const SCHEMAS_ = {
 '811 Inbox':['Ticket key','Ticket number','Revision','Project','Client ID','Received','Due','Ticket type','Ticket status','Location','Requestor','Member code','Source message ID','Source email','Review notes'],
 'Locate Visits':['Visit ID','Ticket key','Project','Completed date','Technician','Visit type','Billable','Rate snapshot','Amount','Fiscal quarter','Invoice reference','Report / photos URL','Completion status','Billing check','Notes'],
 'Quarterly Draft Lines':['Draft reference','Visit ID','Ticket key','Project','Contract','Completed date','Quantity','Rate','Amount','Status','Notes','Source report'],
 Payments:['Date received','Job ID','Receipt type','Amount','Method','Reference','Notes / payer for other receipts','Client','Review','Posted cash in','Review count'],
 Expenses:['Date incurred','Vendor / payee','Category','Description','Job ID (optional)','Due date','Amount','Date paid','Method','Receipt / document link','Notes','Unpaid amount','Posted cash out','Review','Review count'],
 Rates:['Service','Standard rate','Unit','Upper reference','Minimum qty','Includes / pricing notes','Job type','Pricing method','Markup','Printed description','Rule code','Custom guidance'],
 Clients:['Client ID','Company / client','Contact','Email','Phone','Street / suite','City, state, ZIP','Notes'],
 Jobs:['Job #','Customer','Job / project','Job type','Quote date','Quote status','Service date','Invoice date','Payment due','Invoice status','Work description','Internal notes','Quote #','Invoice #','Quote / invoice total','Payments received','Balance due','Deposits / credits','Payment status','Job costs recorded','Invoice less job costs','Client ID (automatic)','Input check','Review count','Next step','Site address'],
 Items:['Job ID','Line #','Service','Custom description','Quantity / hours','Fixed / custom rate','Rate used','Description on document','Job / line key','Review','Standard rate','Review count','Billable quantity','Base cost (cost-plus)','Minimum override','Unit','Rate / scope notes','Line total'],
 'App Users':['Email','Name','Role','Enabled'],
 'App Assignments':['Job ID','Email','Updated'],
 'App Reports':['Submission ID','Job ID','Field version','Report type','Hole ID','File name','File ID','Submitted by','Submitted at'],
 'App Jobs':['Job ID','Work status','Field file ID','Field version','Updated','PDF file ID'],
 'App District Links':['Job ID','Visit ID','Ticket key','Draft reference'],
 'App Activity':['Operation ID','User','Action','State','Result','Updated']
};
function setupSafeScan() {
 const props=PropertiesService.getScriptProperties(), email=Session.getEffectiveUser().getEmail().toLowerCase();
 if(Session.getActiveUser().getEmail().toLowerCase()!==email)throw new Error('Only the signed-in owner can run setup.');
 if(!email)throw new Error('Run setup while signed in to the Google account that owns the spreadsheet.');
 if(props.getProperty('OWNER_EMAIL')&&props.getProperty('OWNER_EMAIL')!==email)throw new Error('Only the configured owner can run setup.');
 const ss=SpreadsheetApp.openById(DEFAULT_SHEET_ID_);
 if(ss.getOwner()&&ss.getOwner().getEmail().toLowerCase()!==email)throw new Error('Run setup as the spreadsheet owner.');
 props.setProperties({SHEET_ID:DEFAULT_SHEET_ID_,OWNER_EMAIL:email});
 for(const name of ['App Jobs','App Activity','App District Links','App Users','App Assignments','App Reports'])if(!ss.getSheetByName(name)){
  const sh=ss.insertSheet(name);sh.getRange(1,1,1,SCHEMAS_[name].length).setValues([SCHEMAS_[name]]);sh.setFrozenRows(1);
 }
 if(!props.getProperty('FOLDER_ID'))props.setProperty('FOLDER_ID',DriveApp.createFolder('SafeScan Operations').getId());
 return 'Setup complete. Deploy as Web app, execute as User accessing the web app, access Only myself initially.';
}
function identity_(){
 const p=PropertiesService.getScriptProperties(),email=Session.getActiveUser().getEmail().toLowerCase().trim(),owner=p.getProperty('OWNER_EMAIL');
 if(!owner)throw new Error('Run setupSafeScan in the script editor first.');
 if(!email)throw new Error('Sign in with your SafeScan Google Workspace account. Google did not provide a verified identity.');
 if(email===owner)return{email,role:'owner'};
 if(!email.endsWith('@safescanutilities.com'))throw new Error('This Google account is not authorized for SafeScan.');
 const users=db_().getSheetByName('App Users')?rows_('App Users',2,4).filter(r=>String(r.v[0]).toLowerCase()===email):[];
 if(users.length!==1||users[0].v[3]!=='Yes'||!['field','office'].includes(users[0].v[2]))throw new Error('This Google account is not authorized for SafeScan. Ask the owner to enable your account.');
 return{email,role:users[0].v[2]};
}
function user_(){const u=identity_();if(u.role==='field')throw new Error('Office access required.');return u.email;}
function owner_(){const u=identity_();if(u.role!=='owner')throw new Error('Owner access required.');return u.email;}
function fieldAccess_(jobId){const u=identity_();if(u.role==='field'&&!rows_('App Assignments',2,3).some(r=>r.v[0]===jobId&&String(r.v[1]).toLowerCase()===u.email))throw new Error('This project is not assigned to you.');fieldJob_(jobId);return u;}
function fieldJobData_(job){const safe=Array(26).fill('');for(const i of [0,1,2,3,6,10,25])safe[i]=job.v[i];return safe;}
function getFieldProjects(){const u=identity_(),assigned=u.role==='field'?new Set(rows_('App Assignments',2,3).filter(r=>String(r.v[1]).toLowerCase()===u.email).map(r=>r.v[0])):null;
 const ids=rows_('Jobs').filter(r=>r.v[0]).map(r=>String(r.v[0])).concat(rows_('Locate Visits',2,15).filter(r=>r.v[0]).map(r=>'VISIT:'+r.v[0]));
 return{email:u.email,url:ScriptApp.getService().getUrl(),projects:ids.filter(id=>!assigned||assigned.has(id)).map(id=>{const j=fieldJob_(id).v,m=rows_('App Jobs',2,6).find(r=>r.v[0]===id);return{id,name:j[2],client:j[1],address:j[25],date:j[6],status:m?m.v[1]:'Assigned'};})};
}
function saveAppUser(key,p){owner_();return op_(key,'saveAppUser',()=>{owner_();const email=String(p.email||'').trim().toLowerCase();if(!/^[a-z0-9._%+-]+@safescanutilities\.com$/.test(email)||!['field','office'].includes(p.role))throw new Error('Use a SafeScan work email and valid role.');if(email===PropertiesService.getScriptProperties().getProperty('OWNER_EMAIL'))throw new Error('The owner account cannot be changed here.');const old=rows_('App Users',2,4).find(r=>r.v[0]===email),row=old?old.row:sheet_('App Users').getLastRow()+1;sheet_('App Users').getRange(row,1,1,4).setValues([[email,text_(p.name),p.role,p.enabled==='Yes'?'Yes':'No']]);return{email};});}
function assignFieldJob(key,p){return op_(key,'assignFieldJob',()=>{fieldJob_(p.jobId);const email=String(p.email||'').trim().toLowerCase();const user=rows_('App Users',2,4).find(r=>r.v[0]===email&&r.v[3]==='Yes');if(!user)throw new Error('Choose an enabled employee.');const old=rows_('App Assignments',2,3).find(r=>r.v[0]===p.jobId&&r.v[1]===email);if(p.remove){if(old)write_('App Assignments',old.row,{0:'',1:'',2:''});}else if(!old)sheet_('App Assignments').getRange(sheet_('App Assignments').getLastRow()+1,1,1,3).setValues([[p.jobId,email,new Date().toISOString()]]);return{jobId:p.jobId};});}
function db_(){return SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SHEET_ID'));}
function folder_(){return DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('FOLDER_ID'));}
function text_(v,max=2000){let s=String(v==null?'':v).trim();if(s.length>max)throw new Error('Text is too long.');return /^[=+@-]/.test(s)?"'"+s:s;}
function required_(v,label){if(!String(v||'').trim())throw new Error(label+' is required.');return text_(v);}
function num_(v,label,min=0){if(!['string','number'].includes(typeof v)||v===''||v==null||!Number.isFinite(Number(v))||Number(v)<min)throw new Error('Check '+label+'.');return Number(v);}
function date_(v){if(!/^\d{4}-\d{2}-\d{2}$/.test(v||''))throw new Error('Choose a valid date.');const d=new Date(v+'T12:00:00');if(isNaN(d.getTime())||Utilities.formatDate(d,'America/New_York','yyyy-MM-dd')!==v)throw new Error('Choose a valid date.');return d;}
function safe_(v){return v instanceof Date?Utilities.formatDate(v,'America/New_York','yyyy-MM-dd'):v;}
function sheet_(name){const sh=db_().getSheetByName(name);if(!sh)throw new Error('Missing sheet: '+name);if(SCHEMAS_[name]){const start=['Clients','Jobs','Items','Payments','Expenses','Rates'].includes(name)?6:1;const actual=sh.getRange(start,1,1,SCHEMAS_[name].length).getValues()[0];if(actual.some((v,i)=>v!==SCHEMAS_[name][i]))throw new Error(name+' columns changed. Update the app mapping before saving.');}return sh;}
function rows_(name,start=7,cols=26,max=1000){const sh=sheet_(name);const n=Math.min(max,sh.getMaxRows()-start+1);return n>0?sh.getRange(start,1,n,Math.min(cols,sh.getMaxColumns())).getValues().map((a,i)=>({row:start+i,v:a.map(safe_)})):[];}
function record_(name,id,start=7,cols=26){const row=rows_(name,start,cols).filter(r=>String(r.v[0])===String(id));if(row.length!==1)throw new Error('Record missing or duplicate: '+id);return row[0];}
function free_(name,keyCols,start=7,end=206){const sh=sheet_(name);for(const r of rows_(name,start,Math.max(...keyCols)+1,end-start+1)){if(keyCols.every(i=>r.v[i]===''))return r.row;}throw new Error(name+' template is full. Extend its formulas and ranges before adding records.');}
function write_(name,row,values){const sh=sheet_(name);for(const [col,value]of Object.entries(values))sh.getRange(row,Number(col)+1).setValue(value);}
function op_(key,action,fn,jobId){
 const email=['saveFieldReport','saveReportPdf'].includes(action)?fieldAccess_(jobId).email:user_();if(!/^[a-zA-Z0-9_-]{12,100}$/.test(key||''))throw new Error('Invalid save ID. Reload the page.');
 const lock=LockService.getScriptLock();lock.waitLock(30000);
 try{
  const log=sheet_('App Activity'),previous=rows_('App Activity',2,6,10000).find(r=>r.v[0]===key);
  if(previous){if(previous.v[1]!==email||previous.v[2]!==action)throw new Error('Save ID conflict.');if(previous.v[3]==='Done')return JSON.parse(previous.v[4]);throw new Error('The previous save has an uncertain result. Refresh and check the record before trying again.');}
  const row=log.getLastRow()+1;log.getRange(row,1,1,6).setValues([[key,email,action,'Started','',new Date().toISOString()]]);
  try{const result=fn();SpreadsheetApp.flush();log.getRange(row,4,1,3).setValues([['Done',JSON.stringify(result),new Date().toISOString()]]);return result;}
  catch(e){log.getRange(row,4).setValue('Needs review');throw new Error(e.message+' Check records before repeating this save.');}
 }finally{lock.releaseLock();}
}
function doGet(e){const u=identity_(),params=(e&&e.parameter)||{};let html;
 if(params.view==='field'&&params.job){fieldAccess_(String(params.job));html=fieldHtml_().replace('__CLOUD_JOB_JSON__',JSON.stringify(String(params.job)).replace(/</g,'\\u003c'));}
 else if(u.role==='field'||['field','field-jobs'].includes(params.view))html=FIELD_PORTAL_HTML_;
 else{user_();html=PORTAL_HTML_;}
 return HtmlService.createHtmlOutput(html).setTitle(u.role==='field'?'SafeScan Field Reports':'SafeScan Operations').addMetaTag('viewport','width=device-width, initial-scale=1');}
function getOperations(){
 const email=user_();const names=['Clients','Jobs','Items','Rates','Payments','Expenses'];const data={email,url:ScriptApp.getService().getUrl(),sheetUrl:db_().getUrl(),folderUrl:folder_().getUrl()};
 for(const name of names)data[name]=rows_(name,7,name==='Rates'?12:26,name==='Rates'?100:1000).filter(r=>r.v.slice(0,name==='Expenses'?11:name==='Payments'?7:4).some(v=>v!==''));
 for(const name of ['811 Inbox','Locate Visits','Quarterly Billing','Quarterly Draft Lines','District Billing','App Jobs'])data[name]=rows_(name,2,name==='App Jobs'?6:15).filter(r=>r.v[0]!=='' );
 data.role=identity_().role;for(const name of ['App Users','App Assignments','App Reports'])data[name]=rows_(name,2,SCHEMAS_[name].length).filter(r=>r.v[0]);
 return data;
}
function clientCreate_(p){
 const name=required_(p.name,'Customer name'), clients=rows_('Clients',7,8,200);
 if(clients.some(r=>String(r.v[1]).toLowerCase()===name.toLowerCase()))throw new Error('That customer already exists. Select the existing customer.');
 const max=Math.max(0,...clients.map(r=>Number(String(r.v[0]).replace(/^CLI-/,''))||0));const id='CLI-'+String(max+1).padStart(3,'0');
 const row=free_('Clients',[0,1],7,206);sheet_('Clients').getRange(row,1,1,8).setValues([[id,name,text_(p.contact),text_(p.email),text_(p.phone),text_(p.street),text_(p.city),text_(p.notes)]]);return{id,name};
}
function createCustomer(key,p){return op_(key,'createCustomer',()=>clientCreate_(p));}
function createJob(key,p){return op_(key,'createJob',()=>{
 if(!Array.isArray(p.lines)||p.lines.length<1||p.lines.length>10)throw new Error('Add between 1 and 10 service lines.');
 const assignee=String(p.assignee||'').trim().toLowerCase();if(assignee&&!rows_('App Users',2,4).some(r=>r.v[0]===assignee&&r.v[3]==='Yes'))throw new Error('Choose an enabled employee.');
 const title=required_(p.title,'Job name'),quoteDate=date_(p.date),rates=rows_('Rates',7,12,100);
 // Validate everything before writing customer, job or item rows.
 const lines=p.lines.map(l=>{const rate=rates.find(r=>r.v[0]===l.service);if(!rate)throw new Error('Select an existing service.');if(rate.v[10]==='CUSTOM'&&!String(l.description||'').trim())throw new Error('Add a description for the custom service.');const quantity=num_(l.qty,'quantity',.01);const price=num_(l.rate,'rate');return{service:l.service,description:text_(l.description||rate.v[9]||l.service),qty:quantity,rate:price,minimum:l.minimum===''||l.minimum==null?'':num_(l.minimum,'minimum override')};});
 let client=p.newCustomer?null:record_('Clients',p.clientId,7,8);const row=free_('Jobs',[0,1,2],7,206);const blanks=rows_('Items',7,18,1000).filter(r=>r.v[0]===''&&r.v[2]===''&&r.v[3]==='');if(blanks.length<lines.length)throw new Error('Items template is full.');
 if(p.newCustomer){const c=clientCreate_(p.newCustomer);client=record_('Clients',c.id,7,8);}
 const id='SS-'+Utilities.formatDate(new Date(),'America/New_York','yyyyMMdd')+'-'+key.slice(-8).toUpperCase();
 if(rows_('Jobs').some(r=>r.v[0]===id))throw new Error('Job number already exists.');
 write_('Jobs',row,{0:id,1:client.v[1],2:title,3:text_(p.type||rates.find(r=>r.v[0]===lines[0].service).v[6]||'Utility locating (EM + GPR)'),4:quoteDate,5:'Draft',9:'Draft',10:text_(p.scope),11:text_(p.notes),12:'SS-Q-'+id,25:text_(p.address)});
 lines.forEach((l,i)=>write_('Items',blanks[i].row,{0:id,1:i+1,2:l.service,3:l.description,4:l.qty,5:l.rate,14:l.minimum}));
 meta_(id,{1:'Scheduled'});if(assignee)sheet_('App Assignments').getRange(sheet_('App Assignments').getLastRow()+1,1,1,3).setValues([[id,assignee,new Date().toISOString()]]);return{id};
});}
function meta_(jobId,changes){const sh=sheet_('App Jobs');let r=rows_('App Jobs',2,6).find(r=>r.v[0]===jobId);if(!r){const n=sh.getLastRow()+1;sh.getRange(n,1,1,6).setValues([[jobId,'Scheduled','',0,new Date().toISOString(),'']]);r={row:n,v:[jobId,'Scheduled','',0,'','']};}write_('App Jobs',r.row,Object.assign({},changes,{4:new Date().toISOString()}));return record_('App Jobs',jobId,2,6);}
function updateJob(key,p){return op_(key,'updateJob',()=>{const job=record_('Jobs',p.jobId);if(p.action==='approve')write_('Jobs',job.row,{5:'Approved'});else if(p.action==='complete'){const d=date_(p.date);write_('Jobs',job.row,{6:d});meta_(p.jobId,{1:'Completed'});}else if(p.action==='issue'){
 if(!job.v[6])throw new Error('Record the completed service date before issuing.');if(!Number.isFinite(Number(job.v[14]))||Number(job.v[14])<=0||job.v[22])throw new Error('Resolve job pricing/input checks before issuing an invoice.');if(job.v[7])throw new Error('This invoice is already issued.');
 const links=rows_('App District Links',2,4).filter(r=>r.v[0]===p.jobId);
 links.forEach(link=>{const visit=record_('Locate Visits',link.v[1],2,15);if(visit.v[13]!=='Ready'||visit.v[10])throw new Error('District visit eligibility changed. Review before issuing.');});
 const when=date_(p.date),due=date_(p.due);if(due<when)throw new Error('Payment due date cannot precede the invoice date.');
 const invoiceRef=job.v[13]||'SS-I-'+p.jobId;
 write_('Jobs',job.row,{7:when,8:due,9:'Issued',13:invoiceRef});
 links.forEach(link=>{const visit=record_('Locate Visits',link.v[1],2,15);write_('Locate Visits',visit.row,{10:invoiceRef});});
 }else throw new Error('Unknown job action.');return{id:p.jobId};});}
function completeVisit(key,p){return op_(key,'completeVisit',()=>{
 const r=record_('Locate Visits',p.visitId,2,15);if(r.v[10])throw new Error('This visit already has an invoice reference.');
 if(r.v[12]==='Completed')throw new Error('This visit is already completed; refresh to review it.');
 const ticket=record_('811 Inbox',r.v[1],2,15);if(ticket.v[7]!=='Locate'||ticket.v[8]!=='Pending')throw new Error('Review the ticket type/status before completing.');
 if(!['Black Creek','Crane Creek'].includes(ticket.v[3]))throw new Error('Assign this ticket to a project in 811 Inbox first.');
 if(!['Yes','No'].includes(p.billable))throw new Error('Choose whether this visit is billable.');
 write_('Locate Visits',r.row,{2:ticket.v[3],3:date_(p.date),4:required_(p.technician,'Technician'),6:p.billable,7:num_(p.rate,'rate'),12:'Completed',14:text_(p.notes)});return{id:p.visitId};
});}
function addReturnVisit(key,p){return op_(key,'addReturnVisit',()=>{
 const old=record_('Locate Visits',p.visitId,2,15);if(old.v[12]!=='Completed')throw new Error('Complete the current visit before adding a return.');
 const row=free_('Locate Visits',[0],2,1000),id='V-'+key;const sh=sheet_('Locate Visits');
 for(const col of [9,10,14])sh.getRange(2,col).copyTo(sh.getRange(row,col),SpreadsheetApp.CopyPasteType.PASTE_FORMULA,false);
 write_('Locate Visits',row,{0:id,1:old.v[1],2:old.v[2],5:'Return',6:'Needs review',7:old.v[7],12:'Pending',14:'Return visit created; actual work must be confirmed.'});return{id};
});}
function recordPayment(key,p){return op_(key,'recordPayment',()=>{const job=record_('Jobs',p.jobId);if(!job.v[7])throw new Error('Issue the invoice before recording a payment.');const row=free_('Payments',[0,1,3],7,1006);write_('Payments',row,{0:date_(p.date),1:p.jobId,2:'Customer payment',3:num_(p.amount,'payment',.01),4:text_(p.method),5:text_(p.reference),6:text_(p.notes)});return{id:p.jobId};});}
function decodeFile_(p,limit=8*1024*1024){
 if(!['image/jpeg','image/png','application/pdf'].includes(p.mime))throw new Error('Use a JPG, PNG or PDF file.');
 if(typeof p.base64!=='string'||!/^[A-Za-z0-9+/]*={0,2}$/.test(p.base64)||p.base64.length>Math.ceil(limit*4/3)+4)throw new Error('File is invalid or too large.');
 const bytes=Utilities.base64Decode(p.base64);if(!bytes.length||bytes.length>limit)throw new Error('File is empty or too large.');
 const sig=bytes.slice(0,4).map(x=>(x+256)%256);const valid=p.mime==='application/pdf'?sig.join(',')==='37,80,68,70':p.mime==='image/png'?sig.join(',')==='137,80,78,71':sig[0]===255&&sig[1]===216;
 if(!valid)throw new Error('The file does not match its selected format.');
 return Utilities.newBlob(bytes,p.mime,String(p.name||'upload').replace(/[^a-zA-Z0-9_. -]/g,'_').slice(0,120));
}
function saveReceipt(key,p){return op_(key,'saveReceipt',()=>{
 const vendor=required_(p.vendor,'Vendor'),date=date_(p.date),amount=num_(p.amount,'amount',.01);if(p.jobId)record_('Jobs',p.jobId);
 const row=free_('Expenses',[0,1,3,6],7,1006);const blob=decodeFile_(p.file);const f=folder_().createFile(blob.setName('Receipt-'+key+'-'+blob.getName()));
 write_('Expenses',row,{0:date,1:vendor,2:text_(p.category),3:text_(p.description),4:p.jobId||'',6:amount,7:p.paid?date:'',8:text_(p.method),9:f.getUrl(),10:text_(p.notes)});return{url:f.getUrl()};
});}
function getFieldContext(jobId){fieldAccess_(jobId);const job=fieldJob_(jobId),meta=rows_('App Jobs',2,6).find(r=>r.v[0]===jobId);let snapshot=null;if(meta&&meta.v[2]){const file=DriveApp.getFileById(meta.v[2]);snapshot=JSON.parse(file.getBlob().getDataAsString());}return{job:fieldJobData_(job),snapshot,version:meta?Number(meta.v[3]):0,url:ScriptApp.getService().getUrl(),email:identity_().email};}
function saveFieldReport(key,p){return op_(key,'saveFieldReport',()=>{
 fieldAccess_(p.jobId);if(!p.snapshot||p.snapshot.project?.projectNumber!==p.jobId)throw new Error('Report job number does not match the linked job.');
 const json=JSON.stringify(p.snapshot);if(json.length>20*1024*1024)throw new Error('Report exceeds 20 MB. Reduce photo sizes before saving.');
 const old=rows_('App Jobs',2,6).find(r=>r.v[0]===p.jobId),version=old?Number(old.v[3]):0;if(Number(p.version)!==version)throw new Error('Someone saved a newer report. Back up your local report, then reload the cloud copy before saving.');
 let file;if(old&&old.v[2]){file=DriveApp.getFileById(old.v[2]);file.setContent(json);}else file=folder_().createFile(p.jobId+'.thproject.json',json,'application/json');
 meta_(p.jobId,{2:file.getId(),3:version+1,1:'In progress'});return{version:version+1,url:file.getUrl()};
},p.jobId);}
function saveReportPdf(key,p){return op_(key,'saveReportPdf',()=>{const u=fieldAccess_(p.jobId);if(p.file.mime!=='application/pdf')throw new Error('PDF expected.');const meta=rows_('App Jobs',2,6).find(r=>r.v[0]===p.jobId);if(!meta||Number(p.version)!==Number(meta.v[3]))throw new Error('Save the latest report data before submitting its PDF.');const f=folder_().createFile(decodeFile_(p.file,20*1024*1024));sheet_('App Reports').getRange(sheet_('App Reports').getLastRow()+1,1,1,9).setValues([[key,p.jobId,Number(p.version),text_(p.reportType||'Report'),text_(p.holeId||''),text_(p.file.name),f.getId(),u.email,new Date().toISOString()]]);meta_(p.jobId,{5:f.getId(),1:'Submitted for review'});if(p.jobId.startsWith('VISIT:')){const visit=record_('Locate Visits',p.jobId.slice(6),2,15);write_('Locate Visits',visit.row,{11:f.getUrl()});}return{submitted:true};},p.jobId);}
function makeDocument(key,p){return op_(key,'makeDocument',()=>{
 const job=record_('Jobs',p.jobId),client=rows_('Clients',7,8,200).find(r=>r.v[1]===job.v[1]);if(!client)throw new Error('Customer missing.');
 const invoice=p.kind==='invoice';if(!invoice&&p.kind!=='quote')throw new Error('Choose quote or invoice.');
 const lines=rows_('Items',7,18,1000).filter(r=>r.v[0]===p.jobId).sort((a,b)=>Number(a.v[1])-Number(b.v[1]));
 if(!lines.length||lines.some(r=>r.v[9]||!Number.isFinite(Number(r.v[17]))))throw new Error('Resolve the Items pricing checks before exporting.');
 if(job.v[22])throw new Error('Resolve job input checks: '+job.v[22]);
 const draft=invoice&&!job.v[7];const ref=invoice?(job.v[13]||'SS-I-'+p.jobId):job.v[12];const title=(invoice?'Invoice':'Quote')+(draft?' DRAFT':'')+' '+ref;
 const doc=DocumentApp.create(title),body=doc.getBody();body.setMarginTop(36).setMarginBottom(36).setMarginLeft(45).setMarginRight(45);
 body.setAttributes({[DocumentApp.Attribute.FONT_FAMILY]:'Arial',[DocumentApp.Attribute.FONT_SIZE]:10,[DocumentApp.Attribute.FOREGROUND_COLOR]:'#222c38'});
 if(typeof BRAND_LOGO_BASE64_!=='undefined'){const logo=body.appendImage(Utilities.newBlob(Utilities.base64Decode(BRAND_LOGO_BASE64_),'image/png','SafeScan.png'));const ratio=logo.getHeight()/logo.getWidth();logo.setWidth(125).setHeight(Math.round(125*ratio));}
 const heading=body.appendParagraph(invoice?'INVOICE':'QUOTE');heading.setSpacingBefore(10).setSpacingAfter(3);heading.editAsText().setBold(true).setFontSize(22).setForegroundColor('#222c38');
 const refLine=body.appendParagraph((draft?'DRAFT  •  ':'')+ref);refLine.setSpacingAfter(12);refLine.editAsText().setBold(true).setFontSize(11).setForegroundColor(draft?'#a65500':'#66717c');
 const setup=rows_('Setup',6,2,16).map(r=>r.v);
 // Do not include the owner's street address by default; contact details remain useful.
 const business=setup.slice(0,5).map(r=>String(r[1]||'')).filter(v=>v&&!/bondarenko/i.test(v));
 const bill=[client.v[1],client.v[2]!==client.v[1]?client.v[2]:'',client.v[5],client.v[6],client.v[3],client.v[4]].filter(Boolean);
 const info=body.appendTable([['FROM','BILL TO'],[business.join('\n'),bill.join('\n')]]);info.setBorderWidth(0);
 for(let i=0;i<2;i++){const h=info.getCell(0,i);h.setBackgroundColor('#f0f3f5');h.editAsText().setBold(true).setFontSize(9).setForegroundColor('#66717c');}
 body.appendParagraph('');
 const details=[['PROJECT',String(job.v[2]||'')],['JOB',String(p.jobId)],['DATE',String(invoice?(job.v[7]||Utilities.formatDate(new Date(),'America/New_York','yyyy-MM-dd')):job.v[4]||'')]];
 if(job.v[25])details.push(['SITE',String(job.v[25])]);if(invoice&&job.v[8])details.push(['PAYMENT DUE',String(job.v[8])]);
 const detailTable=body.appendTable(details);detailTable.setBorderWidth(0);for(let i=0;i<details.length;i++)detailTable.getCell(i,0).editAsText().setBold(true).setForegroundColor('#66717c');
 if(job.v[10])body.appendParagraph(String(job.v[10])).setSpacingBefore(8).setSpacingAfter(8);
 const table=[['DESCRIPTION','QTY','RATE','AMOUNT']];let total=0;
 lines.forEach(r=>{const amount=Number(r.v[17]);total+=amount;table.push([String(r.v[7]),String(r.v[12]),'$'+Number(r.v[6]).toFixed(2),'$'+amount.toFixed(2)]);});
 const items=body.appendTable(table);items.setBorderColor('#d0d7de').setBorderWidth(.5);for(let i=0;i<4;i++){items.getCell(0,i).setBackgroundColor('#222c38');items.getCell(0,i).editAsText().setBold(true).setForegroundColor('#ffffff').setFontSize(9);}
 const fmt=n=>'$'+Number(n||0).toFixed(2);const totals=invoice?[['TOTAL',fmt(total)],['PAYMENTS',fmt(job.v[15])],['BALANCE DUE',fmt(total-Number(job.v[15]||0))]]:[['TOTAL',fmt(total)]];
 body.appendParagraph('');const summary=body.appendTable(totals);summary.setBorderWidth(0);const last=summary.getRow(totals.length-1);for(let i=0;i<2;i++){last.getCell(i).setBackgroundColor('#fff2dc');last.getCell(i).editAsText().setBold(true).setFontSize(12);}
 if(invoice){body.appendParagraph(setup.find(r=>r[0]==='Invoice note')?.[1]||'Thank you for choosing SafeScan.').setSpacingBefore(16);if(draft)body.appendParagraph('DRAFT — not recorded as issued.').editAsText().setForegroundColor('#a65500').setBold(true);}
 else{const rates=sheet_('Rates');body.appendParagraph(String(rates.getRange('O9').getDisplayValue()||''));body.appendParagraph('Approval: _____________________   Date: ______________');}
 doc.saveAndClose();DriveApp.getFileById(doc.getId()).moveTo(folder_());const pdf=folder_().createFile(DriveApp.getFileById(doc.getId()).getAs('application/pdf').setName(title+'.pdf'));return{url:pdf.getUrl(),documentUrl:doc.getUrl(),draft};
});}

function createDistrictInvoiceJobs(key,p){return op_(key,'createDistrictInvoiceJobs',()=>{
 const ref=required_(p.draftRef,'Draft reference');
 const drafts=rows_('Quarterly Draft Lines',2,12).filter(r=>r.v[0]===ref&&r.v[9]==='Draft');
 if(!drafts.length)throw new Error('No unconverted draft lines for this reference. Refresh and check existing jobs.');
 const visits=rows_('Locate Visits',2,15),items=rows_('Items',7,18,1000),links=rows_('App District Links',2,4);
 const project=drafts[0].v[3];if(!['Black Creek','Crane Creek'].includes(project)||drafts.some(r=>r.v[3]!==project))throw new Error('Draft project mismatch.');
 const seen=new Set();
 drafts.forEach(line=>{
  const id=line.v[1];if(seen.has(id))throw new Error('Duplicate visit in draft.');seen.add(id);
  const matches=visits.filter(r=>r.v[0]===id);if(matches.length!==1)throw new Error('Visit missing or duplicated.');const visit=matches[0];
  if(visit.v[13]!=='Ready'||visit.v[10]||visit.v[2]!==project||visit.v[1]!==line.v[2]||Number(visit.v[7])!==Number(line.v[7])||Number(line.v[6])!==1||Number(line.v[8])!==Number(line.v[7]))throw new Error('Draft changed or visit is no longer ready: '+id);
  if(links.some(l=>l.v[1]===id))throw new Error('This visit already has an invoice draft job.');
  const number=String(line.v[2]).split('-')[0];
  if(items.some(r=>r.v[0]&&new RegExp('(^|[^0-9])'+number+'([^0-9]|$)').test(String(r.v[3])+' '+String(r.v[7]))))throw new Error('This ticket is already represented in Items. Reconcile the existing charge before drafting: '+number);
 });
 const client=record_('Clients','CLI-003',7,8);const custom=rows_('Rates',7,12,100).find(r=>r.v[10]==='CUSTOM');if(!custom)throw new Error('Custom service rate definition is missing.');
 const jobSlots=rows_('Jobs',7,26,200).filter(r=>r.v[0]===''&&r.v[1]===''&&r.v[2]==='');
 const itemSlots=items.filter(r=>r.v[0]===''&&r.v[2]===''&&r.v[3]==='');const batches=Math.ceil(drafts.length/10);
 if(jobSlots.length<batches||itemSlots.length<drafts.length)throw new Error('Extend the Jobs/Items templates before drafting this quarter.');
 let itemIndex=0;const ids=[];
 for(let batch=0;batch<batches;batch++){
  const group=drafts.slice(batch*10,batch*10+10),id='DIST-'+ref.replace(/^SS-DRAFT-/,'')+'-'+String(batch+1).padStart(2,'0');
  if(rows_('Jobs').some(r=>r.v[0]===id))throw new Error('This district invoice batch already exists.');
  const serviceDate=group.map(r=>r.v[5]).sort().slice(-1)[0];
  write_('Jobs',jobSlots[batch].row,{0:id,1:client.v[1],2:project+' '+ref+(batches>1?' batch '+(batch+1):''),3:'Utility locating (EM + GPR)',4:date_(serviceDate),5:'Approved',6:date_(serviceDate),9:'Draft',10:'Completed district locate visits. Contract '+group[0].v[4]+'.',11:'Prepared from '+ref+'. Review before issuing.',12:'SS-Q-'+id});
  group.forEach((line,index)=>{
   write_('Items',itemSlots[itemIndex++].row,{0:id,1:index+1,2:custom.v[0],3:'Locate '+line.v[2]+' / visit '+line.v[1]+' / '+line.v[5],4:1,5:Number(line.v[7]),14:1});
   const sh=sheet_('App District Links');sh.getRange(sh.getLastRow()+1,1,1,4).setValues([[id,line.v[1],line.v[2],ref]]);
   write_('Quarterly Draft Lines',line.row,{9:'Job draft',10:id});
  });meta_(id,{1:'Completed'});ids.push(id);
 }
 return{ids};
});}

function fieldJob_(id){
 if(!String(id).startsWith('VISIT:'))return record_('Jobs',id);
 const visit=record_('Locate Visits',String(id).slice(6),2,15),ticket=record_('811 Inbox',visit.v[1],2,15),client=record_('Clients','CLI-003',7,8);
 const v=Array(26).fill('');v[0]=String(id);v[1]=client.v[1];v[2]=visit.v[2]+' ticket '+visit.v[1];v[6]=visit.v[3];v[10]='Utility locate visit '+visit.v[0]+'. '+ticket.v[9];v[25]=ticket.v[9];return{v};
}
