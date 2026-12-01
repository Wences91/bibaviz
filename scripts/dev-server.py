#!/usr/bin/env python3
"""Static server for developing the Bib-a-Viz interface in a browser (no caching).

    python3 scripts/dev-server.py [port]      then open http://127.0.0.1:8791/app/

The desktop app does not need it: Electron serves the files itself.

It also serves the page as it is published, written by scripts/site.mjs outside the repository,
and tells the browser to keep every file for some seconds, as GitHub Pages does (600).

    node scripts/site.mjs ~/.bibaviz-dev/site/bibaviz
    python3 scripts/dev-server.py 8792 ~/.bibaviz-dev/site 600      http://127.0.0.1:8792/bibaviz/
"""
import http.server
import os
import sys

KEEP = int(sys.argv[3]) if len(sys.argv) > 3 else 0


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "max-age=%d" % KEEP if KEEP else "no-store")
        super().end_headers()

    def log_message(self, fmt, *args):  # keep the console quiet
        pass


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8791
    folder = os.path.expanduser(sys.argv[2]) if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
    os.chdir(folder)
    http.server.ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()
