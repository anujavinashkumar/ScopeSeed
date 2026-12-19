import logging
import tempfile
import zipfile
import threading
from datetime import datetime, timezone
from io import BytesIO
from pathlib import Path
from typing import Any
from urllib.parse import urlparse
from zoneinfo import ZoneInfo

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, Field
from fastapi import UploadFile, File
from .phone_numbers import (
    InvalidIndianPhoneNumber,
    PhoneNumberDependencyUnavailable,
    normalize_indian_phone_number,
)


app = FastAPI(title="ScopeSeed Source Extractor")
logger = logging.getLogger(__name__)
max_source_chars = 50_000
max_download_bytes = 10 * 1024 * 1024
whisper_model = None
whisper_model_lock = threading.Lock()


@app.exception_handler(Exception)
async def handle_unexpected_error(request: Request, error: Exception):
    logger.error(
        "Unhandled source API error: %s %s",
        request.method,
        request.url.path,
        exc_info=(type(error), error, error.__traceback__),
    )
    return JSONResponse(
        status_code=500,
        content={"error": "An unexpected source API error occurred."},
    )


def get_whisper_model():
    global whisper_model
    if whisper_model is not None:
        return whisper_model
    with whisper_model_lock:
        if whisper_model is None:
            from faster_whisper import WhisperModel

            whisper_model = WhisperModel("base", device="cpu", compute_type="int8", cpu_threads=4)
    return whisper_model


class SourceRequest(BaseModel):
    url: str


class PhoneNumberRequest(BaseModel):
    mobile_number: str = Field(alias="mobileNumber", min_length=1, max_length=64)


class PromptHistoryPdfEntry(BaseModel):
    prompt: str = Field(min_length=1, max_length=max_source_chars)
    output: dict[str, Any] | None = None
    created_at: datetime


class PromptHistoryPdfRequest(BaseModel):
    prompts: list[PromptHistoryPdfEntry]


@app.post("/phone/normalize")
def normalize_phone_number(request: PhoneNumberRequest):
    try:
        phone_number = normalize_indian_phone_number(request.mobile_number)
    except PhoneNumberDependencyUnavailable as error:
        raise HTTPException(
            status_code=503,
            detail="Phone number validation is unavailable because the phonenumbers package is missing.",
        ) from error
    except InvalidIndianPhoneNumber as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return {"phoneNumber": phone_number}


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
        import pymupdf

        with pymupdf.open(path) as pdf:
            return "\n\n".join(page.get_text() for page in pdf)

    if suffix == ".docx":
        from docx import Document

        document = Document(path)
        paragraphs = [paragraph.text for paragraph in document.paragraphs]
        for table in document.tables:
            for row in table.rows:
                paragraphs.append(" | ".join(cell.text for cell in row.cells))
        return "\n".join(paragraphs)

    if suffix in {".xlsx", ".xlsm"}:
        from openpyxl import load_workbook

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


