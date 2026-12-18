import tempfile
import zipfile
from io import BytesIO
from pathlib import Path
from urllib.parse import urlparse

import gdown
import pymupdf
import trafilatura
import requests
from bs4 import BeautifulSoup
from docx import Document
from fastapi import FastAPI, HTTPException
from openpyxl import load_workbook
from pydantic import BaseModel
from fastapi import UploadFile, File
from faster_whisper import WhisperModel


app = FastAPI(title="ScopeSeed Source Extractor")
max_source_chars = 50_000
max_download_bytes = 10 * 1024 * 1024
whisper_model = None


def get_whisper_model():
    global whisper_model
    if whisper_model is None:
        whisper_model = WhisperModel("base", device="cpu", compute_type="int8", cpu_threads=4)
    return whisper_model


class SourceRequest(BaseModel):
    url: str


def google_drive_id(url: str) -> str | None:
    parsed = urlparse(url)
    if parsed.hostname not in {
        "drive.google.com",
        "docs.google.com",
        "sheets.google.com",
        "slides.google.com",
    }:
        return None

    parts = parsed.path.split("/")
    for index, part in enumerate(parts):
        if part == "d" and index + 1 < len(parts):
            return parts[index + 1]

    for pair in parsed.query.split("&"):
        key, value = pair.split("=", 1) if "=" in pair else ("", "")
        if key == "id":
            return value
    return None


def google_drive_download_url(url: str) -> tuple[str, str]:
    parsed = urlparse(url)
    file_id = google_drive_id(url)
    if not file_id:
        raise ValueError("Enter a valid Google Drive or Google Docs link.")

    if parsed.hostname == "docs.google.com" and "/document/" in parsed.path:
        return f"https://docs.google.com/document/d/{file_id}/export?format=txt", ".txt"
    if parsed.hostname in {"docs.google.com", "sheets.google.com"} and "/spreadsheets/" in parsed.path:
        return f"https://docs.google.com/spreadsheets/d/{file_id}/export?format=csv", ".csv"
    if "/presentation/" in parsed.path:
        return f"https://docs.google.com/presentation/d/{file_id}/export?format=txt", ".txt"
    return f"https://drive.google.com/uc?export=download&id={file_id}", ""


def truncate(text: str) -> str:
    text = text.strip()
    if len(text) > max_source_chars:
        return text[:max_source_chars] + "\n\n[Source text truncated to 50,000 characters.]"
    return text


def extract_downloaded_file(path: Path) -> str:
    suffix = path.suffix.lower()

    if not suffix:
        raw = path.read_bytes()
        if len(raw) > max_download_bytes:
            raise ValueError("The Google Drive file is larger than 10 MB.")
        if raw.startswith(b"%PDF"):
            suffix = ".pdf"
        elif raw.startswith(b"PK"):
            try:
                with zipfile.ZipFile(BytesIO(raw), "r") as archive:
                    names = set(archive.namelist())
                    if "word/document.xml" in names:
                        suffix = ".docx"
                    elif "xl/workbook.xml" in names:
                        suffix = ".xlsx"
            except zipfile.BadZipFile:
                pass
        else:
            text = raw.decode("utf-8", errors="replace").lstrip()
            lower = text.lower()
            if lower.startswith("<html") or "accounts.google.com" in lower:
                raise ValueError(
                    "Google Drive returned a sign-in or permission page. "
                    "Set the file sharing to 'Anyone with the link'."
                )
            if text:
                return text

    if suffix == ".pdf":
        with pymupdf.open(path) as pdf:
            return "\n\n".join(page.get_text() for page in pdf)

    if suffix == ".docx":
        document = Document(path)
        paragraphs = [paragraph.text for paragraph in document.paragraphs]
        for table in document.tables:
            for row in table.rows:
                paragraphs.append(" | ".join(cell.text for cell in row.cells))
        return "\n".join(paragraphs)

    if suffix in {".xlsx", ".xlsm"}:
        workbook = load_workbook(path, read_only=True, data_only=True)
        sheets = []
        for sheet in workbook.worksheets:
            rows = []
            for row in sheet.iter_rows(values_only=True):
                values = ["" if value is None else str(value) for value in row]
                if any(values):
                    rows.append(" | ".join(values))
            if rows:
                sheets.append(f"[Sheet: {sheet.title}]\n" + "\n".join(rows))
        return "\n\n".join(sheets)

    if suffix in {".txt", ".csv", ".md"}:
        return path.read_text(encoding="utf-8", errors="replace")

    raise ValueError("Unsupported Google Drive file type. Use PDF, DOCX, XLSX, TXT, CSV, or Markdown.")


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/voice/transcribe")
async def transcribe_voice(audio: UploadFile = File(...)):
    if audio.size and audio.size > 25 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Voice recording is too large.")
    audio_bytes = await audio.read()
    if not audio_bytes:
        raise HTTPException(status_code=400, detail="No voice audio was recorded.")

    original_name = (audio.filename or "").lower()
    extension = Path(original_name).suffix
    if extension not in {".webm", ".wav", ".mp3", ".m4a", ".ogg", ".flac", ".aac"}:
        extension = ".webm"
    with tempfile.NamedTemporaryFile(suffix=extension, delete=False) as recording:
        recording.write(audio_bytes)
        recording_path = recording.name

    try:
        model = get_whisper_model()
        segments, _ = model.transcribe(
            recording_path,
            language=None,
            beam_size=1,
            best_of=1,
            vad_filter=True,
            condition_on_previous_text=False,
        )
        text = " ".join(segment.text.strip() for segment in segments).strip()
        if not text:
            raise HTTPException(status_code=422, detail="No speech could be recognized.")
        return {"text": text}
    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(status_code=502, detail=f"Voice transcription failed: {error}")
    finally:
        Path(recording_path).unlink(missing_ok=True)


@app.post("/source/fetch")
def fetch_source(request: SourceRequest):
    url = request.url.strip()
    if not url:
        raise HTTPException(status_code=400, detail="Enter a URL.")

    if google_drive_id(url):
        try:
            with tempfile.TemporaryDirectory() as folder:
                download_url, forced_suffix = google_drive_download_url(url)
                output = Path(folder) / (
                    f"scope-seed-source{forced_suffix}" if forced_suffix else "scope-seed-source"
                )
                downloaded = gdown.download(
                    url=download_url,
                    output=str(output),
                    quiet=True,
                    timeout=30,
                    retries=2,
                )
                if not downloaded:
                    raise ValueError("Google Drive file download failed.")

                downloaded_path = Path(downloaded)
                suffix = downloaded_path.suffix.lower()

                text = extract_downloaded_file(downloaded_path)
        except ValueError as error:
            raise HTTPException(status_code=422, detail=str(error))
        except Exception as error:
            raise HTTPException(
                status_code=502,
                detail=f"Could not download the Google Drive file: {error}",
            )
    else:
        downloaded = trafilatura.fetch_url(url)
        if not downloaded:
            try:
                response = requests.get(url, timeout=20, headers={"User-Agent": "Mozilla/5.0"})
                response.raise_for_status()
                downloaded = response.text
            except requests.RequestException as error:
                raise HTTPException(status_code=502, detail=f"Unable to fetch website: {error}")
        text = trafilatura.extract(downloaded) or ""
        if not text.strip():
            soup = BeautifulSoup(downloaded, "html.parser")
            for element in soup(["script", "style", "nav", "header", "footer"]):
                element.decompose()
            text = soup.get_text("\n", strip=True)
        if not text.strip():
            raise HTTPException(status_code=422, detail="No readable text was found on this website.")

    return {"text": truncate(text)}
