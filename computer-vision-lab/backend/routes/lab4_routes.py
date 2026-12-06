from flask import Blueprint, jsonify, request

from algorithms.lab4_surf import compare, detect, match

bp = Blueprint("lab4", __name__)


@bp.post("/api/lab4/detect")
def detect_route():
    image = request.files.get("image1") or request.files.get("image")
    if not image:
        return jsonify(error="Upload Image 1."), 400
    try:
        return jsonify(detect(image.read(), request.form.to_dict()))
    except (ValueError, RuntimeError) as error:
        return jsonify(error=str(error)), 400


@bp.post("/api/lab4/match")
def match_route():
    first, second = request.files.get("image1"), request.files.get("image2")
    if not first or not second:
        return jsonify(error="Upload Both Images To Match Features."), 400
    try:
        return jsonify(match(first.read(), second.read(), request.form.to_dict()))
    except (ValueError, RuntimeError) as error:
        return jsonify(error=str(error)), 400


@bp.post("/api/lab4/compare")
def compare_route():
    image = request.files.get("image1") or request.files.get("image")
    if not image:
        return jsonify(error="Upload An Image To Compare Algorithms."), 400
    try:
        return jsonify(compare(image.read(), request.form.to_dict()))
    except (ValueError, RuntimeError) as error:
        return jsonify(error=str(error)), 400
