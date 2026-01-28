from google.auth.transport import requests
from google.oauth2 import id_token

from app.core.config import settings


def verify_google_token(token: str) -> dict[str, str]:
    try:
        info = id_token.verify_oauth2_token(token, requests.Request(), settings.google_client_id)
    except ValueError as exc:
        raise ValueError("Invalid Google token") from exc
    return {
        "email": info.get("email"),
        "google_id": info.get("sub"),
        "name": info.get("name"),
    }
