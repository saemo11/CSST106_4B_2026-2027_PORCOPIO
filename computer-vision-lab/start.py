"""Start VisionLab with its API when dependencies are installed."""

from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
from pathlib import Path
import socket
import threading
import webbrowser


PROJECT_DIR = Path(__file__).resolve().parent
FRONTEND_DIR = PROJECT_DIR / "frontend"


class DashboardServer(ThreadingHTTPServer):
    allow_reuse_address = True


def main() -> None:
    try:
        from backend.app import app
    except Exception as error:
        app = None
        print(f"VisionLab API is unavailable: {error}")
        print("Install backend requirements with: python -m pip install -r backend/requirements.txt")

    if app is not None:
        with socket.socket() as port_probe:
            port_probe.bind(("127.0.0.1", 0))
            port = port_probe.getsockname()[1]
        url = f"http://127.0.0.1:{port}/"
        print(f"VisionLab and its API are running at {url}")
        print("Keep this window open while using the dashboard. Press Ctrl+C to stop.")
        threading.Timer(0.7, webbrowser.open, args=(url,)).start()
        try:
            app.run(host="127.0.0.1", port=port, threaded=True, debug=False, use_reloader=False)
        except KeyboardInterrupt:
            print("\nVisionLab server stopped.")
        return

    handler = partial(SimpleHTTPRequestHandler, directory=str(FRONTEND_DIR))
    server = DashboardServer(("127.0.0.1", 0), handler)
    address, port = server.server_address
    url = f"http://{address}:{port}/"
    print(f"VisionLab frontend is running at {url}")
    print("Backend-powered labs need the packages in backend/requirements.txt.")
    print("Keep this window open while using the dashboard. Press Ctrl+C to stop.")
    threading.Timer(0.7, webbrowser.open, args=(url,)).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nVisionLab server stopped.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
