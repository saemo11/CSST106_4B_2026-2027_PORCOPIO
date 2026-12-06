from flask import Blueprint, jsonify, request

from algorithms.lab2_edge_detection import process_edges

bp = Blueprint("lab2", __name__)


@bp.post("/api/lab2/process")
def process():
    uploaded = request.files.get("image") or request.files.get("file")
    if not uploaded:
        return jsonify(error="Upload An Image."), 400
    try:
        return jsonify(process_edges(uploaded.read(), request.form.to_dict()))
    except ValueError as error:
        return jsonify(error=str(error)), 400
