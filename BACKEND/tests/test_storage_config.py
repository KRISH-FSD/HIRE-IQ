import os
import runpy
import unittest
from pathlib import Path
from unittest.mock import patch


class StorageConfigTests(unittest.TestCase):
    def settings(self, **variables):
        env = {"PYTHON_DOTENV_DISABLED": "1", "SERVE_FRONTEND": "1",
               "JWT_SECRET_KEY": "t" * 48, **variables}
        with patch.dict(os.environ, env, clear=True):
            return runpy.run_path(str(Path(__file__).parents[1] / "config.py"))["Config"]

    def test_file_backed_sqlite_default(self):
        config = self.settings()
        self.assertEqual(config.SQLALCHEMY_DATABASE_URI, "sqlite:///hireiq.sqlite")
        self.assertTrue(config.JWT_COOKIE_SECURE)

    def test_railway_volume_url(self):
        url = "sqlite:////data/hireiq/hireiq.sqlite"
        self.assertEqual(self.settings(DATABASE_URL=url).SQLALCHEMY_DATABASE_URI, url)

    def test_explicit_mysql_is_preserved(self):
        config = self.settings(MYSQL_URL="mysql://db.example/test")
        self.assertEqual(config.SQLALCHEMY_DATABASE_URI, "mysql+pymysql://db.example/test")

    def test_invalid_production_settings(self):
        with self.assertRaises(ValueError):
            self.settings(JWT_SECRET_KEY="short")
        with self.assertRaises(ValueError):
            self.settings(DATABASE_URL="sqlite:///:memory:")
