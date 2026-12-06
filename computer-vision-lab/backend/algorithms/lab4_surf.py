import time

import cv2

from .common import decode_image, image_payload


def create_detector(name: str, options: dict):
    name = name.upper()
    if name == "SURF":
        factory = getattr(getattr(cv2, "xfeatures2d", None), "SURF_create", None)
        if factory is None:
            raise RuntimeError("SURF is unavailable. Install an OpenCV contrib build with nonfree features enabled, or choose SIFT / ORB.")
        try:
            return factory(hessianThreshold=float(options.get("hessian_threshold", 400)), extended=False, upright=str(options.get("usurf", "false")).lower() in {"true", "1", "on"})
        except cv2.error as error:
            raise RuntimeError("SURF Is Disabled In This OpenCV Build. Choose SIFT Or ORB.") from error
    if name == "SIFT":
        return cv2.SIFT_create()
    if name == "ORB":
        return cv2.ORB_create(nfeatures=1500)
    raise ValueError("Choose SURF, SIFT, or ORB.")


def detect(payload: bytes, options: dict) -> dict:
    image = decode_image(payload)
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    detector = create_detector(options.get("algorithm", "SURF"), options)
    started = time.perf_counter()
    keypoints, descriptors = detector.detectAndCompute(gray, None)
    elapsed = (time.perf_counter() - started) * 1000
    visual = cv2.drawKeypoints(image, keypoints, None, color=(40, 220, 255), flags=cv2.DRAW_MATCHES_FLAGS_DRAW_RICH_KEYPOINTS)
    return image_payload(visual, algorithm=options.get("algorithm", "SURF"), keypoints=len(keypoints), descriptor_shape=list(descriptors.shape) if descriptors is not None else [0, 0], processing_ms=round(elapsed, 2))


def match(payload1: bytes, payload2: bytes, options: dict) -> dict:
    first, second = decode_image(payload1), decode_image(payload2)
    alg = options.get("algorithm", "ORB")
    detector = create_detector(alg, options)
    kp1, des1 = detector.detectAndCompute(cv2.cvtColor(first, cv2.COLOR_BGR2GRAY), None)
    kp2, des2 = detector.detectAndCompute(cv2.cvtColor(second, cv2.COLOR_BGR2GRAY), None)
    if des1 is None or des2 is None:
        raise ValueError("Could Not Find Enough Features In Both Images.")
    norm = cv2.NORM_HAMMING if alg.upper() == "ORB" else cv2.NORM_L2
    matcher = cv2.BFMatcher(norm, crossCheck=options.get("matcher") == "cross")
    if options.get("matcher") == "cross":
        matches = sorted(matcher.match(des1, des2), key=lambda item: item.distance)[:100]
    else:
        pairs = matcher.knnMatch(des1, des2, k=2)
        matches = [a for pair in pairs if len(pair) == 2 for a, b in [pair] if a.distance < .75 * b.distance][:100]
    visual = cv2.drawMatches(first, kp1, second, kp2, matches, None, flags=cv2.DrawMatchesFlags_NOT_DRAW_SINGLE_POINTS)
    return image_payload(visual, algorithm=alg, keypoints_image1=len(kp1), keypoints_image2=len(kp2), match_count=len(matches))


def compare(payload: bytes, options: dict) -> dict:
    image = decode_image(payload)
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    rows = []
    for algorithm in ("ORB", "SIFT", "SURF"):
        started = time.perf_counter()
        try:
            detector = create_detector(algorithm, options)
            keypoints, descriptors = detector.detectAndCompute(gray, None)
            rows.append({"algorithm": algorithm, "keypoints": len(keypoints), "descriptor_size": int(descriptors.shape[1]) if descriptors is not None else 0, "processing_ms": round((time.perf_counter() - started) * 1000, 2), "available": True})
        except Exception as error:
            rows.append({"algorithm": algorithm, "available": False, "error": str(error)})
    return {"comparison": rows}
