"""Offline release checks for the Aftershock source and, optionally, an APK."""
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
android=(root/"android/app/assets/index.html").read_bytes()
patch=b'<style>.rv-lobby .rv-full{display:none!important}</style>'
check(android==page.replace(b'</head>',patch+b'</head>'),"Web and Android builds agree")
check(b"connect-src 'none'" in page,"connection policy")
for pattern in [rb"\bfetch\s*\(",rb"\b(WebSocket|XMLHttpRequest|EventSource|RTCPeerConnection|sendBeacon)\b",rb"<(?:img|script)\b[^>]*?\ssrc=[\"']https?://",rb"\b(?:wss?|mqtts?)://"]:
    check(re.search(pattern,page,re.I) is None,"no external calls matching "+str(pattern))
if len(sys.argv)>1:
    with zipfile.ZipFile(sys.argv[1]) as z:
        check(z.testzip() is None,"archive integrity")
        check(z.read("assets/index.html")==android,"embedded game matches checked build")
        check([x for x in z.namelist() if x.startswith("assets/")]==["assets/index.html"],"one self-contained asset")
        check(b"android.permission.INTERNET".decode().encode("utf-16le") not in z.read("AndroidManifest.xml") and b"android.permission.INTERNET" not in z.read("AndroidManifest.xml"),"no INTERNET entry in packaged manifest")

