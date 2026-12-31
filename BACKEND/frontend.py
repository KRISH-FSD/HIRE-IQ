from pathlib import Path

from flask import abort, send_from_directory
from werkzeug.exceptions import NotFound


def register_frontend(app, limiter):
    root = Path(app.root_path) / "dist"
    if not (root / "index.html").is_file():
        raise RuntimeError("Missing Vite build in dist")

    @app.get("/", defaults={"path": ""})
    @app.get("/<path:path>")
    @limiter.exempt
    def frontend(path):
        if path.split("/", 1)[0] in {"api", "socket.io"}:
            abort(404)
        if path:
            try:
                response = send_from_directory(root, path)
            except NotFound:
                if "." in path.rsplit("/", 1)[-1] or path.startswith(("assets/", "frames-jpg/", "users/")):
                    raise
            else:
                if path.startswith("assets/"):
                    response.headers["Cache-Control"] = "public, max-age=31536000, immutable"
                return response
        return send_from_directory(root, "index.html", max_age=0)
