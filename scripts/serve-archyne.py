#!/usr/bin/env python3
"""Serve the built editor on loopback and relay explicit Chat Completions requests."""
import argparse
import json
import re
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def valid_endpoint(value):
    if not isinstance(value, str) or not value or len(value) > 2048:
        return False
    try:
        url = urlsplit(value)
        return (
            bool(url.hostname)
            and url.username is None and url.password is None
            and not url.query and not url.fragment
            and url.path.endswith("/chat/completions")
            and (url.scheme == "https" or (url.scheme == "http" and url.hostname in {
                "127.0.0.1", "localhost", "::1"
            }))
        )
    except ValueError:
        return False


class AppHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        # Do not log API requests, document query strings, or credentials.
        pass

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    def reply(self, status):
        self.send_response(status)
        self.send_header("X-Archyne-Relay", "1")
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_POST(self):
        if self.path != "/__archyne/chat-completions":
            return self.reply(404)
        port = self.server.server_address[1]
        allowed = {f"localhost:{port}", f"127.0.0.1:{port}"}
        host = self.headers.get("Host", "").lower()
        if (
            host not in allowed
            or self.headers.get("Origin") != f"http://{host}"
            or self.headers.get("X-Archyne-Request") != "chat-completions"
            or self.headers.get_content_type() != "application/json"
        ):
            # No cross-origin browser calls, no public listener, no redirects.
            return self.reply(403)
        try:
            self.connection.settimeout(20)
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= 2_000_000:
                return self.reply(413)
            body = json.loads(self.rfile.read(length))
            endpoint = body.get("endpoint")
            payload = body.get("payload")
            if not valid_endpoint(endpoint) or not isinstance(payload, dict):
                return self.reply(400)
            if (not isinstance(payload.get("model"), str) or not payload["model"].strip()
                or not isinstance(payload.get("messages"), list)):
                return self.reply(400)
        except (ValueError, AttributeError, OSError):
            return self.reply(400)
        headers = {"Content-Type": "application/json", "Accept": "text/event-stream, application/json"}
        auth = self.headers.get("Authorization")
        if auth:
            if not re.fullmatch(r"Bearer [!-~]{1,8192}", auth):
                return self.reply(400)
            headers["Authorization"] = auth
        try:
            request = Request(endpoint, json.dumps(payload).encode(), headers, method="POST")
            upstream = build_opener(NoRedirect()).open(request, timeout=180)
        except HTTPError as error:
            status = 502 if 300 <= error.code < 400 else error.code
            error.close()
            return self.reply(status)
        except (ValueError, OSError, URLError):
            return self.reply(502)
        with upstream:
            self.send_response(200)
            self.send_header("X-Archyne-Relay", "1")
            media = upstream.headers.get_content_type()
            self.send_header("Content-Type", "text/event-stream" if media == "text/event-stream" else "application/json")
            self.end_headers()
            remaining = 8 * 1024 * 1024
            try:
                while remaining:
                    chunk = upstream.read1(min(16_384, remaining))
                    if not chunk:
                        break
                    remaining -= len(chunk)
                    self.wfile.write(chunk)
                    self.wfile.flush()
            except OSError:
                # Browser cancelled or upstream disconnected.
                pass


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--directory", type=Path)
    args = parser.parse_args()
    here = Path(__file__).resolve().parent
    root = args.directory or (here / "dist" if (here / "dist").is_dir() else here.parent / "dist")
    if not (root / "index.html").is_file():
        parser.error("Build the editor first or run this script next to the packaged dist folder.")
    if not 0 < args.port < 65536:
        parser.error("Port must be between 1 and 65535.")
    with ThreadingHTTPServer(("127.0.0.1", args.port), lambda *a, **k: AppHandler(*a, directory=str(root), **k)) as server:
        print(f"Archyne: http://127.0.0.1:{args.port}/", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
