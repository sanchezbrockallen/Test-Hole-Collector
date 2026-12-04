/* Runs after the existing reporting app has initialized. */
const cloudJobId=__CLOUD_JOB_JSON__;
let cloudVersion=0,cloudLoaded=false,cloudSaving=false;
const cloudCall=(name,...args)=>new Promise((resolve,reject)=>google.script.run.withSuccessHandler(resolve).withFailureHandler(e=>reject(new Error(e.message||String(e))))[name](...args));
const cloudKey=()=>crypto.randomUUID();
const cloudStatus=document.createElement('p');cloudStatus.setAttribute('role','status');cloudStatus.textContent='Loading this job from Drive…';
const cloudBar=document.createElement('section');cloudBar.style.cssText='position:sticky;top:0;z-index:100;background:#fff5e4;border-bottom:2px solid #e88a00;padding:12px 18px;display:flex;gap:12px;align-items:center;flex-wrap:wrap';
const saveCloud=document.createElement('button');saveCloud.textContent='Save field draft';saveCloud.disabled=true;
const backCloud=document.createElement('a');backCloud.textContent='Projects';backCloud.target='_top';cloudBar.append(backCloud,saveCloud,cloudStatus);document.body.prepend(cloudBar);
const overlay=document.createElement('div');overlay.style.cssText='position:fixed;inset:90px 0 0;background:#ffffffee;z-index:99;display:grid;place-items:center;padding:30px';overlay.textContent='Loading the linked job…';document.body.appendChild(overlay);
async function persistCloud(){if(!cloudLoaded)throw new Error('Wait for the linked job to load.');if(cloudSaving)throw new Error('A report save is already running.');cloudSaving=true;saveCloud.disabled=true;cloudStatus.textContent='Saving report and photos to Drive…';try{const result=await cloudCall('saveFieldReport',cloudKey(),{jobId:cloudJobId,version:cloudVersion,snapshot:JSON.parse(JSON.stringify(state))});cloudVersion=result.version;cloudStatus.textContent='Saved to Drive. Version '+cloudVersion+'.';return result;}catch(e){cloudStatus.textContent=e.message;throw e;}finally{cloudSaving=false;saveCloud.disabled=false;}}
saveCloud.addEventListener('click',()=>persistCloud().catch(()=>{}));
window.safeScanCloudPdfReady=async(blob,filename)=>{
 await persistCloud();cloudStatus.textContent='Saving PDF to Drive…';
 const base64=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=()=>reject(new Error('Could not read PDF.'));reader.readAsDataURL(blob);});
 const result=await cloudCall('saveReportPdf',cloudKey(),{jobId:cloudJobId,version:cloudVersion,reportType:activeReportPage==='project-report'?'Project report':'Test hole',holeId:activeReportPage==='project-report'?'':state.selectedId,file:{name:filename,mime:'application/pdf',base64}});cloudStatus.textContent='Submitted to the office for review. Your PDF is attached to this job.';return result;
};
safeScanFieldReady.then(async()=>{
 try{
 const context=await cloudCall('getFieldContext',cloudJobId);cloudVersion=context.version;backCloud.href=context.url+'?view=field-jobs';
 const operationsLink=document.getElementById('operationsJobsLink');if(operationsLink)operationsLink.remove();
 // Separate browser drafts by cloud job so a previous job can never leak into this report.
 activeProjectId='cloud-'+context.email+'-'+cloudJobId;projectRecords=[{id:activeProjectId,name:context.job[2],updatedAt:new Date().toISOString()}];
 const local=await readProjectData(activeProjectId).catch(()=>null);
 if(context.snapshot)applyProjectData(context.snapshot);
 else{applyProjectData(blankProjectState());Object.assign(state.project,{projectNumber:cloudJobId,projectFileName:cloudJobId,projectName:context.job[2],client:context.job[1],location:context.job[25]||'',projectNotes:context.job[10]||''});}
 // A cloud reload always uses the current saved cloud copy. Local drafts remain available as backup only.
 await saveActiveProjectNow();render();setReportPage(cloudJobId.startsWith('VISIT:')||!String(context.job[3]).toLowerCase().includes('test hole')?'project-report':'test-holes');
 for(const id of ['projectSelect','newProjectBtn','deleteProjectBtn','jsonInput']){const el=document.getElementById(id);if(el)el.disabled=true;}
 const projectNumber=document.getElementById('projectNumber');projectNumber.readOnly=true;
 const submit=document.createElement('button');submit.textContent='Submit to office';submit.addEventListener('click',()=>document.getElementById('sharePdfBtn').click());cloudBar.append(submit);
 cloudLoaded=true;saveCloud.disabled=false;overlay.remove();cloudStatus.textContent=context.snapshot?'Loaded cloud report. Tap Save field draft while working, then Submit to office when finished.':'New report linked to this job. Tap Save field draft while working, then Submit to office when finished.';
 if(local){const recover=document.createElement('button');recover.textContent='Recover device draft';recover.addEventListener('click',()=>{if(confirm('Replace this screen with the last device draft? The cloud report changes only after you save.')){applyProjectData(local);state.project.projectNumber=cloudJobId;render();cloudStatus.textContent='Recovered device draft. Review before saving to Drive.';}});cloudBar.append(recover);}
 }catch(e){overlay.textContent='Could not load linked job: '+e.message;cloudStatus.textContent=e.message;}
});
