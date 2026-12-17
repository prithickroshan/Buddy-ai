"""End-to-end backend tests for auth, BYOK encryption, provider isolation, chat, streaming, and files."""

from typing import Any, AsyncIterator, Dict, List, Optional, Tuple
from app.core.encryption import decrypt_secret
from app.models.provider import UserAPIKey
from app.providers.base import BaseAIProvider, ProviderError, ProviderResult


class MockProvider(BaseAIProvider):
    """Deterministic mock provider used to test BYOK flows without paid API calls."""

    slug = "groq"
    default_model = "llama-3.3-70b-versatile"

    async def validate_connection(self) -> Tuple[bool, str, str, List[str]]:
        if "invalid" in self.credential:
            return False, "invalid_api_key", "Invalid API key", []
        return True, "connected", "Connected successfully", ["llama-3.3-70b-versatile", "llama-3.1-8b-instant"]

    async def list_models(self) -> List[str]:
        return ["llama-3.3-70b-versatile", "llama-3.1-8b-instant"]

    async def generate_response(
        self, messages: List[Dict[str, str]], model: Optional[str] = None, **kwargs: Any
    ) -> ProviderResult:
        if "invalid" in self.credential:
            raise ProviderError("invalid_api_key", "Invalid API key", 400)
        last_user = next((m["content"] for m in reversed(messages) if m["role"] == "user"), "")
        return ProviderResult(
            content=f"Mock reply to: {last_user}",
            model=model or self.default_model,
            prompt_tokens=10,
            completion_tokens=12,
            total_tokens=22,
        )

    async def stream_response(
        self, messages: List[Dict[str, str]], model: Optional[str] = None, **kwargs: Any
    ) -> AsyncIterator[Dict[str, Any]]:
        yield {"type": "delta", "content": "Hello "}
        yield {"type": "delta", "content": "from Buddy AI!"}
        yield {"type": "usage", "prompt_tokens": 8, "completion_tokens": 6, "total_tokens": 14}


def _register_user(client, email: str, name: str = "Test User", password: str = "StrongPass123!"):
    resp = client.post(
        "/api/v1/auth/register",
        json={"email": email, "full_name": name, "password": password},
    )
    assert resp.status_code == 201, resp.text
    return resp.json()["access_token"], resp.json()["user"]


def test_auth_register_login_me(client):
    token, user = _register_user(client, "alice@example.com", "Alice")
    assert user["email"] == "alice@example.com"
    assert user["has_connected_provider"] is False

    # Duplicate registration fails
    dup = client.post(
        "/api/v1/auth/register",
        json={"email": "alice@example.com", "full_name": "Alice", "password": "StrongPass123!"},
    )
    assert dup.status_code == 409

    # Login succeeds
    login_resp = client.post(
        "/api/v1/auth/login",
        json={"email": "alice@example.com", "password": "StrongPass123!"},
    )
    assert login_resp.status_code == 200
    assert "access_token" in login_resp.json()

    # /me requires valid token
    me_resp = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_resp.status_code == 200
    assert me_resp.json()["email"] == "alice@example.com"

    unauth = client.get("/api/v1/auth/me")
    assert unauth.status_code == 401


def test_chat_blocked_without_provider(client):
    token, _ = _register_user(client, "noprovider@example.com")
    resp = client.post(
        "/api/v1/chat",
        headers={"Authorization": f"Bearer {token}"},
        json={"message": "Hello"},
    )
    assert resp.status_code == 403
    assert "No AI provider connected" in resp.json()["detail"]


