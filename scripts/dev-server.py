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
import re
import sys

KEEP = int(sys.argv[3]) if len(sys.argv) > 3 else 0


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "max-age=%d" % KEEP if KEEP else "no-store")
        super().end_headers()

    def send_head(self):
        # A clip of the manual is asked for by ranges, as GitHub Pages and the desktop app
        # serve it. Without them a player cannot move through it.
        wanted = re.match(r"bytes=(\d*)-(\d*)$", self.headers.get("Range") or "")
        path = self.translate_path(self.path)
        if not wanted or not os.path.isfile(path):
            return super().send_head()
        size = os.path.getsize(path)
        first, last = wanted.group(1), wanted.group(2)
        start = int(first) if first else max(0, size - int(last or 0))
        end = min(int(last), size - 1) if first and last else size - 1
        if start > end or start >= size:
            self.send_error(416)
            return None
        source = open(path, "rb")
        source.seek(start)
        self.send_response(206)
        self.send_header("Content-Type", self.guess_type(path))
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Range", "bytes %d-%d/%d" % (start, end, size))
        self.send_header("Content-Length", str(end - start + 1))
        self.end_headers()
        self.left = end - start + 1
        return source

    def copyfile(self, source, outputfile):
        left = getattr(self, "left", None)
        if left is None:
            return super().copyfile(source, outputfile)
        self.left = None
        while left > 0:
            piece = source.read(min(65536, left))
            if not piece:
                break
            outputfile.write(piece)
            left -= len(piece)

    def log_message(self, fmt, *args):  # keep the console quiet
        pass


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8791
    folder = os.path.expanduser(sys.argv[2]) if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
    os.chdir(folder)
    http.server.ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()
