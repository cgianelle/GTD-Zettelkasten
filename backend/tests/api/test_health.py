from sqlalchemy.exc import OperationalError

from app.dependencies import get_db


async def test_health_reports_connected_database(api, anon_client):
    response = await anon_client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "db": "connected"}


async def test_health_returns_503_without_leaking_the_error(api, anon_client):
    class BrokenSession:
        async def execute(self, *_args, **_kwargs):
            raise OperationalError("SELECT 1", {}, Exception("password authentication failed for user gtduser"))

    async def broken_db():
        yield BrokenSession()

    api.dependency_overrides[get_db] = broken_db

    response = await anon_client.get("/health")

    assert response.status_code == 503
    assert response.json() == {"status": "unavailable", "db": "unavailable"}
    assert "gtduser" not in response.text
