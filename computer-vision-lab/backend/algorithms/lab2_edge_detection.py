import cv2

from .common import decode_image, image_payload


def process_edges(payload: bytes, options: dict[str, str]) -> dict:
    image = decode_image(payload)
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    if str(options.get("blur", "true")).lower() in {"true", "1", "on"}:
        gray = cv2.GaussianBlur(gray, (5, 5), 0)
    algorithm = options.get("algorithm", "sobel").lower()
    if algorithm == "canny":
        low = max(0, int(float(options.get("low", 50))))
        high = max(low, int(float(options.get("high", 120))))
        edges = cv2.Canny(gray, low, high)
    else:
        kernel = int(options.get("kernel_size", 3))
        if kernel not in {3, 5, 7}:
            kernel = 3
        gx = cv2.Sobel(gray, cv2.CV_32F, 1, 0, ksize=kernel)
        gy = cv2.Sobel(gray, cv2.CV_32F, 0, 1, ksize=kernel)
        magnitude = cv2.magnitude(gx, gy)
        edges = cv2.normalize(magnitude, None, 0, 255, cv2.NORM_MINMAX).astype("uint8")
    return image_payload(cv2.cvtColor(edges, cv2.COLOR_GRAY2BGR), algorithm=algorithm)
