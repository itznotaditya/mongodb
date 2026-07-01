from fastapi import Header, HTTPException, status

from app.core.config import get_settings


async def optional_dev_token(x_api_token: str | None = Header(default=None)) -> None:
    """Temporary development auth hook.

    For now this does not block local development unless DEV_API_TOKEN is changed from
    the default. Replace this with real auth/RBAC before production.
    """

    settings = get_settings()
    expected = settings.dev_api_token.get_secret_value()

    if expected == "dev-token-change-me":
        return

    if x_api_token != expected:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing API token.",
        )
