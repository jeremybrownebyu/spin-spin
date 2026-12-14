"""Headless check: opens the game in headless Chromium over CDP, prints console
messages and errors, and saves screenshots at the given times.

  python3 tools/shot.py URL OUTDIR WIDTHxHEIGHT t1 t2 ...   (times in seconds)

Needs a local server (python3 -m http.server) and the websocket-client package.
"""
import base64, json, os, subprocess, sys, time, urllib.request
import websocket

url, outdir, size, *times = sys.argv[1:]
w, h = map(int, size.split("x"))
os.makedirs(outdir, exist_ok=True)
port = 9333
prof = "/tmp/spinspin-chrome-profile"
proc = subprocess.Popen([
    "chromium", "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={prof}",
    "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist",
    "--autoplay-policy=no-user-gesture-required", f"--window-size={w},{h}", "about:blank",
], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    for _ in range(50):
        try:
            tabs = json.load(urllib.request.urlopen(f"http://127.0.0.1:{port}/json"))
            break
        except Exception:
            time.sleep(0.2)
    page = next(t for t in tabs if t["type"] == "page")
    ws = websocket.create_connection(page["webSocketDebuggerUrl"], timeout=60)
    mid = 0

    def send(method, **params):
        global mid
        mid += 1
        ws.send(json.dumps({"id": mid, "method": method, "params": params}))
        while True:
            m = json.loads(ws.recv())
            if m.get("id") == mid:
                return m.get("result", m.get("error"))
            log(m)

    def log(m):
        meth = m.get("method")
        if meth == "Runtime.consoleAPICalled":
            print("console:", " ".join(str(a.get("value", a.get("description"))) for a in m["params"]["args"]))
        elif meth == "Runtime.exceptionThrown":
            d = m["params"]["exceptionDetails"]
            print("EXCEPTION:", d.get("exception", {}).get("description", d.get("text")))
        elif meth == "Log.entryAdded":
            e = m["params"]["entry"]
            print("log:", e["level"], e["text"], e.get("url", ""))

    send("Runtime.enable"); send("Log.enable"); send("Page.enable")
    send("Emulation.setDeviceMetricsOverride", width=w, height=h, deviceScaleFactor=1, mobile=False)
    send("Page.navigate", url=url)
    t0 = time.time()
    for t in map(float, times):
        while time.time() - t0 < t:
            ws.settimeout(0.1)
            try:
                log(json.loads(ws.recv()))
            except Exception:
                pass
        ws.settimeout(60)
        r = send("Page.captureScreenshot", format="png")
        path = os.path.join(outdir, f"shot-{t:05.1f}.png")
        open(path, "wb").write(base64.b64decode(r["data"]))
        st = send("Runtime.evaluate", expression="window.__state ? JSON.stringify(window.__state()) : ''", returnByValue=True)
        print(f"[{t}s] {path} {st.get('result', {}).get('value', '')}")
finally:
    proc.terminate()
