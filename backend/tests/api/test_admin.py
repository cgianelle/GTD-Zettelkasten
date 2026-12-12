from tests.conftest import DEFAULT_TEST_PASSWORD


async def _admin(make_user, client_for, name="root"):
    admin = await make_user(name, is_admin=True)
    return admin, client_for(admin)


async def test_created_user_gets_a_random_one_time_password_and_must_change_it(make_user, client_for, anon_client):
    _, admin_client = await _admin(make_user, client_for)
    first = (await admin_client.post("/admin/users", json={"username": "newbie"})).json()
    second = (await admin_client.post("/admin/users", json={"username": "newbie2"})).json()

    assert first["must_change_password"] is True
    assert len(first["temporary_password"]) >= 12
    assert first["temporary_password"] != second["temporary_password"]
    assert first["temporary_password"] != "admin"

    login = await anon_client.post(
        "/auth/login", json={"username": "newbie", "password": first["temporary_password"]}
    )
    assert login.status_code == 200
    assert login.json()["must_change_password"] is True


async def test_user_list_never_exposes_passwords(make_user, client_for):
    _, admin_client = await _admin(make_user, client_for)
    await admin_client.post("/admin/users", json={"username": "newbie"})
    listing = (await admin_client.get("/admin/users")).text
    assert "temporary_password" not in listing and "hashed_password" not in listing


async def test_reset_password_issues_a_new_random_password(make_user, client_for, anon_client):
    _, admin_client = await _admin(make_user, client_for)
    target = await make_user("target")
    reset = (await admin_client.post(f"/admin/users/{target.id}/reset-password")).json()

    assert reset["must_change_password"] is True
    old = await anon_client.post("/auth/login", json={"username": "target", "password": DEFAULT_TEST_PASSWORD})
    new = await anon_client.post("/auth/login", json={"username": "target", "password": reset["temporary_password"]})
    assert old.status_code == 401 and new.status_code == 200


async def test_admin_cannot_demote_deactivate_or_delete_themselves(make_user, client_for):
    admin, admin_client = await _admin(make_user, client_for)
    await make_user("other_admin", is_admin=True)

    assert (await admin_client.patch(f"/admin/users/{admin.id}", json={"is_admin": False})).status_code == 409
    assert (await admin_client.post(f"/admin/users/{admin.id}/deactivate")).status_code == 409
    assert (await admin_client.patch(f"/admin/users/{admin.id}", json={"is_active": False})).status_code == 409
    assert (await admin_client.delete(f"/admin/users/{admin.id}")).status_code == 409


async def test_removing_the_only_other_admin_is_allowed_while_the_actor_remains(make_user, client_for):
    _, admin_client = await _admin(make_user, client_for)
    other = await make_user("other_admin", is_admin=True)
    assert (await admin_client.post(f"/admin/users/{other.id}/deactivate")).status_code == 200


async def test_deleting_a_user_who_owns_data_is_a_409_not_a_500(make_user, client_for):
    _, admin_client = await _admin(make_user, client_for)
    owner = await make_user("owner")
    owner_id = owner.id
    await client_for(owner).post("/inbox", json={"content": "mine"})

    response = await admin_client.delete(f"/admin/users/{owner_id}")

    assert response.status_code == 409
    assert "deactivate" in response.json()["detail"]
    assert (await admin_client.get(f"/admin/users/{owner_id}")).status_code == 200


async def test_deleting_a_user_without_data_works(make_user, client_for):
    _, admin_client = await _admin(make_user, client_for)
    empty = await make_user("empty")
    assert (await admin_client.delete(f"/admin/users/{empty.id}")).status_code == 204
    assert (await admin_client.get(f"/admin/users/{empty.id}")).status_code == 404


async def test_deactivated_user_can_be_reactivated(make_user, client_for):
    _, admin_client = await _admin(make_user, client_for)
    target = await make_user("target")
    await admin_client.post(f"/admin/users/{target.id}/deactivate")
    assert (await admin_client.patch(f"/admin/users/{target.id}", json={"is_active": True})).json()["is_active"]
    await admin_client.post(f"/admin/users/{target.id}/deactivate")
    assert (await admin_client.post(f"/admin/users/{target.id}/reactivate")).json()["is_active"] is True


async def test_password_reset_is_refused_for_deactivated_users(make_user, client_for):
    _, admin_client = await _admin(make_user, client_for)
    dormant = await make_user("dormant", is_active=False)
    assert (await admin_client.post(f"/admin/users/{dormant.id}/reset-password")).status_code == 409


async def test_duplicate_username_is_a_409(make_user, client_for):
    _, admin_client = await _admin(make_user, client_for)
    await make_user("taken")
    assert (await admin_client.post("/admin/users", json={"username": "taken"})).status_code == 409
