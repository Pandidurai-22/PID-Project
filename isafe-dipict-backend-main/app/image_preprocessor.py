from __future__ import annotations

from pathlib import Path


def preprocess_pnid_image_to_normalized(
    pnid_root: Path,
) -> Path:
    """
    Preserve uploaded P&ID image size and store as:
      pnid_root/normalized/pnid_normalized.png
    """
    # Lazy import so unit tests can run even when Pillow isn't installed
    # (the symbol-detection pipeline is gated off in tests).
    from PIL import Image

    upload_dir = pnid_root / "upload"
    normalized_dir = pnid_root / "normalized"
    normalized_dir.mkdir(parents=True, exist_ok=True)

    upload_files = [p for p in upload_dir.iterdir() if p.is_file()]
    if not upload_files:
        raise FileNotFoundError(f"No uploaded images found in {upload_dir}")

    # There should be only one uploaded file per PNID in this app.
    input_path = sorted(upload_files, key=lambda p: p.name)[0]
    out_path = normalized_dir / "pnid_normalized.png"

    with Image.open(input_path) as img:
        img = img.convert("RGB")
        # Keep original dimensions for now; only normalize output location/format.
        img.save(out_path, format="PNG")

    return out_path

