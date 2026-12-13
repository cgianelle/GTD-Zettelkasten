import pytest
from pydantic import ValidationError

from app.config import Settings

STRONG_KEY = "k" * 40


def build(**overrides) -> Settings:
    return Settings(_env_file=None, database_url="postgresql+asyncpg://u:p@localhost/x_test", **overrides)


def test_production_rejects_a_missing_secret():
    with pytest.raises(ValidationError, match="JWT_SECRET_KEY"):
        build(environment="production", jwt_secret_key="")


@pytest.mark.parametrize("weak", ["changeme", "short", "x" * 31, "CHANGE_ME_IN_PRODUCTION_USE_LONG_RANDOM_STRING"])
def test_production_rejects_weak_or_placeholder_secrets(weak):
    with pytest.raises(ValidationError):
        build(environment="production", jwt_secret_key=weak)


def test_production_accepts_a_strong_secret_and_disables_docs():
    settings = build(environment="production", jwt_secret_key=STRONG_KEY)
    assert settings.jwt_secret_key == STRONG_KEY
    assert settings.docs_enabled is False


def test_development_without_a_key_gets_a_dev_only_secret():
    settings = build(environment="development", jwt_secret_key="")
    assert len(settings.jwt_secret_key) >= 32
    assert settings.docs_enabled is True


def test_an_environment_typo_fails_loudly():
    with pytest.raises(ValidationError):
        build(environment="develop", jwt_secret_key=STRONG_KEY)


def test_cors_origins_are_comma_separated():
    settings = build(jwt_secret_key=STRONG_KEY, cors_origins="http://a.test, http://b.test:8080")
    assert settings.cors_origin_list == ["http://a.test", "http://b.test:8080"]
