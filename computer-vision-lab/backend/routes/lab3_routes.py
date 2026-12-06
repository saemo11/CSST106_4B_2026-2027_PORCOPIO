from flask import Blueprint, jsonify, request

from algorithms.lab3_histogram import enhance

bp = Blueprint("lab3", __name__)


@bp.post("/api/lab3/process")
def process():
    uploaded = request.files.get("image") or request.files.get("file")
    if not uploaded:
        return jsonify(error="Upload An Image."), 400
    try:
        return jsonify(enhance(uploaded.read(), request.form.to_dict()))
    except (ValueError, TypeError) as error:
        return jsonify(error=str(error)), 400