def test_byok_encryption_validation_and_user_isolation(client, db_session, monkeypatch):
    monkeypatch.setattr("app.api.v1.providers.create_provider", lambda slug, cred: MockProvider(cred))
    monkeypatch.setattr("app.services.chat_service.create_provider", lambda slug, cred: MockProvider(cred))

    token_a, user_a = _register_user(client, "usera@example.com", "User A")
    token_b, user_b = _register_user(client, "userb@example.com", "User B")

    # Invalid key is rejected and never saved
    bad_resp = client.post(
        "/api/v1/providers/connect",
        headers={"Authorization": f"Bearer {token_a}"},
        json={"provider": "groq", "api_key": "gsk_invalid_key_1234"},
    )
    assert bad_resp.status_code == 400
    assert db_session.query(UserAPIKey).count() == 0

    # Valid key is validated, encrypted in DB, and masked in API response
    raw_key = "gsk_super_secret_real_value_9876"
    conn_resp = client.post(
        "/api/v1/providers/connect",
        headers={"Authorization": f"Bearer {token_a}"},
        json={"provider": "groq", "api_key": raw_key},
    )
    assert conn_resp.status_code == 201
    conn_data = conn_resp.json()
    assert raw_key not in str(conn_data)
    assert conn_data["masked_key"] == "gsk_••••9876"

    # Verify DB stores encrypted value only
    db_record = db_session.query(UserAPIKey).filter(UserAPIKey.user_id == user_a["id"]).first()
    assert db_record is not None
    assert raw_key not in db_record.encrypted_api_key
    assert decrypt_secret(db_record.encrypted_api_key) == raw_key

    # User B cannot see User A's connections or use User A's key
    b_conns = client.get("/api/v1/providers/connections", headers={"Authorization": f"Bearer {token_b}"})
    assert b_conns.status_code == 200
    assert b_conns.json() == []

    b_chat = client.post(
        "/api/v1/chat",
        headers={"Authorization": f"Bearer {token_b}"},
        json={"message": "Steal User A key"},
    )
    assert b_chat.status_code == 403

    # User A can chat and stream
    chat_resp = client.post(
        "/api/v1/chat",
        headers={"Authorization": f"Bearer {token_a}"},
        json={"message": "What is 2+2?"},
    )
    assert chat_resp.status_code == 200
    chat_data = chat_resp.json()
    assert chat_data["assistant_message"]["content"] == "Mock reply to: What is 2+2?"
    conv_id = chat_data["conversation_id"]

    # User B cannot read User A's conversation
    b_conv = client.get(
        f"/api/v1/conversations/{conv_id}",
        headers={"Authorization": f"Bearer {token_b}"},
    )
    assert b_conv.status_code == 404

    # Streaming endpoint works for User A
    stream_resp = client.post(
        "/api/v1/chat/stream",
        headers={"Authorization": f"Bearer {token_a}"},
        json={"conversation_id": conv_id, "message": "Stream test"},
    )
    assert stream_resp.status_code == 200
    assert "Hello " in stream_resp.text
    assert "from Buddy AI!" in stream_resp.text

    # Replace and delete key
    put_resp = client.put(
        "/api/v1/providers/groq/key",
        headers={"Authorization": f"Bearer {token_a}"},
        json={"api_key": "gsk_replacement_secret_1111"},
    )
    assert put_resp.status_code == 200
    assert put_resp.json()["masked_key"] == "gsk_••••1111"

    del_resp = client.delete("/api/v1/providers/groq", headers={"Authorization": f"Bearer {token_a}"})
    assert del_resp.status_code == 200
    assert db_session.query(UserAPIKey).filter(UserAPIKey.user_id == user_a["id"]).count() == 0


def test_settings_memories_usage_and_file_validation(client):
    token, _ = _register_user(client, "files@example.com")
    headers = {"Authorization": f"Bearer {token}"}

    # Settings
    s_get = client.get("/api/v1/settings", headers=headers)
    assert s_get.status_code == 200
    assert s_get.json()["theme"] == "dark"

    s_put = client.put("/api/v1/settings", headers=headers, json={"theme": "light", "voice_speed": 1.25})
    assert s_put.status_code == 200
    assert s_put.json()["theme"] == "light"
    assert s_put.json()["voice_speed"] == 1.25

    # Memories
    m_create = client.post(
        "/api/v1/memories",
        headers=headers,
        json={"category": "preference", "content": "I prefer Python examples."},
    )
    assert m_create.status_code == 201
    mem_id = m_create.json()["id"]
    assert len(client.get("/api/v1/memories", headers=headers).json()) == 1
    assert client.delete(f"/api/v1/memories/{mem_id}", headers=headers).status_code == 200

    # File upload validation: reject .exe, accept .txt
    bad_file = client.post(
        "/api/v1/files/upload",
        headers=headers,
        files={"file": ("malware.exe", b"MZ...", "application/octet-stream")},
    )
    assert bad_file.status_code == 400

    ok_file = client.post(
        "/api/v1/files/upload",
        headers=headers,
        files={"file": ("notes.txt", b"Buddy AI release checklist", "text/plain")},
    )
    assert ok_file.status_code == 201
    assert ok_file.json()["file_type"] == "txt"
    assert "Buddy AI" in ok_file.json()["preview_text"]

    # Usage endpoint
    usage = client.get("/api/v1/usage", headers=headers)
    assert usage.status_code == 200
    assert usage.json()["total_requests"] == 0


