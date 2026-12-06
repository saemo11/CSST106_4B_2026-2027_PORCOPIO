https://github.com/saemo11/CSST106_LAB_EXPERIMENTS_PORCOPIO.git"""Flask API and static frontend host for VisionLab."""

import sys
from pathlib import Path

from flask import Flask, jsonify, send_from_directory

BACKEND_DIR = Path(__file__).resolve().parent
PROJECT_DIR = BACKEND_DIR.parent
FRONTEND_DIR = PROJECT_DIR / "frontend"

if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from routes.lab1_routes import bp as lab1_bp
from routes.lab2_routes import bp as lab2_bp
from routes.lab3_routes import bp as lab3_bp
from routes.lab4_routes import bp as lab4_bp
from routes.lab5_routes import bp as lab5_bp
from routes.lab6_routes import bp as lab6_bp
from routes.lab7_routes import bp as lab7_bp

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 1024 * 1024 * 1024

for blueprint in (lab1_bp, lab2_bp, lab3_bp, lab4_bp, lab5_bp, lab6_bp, lab7_bp):
    app.register_blueprint(blueprint)


@app.get("/api/health")
def health():
    return jsonify(status="ok", service="VisionLab API", laboratories=7)


@app.get("/")
def home():
    return send_from_directory(FRONTEND_DIR, "index.html")


@app.get("/<path:asset>")
def frontend_asset(asset):
    if asset.startswith("api/"):
        return jsonify(error="API Endpoint Not Found."), 404
    return send_from_directory(FRONTEND_DIR, asset)


@app.errorhandler(413)
def request_too_large(_error):
    return jsonify(error="Upload Is Too Large. Keep Requests Under 1 GB."), 413


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=8000, threaded=True, debug=False)
