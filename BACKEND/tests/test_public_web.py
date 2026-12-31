import unittest
from unittest.mock import patch
from services.public_web import fetch_public


class PublicWebTest(unittest.TestCase):
    def test_invalid_destinations(self):
        for url in ("file:///tmp/file", "http://127.0.0.1", "http://[::1]", "https://example.org:1234"):
            with self.subTest(url=url), self.assertRaises(ValueError):
                fetch_public(url)

    @patch("services.public_web.urllib3.HTTPSConnectionPool")
    @patch("services.public_web.getaddrinfo")
    def test_redirect_is_checked(self, resolve, pool):
        resolve.side_effect = [[(0, 0, 0, "", ("93.184.216.34", 443))],
                               [(0, 0, 0, "", ("10.0.0.1", 443))]]
        response = pool.return_value.urlopen.return_value.__enter__.return_value
        response.get_redirect_location.return_value = "https://internal.example.org/"
        with self.assertRaises(ValueError):
            fetch_public("https://example.org/")
        pool.assert_called_once_with("93.184.216.34", server_hostname="example.org", assert_hostname="example.org")