def test_multimodal_capabilities_vision_and_image_gallery(client, monkeypatch):
    from app.providers.image.base import BaseImageProvider, ImageGenerationResult

    class MockImageProvider(BaseImageProvider):
        slug = "openai"
        default_model = "dall-e-3"
        supported_sizes = ["1024x1024"]
        supported_qualities = ["standard"]

        async def generate_image(self, prompt, model=None, size="1024x1024", quality="standard", style=None):
            return ImageGenerationResult(
                image_bytes=b"\x89PNG\r\n\x1a\nMOCKPNG",
                image_format="png",
                dimensions=size,
                model=model or "dall-e-3",
            )

    monkeypatch.setattr("app.api.v1.providers.create_provider", lambda slug, cred: MockProvider(cred))
    monkeypatch.setattr("app.services.chat_service.create_provider", lambda slug, cred: MockProvider(cred))
    monkeypatch.setattr("app.api.v1.images.create_image_provider", lambda slug, cred: MockImageProvider(cred))

    token_a, _ = _register_user(client, "visiona@example.com", "Vision A")
    token_b, _ = _register_user(client, "visionb@example.com", "Vision B")
    headers_a = {"Authorization": f"Bearer {token_a}"}
    headers_b = {"Authorization": f"Bearer {token_b}"}

    # Connect Groq (non-vision default llama-3.3-70b-versatile)
    client.post(
        "/api/v1/providers/connect",
        headers=headers_a,
        json={"provider": "groq", "api_key": "gsk_valid_key_1234"},
    )

    # Check model capabilities are returned
    models_resp = client.get("/api/v1/models", headers=headers_a)
    assert models_resp.status_code == 200
    assert "capabilities" in models_resp.json()[0]

    # Upload an image (reject invalid extension, accept .png)
    bad_img = client.post(
        "/api/v1/images/upload",
        headers=headers_a,
        files={"file": ("bad.gif", b"GIF89a", "image/gif")},
    )
    assert bad_img.status_code == 400

    ok_img = client.post(
        "/api/v1/images/upload",
        headers=headers_a,
        files={"file": ("photo.png", b"\x89PNG\r\n\x1a\nDATA", "image/png")},
        data={"source_type": "camera"},
    )
    assert ok_img.status_code == 201
    img_id = ok_img.json()["id"]

    # Non-vision model rejects image attachment with helpful message
    non_vision = client.post(
        "/api/v1/chat",
        headers=headers_a,
        json={"message": "What is in this image?", "image_ids": [img_id]},
    )
    assert non_vision.status_code == 400
    assert "does not support image understanding" in non_vision.json()["detail"]

    # Image generation requires OpenAI connected
    no_openai = client.post(
        "/api/v1/images/generate",
        headers=headers_a,
        json={"prompt": "A futuristic city"},
    )
    assert no_openai.status_code == 400

    # Connect OpenAI & generate image
    client.post(
        "/api/v1/providers/connect",
        headers=headers_a,
        json={"provider": "openai", "api_key": "sk-valid-openai-1234"},
    )
    gen_resp = client.post(
        "/api/v1/images/generate",
        headers=headers_a,
        json={"prompt": "A futuristic city"},
    )
    assert gen_resp.status_code == 201
    gen_id = gen_resp.json()["id"]

    # Vision chat with gpt-4o succeeds
    vision_chat = client.post(
        "/api/v1/chat",
        headers=headers_a,
        json={"message": "Describe this", "provider": "openai", "model": "gpt-4o", "image_ids": [img_id]},
    )
    assert vision_chat.status_code == 200

    # User B cannot see or delete User A's images
    assert client.get("/api/v1/images", headers=headers_b).json() == []
    assert client.delete(f"/api/v1/images/{gen_id}", headers=headers_b).status_code == 404
    assert client.get(f"/api/v1/images/{gen_id}/file?token={token_b}").status_code == 404
    assert client.get(f"/api/v1/images/{gen_id}/file?token={token_a}").status_code == 200
    assert client.delete(f"/api/v1/images/{gen_id}", headers=headers_a).status_code == 200


