"""
Specialized Flask Processing Service for HabitForge.
Handles independent deterministic analytics computation and report generation
(JSON & CSV) strictly on localhost with zero database and zero external APIs.
"""
from __future__ import annotations

import os
import sys
from pathlib import Path

# Ensure repository root and bundled .pylibs are importable across container restarts
ROOT_DIR = Path(__file__).resolve().parent.parent
PYLIBS_DIR = ROOT_DIR / ".pylibs"
if PYLIBS_DIR.is_dir() and str(PYLIBS_DIR) not in sys.path:
    sys.path.insert(0, str(PYLIBS_DIR))
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from flask import Flask, jsonify, request

from habitforge_api.engine import build_report, compute_analytics, get_today_key
from habitforge_api.validators import VALID_REPORT_TYPES, is_valid_date_key

app = Flask(__name__)


@app.get("/health")
def health():
    return jsonify({"ok": True, "service": "habitforge-flask-analytics", "database": "none"})


@app.post("/analytics/compute")
def analytics_compute():
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"error": "Expected JSON object payload."}), 400

    habits = payload.get("habits")
    logs = payload.get("logs")
    if not isinstance(habits, list) or not isinstance(logs, list):
        return jsonify({"error": "habits and logs must be arrays."}), 400

    today = payload.get("today") or get_today_key()
    if not is_valid_date_key(today):
        return jsonify({"error": "today must be a valid YYYY-MM-DD date."}), 400

    week_start = payload.get("weekStart", 1)
    if week_start not in (0, 1):
        return jsonify({"error": "weekStart must be 0 or 1."}), 400

    try:
        range_days = max(7, min(365, int(payload.get("rangeDays", 30))))
    except (TypeError, ValueError):
        return jsonify({"error": "rangeDays must be an integer."}), 400

    result = compute_analytics(habits, logs, today, week_start, range_days)
    result["computedBy"] = "flask-analytics-service"
    return jsonify(result)


@app.post("/reports/build")
def reports_build():
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"error": "Expected JSON object payload."}), 400

    store = payload.get("store")
    rtype = str(payload.get("type") or "weekly")
    today = payload.get("today") or get_today_key()

    if not isinstance(store, dict):
        return jsonify({"error": "store must be a JSON object."}), 400
    if rtype not in VALID_REPORT_TYPES:
        return jsonify({"error": f"type must be one of {sorted(VALID_REPORT_TYPES)}."}), 400
    if not is_valid_date_key(today):
        return jsonify({"error": "today must be a valid YYYY-MM-DD date."}), 400

    report = build_report(store, rtype, today)
    report["processedBy"] = "flask-analytics-service"
    return jsonify(report)


if __name__ == "__main__":
    port = int(os.environ.get("FLASK_ANALYTICS_PORT", "8002"))
    app.run(host="127.0.0.1", port=port, debug=False, use_reloader=False)
