"""Offline release checks for the Caspian XL 5.2 source and, optionally, an APK."""
from pathlib import Path
import re, sys, zipfile
import xml.etree.ElementTree as ET

root=Path(__file__).resolve().parents[1]
def check(ok,what):
    if not ok:
        raise SystemExit("FAILED: "+what)
    print("OK",what)

manifest=ET.parse(root/"android/app/AndroidManifest.xml").getroot()
check(not [n for n in manifest if n.tag.startswith("uses-permission")],"no app permissions requested")
wrapper=next((root/"android/app/java").rglob("GameActivity.java")).read_text(encoding="utf8")
check("setBlockNetworkLoads(true)" in wrapper and "loadDataWithBaseURL(" in wrapper and ".loadUrl(" not in wrapper,"WebView uses packaged data and blocks network loads")
page=(root/"index.html").read_bytes()
android_path=root/"android/app/assets/index.html"
# the Android page is generated from index.html, so a source checkout may not have
# it yet: only compare when it is there
android=android_path.read_bytes() if android_path.exists() else None
patch=b'<style>.rv-lobby .rv-full{display:none!important}</style>'
# The APK is the offline twin of the web build: identical page, but its WebView
# refuses every socket. Both carry the same strict CSP apart from that one token.
OFFLINE_CSP=b"connect-src 'none'"
WEB_CSP=re.compile(rb"connect-src 'self' https: wss: blob:")
check(WEB_CSP.search(page) is not None,"web connection policy stays inside self/https/wss")
page_offline=WEB_CSP.sub(OFFLINE_CSP,page)
if android is None:
    print("SKIP Android page not synced yet (run: python android/build.py --sync-only)")
else:
    check(android==page_offline.replace(b'</head>',patch+b'</head>'),"Web and Android builds agree")
    check(OFFLINE_CSP in android,"APK connection policy")
for pattern in [rb"<(?:img|script|link)\b[^>]*?\s(?:src|href)=[\"']https?://"]:
    check(re.search(pattern,page,re.I) is None,"no external asset matching "+str(pattern))
if len(sys.argv)>1:
    with zipfile.ZipFile(sys.argv[1]) as z:
        check(z.testzip() is None,"archive integrity")
        check(z.read("assets/index.html")==android,"embedded game matches checked build")
        check([x for x in z.namelist() if x.startswith("assets/")]==["assets/index.html"],"one self-contained asset")
        check(b"android.permission.INTERNET".decode().encode("utf-16le") not in z.read("AndroidManifest.xml") and b"android.permission.INTERNET" not in z.read("AndroidManifest.xml"),"no INTERNET entry in packaged manifest")