def test_continuous_voice_settings_pagination_and_timing_header(client, monkeypatch):
    monkeypatch.setattr("app.api.v1.providers.create_provider", lambda slug, cred: MockProvider(cred))
    token, _ = _register_user(client, "perf@example.com", "Perf User")
    headers = {"Authorization": f"Bearer {token}"}

    # Timing header is present on responses
    health = client.get("/health")
    assert health.status_code == 200
    assert "X-Process-Time-Ms" in health.headers

    # Continuous voice settings update & persistence
    s_put = client.put(
        "/api/v1/settings",
        headers=headers,
        json={
            "continuous_conversation": True,
            "short_silence_ms": 1200,
            "response_delay_ms": 2400,
            "inactivity_reminder_sec": 180,
        },
    )
    assert s_put.status_code == 200
    data = s_put.json()
    assert data["continuous_conversation"] is True
    assert data["short_silence_ms"] == 1200
    assert data["response_delay_ms"] == 2400
    assert data["inactivity_reminder_sec"] == 180

    # Conversation pagination
    for i in range(4):
        client.post("/api/v1/conversations", headers=headers, json={"title": f"Chat {i}"})
    page1 = client.get("/api/v1/conversations?limit=2&offset=0", headers=headers)
    page2 = client.get("/api/v1/conversations?limit=2&offset=2", headers=headers)
    assert len(page1.json()) == 2
    assert len(page2.json()) == 2
    assert page1.json()[0]["id"] != page2.json()[0]["id"]


def test_train_booking_agent_unconfigured_and_end_to_end(client, monkeypatch):
    from app.tools.travel.railway_provider import BaseRailwayProvider

    token_a, _ = _register_user(client, "traina@example.com", "Train A")
    token_b, _ = _register_user(client, "trainb@example.com", "Train B")
    headers_a = {"Authorization": f"Bearer {token_a}"}
    headers_b = {"Authorization": f"Bearer {token_b}"}

    # 1. Without a live railway provider: collects details one at a time and returns official IRCTC link
    monkeypatch.setattr("app.tools.travel.railway_tools.get_railway_provider", lambda: None)
    r1 = client.post("/api/v1/agents/train-booking/message", headers=headers_a, json={"message": "Buddy, book a train ticket for me."})
    assert r1.status_code == 200
    task_id = r1.json()["task"]["id"]
    assert "from" in r1.json()["reply"].lower()

    r2 = client.post("/api/v1/agents/train-booking/message", headers=headers_a, json={"message": "Chennai", "task_id": task_id})
    assert "go" in r2.json()["reply"].lower()

    r3 = client.post("/api/v1/agents/train-booking/message", headers=headers_a, json={"message": "Bangalore", "task_id": task_id})
    assert "date" in r3.json()["reply"].lower()

    r4 = client.post("/api/v1/agents/train-booking/message", headers=headers_a, json={"message": "tomorrow", "task_id": task_id})
    assert "passengers" in r4.json()["reply"].lower()

    r5 = client.post("/api/v1/agents/train-booking/message", headers=headers_a, json={"message": "2", "task_id": task_id})
    assert "morning" in r5.json()["reply"].lower()

    r6 = client.post("/api/v1/agents/train-booking/message", headers=headers_a, json={"message": "morning", "task_id": task_id})
    assert r6.json()["task"]["state"]["search_result"]["live_provider_connected"] is False
    assert "irctc.co.in" in r6.json()["reply"]

    # 2. With a mocked authorized railway provider: full end-to-end flow through verification
    class MockAuthorizedRailwayProvider(BaseRailwayProvider):
        provider_name = "Mock Authorized IRCTC PSP"

        async def search_trains(self, origin, destination, travel_date, preferred_time=None, travel_class=None, quota=None):
            return [
                {
                    "train_number": "12007",
                    "train_name": "Shatabdi Express",
                    "departure_time": "06:00",
                    "arrival_time": "10:50",
                    "duration": "4h 50m",
                    "classes": [{"class_code": "CC", "fare": 850.0, "availability": "AVAILABLE-0042"}],
                }
            ]

        async def check_availability(self, train_number, origin, destination, travel_date, travel_class, quota):
            return {"status": "AVAILABLE-0042"}

        async def get_fare(self, train_number, origin, destination, travel_class, quota, passengers):
            return {"total_fare": 850.0 * passengers}

        async def create_booking(self, booking_payload):
            return {"status": "submitted", "booking_reference": "BK123", "pnr": "PNR9988776"}

        async def verify_booking(self, booking_reference):
            return {"verified": True, "status": "confirmed", "pnr": "PNR9988776"}

    monkeypatch.setattr("app.tools.travel.railway_tools.get_railway_provider", lambda: MockAuthorizedRailwayProvider())

    m1 = client.post(
        "/api/v1/agents/train-booking/message",
        headers=headers_a,
        json={"message": "Book a train from Chennai to Bangalore tomorrow for two adults in the morning"},
    )
    assert m1.status_code == 200
    t2_id = m1.json()["task"]["id"]
    assert len(m1.json()["task"]["state"]["search_result"]["trains"]) == 1

    # Select train
    sel = client.post(
        f"/api/v1/agents/tasks/{t2_id}/select-train",
        headers=headers_a,
        json={
            "train_number": "12007",
            "train_name": "Shatabdi Express",
            "travel_class": "CC",
            "departure_time": "06:00",
            "arrival_time": "10:50",
            "duration": "4h 50m",
            "fare_per_passenger": 850.0,
        },
    )
    assert sel.status_code == 200

    # Submit passenger details
    pax = client.post(
        f"/api/v1/agents/tasks/{t2_id}/passengers",
        headers=headers_a,
        json={"passengers": [{"full_name": "Alex Rivera", "age": 30, "gender": "M", "berth_preference": "Lower"}]},
    )
    assert pax.status_code == 200
    assert pax.json()["task"]["task_status"] == "waiting_for_confirmation"

    # Level-3 permission check blocks booking without payment authorization
    blocked = client.post(
        f"/api/v1/agents/tasks/{t2_id}/confirm",
        headers=headers_a,
        json={"confirm_booking": True, "authorize_payment": False},
    )
    assert blocked.status_code == 200
    assert blocked.json()["result"]["status"] == "blocked"

    # Explicit confirmation + payment authorization completes and verifies PNR
    done = client.post(
        f"/api/v1/agents/tasks/{t2_id}/confirm",
        headers=headers_a,
        json={"confirm_booking": True, "authorize_payment": True},
    )
    assert done.status_code == 200
    assert done.json()["task"]["task_status"] == "completed"
    assert done.json()["task"]["state"]["verification_result"]["pnr"] == "PNR9988776"

    # Cross-user isolation & audit logs
    assert client.get(f"/api/v1/agents/tasks/{t2_id}", headers=headers_b).status_code == 404
    logs = client.get("/api/v1/agents/audit-logs", headers=headers_a).json()
    assert len(logs) >= 4
    assert "Alex Rivera" not in str(logs)


