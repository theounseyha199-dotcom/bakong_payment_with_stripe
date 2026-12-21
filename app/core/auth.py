import hashlib
import hmac
import re
import secrets
from fastapi import HTTPException, Request, Response, Security
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from starlette.requests import HTTPConnection

from app.core.config import settings

bearer = HTTPBearer(auto_error=False)


def digest(session):
    return hashlib.sha256(session.encode()).hexdigest()


def owner(request: HTTPConnection):
    session = request.cookies.get("coffee_session", "")
    if not re.fullmatch(r"[A-Za-z0-9_-]{43}", session):
        raise HTTPException(401, "checkout_session_required")
    return digest(session)


def new_owner(request: Request, response: Response):
    try:
        return owner(request)
    except HTTPException:
        session = secrets.token_urlsafe(32)
        response.set_cookie("coffee_session", session, httponly=True,
                            secure=settings.secure_cookies, samesite="strict")
        return digest(session)


def admin(credentials: HTTPAuthorizationCredentials | None = Security(bearer)):
    token = settings.admin_token.get_secret_value().encode()
    if not token or not credentials or not hmac.compare_digest(token, credentials.credentials.encode()):
        raise HTTPException(401, "admin_authentication_required", headers={"WWW-Authenticate": "Bearer"})
