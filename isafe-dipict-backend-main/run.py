"""Start the API on a configurable port (default 8000)."""
import os
import sys

if __name__ == "__main__":
    port_raw = os.getenv("PORT", "8002").strip()
    try:
        port = int(port_raw)
    except ValueError:
        print(f"Invalid PORT={port_raw!r}. Must be an integer.", file=sys.stderr)
        raise SystemExit(2)
    if not (1 <= port <= 65535):
        print(f"Invalid PORT={port}. Must be between 1 and 65535.", file=sys.stderr)
        raise SystemExit(2)

    print(f"Starting on http://0.0.0.0:{port}  (docs: http://0.0.0.0:{port}/docs)")
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=port, reload="--reload" in sys.argv)