def test_project_builder_wizard_and_isolation(client):
    token_a, _ = _register_user(client, "buildera@example.com", "Builder A")
    token_b, _ = _register_user(client, "builderb@example.com", "Builder B")
    headers_a = {"Authorization": f"Bearer {token_a}"}
    headers_b = {"Authorization": f"Bearer {token_b}"}

    stack = {
        "frontendLanguage": "JavaScript",
        "frontendFramework": "React.js",
        "backendLanguage": "Python",
        "backendFramework": "FastAPI",
        "stylingFramework": "Tailwind CSS",
        "componentLibrary": "None",
        "databaseEngine": "PostgreSQL",
        "managedDbService": "Neon",
        "orm": "SQLAlchemy",
        "authMethods": ["JWT authentication"],
        "apiArchitecture": "REST API",
        "stateManagement": "React Context",
        "frontendTesting": "Vitest",
        "backendTesting": "Pytest",
        "packageManager": "npm + pip",
        "frontendHosting": "Vercel",
        "backendHosting": "Render",
    }

    opt = client.post(
        "/api/v1/projects/optimize",
        headers=headers_a,
        json={"project_type": "saas", "stack": stack},
    )
    assert opt.status_code == 200
    assert "suggestions" in opt.json()

    gen = client.post(
        "/api/v1/projects/generate",
        headers=headers_a,
        json={"name": "Acme SaaS", "project_type": "saas", "stack": stack},
    )
    assert gen.status_code == 201
    proj = gen.json()
    assert "backend/main.py" in proj["files"]
    assert "frontend/package.json" in proj["files"]

    # Download ZIP succeeds for owner, 404 for other user
    dl_a = client.get(f"/api/v1/projects/{proj['id']}/download", headers=headers_a)
    assert dl_a.status_code == 200
    assert dl_a.headers["content-type"] == "application/zip"

    assert client.get(f"/api/v1/projects/{proj['id']}", headers=headers_b).status_code == 404
    assert client.delete(f"/api/v1/projects/{proj['id']}", headers=headers_a).status_code == 200


