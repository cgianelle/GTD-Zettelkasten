from typing import Literal

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

MIN_JWT_SECRET_LENGTH = 32
# Used only when ENVIRONMENT=development and no key is configured.
_DEVELOPMENT_ONLY_JWT_SECRET = "development-only-secret-do-not-use-outside-local-dev"
_KNOWN_PLACEHOLDER_SECRETS = {
    "changeme",
    "change_me",
    "CHANGE_ME_IN_PRODUCTION_USE_LONG_RANDOM_STRING",
    _DEVELOPMENT_ONLY_JWT_SECRET,
}


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")

    # Required: there is deliberately no credential-looking default.
    database_url: str
    # A typo such as "develop" must fail loudly instead of silently meaning "production".
    environment: Literal["development", "test", "production"] = "production"

    jwt_secret_key: str = ""
    jwt_algorithm: str = "HS256"
    jwt_expire_hours: int = 24
    bcrypt_rounds: int = 12

    # Comma-separated list of allowed browser origins (only relevant outside development).
    cors_origins: str = "http://localhost,http://localhost:80"

    @property
    def debug(self) -> bool:
        return self.environment == "development"

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def docs_enabled(self) -> bool:
        return self.environment != "production"

    @model_validator(mode="after")
    def _require_strong_jwt_secret(self) -> "Settings":
        if self.environment == "development" and not self.jwt_secret_key:
            self.jwt_secret_key = _DEVELOPMENT_ONLY_JWT_SECRET
            return self
        if self.jwt_secret_key in _KNOWN_PLACEHOLDER_SECRETS or len(self.jwt_secret_key) < MIN_JWT_SECRET_LENGTH:
            raise ValueError(
                f"JWT_SECRET_KEY must be set to a random value of at least {MIN_JWT_SECRET_LENGTH} "
                "characters (generate one with: openssl rand -hex 32)"
            )
        return self


settings = Settings()
