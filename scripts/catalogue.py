"""Optional offline re-bake of the inventory. Requires Python Playwright, Chromium and esbuild from npm ci."""
import os,subprocess,base64,tempfile,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
base=Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as temp, sync_playwright() as pw:
 out=Path(temp)/"studio.js"
 subprocess.run([str(base/'node_modules/.bin'/('esbuild.cmd' if os.name=='nt' else 'esbuild')),'scripts/catalogue.ts','--bundle','--global-name=Studio','--outfile='+str(out)],cwd=base,check=True)
 browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 page=browser.new_page(offline=True)
 error=[]
 def fail(msg):
  print(str(msg)[:1800],flush=True);error.append(msg)
 page.on('pageerror',fail)
 page.on('console',lambda m:fail(m.text) if m.type=='error' else None)
 page.add_script_tag(path=str(out))
 outfits='--outfits' in sys.argv
 names=page.evaluate("Studio.outfits" if outfits else "Studio.rifles")
 folder=(Path(sys.argv[-1]).resolve() if outfits else base/'assets/studio')
 folder.mkdir(exist_ok=True,parents=True)
 for name in names:
  data=page.evaluate("arg=>Studio.pose(...arg)",[name,outfits])
  if error:raise RuntimeError('Unexpected rendering error')
  (folder/(name+'.webp')).write_bytes(base64.b64decode(data.split(',')[1]))
 print("Rendered",len(names),flush=True)
 browser.close()