def test_universal_agent_registry_execution_and_isolation(client):
    token_a, _ = _register_user(client, "univa@example.com", "Univ A")
    token_b, _ = _register_user(client, "univb@example.com", "Univ B")
    headers_a = {"Authorization": f"Bearer {token_a}"}
    headers_b = {"Authorization": f"Bearer {token_b}"}

    # 1. Tool registry lists tools
    tools_resp = client.get("/api/v1/agents/tools", headers=headers_a)
    assert tools_resp.status_code == 200
    tool_names = [t["name"] for t in tools_resp.json()["tools"]]
    assert "task_outline" in tool_names
    assert "document_inventory" in tool_names
    assert "project_scaffold_preview" in tool_names

    # 2. Execute a universal task (coding scaffold preview)
    exec_resp = client.post(
        "/api/v1/agents/execute",
        headers=headers_a,
        json={"goal": "Build and scaffold a new web app project"},
    )
    assert exec_resp.status_code == 201
    task = exec_resp.json()
    assert task["task_type"] == "coding"
    assert task["task_status"] == "completed"
    assert len(task["steps"]) == 2
    assert all(s["status"] == "done" for s in task["steps"])

    # 3. Cross-user isolation & integrations endpoint
    assert client.get(f"/api/v1/agents/tasks/{task['id']}", headers=headers_b).status_code == 404
    assert client.get("/api/v1/agents/integrations", headers=headers_a).json() == []


def test_dynamic_booking_app_architecture_and_generation(client):
    token, _ = _register_user(client, "dietitian_builder@example.com", "Builder")
    headers = {"Authorization": f"Bearer {token}"}

    desc = "Create a dynamic website where patients can book appointments with a dietitian for consultations."
    stack = {
        "frontendLanguage": "JavaScript",
        "frontendFramework": "Next.js",
        "backendLanguage": "Python",
        "backendFramework": "FastAPI",
        "databaseEngine": "PostgreSQL",
        "orm": "SQLAlchemy",
        "stylingFramework": "Tailwind CSS",
    }

    analyze = client.post(
        "/api/v1/projects/analyze",
        headers=headers,
        json={"project_type": "fullstack_web", "description": desc, "stack": stack},
    )
    assert analyze.status_code == 200
    bp = analyze.json()
    assert bp["archetype"] == "booking_appointment"
    assert set(bp["roles"]) == {"public", "patient", "admin"}
    assert "appointments" in bp["database_tables"]
    assert "blocked_dates" in bp["database_tables"]

    gen = client.post(
        "/api/v1/projects/generate",
        headers=headers,
        json={"name": "NutriCare Clinic", "project_type": "fullstack_web", "description": desc, "stack": stack},
    )
    assert gen.status_code == 201
    files = gen.json()["files"]
    assert "backend/models.py" in files
    assert "backend/main.py" in files
    assert "backend/tests/test_booking_app.py" in files
    assert "frontend/app/book/page.js" in files
    assert "frontend/app/patient/dashboard/page.js" in files
    assert "frontend/app/admin/login/page.js" in files
    assert "frontend/app/admin/dashboard/page.js" in files
    assert "frontend/tests/e2e/booking.spec.mjs" in files


def test_media_intent_and_resolution(client, monkeypatch):
    from app.services.media_service import classify_media_intent

    assert classify_media_intent("Show me a picture of the Eiffel Tower")["intent"] == "image_search"
    assert classify_media_intent("Generate an image of a neon skyline")["intent"] == "image_generate"
    assert classify_media_intent("Find a video of FastAPI")["intent"] == "video_search"
    assert classify_media_intent("Find a product wireless headphones")["intent"] == "product_search"
    assert classify_media_intent("Preview https://example.com")["intent"] == "website_preview"
    assert classify_media_intent("What is this?", has_images=True)["intent"] == "image_identify"

    token, _ = _register_user(client, "media@example.com", "Media User")
    headers = {"Authorization": f"Bearer {token}"}

    async def mock_wikimedia(query, limit=4):
        return [{"title": "Eiffel Tower", "url": "https://upload.wikimedia.org/eiffel.jpg", "source_url": "https://commons.wikimedia.org", "source": "Wikimedia Commons"}]

    monkeypatch.setattr("app.api.v1.media.search_wikimedia_images", mock_wikimedia)

    img_res = client.post(
        "/api/v1/media/resolve",
        headers=headers,
        json={"message": "Show me a picture of the Eiffel Tower", "has_images": False},
    )
    assert img_res.status_code == 200
    assert img_res.json()["handled"] is True
    assert img_res.json()["items"][0]["url"] == "https://upload.wikimedia.org/eiffel.jpg"

    # SSRF protection on local URLs
    ssrf = client.post(
        "/api/v1/media/resolve",
        headers=headers,
        json={"message": "Preview http://127.0.0.1:8000", "has_images": False},
    )
    assert ssrf.status_code == 200
    assert ssrf.json()["preview"]["ok"] is False


