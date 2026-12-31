"""Limit job scans to public web servers, including every redirect."""
from ipaddress import ip_address
from socket import getaddrinfo, SOCK_STREAM
from urllib.parse import urljoin, urlsplit

import requests
import urllib3


def fetch_public(url, method="GET", timeout=12):
    for _ in range(5):
        parts = urlsplit(url)
        port = {"http": 80, "https": 443}.get(parts.scheme)
        if not port or not parts.hostname or parts.username is not None or parts.port not in (None, port):
            raise ValueError("Expected a public HTTP(S) URL")
        host = parts.hostname.encode("idna").decode("ascii")
        addresses = [ip_address(record[4][0]) for record in getaddrinfo(host, port, type=SOCK_STREAM)]
        if not addresses or any(not ip.is_global or ip.is_multicast or ip.is_reserved for ip in addresses):
            raise ValueError("Non-public destination")
        # Connect to the validated IP. Keep the original name for TLS and HTTP.
        ip = str(addresses[0])
        pool = (urllib3.HTTPSConnectionPool(ip, server_hostname=host, assert_hostname=host)
                if parts.scheme == "https" else urllib3.HTTPConnectionPool(ip))
        headers = {"Host": parts.netloc.encode("idna").decode("ascii"),
                   "User-Agent": "Mozilla/5.0", "Accept-Encoding": "identity"}
        try:
            with pool, pool.urlopen(method, requests.Request(method, url).prepare().path_url,
                                    headers=headers, retries=False, redirect=False,
                                    preload_content=False, timeout=timeout) as response:
                location = response.get_redirect_location()
                if location:
                    url = urljoin(url, location)
                    continue
                body = response.read(2_000_001, decode_content=False)
                if len(body) > 2_000_000:
                    raise ValueError("Job page too large")
                return response.status, body
        except urllib3.exceptions.SSLError as exc:
            raise requests.exceptions.SSLError() from exc
        except urllib3.exceptions.HTTPError as exc:
            raise requests.exceptions.ConnectionError() from exc
    raise ValueError("Too many redirects")
