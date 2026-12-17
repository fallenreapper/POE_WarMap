import json
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import urllib.request

API = "https://web.poecdn.com/api/endgame-castles/Conquerors%20of%20Wraeclast"
PORT = 56200

class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path.split("?", 1)[0] == "/api/castles":
            self.proxy()
            return
        super().do_GET()

    def proxy(self):
        req = urllib.request.Request(API, headers={"User-Agent": "poe-castelos/1.0"})
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                body = resp.read()
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)
        except Exception as exc:
            payload = json.dumps({"error": str(exc)}).encode("utf-8")
            self.send_response(502)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.end_headers()
            self.wfile.write(payload)

if __name__ == "__main__":
    server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    print("http://127.0.0.1:%s" % PORT, flush=True)
    server.serve_forever()
