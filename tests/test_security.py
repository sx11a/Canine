"""Fixes from the security review: sessions tied to their account, welcome credits once, the payment webhook,
upload limits, video and template files that aren't what they claim."""
import io
import zipfile
from datetime import timedelta

import jwt
from fastapi.testclient import TestClient

from tests.test_payments import FakeAsaas, balance, client_with, notify
from tests.test_web import make_client, register, upload, video  # noqa: F401 (the fixture)
from web.db import User, session, utcnow


def _delete_account(client, email):
    assert client.request("DELETE", "/api/account", json={"email": email}).status_code == 204


def test_a_deleted_accounts_session_never_opens_another_account(tmp_path):
    with make_client(tmp_path) as client:
        register(client, "eve@example.com")
        eve_id, stolen = client.get("/api/auth/me").json()["id"], client.cookies.get("pdd_session")
        _delete_account(client, "eve@example.com")

        client.cookies.clear()
        ana = register(client, "ana@example.com").json()
        assert ana["id"] != eve_id  # ids of deleted accounts aren't given again

        # Even where an id is given again (databases made before AUTOINCREMENT), a token is only good for the
        # account it was made for: one with that id but without its session key is refused.
        app, settings = client.app, client.app.state.settings
        forged = jwt.encode({"sub": str(ana["id"]), "ver": 0, "exp": utcnow() + timedelta(days=1)},
                            settings.secret_key, algorithm="HS256")
        for token in (stolen, forged):
            other = TestClient(app)
            other.cookies.set("pdd_session", token)
            assert other.get("/api/auth/me").status_code == 401


def test_log_out_ends_the_session_on_the_server(tmp_path):
    with make_client(tmp_path) as client:
        register(client)
        copy = client.cookies.get("pdd_session")
        assert client.post("/api/auth/logout").status_code == 204
        other = TestClient(client.app)
        other.cookies.set("pdd_session", copy)
        assert other.get("/api/auth/me").status_code == 401
        register(client)  # logging in again works
        assert client.get("/api/auth/me").status_code == 200


def test_accounts_from_before_session_keys_log_in_again(tmp_path):
    with make_client(tmp_path) as client:
        register(client)
        with session(client.app.state.engine) as db:
            user = db.get(User, client.get("/api/auth/me").json()["id"])
            user.session_key = None
            db.add(user)
            db.commit()
        assert client.get("/api/auth/me").status_code == 401
        register(client)
        assert client.get("/api/auth/me").status_code == 200


def test_welcome_credits_are_given_once_per_person(tmp_path):
    with make_client(tmp_path) as client:
        register(client)
        assert client.get("/api/credits").json()["balance"] == 10
        _delete_account(client, "ana@example.com")
        client.cookies.clear()
        register(client)
        assert client.get("/api/credits").json()["balance"] == 0
        client.cookies.clear()
        register(client, "bo@example.com")  # someone else still gets theirs
        assert client.get("/api/credits").json()["balance"] == 10


def test_the_webhook_checks_the_amount_and_takes_back_reversed_payments(tmp_path):
    with client_with(tmp_path, FakeAsaas()) as client:
        register(client)
        purchase = client.post("/api/payments", json={"credits": 10}).json()  # R$15.00
        reference = {"externalReference": purchase["id"]}

        notify(client, "PAYMENT_RECEIVED", payment={"id": "pay_1", "value": 1.00, **reference})
        assert balance(client) == 10  # paid less than the price: nothing added

        notify(client, "PAYMENT_RECEIVED", payment={"id": "pay_1", "value": 15.00, **reference})
        assert balance(client) == 20

        notify(client, "PAYMENT_CHARGEBACK_REQUESTED", payment={"id": "pay_1", **reference})
        notify(client, "PAYMENT_REFUNDED", payment={"id": "pay_1", **reference})  # taken back once
        assert balance(client) == 10
        assert client.get(f"/api/payments/{purchase['id']}").json()["status"] == "reversed"
        notify(client, "PAYMENT_RECEIVED", payment={"id": "pay_1", "value": 15.00, **reference})
        assert balance(client) == 10  # a late copy of the payment doesn't add them again

        # A token with characters compare_digest can't take is refused, not a server error.
        # (Sent as raw bytes: the test client only takes ASCII text in headers; browsers and Asaas may send more.)
        assert notify(client, "CHECKOUT_PAID", token="tokén".encode("latin-1")).status_code == 401


def test_uploads_per_person_are_limited(tmp_path, video):
    with make_client(tmp_path, queued_per_user=0) as client:
        register(client)
        refused = upload(client, video)
        assert refused.status_code == 429 and "aguardando" in refused.json()["detail"]
    with make_client(tmp_path / "daily", uploads_per_day=1) as client:
        register(client)
        assert upload(client, video).status_code == 201
        assert upload(client, video).status_code == 429


def test_a_playlist_named_like_a_video_is_refused(tmp_path):
    playlist = ("#EXTM3U\n#EXT-X-MEDIA-SEQUENCE:0\n#EXTINF:10.0,\nfile:///etc/passwd\n#EXT-X-ENDLIST\n").encode()
    with make_client(tmp_path) as client:
        register(client)
        for name in ("screen.mp4", "screen.avi"):
            sent = client.post("/api/runs", files={"file": (name, io.BytesIO(playlist), "video/mp4")},
                               data={"consent": "true"})
            assert sent.status_code == 415, sent.text


def test_a_template_that_unpacks_to_too_much_is_refused(tmp_path):
    bomb = io.BytesIO()
    with zipfile.ZipFile(bomb, "w", zipfile.ZIP_DEFLATED) as z:
        with z.open("word/document.xml", "w", force_zip64=True) as f:
            zeros = b"\0" * (1024 * 1024)
            for _ in range(300):
                f.write(zeros)
    with make_client(tmp_path) as client:
        register(client)
        sent = client.post("/api/templates", files={"file": ("company.docx", bomb.getvalue(), "application/zip")})
        assert sent.status_code == 413, sent.text


def test_the_api_description_is_off_unless_asked_for(tmp_path):
    with make_client(tmp_path) as client:
        assert client.get("/api/docs").status_code == 404
        assert client.get("/api/openapi.json").status_code == 404
    with make_client(tmp_path / "docs", api_docs=True) as client:
        assert client.get("/api/openapi.json").status_code == 200