def test_custom_voice_upload_cloning_and_isolation(client, monkeypatch):
    from app.services.voice_service import BaseVoiceCloningProvider

    class MockVoiceProvider(BaseVoiceCloningProvider):
        slug = "elevenlabs"

        async def validate_key(self):
            return True, "Connected successfully"

        async def create_cloned_voice(self, name, audio_bytes, filename, content_type):
            return "el_voice_999"

        async def synthesize_speech(self, voice_id, text):
            return b"ID3MOCKMP3BYTES"

        async def delete_voice(self, voice_id):
            return None

    monkeypatch.setattr("app.api.v1.voices.get_voice_provider", lambda slug, key: MockVoiceProvider(key))

    token_a, _ = _register_user(client, "voicea@example.com", "Voice A")
    token_b, _ = _register_user(client, "voiceb@example.com", "Voice B")
    headers_a = {"Authorization": f"Bearer {token_a}"}
    headers_b = {"Authorization": f"Bearer {token_b}"}

    # Consent is mandatory
    no_consent = client.post(
        "/api/v1/voices/upload",
        headers=headers_a,
        files={"file": ("sample.wav", b"RIFF" + b"\x00" * 2048, "audio/wav")},
        data={"display_name": "My Voice", "consent_confirmed": "false"},
    )
    assert no_consent.status_code == 400

    # Valid upload succeeds
    up = client.post(
        "/api/v1/voices/upload",
        headers=headers_a,
        files={"file": ("sample.wav", b"RIFF" + b"\x00" * 2048, "audio/wav")},
        data={"display_name": "My Voice", "consent_confirmed": "true"},
    )
    assert up.status_code == 201
    v_id = up.json()["id"]

    # Connect ElevenLabs key, clone voice, synthesize speech, and set default
    assert client.post("/api/v1/voices/provider-key", headers=headers_a, json={"provider": "elevenlabs", "api_key": "el_secret_1234"}).status_code == 200
    cloned = client.post(f"/api/v1/voices/{v_id}/clone", headers=headers_a)
    assert cloned.status_code == 200
    assert cloned.json()["status"] == "cloned"
    assert cloned.json()["provider_voice_id"] == "el_voice_999"

    tts = client.post(f"/api/v1/voices/{v_id}/speak", headers=headers_a, json={"text": "Hello from Buddy AI"})
    assert tts.status_code == 200
    assert tts.content == b"ID3MOCKMP3BYTES"

    default_res = client.post(f"/api/v1/voices/{v_id}/default", headers=headers_a)
    assert default_res.status_code == 200
    assert default_res.json()["voice_mode"] == "custom"

    # Cross-user isolation & delete resets to standard
    assert client.post(f"/api/v1/voices/{v_id}/speak", headers=headers_b, json={"text": "Steal"}).status_code == 404
    assert client.delete(f"/api/v1/voices/{v_id}", headers=headers_a).status_code == 200
    assert client.get("/api/v1/settings", headers=headers_a).json()["voice_mode"] == "standard"


def test_nl_image_generation_and_location_recommendations(client, monkeypatch):
    from app.providers.image.base import BaseImageProvider, ImageGenerationResult

    class MockImageGen(BaseImageProvider):
        slug = "openai"
        default_model = "gpt-image-1"
        supported_sizes = ["1024x1024"]
        supported_qualities = ["standard"]

        async def generate_image(self, prompt, model=None, size="1024x1024", quality="standard", style=None):
            return ImageGenerationResult(
                image_bytes=b"\x89PNG\r\n\x1a\nBIKEPNG",
                image_format="png",
                dimensions=size,
                model=model or "gpt-image-1",
            )

    monkeypatch.setattr("app.api.v1.providers.create_provider", lambda slug, cred: MockProvider(cred))
    monkeypatch.setattr("app.api.v1.images.create_image_provider", lambda slug, cred: MockImageGen(cred))

    token, _ = _register_user(client, "loc@example.com", "Loc User")
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Natural-language image generation triggers via /api/v1/media/resolve
    client.post(
        "/api/v1/providers/connect",
        headers=headers,
        json={"provider": "openai", "api_key": "sk-valid-openai-1234"},
    )
    img_res = client.post(
        "/api/v1/media/resolve",
        headers=headers,
        json={"message": "Generate an image of a bike", "has_images": False},
    )
    assert img_res.status_code == 200
    assert img_res.json()["handled"] is True
    assert img_res.json()["generated_image"]["id"]

    # 2. Location search without location asks for city
    ask_city = client.post(
        "/api/v1/location/recommend",
        headers=headers,
        json={"message": "Find a good hotel"},
    )
    assert ask_city.status_code == 200
    assert ask_city.json()["needs_location"] is True
    assert "Which city or area" in ask_city.json()["message"]

    # 3. City-based search + follow-up comparison
    async def mock_geocode(city):
        return 12.9716, 77.5946, "Bangalore, India"

    async def mock_osm(category, lat, lng, radius_m):
        return [
            {"id": "1", "name": "Grand Stay", "address": "MG Road", "lat": 12.972, "lng": 77.595, "distance_km": 0.4, "rating": 4.6, "review_count": 120, "source": "OpenStreetMap"},
            {"id": "2", "name": "Budget Inn", "address": "Indiranagar", "lat": 12.978, "lng": 77.640, "distance_km": 5.1, "rating": 4.1, "review_count": 40, "source": "OpenStreetMap"},
        ]

    monkeypatch.setattr("app.api.v1.location.geocode_city", mock_geocode)
    monkeypatch.setattr("app.api.v1.location.search_places_osm", mock_osm)

    hotels = client.post(
        "/api/v1/location/recommend",
        headers=headers,
        json={"message": "Find a hotel in Bangalore"},
    )
    assert hotels.status_code == 200
    places = hotels.json()["places"]
    assert len(places) == 2
    assert places[0]["name"] == "Grand Stay"

    followup = client.post(
        "/api/v1/location/recommend",
        headers=headers,
        json={"message": "Which is closest?", "previous_places": places},
    )
    assert followup.status_code == 200
    assert followup.json()["followup"] is True
    assert "Grand Stay" in followup.json()["message"]


