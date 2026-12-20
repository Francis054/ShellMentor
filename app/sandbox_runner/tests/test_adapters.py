import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from adapters import Rejected, build  # noqa: E402

LAB = {"subnet": "172.30.0.0/24", "targets": {"juiceshop": "172.30.0.2"}}


def test_nmap_by_name_and_ip():
    assert build("nmap", {"target": "juiceshop"}, LAB)[0][-1] == "juiceshop"
    assert build("nmap", {"target": "172.30.0.2"}, LAB)[0][-1] == "172.30.0.2"


@pytest.mark.parametrize("target", ["8.8.8.8", "172.30.0.9", "google.com", "juiceshop;id", "-oN/etc/x", "", "127.0.0.1"])
def test_nmap_out_of_scope(target):
    with pytest.raises(Rejected):
        build("nmap", {"target": target}, LAB)


@pytest.mark.parametrize("url", ["http://8.8.8.8/", "http://evil.com/?q=1", "file:///etc/passwd",
                                 "http://user:pw@juiceshop/", "http://juiceshop/$(id)", "gopher://juiceshop/"])
def test_urls_out_of_scope(url):
    with pytest.raises(Rejected):
        build("nuclei", {"url": url}, LAB)


def test_sqlmap_argv_is_fixed():
    argv, _ = build("sqlmap", {"url": "http://juiceshop:3000/rest/products/search?q=a", "param": "q",
                               "level": 2, "risk": 1}, LAB)
    assert argv[:3] == ["sqlmap", "-u", "http://juiceshop:3000/rest/products/search?q=a"]
    assert "--batch" in argv and "--level=2" in argv
    with pytest.raises(Rejected):
        build("sqlmap", {"url": "http://juiceshop:3000/?q=a", "param": "q --os-shell"}, LAB)
    with pytest.raises(Rejected):
        build("sqlmap", {"url": "http://juiceshop:3000/?q=a", "param": "q", "risk": 3}, LAB)


def test_unknown_adapter():
    with pytest.raises(Rejected):
        build("bash", {"cmd": "id"}, LAB)
