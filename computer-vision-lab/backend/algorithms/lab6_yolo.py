import threading
import uuid
import tempfile
import base64
from pathlib import Path

import cv2
import numpy as np

from .common import decode_image, encode_image

DATASETS_DIR = Path(__file__).resolve().parents[2] / "datasets"
MODEL_CACHE = {}
TRAINING_JOBS = {}
LOCK = threading.Lock()
LAST_DATASET_YAML = ""


def _yolo(model_name: str):
    try:
        from ultralytics import YOLO
    except ImportError as error:
        raise RuntimeError("Ultralytics Is Not Installed. Install Backend Requirements To Enable YOLO.") from error
    if model_name not in MODEL_CACHE:
        MODEL_CACHE[model_name] = YOLO(model_name)
    return MODEL_CACHE[model_name]


def detect(payload: bytes, model_name: str = "yolo11n.pt", confidence: float = .25, image_size: int = 640) -> dict:
    image = decode_image(payload)
    model = _yolo(model_name)
    results = model.predict(source=image, conf=max(0, min(1, confidence)), imgsz=max(128, min(2048, image_size)), verbose=False)
    result = results[0]
    annotated = result.plot()
    boxes = []
    names = result.names
    if result.boxes is not None:
        for box in result.boxes:
            cls_id = int(box.cls[0].item())
            boxes.append({"class_id": cls_id, "class_name": names.get(cls_id, str(cls_id)), "confidence": float(box.conf[0].item()), "xyxy": [float(v) for v in box.xyxy[0].tolist()]})
    return {"image_base64": encode_image(annotated), "detections": boxes, "count": len(boxes), "model": model_name}


def detect_video(payload: bytes, suffix: str, model_name: str = "yolo11n.pt", confidence: float = .25, image_size: int = 640) -> dict:
    source_path = output_path = None
    try:
        with tempfile.NamedTemporaryFile(suffix=suffix or ".mp4", delete=False) as source:
            source.write(payload)
            source_path = Path(source.name)
        capture = cv2.VideoCapture(str(source_path))
        if not capture.isOpened():
            raise ValueError("Could Not Open This Video File.")
        width = int(capture.get(cv2.CAP_PROP_FRAME_WIDTH))
        height = int(capture.get(cv2.CAP_PROP_FRAME_HEIGHT))
        fps = capture.get(cv2.CAP_PROP_FPS) or 24
        with tempfile.NamedTemporaryFile(suffix=".mp4", delete=False) as output:
            output_path = Path(output.name)
        writer = cv2.VideoWriter(str(output_path), cv2.VideoWriter_fourcc(*"mp4v"), fps, (width, height))
        model = _yolo(model_name)
        detections = []
        frame_count = 0
        while frame_count < 500:
            ok, frame = capture.read()
            if not ok:
                break
            result = model.predict(source=frame, conf=max(0, min(1, confidence)), imgsz=max(128, min(2048, image_size)), verbose=False)[0]
            writer.write(result.plot())
            if frame_count == 0 and result.boxes is not None:
                for box in result.boxes:
                    class_id = int(box.cls[0].item())
                    detections.append({"class_name": result.names.get(class_id, str(class_id)), "confidence": float(box.conf[0].item())})
            frame_count += 1
        capture.release()
        writer.release()
        if frame_count == 0:
            raise ValueError("The Video Did Not Contain Readable Frames.")
        return {"video_base64": base64.b64encode(output_path.read_bytes()).decode("ascii"), "processed_frames": frame_count, "first_frame_detections": detections, "model": model_name}
    finally:
        for path in (source_path, output_path):
            if path:
                path.unlink(missing_ok=True)


def save_dataset(files, relative_names) -> dict:
    DATASETS_DIR.mkdir(parents=True, exist_ok=True)
    folder = DATASETS_DIR / ("dataset_" + uuid.uuid4().hex[:10])
    folder.mkdir(parents=True)
    saved = []
    for uploaded, relative in zip(files, relative_names):
        safe = Path(str(relative).replace("\\", "/"))
        if safe.is_absolute() or ".." in safe.parts:
            continue
        target = folder / safe
        target.parent.mkdir(parents=True, exist_ok=True)
        uploaded.save(target)
        saved.append(str(target.relative_to(folder)))
    yaml_files = list(folder.rglob("*.yaml")) + list(folder.rglob("*.yml"))
    return {"dataset_id": folder.name, "dataset_path": str(folder), "files_saved": len(saved), "yaml_found": bool(yaml_files), "yaml_path": str(yaml_files[0]) if yaml_files else ""}


def start_training(model_name: str, dataset_path: str, epochs: int = 50, batch: int = 16) -> dict:
    requested_path = Path(dataset_path).resolve()
    if requested_path.is_file() and requested_path.suffix.lower() in {".yaml", ".yml"}:
        yaml_file = requested_path
        path = requested_path.parent
    else:
        path = requested_path
        yaml_file = next(iter(path.glob("*.yaml")), None) if path.exists() else None
        if yaml_file is None and path.exists():
            yaml_file = next(iter(path.glob("*.yml")), None)
    if not path.exists() or yaml_file is None:
        raise ValueError("Upload A YOLO Dataset Folder That Contains A Dataset YAML File.")
    job_id = uuid.uuid4().hex[:12]
    with LOCK:
        TRAINING_JOBS[job_id] = {"status": "queued", "progress": 0, "error": None, "results": None}

    def run():
        with LOCK:
            TRAINING_JOBS[job_id]["status"] = "running"
        try:
            model = _yolo(model_name)
            epoch_count = max(1, min(1000, epochs))

            def update_progress(trainer):
                completed = int(getattr(trainer, "epoch", 0)) + 1
                with LOCK:
                    if job_id in TRAINING_JOBS:
                        TRAINING_JOBS[job_id]["progress"] = min(99, round(completed / epoch_count * 100))

            model.add_callback("on_train_epoch_end", update_progress)
            result = model.train(data=str(yaml_file), epochs=epoch_count, batch=max(1, min(128, batch)), project=str(path / "runs"), name=job_id)
            summary = {"save_dir": str(result.save_dir)}
            with LOCK:
                TRAINING_JOBS[job_id].update({"status": "complete", "progress": 100, "results": summary})
        except Exception as error:
            with LOCK:
                TRAINING_JOBS[job_id].update({"status": "failed", "error": str(error)})

    threading.Thread(target=run, daemon=True).start()
    return {"job_id": job_id, "status": "queued", "message": "Training Started In A Background Task."}


def training_status(job_id: str) -> dict:
    with LOCK:
        job = TRAINING_JOBS.get(job_id)
        if job is None:
            raise ValueError("Training Job Was Not Found.")
        return {"job_id": job_id, **job}


def validate(model_name: str, dataset_path: str = "") -> dict:
    model = _yolo(model_name)
    yaml_path = Path(dataset_path)
    if not yaml_path.exists():
        raise ValueError("Provide The Dataset YAML Path To Evaluate The Model.")
    metrics = model.val(data=str(yaml_path), verbose=False)
    return {"precision": float(getattr(metrics.box, "mp", 0)), "recall": float(getattr(metrics.box, "mr", 0)), "map50": float(getattr(metrics.box, "map50", 0)), "map50_95": float(getattr(metrics.box, "map", 0))}
