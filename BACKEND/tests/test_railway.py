import tempfile
import unittest
from pathlib import Path

from flask import Flask
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from frontend import register_frontend


class RailwayTest(unittest.TestCase):
    def test_frontend_routes(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp) / "dist"
            (root / "assets").mkdir(parents=True)
            (root / "index.html").write_text("app")
            (root / "assets/main.js").write_text("bundle")
            app = Flask(__name__, root_path=temp)
            limiter = Limiter(get_remote_address, app=app, storage_uri="memory://",
                              default_limits=["1 per minute"])
            register_frontend(app, limiter)
            client = app.test_client()
            for path in ["/", "/interview/report/3", "/login", "/dashboard"]:
                with client.get(path) as res:
                    self.assertEqual(res.data, b"app")
            with client.get("/assets/main.js") as res:
                self.assertEqual(res.data, b"bundle")
                self.assertTrue(res.cache_control.immutable)
            for path in ["/api/missing", "/socket.io/", "/assets/missing.js", "/.env"]:
                self.assertEqual(client.get(path).status_code, 404)
