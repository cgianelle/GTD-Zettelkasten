from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")

    database_url: str = "postgresql+asyncpg://gtduser:changeme@localhost:5432/gtdzkapp"
    environment: str = "production"

    jwt_secret_key: str = "CHANGE_ME_IN_PRODUCTION_USE_LONG_RANDOM_STRING"
    jwt_algorithm: str = "HS256"
    jwt_expire_hours: int = 24

    @property
    def debug(self) -> bool:
        return self.environment == "development"


settings = Settings()
