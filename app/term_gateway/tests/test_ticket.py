import base64, hashlib, hmac, json, os, time

os.environ["TERM_TICKET_SECRET"] = "test-secret"
import importlib, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))
gateway = importlib.import_module("gateway")
gateway.SECRET = b"test-secret"


def mint(payload, secret=b"test-secret"):
    body = base64.urlsafe_b64encode(json.dumps(payload).encode()).decode().rstrip("=")
    sig = base64.urlsafe_b64encode(hmac.new(secret, body.encode(), hashlib.sha256).digest()).decode().rstrip("=")
    return f"{body}.{sig}"


def test_valid_ticket():
    assert gateway.verify_ticket(mint({"lab": "7", "uid": 1, "exp": time.time() + 60}))["lab"] == "7"


def test_rejects_wrong_secret_expired_and_garbage():
    import pytest
    with pytest.raises(gateway.Refused):
        gateway.verify_ticket(mint({"lab": "7", "exp": time.time() + 60}, b"other"))
    with pytest.raises(gateway.Refused):
        gateway.verify_ticket(mint({"lab": "7", "exp": time.time() - 1}))
    with pytest.raises(gateway.Refused):
        gateway.verify_ticket(mint({"lab": "../x", "exp": time.time() + 60}))
    with pytest.raises(gateway.Refused):
        gateway.verify_ticket("nonsense")
