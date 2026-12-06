from flask import Blueprint, jsonify, request

from algorithms.lab5_pca import evaluate, load_dataset, run_pca, train_classifier

bp = Blueprint("lab5", __name__)


@bp.post("/api/lab5/dataset")
def dataset():
    files = request.files.getlist("images")
    try:
        return jsonify(load_dataset(files, int(request.form.get("width", 100)), int(request.form.get("height", 100))))
    except (ValueError, TypeError) as error:
        return jsonify(error=str(error)), 400


@bp.post("/api/lab5/pca")
def pca():
    try:
        if request.files.getlist("images") and request.files.getlist("images")[0].filename:
            load_dataset(request.files.getlist("images"), int(request.form.get("width", 100)), int(request.form.get("height", 100)))
        return jsonify(run_pca(int(request.form.get("components", 50)), float(request.form.get("variance_threshold", 95)), float(request.form.get("train_split", 80))))
    except (ValueError, TypeError) as error:
        return jsonify(error=str(error)), 400


@bp.post("/api/lab5/train")
def train():
    try:
        if request.files.getlist("images") and request.files.getlist("images")[0].filename:
            load_dataset(request.files.getlist("images"), int(request.form.get("width", 100)), int(request.form.get("height", 100)))
            run_pca(train_split=float(request.form.get("train_split", 80)))
        return jsonify(train_classifier(request.form.get("kernel", "linear"), float(request.form.get("c", 1)), float(request.form.get("train_split", 80))))
    except (ValueError, TypeError) as error:
        return jsonify(error=str(error)), 400


@bp.post("/api/lab5/evaluate")
def evaluate_route():
    try:
        return jsonify(evaluate())
    except ValueError as error:
        return jsonify(error=str(error)), 400