def test_ide_workspace_terminal_agent_and_security(client, monkeypatch):
    from app.providers.base import BaseAIProvider, ProviderResult

    class MockCodingAI(BaseAIProvider):
        slug = "groq"
        default_model = "llama-3.3-70b-versatile"

        async def validate_connection(self):
            return True, "connected", "Connected successfully", ["llama-3.3-70b-versatile"]

        async def list_models(self):
            return ["llama-3.3-70b-versatile"]

        async def generate_response(self, messages, model=None, **kwargs):
            return ProviderResult(
                content='{"file_path": "README.md", "content": "# Updated by Buddy Agent", "explanation": "Updated README title."}',
                model="llama-3.3-70b-versatile",
            )

        async def stream_response(self, messages, model=None, **kwargs):
            yield {"type": "delta", "content": "ok"}

    monkeypatch.setattr("app.api.v1.providers.create_provider", lambda slug, cred: MockCodingAI(cred))
    monkeypatch.setattr("app.agents.dev_agent.create_provider", lambda slug, cred: MockCodingAI(cred))

    token_a, _ = _register_user(client, "idea@example.com", "IDE A")
    token_b, _ = _register_user(client, "ideb@example.com", "IDE B")
    headers_a = {"Authorization": f"Bearer {token_a}"}
    headers_b = {"Authorization": f"Bearer {token_b}"}

    client.post("/api/v1/providers/connect", headers=headers_a, json={"provider": "groq", "api_key": "gsk_valid_1234"})

    gen = client.post(
        "/api/v1/projects/generate",
        headers=headers_a,
        json={
            "name": "IDE Test App",
            "project_type": "fullstack_web",
            "stack": {"frontendFramework": "React.js", "frontendLanguage": "JavaScript", "backendFramework": "FastAPI", "backendLanguage": "Python"},
        },
    )
    assert gen.status_code == 201
    proj_id = gen.json()["id"]

    # Path traversal blocked
    assert client.get(f"/api/v1/projects/{proj_id}/files/content?path=../../.env", headers=headers_a).status_code == 400

    # Disallowed terminal command blocked
    assert client.post(f"/api/v1/projects/{proj_id}/terminal", headers=headers_a, json={"command": "pytest && whoami"}).status_code == 400

    # Allowlisted pytest runs inside isolated project workspace
    term = client.post(f"/api/v1/projects/{proj_id}/terminal", headers=headers_a, json={"command": "pytest"})
    assert term.status_code == 200
    assert term.json()["exit_code"] == 0

    # Coding agent edits existing file
    agent_res = client.post(
        f"/api/v1/projects/{proj_id}/agent",
        headers=headers_a,
        json={"instruction": "Update README title", "active_file": "README.md"},
    )
    assert agent_res.status_code == 200
    assert agent_res.json()["modified_files"] == ["README.md"]
    assert client.get(f"/api/v1/projects/{proj_id}/files/content?path=README.md", headers=headers_a).json()["content"] == "# Updated by Buddy Agent"

    # Cross-user workspace isolation & HTML preview
    assert client.get(f"/api/v1/projects/{proj_id}/files", headers=headers_b).status_code == 404
    assert client.get(f"/api/v1/projects/{proj_id}/preview", headers=headers_a).status_code == 200
