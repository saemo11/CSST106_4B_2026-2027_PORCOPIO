from flask import Blueprint, jsonify, request

from algorithms.lab7_segmentation import segment

bp = Blueprint("lab7", __name__)


@bp.post("/api/lab7/process")
def process():
    uploaded = request.files.get("image") or request.files.get("file")
    if not uploaded:
        return jsonify(error="Upload An Image."), 400
    ground_truth = request.files.get("ground_truth")
    try:
        return jsonify(segment(uploaded.read(), request.form.to_dict(), ground_truth.read() if ground_truth else b""))
    except (ValueError, RuntimeError, TypeError) as error:
        return jsonify(error=str(error)), 400
