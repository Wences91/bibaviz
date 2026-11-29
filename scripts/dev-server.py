#!/usr/bin/env python3
"""Static server for developing the Bib-a-Viz interface in a browser (no caching).

    python3 scripts/dev-server.py [port]      then open http://127.0.0.1:8791/app/

The desktop app does not need it: Electron serves the files itself.
"""
import http.server
import os
import sys


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, fmt, *args):  # keep the console quiet
        pass


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8791
    os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
    http.server.ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()
