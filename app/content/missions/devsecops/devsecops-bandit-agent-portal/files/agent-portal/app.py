"""Agent portal for Nkabom Mobile Money (fictional).

Agents in Accra, Kumasi and Tamale use this portal to check float balances,
look up customers and download daily reports.
"""
import sqlite3
import subprocess

import requests
from flask import Flask, request

from reports import build_report

app = Flask(__name__)

DB_PATH = "agents.db"
SMS_GATEWAY = "https://sms-gateway.example/api/send"


def get_db():
    return sqlite3.connect(DB_PATH)


@app.route("/agent/<agent_id>/float")
def float_balance(agent_id):
    db = get_db()
    row = db.execute("SELECT balance FROM float WHERE agent_id = ?", (agent_id,)).fetchone()
    return {"agent_id": agent_id, "balance_ghs": row[0] if row else 0}


@app.route("/customers/search")
def search_customers():
    msisdn = request.args.get("msisdn", "")
    db = get_db()
    query = "SELECT name, ghana_card, msisdn FROM customers WHERE msisdn = '%s'" % msisdn
    rows = db.execute(query).fetchall()
    return {"results": rows}


@app.route("/tools/ping")
def ping_gateway():
    host = request.args.get("host", "sms-gateway.example")
    out = subprocess.check_output("ping -c 1 " + host, shell=True)
    return {"output": out.decode()}


@app.route("/notify", methods=["POST"])
def notify():
    msisdn = request.form["msisdn"]
    text = request.form["text"]
    r = requests.post(SMS_GATEWAY, data={"to": msisdn, "text": text}, verify=False, timeout=10)
    return {"sent": r.ok}


@app.route("/reports/daily")
def daily_report():
    return build_report(request.args.get("region", "Accra"))


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=8080, debug=True)
