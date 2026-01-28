import shutil
import uuid
from pathlib import Path

from docx import Document
from PyPDF2 import PdfReader
from fastapi import UploadFile, HTTPException

ALLOWED_EXTENSIONS = {"pdf", "docx", "doc", "txt", "zip"}
MAX_FILE_SIZE_MB = 8
UPLOAD_DIR = Path(__file__).resolve().parents[2] / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True)


def _extract_docx_text(file_path: Path) -> str:
    document = Document(file_path)
    return "\n".join(paragraph.text for paragraph in document.paragraphs)


def _extract_pdf_text(file_path: Path) -> str:
    reader = PdfReader(file_path)
    return "\n".join(page.extract_text() or "" for page in reader.pages)



def validate_file(upload_file: UploadFile) -> None:
    extension = upload_file.filename.split(".")[-1].lower()
    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail="File type not supported")
    upload_file.file.seek(0, 2)
    size_mb = upload_file.file.tell() / (1024 * 1024)
    upload_file.file.seek(0)
    if size_mb > MAX_FILE_SIZE_MB:
        raise HTTPException(status_code=400, detail="File exceeds size limit")


def validate_and_save(upload_file: UploadFile) -> tuple[Path, str]:
    """Validate and save the uploaded file, returning (saved_path, original_filename)."""
    validate_file(upload_file)
    original_filename = upload_file.filename or "unknown"
    extension = original_filename.split(".")[-1].lower()

    file_path = UPLOAD_DIR / f"{uuid.uuid4()}.{extension}"
    with file_path.open("wb") as buffer:
        shutil.copyfileobj(upload_file.file, buffer)
    malware_scan_stub(file_path)
    return file_path, original_filename
    
def malware_scan_stub(file_path: Path) -> None:
    # Stub for malware scanning functionality
    pass


def _extract_txt_text(file_path: Path) -> str:
    """Extract text from a plain text file."""
    try:
        return file_path.read_text(encoding="utf-8")
    except UnicodeDecodeError:
        # Fallback to latin-1 if utf-8 fails
        return file_path.read_text(encoding="latin-1")


def extract_text_from_file(file_path: Path) -> str:
    suffix = file_path.suffix.lower()
    if suffix == ".pdf":
        return _extract_pdf_text(file_path)
    if suffix == ".docx":
        return _extract_docx_text(file_path)
    if suffix == ".txt":
        return _extract_txt_text(file_path)
    if suffix == ".doc":
        # .doc files are older Word format - try to read as text or return empty
        try:
            return file_path.read_text(encoding="utf-8", errors="ignore")
        except Exception:
            return ""
    return ""
