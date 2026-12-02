"""Package the existing field app and Operations portal into one deployable Code.gs."""
from pathlib import Path
import re,json,base64
from PIL import Image
root=Path(__file__).resolve().parent.parent
out=root/'operations'
logo=Image.open(root/'assets/safescan-logo.png').convert('RGBA');logo=logo.crop(logo.getbbox());logo.thumbnail((600,410),Image.Resampling.LANCZOS)
logo.quantize(colors=128).save(out/'brand-logo.png',optimize=True)
logo64=base64.b64encode((out/'brand-logo.png').read_bytes()).decode()
logo_url='data:image/png;base64,'+logo64
portal=(out/'src/Portal.html').read_text().replace('__LOGO__',logo_url)
field=(root/'index.html').read_text()
field=re.sub(r'\s*<link rel="(?:manifest|icon|apple-touch-icon)"[^>]*>','',field)
field=field.replace('<head>','<head><base target="_top">')
def css(m):return '<style>\n'+(root/m.group(1).split('?')[0]).read_text()+'\n</style>'
field=re.sub(r'<link rel="stylesheet" href="([^"]+)">',css,field)
def js(m):
 name=m.group(1).split('?')[0]
 if name.startswith('https:'):return m.group(0)
 content=(root/name).read_text()
 if name=='app.js':
  content=content[:content.index('\nif ("serviceWorker" in navigator)')]
  content=content.replace('\ninitializeApp();','\nconst safeScanFieldReady = initializeApp();')
 if name=='pdf-map-snapshot.js':
  content=content.replace('      preparedPdfFile = new File([blob], filename, { type: "application/pdf" });','      let cloudWarning = "";\n      if (window.safeScanCloudPdfReady) {\n        try { await window.safeScanCloudPdfReady(blob, filename); }\n        catch (error) { cloudWarning = " PDF ready locally; cloud save failed: " + error.message; }\n      }\n      preparedPdfFile = new File([blob], filename, { type: "application/pdf" });')
  content=content.replace('      actions.hidden = false;','      if (cloudWarning) status.textContent += cloudWarning;\n      actions.hidden = false;')
 content=content.replace('assets/safescan-logo.png',logo_url)
 return '<script>\n'+content.replace('</script','<\\/script')+'\n</script>'
field=re.sub(r'<script src="([^"]+)"></script>',js,field)
field=field.replace('</body>','<script>\n'+(out/'src/FieldBridge.js').read_text().replace('</script','<\\/script')+'\n</script></body>')
# One file to paste into a container-bound Apps Script project. The bundle contains code/branding only.
server=(out/'src/Server.js').read_text()
compiled=server+'\nconst BRAND_LOGO_BASE64_ = '+json.dumps(logo64)+';\nconst PORTAL_HTML_ = '+json.dumps(portal)+';\nconst FIELD_HTML_ = '+json.dumps(field)+';\n'
(out/'Code.gs').write_text(compiled)
(out/'appsscript.json').write_text(json.dumps({'timeZone':'America/New_York','runtimeVersion':'V8','exceptionLogging':'STACKDRIVER','webapp':{'executeAs':'USER_ACCESSING','access':'MYSELF'}},indent=2)+'\n')
print('Built Code.gs:',len(compiled),'bytes; field app and portal bundled.')
