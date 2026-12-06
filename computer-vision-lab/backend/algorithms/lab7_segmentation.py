import cv2
import numpy as np

from .common import decode_image, encode_image


def _otsu(gray: np.ndarray) -> int:
    return int(cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)[0])


def segment(payload: bytes, options: dict[str, str], ground_truth: bytes = b"") -> dict:
    image = decode_image(payload)
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    method = options.get("method", "threshold")
    threshold_mode = options.get("threshold_mode", "global")
    threshold_value = max(0, min(255, int(float(options.get("threshold", 128)))))

    if method == "threshold":
        if threshold_mode == "otsu":
            threshold_value, mask = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
        elif threshold_mode == "adaptive":
            block = max(3, min(81, int(options.get("block_size", 11))))
            if block % 2 == 0:
                block += 1
            mask = cv2.adaptiveThreshold(gray, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY, block, float(options.get("offset", 5)))
        else:
            _, mask = cv2.threshold(gray, threshold_value, 255, cv2.THRESH_BINARY)
    elif method == "edge":
        values = [int(part.strip()) for part in options.get("canny_thresholds", "50,150").split(",")[:2]]
        low, high = (values + [150, 150])[:2]
        mask = cv2.Canny(cv2.GaussianBlur(gray, (5, 5), 0), low, max(low, high))
    elif method == "region":
        if options.get("region_algorithm") == "watershed":
            _, binary = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
            kernel = np.ones((3, 3), np.uint8)
            opening = cv2.morphologyEx(binary, cv2.MORPH_OPEN, kernel, iterations=2)
            sure_background = cv2.dilate(opening, kernel, iterations=3)
            distance = cv2.distanceTransform(opening, cv2.DIST_L2, 5)
            ratio = max(.1, min(.9, float(options.get("watershed_threshold", .5))))
            _, sure_foreground = cv2.threshold(distance, ratio * distance.max(), 255, 0)
            sure_foreground = np.uint8(sure_foreground)
            unknown = cv2.subtract(sure_background, sure_foreground)
            _, markers = cv2.connectedComponents(sure_foreground)
            markers = markers + 1
            markers[unknown == 255] = 0
            markers = cv2.watershed(image.copy(), markers)
            mask = np.where(markers > 1, 255, 0).astype(np.uint8)
        else:
            x = max(0, min(image.shape[1] - 1, int(options.get("seed_x", 0))))
            y = max(0, min(image.shape[0] - 1, int(options.get("seed_y", 0))))
            tolerance = max(1, min(80, int(options.get("tolerance", 20))))
            flood = image.copy()
            flood_mask = np.zeros((image.shape[0] + 2, image.shape[1] + 2), np.uint8)
            cv2.floodFill(flood, flood_mask, (x, y), (255, 255, 255), (tolerance,) * 3, (tolerance,) * 3, flags=4 | cv2.FLOODFILL_MASK_ONLY | (255 << 8))
            mask = flood_mask[1:-1, 1:-1]
            mask = np.where(mask > 0, 255, 0).astype(np.uint8)
    elif method == "semantic":
        raise RuntimeError("Semantic Segmentation Needs A Configured Model. Choose Thresholding, Region-Based, Or Edge-Based Segmentation Until A Model Is Installed.")
    else:
        raise ValueError("Choose A Supported Segmentation Method.")

    overlay = image.copy()
    color = np.zeros_like(image)
    color[:, :] = (70, 230, 165)
    active = mask > 0
    overlay[active] = cv2.addWeighted(image[active], .45, color[active], .55, 0)
    iou = None
    if ground_truth:
        target = decode_image(ground_truth)
        target = cv2.resize(cv2.cvtColor(target, cv2.COLOR_BGR2GRAY), (mask.shape[1], mask.shape[0])) > 0
        pred = active
        union = np.logical_or(target, pred).sum()
        iou = float(np.logical_and(target, pred).sum() / union) if union else 1.0
    return {"method": method, "threshold": int(threshold_value), "mask_base64": encode_image(mask), "image_base64": encode_image(overlay), "iou": iou}
