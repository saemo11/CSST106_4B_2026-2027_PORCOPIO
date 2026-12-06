import cv2
import numpy as np

from .common import decode_image, image_payload


def enhance(payload: bytes, options: dict[str, str]) -> dict:
    image = decode_image(payload)
    method = options.get("technique", "equalize")
    lab = cv2.cvtColor(image, cv2.COLOR_BGR2LAB)
    luminance, a, b = cv2.split(lab)
    if method == "clahe":
        clip = max(.5, min(8.0, float(options.get("clip_limit", 2))))
        grid = max(2, min(12, int(options.get("tile_grid", 4))))
        luminance = cv2.createCLAHE(clipLimit=clip, tileGridSize=(grid, grid)).apply(luminance)
    elif method == "stretch":
        low = max(0, min(254, int(options.get("min", 0))))
        high = max(low + 1, min(255, int(options.get("max", 255))))
        source_min, source_max = int(luminance.min()), int(luminance.max())
        if source_max > source_min:
            scale = (high - low) / (source_max - source_min)
            luminance = np.clip((luminance.astype(np.float32) - source_min) * scale + low, 0, 255).astype(np.uint8)
    else:
        luminance = cv2.equalizeHist(luminance)
    output = cv2.cvtColor(cv2.merge((luminance, a, b)), cv2.COLOR_LAB2BGR)
    before = cv2.calcHist([cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)], [0], None, [256], [0, 256]).flatten().astype(int).tolist()
    after = cv2.calcHist([cv2.cvtColor(output, cv2.COLOR_BGR2GRAY)], [0], None, [256], [0, 256]).flatten().astype(int).tolist()
    return image_payload(output, technique=method, original_histogram=before, enhanced_histogram=after)
