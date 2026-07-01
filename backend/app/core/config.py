from functools import lru_cache
from typing import Literal

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application configuration loaded from environment variables."""

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "AI DBA Assistant"
    app_env: str = "local"
    log_level: str = "INFO"
    api_v1_prefix: str = "/api/v1"
    read_only_mode: bool = True

    mongodb_uri: SecretStr = Field(default=SecretStr(""), alias="MONGODB_URI")
    internal_db_name: str = "ai_dba_internal"
    default_database: str | None = None

    # MongoDB connection diagnostics/tuning.
    # On Windows + Atlas, using certifi as the CA bundle often avoids local
    # certificate-store issues. Set MONGODB_TLS_CA_FILE= to disable this.
    mongodb_tls_ca_file: str | None = "certifi"
    mongodb_server_selection_timeout_ms: int = 10000
    mongodb_connect_timeout_ms: int = 10000
    mongodb_socket_timeout_ms: int = 20000
    mongodb_fail_fast: bool = True

    llm_provider: Literal["none", "gemini", "azure_openai"] = "gemini"
    llm_temperature: float = 0.2
    gemini_api_key: SecretStr | None = None
    gemini_model: str = "gemini-2.5-flash"

    azure_openai_endpoint: str | None = None
    azure_openai_api_key: SecretStr | None = None
    azure_openai_api_version: str = "2024-10-21"
    azure_openai_deployment: str | None = None

    atlas_auth_mode: Literal["service_account", "api_key"] = "api_key"
    atlas_base_url: str = "https://cloud.mongodb.com"
    atlas_org_id: str | None = None
    atlas_project_id: str | None = None

    atlas_service_account_client_id: SecretStr | None = None
    atlas_service_account_client_secret: SecretStr | None = None

    atlas_public_key: SecretStr | None = None
    atlas_private_key: SecretStr | None = None

    dev_api_token: SecretStr = SecretStr("dev-token-change-me")
    request_timeout_seconds: float = 20.0

    @property
    def mongo_uri_value(self) -> str:
        return self.mongodb_uri.get_secret_value()

    @property
    def has_mongodb_uri(self) -> bool:
        return bool(self.mongo_uri_value)

    @property
    def gemini_api_key_value(self) -> str | None:
        return self.gemini_api_key.get_secret_value() if self.gemini_api_key else None

    @property
    def azure_openai_api_key_value(self) -> str | None:
        return self.azure_openai_api_key.get_secret_value() if self.azure_openai_api_key else None

    @property
    def atlas_client_id_value(self) -> str | None:
        if not self.atlas_service_account_client_id:
            return None
        return self.atlas_service_account_client_id.get_secret_value()

    @property
    def atlas_client_secret_value(self) -> str | None:
        if not self.atlas_service_account_client_secret:
            return None
        return self.atlas_service_account_client_secret.get_secret_value()
    
    @property
    def atlas_public_key_value(self) -> str | None:
        if not self.atlas_public_key:
            return None
        return self.atlas_public_key.get_secret_value()


    @property
    def atlas_private_key_value(self) -> str | None:
        if not self.atlas_private_key:
            return None
        return self.atlas_private_key.get_secret_value()


@lru_cache
def get_settings() -> Settings:
    return Settings()
