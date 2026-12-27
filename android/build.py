"""Build the Raven Android app with the Android SDK. Standard library only."""
import argparse
import os
from pathlib import Path
import subprocess
import zipfile

here = Path(__file__).resolve().parent
app = here / 'app'
root = here.parent

def sync_web():
    page = (root/'index.html').read_text(encoding='utf8')
    # the APK ships the same page, but the WebView is locked to the packaged data:
    # no sockets at all, so the CSP mirrors that promise
    page = page.replace("connect-src 'self' https: wss: blob:", "connect-src 'none'")
    page = page.replace('</head>', '<style>.rv-lobby .rv-full{display:none!important}</style></head>')
    (app/'assets'/'index.html').write_bytes(page.encode('utf8'))
    return

def run(*cmd):
    subprocess.run([str(a) for a in cmd],check=True,cwd=here)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--sync-web',action='store_true',help='Copy the rebuilt game from the parent folder')
    parser.add_argument('--sync-only',action='store_true',help='Update game files without building an APK')
    parser.add_argument('--sdk',default=os.getenv('ANDROID_HOME') or os.getenv('ANDROID_SDK_ROOT'))
    parser.add_argument('--tools',help='Custom Android build-tools directory')
    parser.add_argument('--ecj',help='Optional Eclipse compiler jar instead of javac')
    parser.add_argument('--keystore',help='Optional local signing keystore. Prompts for its password')
    parser.add_argument('--alias',default='skyline')
    a=parser.parse_args()
    if a.sync_web or a.sync_only:
        sync_web()
    if a.sync_only:
        return
    if not a.sdk:
        parser.error('Pass --sdk PATH or set ANDROID_HOME')
    sdk=Path(a.sdk).resolve()
    jar=sdk/'platforms/android-35/android.jar'
    if not jar.exists(): jar=sdk/'android-35/android.jar'
    tools=Path(a.tools).resolve() if a.tools else sdk/'build-tools/35.0.0'
    if not jar.is_file() or not tools.is_dir():
        parser.error('Install Android SDK Platform 35 and Build Tools 35.0.0 or specify their locations')
    def tool(name):
        suffix=('.bat' if name in ('d8','apksigner') else '.exe') if os.name=='nt' else ''
        return tools/(name+suffix)
    out=here/'build'
    out.mkdir(exist_ok=True)
    import tempfile
    with tempfile.TemporaryDirectory(dir=out) as tmpdir:
        tmp=Path(tmpdir)
        cls=tmp/'classes'
        dex=tmp/'dex'
        cls.mkdir()
        dex.mkdir()
        src=sorted((app/'java').rglob('*.java'))
        run(tool('aapt2'),'compile','--dir',app/'res','-o',tmp/'res.zip')
        run(tool('aapt2'),'link','-I',jar,'-o',tmp/'base.apk','--manifest',app/'AndroidManifest.xml','-A',app/'assets',tmp/'res.zip')
        compiler=['java','-jar',Path(a.ecj).resolve(),'-1.8'] if a.ecj else ['javac','-source','8','-target','8']
        run(*compiler,'-proc:none','-encoding','UTF-8','-bootclasspath',jar,'-d',cls,*src)
        run(tool('d8'),'--release','--min-api','24','--lib',jar,'--output',dex,*sorted(cls.rglob('*.class')))
        with zipfile.ZipFile(tmp/'base.apk','a',compression=zipfile.ZIP_DEFLATED) as z:
            z.write(dex/'classes.dex','classes.dex')
        unsigned=out/'Raven-Prism-unsigned.apk'
        run(tool('zipalign'),'-f','-p','4',tmp/'base.apk',unsigned)
        run(tool('zipalign'),'-c','-p','4',unsigned)
        if not a.keystore:
            print('Unsigned build (sign before installing):', unsigned)
            return
        signed=out/'Raven-Prism.apk'
        run(tool('apksigner'),'sign','--ks',Path(a.keystore).resolve(),'--ks-key-alias',a.alias,'--v4-signing-enabled','false','--out',signed,unsigned)
        run(tool('apksigner'),'verify','--verbose',signed)
        print('Verified:',signed)

if __name__=='__main__':
    main()
