"""Bridge JWT cookies through Firebase Hosting's single forwarded cookie."""
from http.cookies import SimpleCookie

from flask import request
from werkzeug.datastructures import ImmutableMultiDict


def install_firebase_session(app):
    access = app.config.get("JWT_ACCESS_COOKIE_NAME", "access_token_cookie")
    refresh = app.config.get("JWT_REFRESH_COOKIE_NAME", "refresh_token_cookie")

    @app.before_request
    def unpack_tokens():
        # JWT signatures, expiration, type and CSRF are checked by Flask-JWT-Extended.
        first, _, second = request.cookies.get("__session", "").partition("~")
        request.cookies = ImmutableMultiDict({access: first, refresh: second})

    @app.after_request
    def pack_tokens(response):
        response.headers["Cache-Control"] = "private, no-store"
        tokens = {}
        cookies = response.headers.getlist("Set-Cookie")
        response.headers.remove("Set-Cookie")
        for header in cookies:
            parsed = SimpleCookie(header)
            for name in (access, refresh):
                if name in parsed:
                    tokens[name] = parsed[name].value
                    break
            else:
                # CSRF cookies stay browser-readable for the Axios interceptor.
                response.headers.add("Set-Cookie", header)

        if tokens:
            first = tokens.get(access, request.cookies.get(access))
            second = tokens.get(refresh, request.cookies.get(refresh))
            if first and second:
                response.set_cookie("__session", f"{first}~{second}", path="/",
                                    secure=True, httponly=True, samesite="Lax")
            else:
                response.delete_cookie("__session", path="/", secure=True,
                                       httponly=True, samesite="Lax")
        return response
