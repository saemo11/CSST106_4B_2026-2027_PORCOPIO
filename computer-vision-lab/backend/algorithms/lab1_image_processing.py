import math

import cv2
import numpy as np

from .common import decode_image, image_payload


def process_image(payload: bytes, options: dict[str, str]) -> dict:
    image = decode_image(payload)
    height, width = image.shape[:2]
    operation = options.get("operation", "gray")

    if operation == "gray":
        gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        result = cv2.cvtColor(gray, cv2.COLOR_GRAY2BGR)
    elif operation == "pixel":
        x = int(options.get("x", 0))
        y = int(options.get("y", 0))
        if not (0 <= x < width and 0 <= y < height):
            raise ValueError("Pixel coordinate is outside the image.")
        color = options.get("color", "#ff3355").lstrip("#")
        if len(color) != 6:
            raise ValueError("Pixel color must be a six digit hex value.")
        rgb = tuple(int(color[i:i + 2], 16) for i in (0, 2, 4))
        result = image.copy()
        result[y, x] = (rgb[2], rgb[1], rgb[0])
    elif operation == "crop":
        x = max(0, min(width - 1, int(options.get("x", 0))))
        y = max(0, min(height - 1, int(options.get("y", 0))))
        crop_width = max(1, min(width - x, int(options.get("width", width))))
        crop_height = max(1, min(height - y, int(options.get("height", height))))
        result = image[y:y + crop_height, x:x + crop_width].copy()
    elif operation == "resize":
        out_width = max(1, min(4096, int(options.get("width", width))))
        out_height = max(1, min(4096, int(options.get("height", height))))
        result = cv2.resize(image, (out_width, out_height), interpolation=cv2.INTER_AREA if out_width < width else cv2.INTER_CUBIC)
    elif operation == "rotate":
        angle = float(options.get("angle", 90))
        radians = math.radians(angle)
        out_width = int(abs(width * math.cos(radians)) + abs(height * math.sin(radians)))
        out_height = int(abs(height * math.cos(radians)) + abs(width * math.sin(radians)))
        matrix = cv2.getRotationMatrix2D((width / 2, height / 2), angle, 1.0)
        matrix[0, 2] += out_width / 2 - width / 2
        matrix[1, 2] += out_height / 2 - height / 2
        result = cv2.warpAffine(image, matrix, (max(1, out_width), max(1, out_height)))
    else:
        raise ValueError("Unsupported image operation.")

    return image_payload(result, operation=operation, channels=int(image.shape[2]), original_width=width, original_height=height)
