async def test_educator_session_and_keys(admin):
    employee = await admin.post(
        "/api/admin/users",
        json={
            "email": "teacher@example.org",
            "name": "Педагог",
            "password": "teacher-code-123",
            "role": "educator",
        },
    )
    assert employee.status_code == 201, employee.text
    assert employee.json()["role"] == "educator"
    login = await admin.post(
        "/api/admin/login",
        json={
            "email": "teacher@example.org",
            "password": "teacher-code-123",
        },
    )
    session = {"Authorization": "Bearer " + login.json()["token"]}
    assert (await admin.get("/api/admin/site-display", headers=session)).status_code == 403
    assert (await admin.get("/api/admin/scenario-roles", headers=session)).status_code == 200
    assert (await admin.get("/api/admin/settings", headers=session)).status_code == 403
    assert (await admin.delete("/api/admin/requests/1", headers=session)).status_code == 403
    assert (
        await admin.patch(
            f"/api/admin/users/{employee.json()['id']}/role",
            json={"role": "admin"},
            headers=session,
        )
    ).status_code == 403
    assert (await admin.post("/api/admin/api-keys?scope=admin", headers=session)).status_code == 403
    teacher = await admin.post("/api/admin/api-keys?scope=educator", headers=session)
    manager = await admin.post("/api/admin/api-keys?scope=admin")
    assert teacher.status_code == manager.status_code == 201
    del admin.headers["Authorization"]
    teacher_key = {"X-API-Key": teacher.json()["key"]}
    manager_key = {"X-API-Key": manager.json()["key"]}
    assert (await admin.get("/api/admin/site-display", headers=manager_key)).status_code == 200
    assert (await admin.get("/api/admin/site-display", headers=teacher_key)).status_code == 403
    assert (await admin.delete("/api/admin/requests/1", headers=teacher_key)).status_code == 403
    assert (
        await admin.delete(
            f"/api/admin/api-keys/{manager.json()['id']}",
            headers=teacher_key,
        )
    ).status_code == 404
    topic = await admin.post(
        "/api/admin/instruction-topics", json={"title": "Тест"}, headers=teacher_key
    )
    assert topic.status_code == 201
    scenario = {
        "title": "Сценарий",
        "description": "",
        "audience": "self",
        "topic_id": topic.json()["id"],
        "is_published": True,
        "start_step_id": "start",
        "steps": [
            {"id": "start", "title": "Первый шаг", "body": "", "next_id": None, "choices": []}
        ],
    }
    endpoint = "/api/admin/instructions"
    assert (await admin.post(endpoint, json=scenario, headers=teacher_key)).status_code == 403
    draft = await admin.post(
        endpoint, json={**scenario, "is_published": False}, headers=teacher_key
    )
    assert draft.status_code == 201, draft.text
    path = f"{endpoint}/{draft.json()['id']}"
    assert (await admin.put(path, json=scenario, headers=teacher_key)).status_code == 403
    assert (await admin.put(path, json=scenario, headers=manager_key)).status_code == 200
    assert (
        await admin.put(
            path,
            json={**scenario, "is_published": False},
            headers=teacher_key,
        )
    ).status_code == 403
    selection = {"ids": [draft.json()["id"]]}
    assert (
        await admin.post(
            endpoint + "/bulk-delete",
            json=selection,
            headers=teacher_key,
        )
    ).status_code == 403
    topic_path = f"/api/admin/instruction-topics/{topic.json()['id']}"
    assert (await admin.delete(topic_path, headers=manager_key)).status_code == 409
    assert (
        await admin.post(
            endpoint + "/bulk-delete",
            json=selection,
            headers=manager_key,
        )
    ).status_code == 204
    assert (await admin.delete(topic_path, headers=manager_key)).status_code == 204
