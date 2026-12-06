# VisionLab

The dashboard lives in `frontend/`. Its original Home, Activities, and Profile views remain in place, and the seven lab workspaces open from the activity cards.

## Start The App

For browser-based labs and the full Python API, install the backend requirements once, then start the project:

```powershell
python -m pip install -r backend/requirements.txt
python start.py
```

`start.py` opens the dashboard. If the Python vision packages are not installed, it serves the frontend by itself; Labs 1–3 still run in the browser, while API-backed operations show that the backend is unavailable.

Each laboratory workspace includes a downloadable practice input. Extract the Lab 5 face-sample ZIP and select its folder as the dataset. Lab 4 uses a matched image pair; Lab 6 also links to the Ultralytics bus photo used in its prediction examples.

## Backend Notes

- Labs 1–3 have browser-side implementations and matching API endpoints.
- Lab 4 supports SIFT and ORB when OpenCV is installed. SURF also requires an OpenCV contrib build with nonfree features enabled.
- Lab 5 expects face identity labels from dataset subfolders or filename prefixes.
- Lab 6 uses Ultralytics YOLO and may download model weights the first time it runs. Training runs in a background thread.
- Lab 7 provides threshold, Otsu, adaptive, region-based, and edge-based processing. Semantic segmentation needs a configured model.

The API can also be started directly with `python backend/app.py`.
