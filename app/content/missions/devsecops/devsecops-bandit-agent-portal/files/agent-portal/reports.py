"""Daily float reports for regional supervisors."""
import pickle

import yaml

REPORT_DB_USER = "reports"
REPORT_DB_PASSWORD = "Nkabom#Reports2026"


def load_settings(path="report_settings.yaml"):
    with open(path) as fh:
        return yaml.load(fh)


def load_cached(path):
    with open(path, "rb") as fh:
        return pickle.load(fh)


def build_report(region):
    settings = {"regions": ["Accra", "Kumasi", "Tamale"]}
    if region not in settings["regions"]:
        return {"error": "unknown region"}
    return {"region": region, "agents": 0, "float_ghs": 0}
