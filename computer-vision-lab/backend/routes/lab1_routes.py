from flask import Blueprint, jsonify, request

from algorithms.lab1_image_processing import process_image

bp = Blueprint("lab1", __name__)


@bp.post("/api/lab1/process")
def process():
    uploaded = request.files.get("image") or request.files.get("file")
    if not uploaded:
        return jsonify(error="Upload An Image."), 400
    try:
        return jsonify(process_image(uploaded.read(), request.form.to_dict()))
    except ValueError as error:
        return jsonify(error=str(error)), 400
