"""Local Windows entry point. Bind only to the loopback interface."""
import hashlib
import errno
import os
from pathlib import Path
import socket
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parent
HOST = "127.0.0.1"


def reserve_socket():
    """Keep the selected port reserved through Uvicorn startup."""
    for port in (*range(8000, 8011), 0):
        listener = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        try:
            if hasattr(socket, "SO_EXCLUSIVEADDRUSE"):
                listener.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
            listener.bind((HOST, port))
            listener.setblocking(False)
            return listener
        except OSError as exc:
            listener.close()
            if not port or exc.errno not in (errno.EADDRINUSE, errno.EACCES, 10048, 10013):
                raise


def load_bundle():
    package = ROOT / "vendor" / "packages-win64-py313.zip"
    cache = ROOT / ".runtime"
    dest = cache / hashlib.sha256(package.read_bytes()).hexdigest()[:16]
    if not dest.exists():
        print("Preparing FinShield for first use. This can take a minute.", flush=True)
        cache.mkdir(exist_ok=True)
        with TemporaryDirectory(dir=cache) as tmp:
            unpacked = Path(tmp) / "lib"
            with ZipFile(package) as archive:
                archive.extractall(unpacked)
            if not dest.exists():
                unpacked.rename(dest)
    sys.path.insert(0, str(dest))


if __name__ == "__main__":
    os.chdir(ROOT)
    if "--bundled" in sys.argv:
        load_bundle()
    import uvicorn
    from backend.main import app

    with reserve_socket() as listener:
        port = listener.getsockname()[1]
        if port != 8000:
            print(f"Port 8000 is unavailable. Using port {port} instead.", flush=True)
        print(f"Open http://{HOST}:{port}/ after startup. Press Ctrl+C to stop.", flush=True)
        server = uvicorn.Server(uvicorn.Config(app, host=HOST, port=port))
        server.run(sockets=[listener])
        if not server.started:
            sys.exit(1)
