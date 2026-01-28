from pathlib import Path
import zipfile
from typing import Iterable

from fastapi import HTTPException

ALLOWED_ARCHIVE_EXTENSIONS = {"zip"}
MATCHED_EXTENSIONS = {".pdf", ".docx"}


def extract_zip(uploaded_path: Path) -> Iterable[Path]:
    if uploaded_path.suffix.lower().strip(".") not in ALLOWED_ARCHIVE_EXTENSIONS:
        raise HTTPException(400, "Unsupported archive type")
    extracted: list[Path] = []
    base = uploaded_path.parent.resolve()
    with zipfile.ZipFile(uploaded_path, "r") as archive:
        for member in archive.namelist():
            if member.endswith("/"):
                continue
            target = Path(base) / member
            target = target.resolve()
            if not str(target).startswith(str(base)):
                continue
            target.parent.mkdir(parents=True, exist_ok=True)
            with open(target, "wb") as out:
                out.write(archive.read(member))
            if target.suffix.lower() in MATCHED_EXTENSIONS:
                extracted.append(target)
    return extracted


def cleanup_paths(paths: Iterable[Path]) -> None:
    for path in paths:
        try:
            if path.exists():
                path.unlink()
        except OSError:
            pass
