const fs=require('node:fs'),vm=require('node:vm'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const context=vm.createContext({});vm.runInContext(fs.readFileSync('operations/Code.gs','utf8'),context);
const packed=vm.runInContext('FIELD_GZIP64_',context);const html=zlib.gunzipSync(Buffer.from(packed,'base64')).toString();
assert.ok(html.includes('window.safeScanCloudJobId=__CLOUD_JOB_JSON__'));
let n=0;for(const m of html.matchAll(/atob\("([A-Za-z0-9+/=]+)"\)/g)){new vm.Script(Buffer.from(m[1],'base64').toString());n++;}
assert.equal(n,9);const bridge=[...html.matchAll(/atob\("([A-Za-z0-9+/=]+)"\)/g)].map(m=>Buffer.from(m[1],'base64').toString()).at(-1);assert.match(bridge,/const cloudJobId=window.safeScanCloudJobId/);
assert.ok(html.indexOf('window.safeScanCloudJobId=')<html.indexOf('document.createElement("script")'));
console.log('Passed: exact report source transport, 9 complete scripts, valid syntax and job identity order.');
