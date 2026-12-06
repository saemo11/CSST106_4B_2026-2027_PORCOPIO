import base64
from typing import Any

import cv2
import numpy as np


def decode_image(payload: bytes) -> np.ndarray:
    image = cv2.imdecode(np.frombuffer(payload, dtype=np.uint8), cv2.IMREAD_COLOR)
    if image is None:
        raise ValueError("The uploaded file is not a supported image.")
    return image


def encode_image(image: np.ndarray) -> str:
    ok, encoded = cv2.imencode(".png", image)
    if not ok:
        raise ValueError("Could not encode the processed image.")
    return base64.b64encode(encoded.tobytes()).decode("ascii")


def image_payload(image: np.ndarray, **extra: Any) -> dict[str, Any]:
    height, width = image.shape[:2]
    return {
        "image_base64": encode_image(image),
        "width": int(width),
        "height": int(height),
        **extra,
    }