@app.post("/prompt-history/pdf")
def prompt_history_pdf(request: PromptHistoryPdfRequest):
    from fpdf import FPDF
    from fpdf.errors import FPDFUnicodeEncodingException

    pdf = FPDF()
    pdf.add_page()
    pdf.set_auto_page_break(auto=True, margin=15)

    font_paths = (
        Path("/usr/share/fonts/truetype/noto/NotoSansDevanagari-Regular.ttf"),
        Path(r"C:\Windows\Fonts\Nirmala.ttf"),
        Path(r"C:\Windows\Fonts\Mangal.ttf"),
        Path(r"C:\Windows\Fonts\arial.ttf"),
    )
    font_path = next((path for path in font_paths if path.is_file()), None)
    font_family = "Helvetica"
    if font_path:
        pdf.add_font("ScopeSeed", fname=str(font_path))
        font_family = "ScopeSeed"

    def write_text(text: str, size: int = 10, style: str = ""):
        pdf.set_font(
            font_family,
            style=style if font_family == "Helvetica" else "",
            size=size,
        )
        pdf.multi_cell(
            0,
            7,
            text,
            new_x="LMARGIN",
            new_y="NEXT",
        )

    try:
        write_text("My Prompt History", 16, "B")
        pdf.ln(3)

        if not request.prompts:
            write_text("No prompts saved yet.", 11)

        for index, entry in enumerate(request.prompts, start=1):
            created_at = entry.created_at
            if created_at.tzinfo is None:
                created_at = created_at.replace(tzinfo=timezone.utc)
            local_time = created_at.astimezone(ZoneInfo("Asia/Kolkata"))

            write_text(
                f"{index}. {local_time.strftime('%d %b %Y, %I:%M %p IST')}",
                11,
                "B",
            )
            write_text("Your prompt", 10, "B")
            write_text(entry.prompt)
            if entry.output:
                output = entry.output
                goal = output.get("goal")
                write_text("Analysis and explanation", 12, "B")
                if isinstance(goal, str) and goal.strip():
                    write_text(f"Goal: {goal.strip()}")

                readiness = output.get("readiness")
                if isinstance(readiness, str) and readiness.strip():
                    write_text(
                        f"Readiness: {readiness.replace('_', ' ').title()}"
                    )

                prompt_score = output.get("prompt_score")
                if isinstance(prompt_score, dict):
                    score_values = [
                        f"{label}: {prompt_score[key]}"
                        for label, key in (
                            ("Clarity", "clarity"),
                            ("Completeness", "completeness"),
                            ("Specificity", "specificity"),
                        )
                        if isinstance(prompt_score.get(key), (int, float))
                    ]
                    if score_values:
                        write_text("Prompt score - " + ", ".join(score_values))
                    feedback = prompt_score.get("feedback")
                    if isinstance(feedback, str) and feedback.strip():
                        write_text(f"Overall explanation: {feedback.strip()}")

                finding_groups = (
                    ("Confirmed requirements", "confirmed"),
                    ("Needs clarification", "unclear"),
                    ("Missing information", "missing"),
                )
                example_finding = None
                for label, key in finding_groups:
                    findings = output.get(key)
                    if not isinstance(findings, list) or not findings:
                        continue
                    write_text(label, 11, "B")
                    for finding in findings:
                        if not isinstance(finding, dict):
                            continue
                        title = finding.get("title")
                        detail = finding.get("detail")
                        if isinstance(title, str) and title.strip():
                            write_text(title.strip(), 10, "B")
                        if isinstance(detail, str) and detail.strip():
                            write_text(detail.strip())
                        if example_finding is None and (title or detail):
                            example_finding = (title, detail)

                output_sections = (
                    ("Conditional requirements", "conditionals", "condition", ("trigger", "impact")),
                    ("Conflicts", "conflicts", "topic", ("explanation",)),
                    ("Scope exclusions", "exclusions", "scope", ("evidenceQuote",)),
                    ("Project brief", "brief", "label", ("value",)),
                    ("Deliverables", "deliverables", "title", ("detail", "status")),
                    ("Technical dependencies", "technical_dependencies", "name", ("purpose", "status")),
                    ("Handoff documentation", "handoff_documentation", "section", ("content",)),
                    ("Developer defaults", "developer_defaults", "decision", ("default",)),
                )
                for label, key, title_key, detail_keys in output_sections:
                    items = output.get(key)
                    if not isinstance(items, list) or not items:
                        continue
                    write_text(label, 11, "B")
                    for item in items:
                        if not isinstance(item, dict):
                            continue
                        title = item.get(title_key)
                        if isinstance(title, str) and title.strip():
                            write_text(title.strip(), 10, "B")
                        details = [
                            f"{detail_key.replace('_', ' ').title()}: {item[detail_key]}"
                            for detail_key in detail_keys
                            if isinstance(item.get(detail_key), str)
                            and item[detail_key].strip()
                        ]
                        if details:
                            write_text("\n".join(details))
                        if key == "deliverables":
                            criteria = item.get("acceptance_criteria")
                            if isinstance(criteria, list):
                                for criterion in criteria:
                                    if not isinstance(criterion, dict):
                                        continue
                                    check = criterion.get("check")
                                    if isinstance(check, str) and check.strip():
                                        status = criterion.get("status")
                                        status_text = (
                                            f" ({status})"
                                            if isinstance(status, str) and status
                                            else ""
                                        )
                                        write_text(
                                            f"Acceptance check{status_text}: {check.strip()}"
                                        )

                questions = output.get("questions")
                if isinstance(questions, list) and questions:
                    write_text("Clarification questions", 11, "B")
                    for question in questions:
                        if isinstance(question, dict):
                            text = question.get("question")
                            if isinstance(text, str) and text.strip():
                                write_text(f"- {text.strip()}")

                write_text("Explanation example", 11, "B")
                if example_finding:
                    title, detail = example_finding
                    example_text = " - ".join(
                        part.strip()
                        for part in (title, detail)
                        if isinstance(part, str) and part.strip()
                    )
                    write_text(example_text)
                elif isinstance(goal, str) and goal.strip():
                    write_text(f"The analysis identifies the goal as: {goal.strip()}")
                else:
                    write_text("No explanatory analysis was saved for this prompt.")
            else:
                write_text("No analysis output was saved for this prompt.")
            pdf.ln(4)
    except FPDFUnicodeEncodingException as error:
        raise HTTPException(
            status_code=422,
            detail="A prompt contains characters unsupported by the available PDF font.",
        ) from error

    return Response(
        content=bytes(pdf.output()),
        media_type="application/pdf",
    )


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
    import gdown
    import trafilatura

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
            import requests

            try:
                response = requests.get(url, timeout=20, headers={"User-Agent": "Mozilla/5.0"})
                response.raise_for_status()
                downloaded = response.text
            except requests.RequestException as error:
                raise HTTPException(status_code=502, detail=f"Unable to fetch website: {error}")
        text = trafilatura.extract(downloaded) or ""
        if not text.strip():
            from bs4 import BeautifulSoup

            soup = BeautifulSoup(downloaded, "html.parser")
            for element in soup(["script", "style", "nav", "header", "footer"]):
                element.decompose()
            text = soup.get_text("\n", strip=True)
        if not text.strip():
            raise HTTPException(status_code=422, detail="No readable text was found on this website.")

    return {"text": truncate(text)}
