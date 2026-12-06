from pathlib import PurePosixPath

import cv2
import numpy as np
from sklearn.decomposition import PCA
from sklearn.metrics import classification_report, confusion_matrix
from sklearn.model_selection import train_test_split
from sklearn.svm import SVC

from .common import decode_image, encode_image


STATE = {"features": None, "labels": None, "pca": None, "classifier": None, "test_features": None, "test_labels": None, "predictions": None}


def _label(filename: str) -> str:
    path = PurePosixPath(filename.replace("\\", "/"))
    parent = path.parent.name
    if parent and parent != ".":
        return parent
    stem = path.stem
    return stem.split("_")[0] if "_" in stem else stem


def load_dataset(files, width: int = 100, height: int = 100) -> dict:
    samples, labels = [], []
    for uploaded in files:
        payload = uploaded.read()
        if not payload:
            continue
        image = decode_image(payload)
        gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        gray = cv2.resize(gray, (width, height), interpolation=cv2.INTER_AREA)
        samples.append(gray.reshape(-1).astype(np.float32) / 255.0)
        labels.append(_label(uploaded.filename or "face"))
    if len(samples) < 2:
        raise ValueError("Upload At Least Two Readable Facial Images.")
    STATE.update({"features": np.asarray(samples), "labels": np.asarray(labels), "width": width, "height": height, "pca": None, "classifier": None, "train_features": None, "train_labels": None, "test_features": None, "test_labels": None, "predictions": None})
    unique, counts = np.unique(labels, return_counts=True)
    return {"images": len(samples), "identities": len(unique), "classes": [{"name": str(name), "images": int(count)} for name, count in zip(unique, counts)], "width": width, "height": height}


def run_pca(components: int = 50, variance_threshold: float = 95, train_split: float = 80) -> dict:
    features, labels = STATE["features"], STATE["labels"]
    if features is None:
        raise ValueError("Load A Dataset Before Running PCA.")
    max_components = max(1, min(features.shape[0] - 1, features.shape[1]))
    pca = PCA(n_components=min(max_components, max(1, components)), svd_solver="auto", whiten=True)
    projected = pca.fit_transform(features)
    STATE["pca"] = pca
    unique_labels = np.unique(labels)
    test_ratio = max(.05, min(.9, 1 - float(train_split) / 100))
    test_count = max(1, min(len(labels) - 1, int(round(len(labels) * test_ratio))))
    stratify = labels if len(unique_labels) > 1 and np.min(np.unique(labels, return_counts=True)[1]) >= 2 else None
    try:
        x_train, x_test, y_train, y_test = train_test_split(projected, labels, test_size=test_count, random_state=42, stratify=stratify)
    except ValueError:
        x_train, x_test, y_train, y_test = train_test_split(projected, labels, test_size=test_count, random_state=42)
    STATE.update({"train_features": x_train, "test_features": x_test, "train_labels": y_train, "test_labels": y_test, "classifier": None, "predictions": None})
    variance = np.cumsum(pca.explained_variance_ratio_).tolist()
    face = np.clip(pca.components_[0].reshape(STATE["height"], STATE["width"]), -1, 1) if pca.components_.size else np.zeros((STATE["height"], STATE["width"]))
    face = cv2.normalize(face, None, 0, 255, cv2.NORM_MINMAX).astype(np.uint8)
    return {"components": int(projected.shape[1]), "explained_variance": [float(v) for v in pca.explained_variance_ratio_], "cumulative_variance": [float(v) for v in variance], "variance_threshold": float(variance_threshold), "eigenfaces_base64": encode_image(face)}


def train_classifier(kernel: str = "linear", c: float = 1.0, train_split: float = 80) -> dict:
    projected = STATE.get("train_features")
    labels = STATE.get("train_labels")
    if projected is None:
        run_pca()
        projected, labels = STATE["train_features"], STATE["train_labels"]
    if len(np.unique(labels)) < 2:
        raise ValueError("SVM Training Needs At Least Two Identity Labels. Use Folders Or Filenames To Group Faces By Identity.")
    classifier = SVC(kernel=kernel if kernel in {"linear", "rbf", "poly"} else "linear", C=max(.01, float(c)), probability=True)
    classifier.fit(projected, labels)
    STATE["classifier"] = classifier
    return {"trained": True, "kernel": classifier.kernel, "training_images": int(len(labels)), "identities": int(len(np.unique(labels))), "train_split": float(train_split)}


def evaluate() -> dict:
    classifier, features, labels = STATE.get("classifier"), STATE.get("test_features"), STATE.get("test_labels")
    if classifier is None or features is None:
        raise ValueError("Train The Classifier Before Evaluation.")
    predictions = classifier.predict(features)
    STATE["predictions"] = predictions
    return {"accuracy": float(np.mean(predictions == labels)), "classification_report": classification_report(labels, predictions, zero_division=0, output_dict=True), "confusion_matrix": confusion_matrix(labels, predictions, labels=classifier.classes_).tolist(), "identities": [str(label) for label in classifier.classes_], "predictions": [{"actual": str(actual), "predicted": str(predicted), "correct": bool(actual == predicted)} for actual, predicted in zip(labels, predictions)]}
