from flask import Blueprint, jsonify, request

from algorithms import lab6_yolo

bp = Blueprint("lab6", __name__)


@bp.post("/api/lab6/detect")
def detect_route():
    uploaded = request.files.get("file") or request.files.get("image")
    if not uploaded:
        return jsonify(error="Upload An Image Or Video."), 400
    try:
        if uploaded.mimetype and uploaded.mimetype.startswith("video/"):
            from pathlib import Path
            return jsonify(lab6_yolo.detect_video(uploaded.read(), Path(uploaded.filename or "clip.mp4").suffix, request.form.get("model", "yolo11n.pt"), float(request.form.get("confidence", .25)), int(request.form.get("imgsz", 640))))
        return jsonify(lab6_yolo.detect(uploaded.read(), request.form.get("model", "yolo11n.pt"), float(request.form.get("confidence", .25)), int(request.form.get("imgsz", 640))))
    except (ValueError, RuntimeError) as error:
        return jsonify(error=str(error)), 400


@bp.post("/api/lab6/dataset")
def dataset_route():
    files = request.files.getlist("files")
    if not files:
        return jsonify(error="Upload A Dataset Folder."), 400
    names = request.form.getlist("relative_names")
    if len(names) != len(files):
        names = [uploaded.filename for uploaded in files]
    try:
        info = lab6_yolo.save_dataset(files, names)
        lab6_yolo.LAST_DATASET_YAML = info.get("yaml_path", "")
        return jsonify(info)
    except (ValueError, OSError) as error:
        return jsonify(error=str(error)), 400


@bp.post("/api/lab6/train")
def train_route():
    files = request.files.getlist("files")
    names = request.form.getlist("relative_names")
    try:
        if files:
            if len(names) != len(files):
                names = [uploaded.filename for uploaded in files]
            info = lab6_yolo.save_dataset(files, names)
            lab6_yolo.LAST_DATASET_YAML = info.get("yaml_path", "")
        job = lab6_yolo.start_training(request.form.get("model", "yolo11n.pt"), lab6_yolo.LAST_DATASET_YAML, int(request.form.get("epochs", 50)), int(request.form.get("batch", 16)))
        return jsonify(job), 202
    except (ValueError, RuntimeError, OSError) as error:
        return jsonify(error=str(error)), 400


@bp.get("/api/lab6/train/status/<job_id>")
def training_status(job_id):
    try:
        return jsonify(lab6_yolo.training_status(job_id))
    except ValueError as error:
        return jsonify(error=str(error)), 404


@bp.post("/api/lab6/validate")
def validate_route():
    try:
        yaml_path = request.form.get("dataset_yaml") or lab6_yolo.LAST_DATASET_YAML
        return jsonify(lab6_yolo.validate(request.form.get("model", "yolo11n.pt"), yaml_path))
    except (ValueError, RuntimeError) as error:
        return jsonify(error=str(error)), 400
