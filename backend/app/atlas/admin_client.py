from __future__ import annotations

import time
from typing import Any

import httpx

from app.core.config import Settings


class AtlasAdminClient:
    """MongoDB Atlas Admin API client.

    Supports:
    - API key auth using HTTP Digest
    - Service account auth using OAuth2 client credentials
    """

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.base_url = settings.atlas_base_url.rstrip("/")
        self._access_token: str | None = None
        self._access_token_expires_at: float = 0

    def _has_api_key_credentials(self) -> bool:
        return bool(
            self.settings.atlas_public_key_value
            and self.settings.atlas_private_key_value
        )

    def _has_service_account_credentials(self) -> bool:
        return bool(
            self.settings.atlas_client_id_value
            and self.settings.atlas_client_secret_value
        )

    async def _get_access_token(self) -> str:
        if not self._has_service_account_credentials():
            raise RuntimeError(
                "Atlas service account credentials are missing. "
                "Set ATLAS_SERVICE_ACCOUNT_CLIENT_ID and "
                "ATLAS_SERVICE_ACCOUNT_CLIENT_SECRET in .env."
            )

        now = time.time()
        if self._access_token and now < self._access_token_expires_at - 60:
            return self._access_token

        token_url = f"{self.base_url}/api/oauth/token"

        async with httpx.AsyncClient(timeout=self.settings.request_timeout_seconds) as client:
            response = await client.post(
                token_url,
                data={"grant_type": "client_credentials"},
                auth=(
                    self.settings.atlas_client_id_value,
                    self.settings.atlas_client_secret_value,
                ),
                headers={"Accept": "application/json"},
            )

        response.raise_for_status()
        payload = response.json()

        access_token = payload.get("access_token")
        expires_in = payload.get("expires_in", 3600)

        if not access_token:
            raise RuntimeError(f"Atlas token response did not include access_token: {payload}")

        self._access_token = access_token
        self._access_token_expires_at = time.time() + int(expires_in)

        return access_token

    async def _request(
        self,
        method: str,
        path: str,
        params: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        url = f"{self.base_url}{path}"

        async with httpx.AsyncClient(timeout=self.settings.request_timeout_seconds) as client:
            if self.settings.atlas_auth_mode == "api_key":
                if not self._has_api_key_credentials():
                    raise RuntimeError(
                        "Atlas API key credentials are missing. "
                        "Set ATLAS_PUBLIC_KEY and ATLAS_PRIVATE_KEY in .env."
                    )

                response = await client.request(
                    method,
                    url,
                    params=params,
                    auth=httpx.DigestAuth(
                        self.settings.atlas_public_key_value,
                        self.settings.atlas_private_key_value,
                    ),
                    headers={
                        "Accept": "application/vnd.atlas.2024-11-13+json",
                    },
                )

            else:
                token = await self._get_access_token()

                response = await client.request(
                    method,
                    url,
                    params=params,
                    headers={
                        "Authorization": f"Bearer {token}",
                        "Accept": "application/vnd.atlas.2024-11-13+json",
                    },
                )

        response.raise_for_status()
        return response.json()

    async def list_projects(self) -> dict[str, Any]:
        return await self._request("GET", "/api/atlas/v2/groups")

    async def get_project(self, project_id: str) -> dict[str, Any]:
        return await self._request("GET", f"/api/atlas/v2/groups/{project_id}")

    async def list_clusters(self, project_id: str) -> dict[str, Any]:
        return await self._request(
            "GET",
            f"/api/atlas/v2/groups/{project_id}/clusters",
        )

    async def get_cluster(self, project_id: str, cluster_name: str) -> dict[str, Any]:
        return await self._request(
            "GET",
            f"/api/atlas/v2/groups/{project_id}/clusters/{cluster_name}",
        )

    async def list_alerts(self, project_id: str, status: str | None = None) -> dict[str, Any]:
        params: dict[str, Any] = {}
        if status:
            params["status"] = status

        return await self._request(
            "GET",
            f"/api/atlas/v2/groups/{project_id}/alerts",
            params=params,
        )

    async def list_database_users(self, project_id: str) -> dict[str, Any]:
        return await self._request(
            "GET",
            f"/api/atlas/v2/groups/{project_id}/databaseUsers",
        )

    async def list_network_access(self, project_id: str) -> dict[str, Any]:
        return await self._request(
            "GET",
            f"/api/atlas/v2/groups/{project_id}/accessList",
        )

    async def list_events(self, project_id: str, limit: int = 25) -> dict[str, Any]:
        return await self._request(
            "GET",
            f"/api/atlas/v2/groups/{project_id}/events",
            params={"itemsPerPage": limit},
        )