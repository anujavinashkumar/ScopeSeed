import { GuestRegistrationDialog } from "../../auth/components/GuestRegistrationDialog";
import { useEffect, useRef, useState, type ChangeEvent, type ClipboardEvent } from "react";
import { Mic, Square } from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  findings,
  review,
  type Status,
} from "../../../shared/data/homepageExamples";
import { extractPdfText } from "../../../shared/utils/extractPdfText";
import { extractDocxText } from "../../../shared/utils/extractDocxText";
import {
  analyzeGuestRequest,
  GuestAllowanceUsed,
} from "../../../shared/utils/guestAnalysis";
import {
  createEmptyPromptAnalysis,
  type PromptAnalysis,
} from "../../../shared/utils/promptReport";
import { routes } from "../../../app/routes";
import { StatusLabel, Tabs } from "../../../shared/components/shared";

type SourceMessage = {
  kind: "success" | "error";
  text: string;
};

export function RequestTransformation({
  id = "examples",
  title = "Explore an example",
  description = "One clothing website request. A clearer direction.",
  variant = "example",
  sampleNote = "Predefined sample · not live analysis",
}: {
  id?: string;
  title?: string;
  description?: string;
  variant?: "example" | "quality";
  sampleNote?: string;
}) {
  const [selected, setSelected] = useState<Status>("confirmed");
  return (
    <div
      className={`transformation${variant === "quality" ? " quality-transformation" : ""}`}
      id={id}
      tabIndex={-1}
    >
      <div className="demo-caption">
        <span className="example-label">{title}</span>
        <span>{description}</span>
        {sampleNote ? <span className="sample-note">{sampleNote}</span> : null}
      </div>
      {variant === "quality" ? (
        <PromptInputPanel id={id} />
      ) : (
        <div className="transformation-flow">
          <article className="request-sheet">
            <div className="sheet-label">
              <span className="mini-icon" aria-hidden="true">
                ≋
              </span>
              <h3>Client Request</h3>
              <span className="note-label">The starting point</span>
            </div>
            <blockquote>
              I need a{" "}
              <mark
                className={selected === "unclear" ? "unclear highlighted" : ""}
              >
                modern
              </mark>{" "}
              <mark
                className={
                  selected === "confirmed" ? "confirmed highlighted" : ""
                }
              >
                clothing website
              </mark>{" "}
              with{" "}
              <mark
                className={
                  selected === "confirmed" ? "confirmed highlighted" : ""
                }
              >
                online payment
              </mark>
              .{" "}
              <mark
                className={selected === "unclear" ? "unclear highlighted" : ""}
              >
                Add customer login if necessary
              </mark>
              . Make it{" "}
              <mark
                className={selected === "unclear" ? "unclear highlighted" : ""}
              >
                premium
              </mark>{" "}
              and deliver it{" "}
              <mark
                className={selected === "unclear" ? "unclear highlighted" : ""}
              >
                ASAP
              </mark>
              .{" "}
              <mark
                className={
                  selected === "confirmed" ? "confirmed highlighted" : ""
                }
              >
                I don’t need a blog
              </mark>
              .
            </blockquote>
            <p className="source-note">
              {selected === "missing"
                ? "Missing decisions have no source phrase."
                : "Highlighted phrases are the source evidence."}
            </p>
          </article>
          <div className="connection" aria-hidden="true">
            <svg viewBox="0 0 66 230">
              <path d="M0 115H22Q34 115 34 80V35Q34 20 66 20M0 115H66M0 115H22Q34 115 34 150V195Q34 210 66 210" />
              <circle cx="34" cy="115" r="5" />
            </svg>
          </div>
          <article className="review-sheet">
            <div className="sheet-label">
              <span className="mini-icon" aria-hidden="true">
                ⌘
              </span>
              <h3>Requirement Review</h3>
            </div>
            <div
              className="classification-controls"
              aria-label="Select a requirement classification"
            >
              {(["confirmed", "unclear", "missing"] as Status[]).map(
                (status) => (
                  <button
                    className={`classification ${status}`}
                    key={status}
                    aria-pressed={selected === status}
                    onClick={() => setSelected(status)}
                  >
                    <StatusLabel status={status} />
                    <span className="count">{review[status].length}</span>
                  </button>
                ),
              )}
            </div>
            <ul className="review-list" aria-live="polite">
              {review[selected].map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </article>
          <div className="connection final-connection" aria-hidden="true">
            <svg viewBox="0 0 66 230">
              <path d="M0 115H66" />
              <circle cx="33" cy="115" r="5" />
            </svg>
          </div>
          <article className="brief-sheet">
            <div className="sheet-label">
              <span className="mini-icon" aria-hidden="true">
                ▤
              </span>
              <h3>Project Brief</h3>
              <span className="note-label">A shared direction</span>
            </div>
            <h4>Clothing website</h4>
            <div className="brief-entry">
              <span>Confirmed scope</span>
              <p>Clothing website with online payment.</p>
            </div>
            <div className="brief-entry">
              <span>To Be Confirmed</span>
              <p>
                Visual direction, customer login, deadline and payment provider.
              </p>
            </div>
            <div className="brief-exclusion">Excluded from scope: blog</div>
          </article>
        </div>
      )}
      <div className="demo-foot">
        <span>
          {variant === "quality"
            ? "PDF and DOCX text is extracted locally. Public Google Drive text is added to the source box."
            : "From the client’s words to your next conversation."}
        </span>
        <a href="#outputs">Explore the project outputs</a>
      </div>
    </div>
  );
}

type PromptDraft = {
  requestText: string;
  references: string[];
  sourceFileName: string | null;
  linkValue: string;
};
const promptDraftKey = "scopeseed-home-prompt-draft";
function readPromptDraft(): PromptDraft {
  try {
    const value = JSON.parse(sessionStorage.getItem(promptDraftKey) ?? "null");
    if (
      value &&
      typeof value.requestText === "string" &&
      Array.isArray(value.references) &&
      value.references.every(
        (item: unknown) =>
          typeof item === "string" && item.startsWith("https://"),
      ) &&
      (value.sourceFileName === null ||
        typeof value.sourceFileName === "string") &&
      typeof value.linkValue === "string"
    )
      return value;
  } catch {
    /* Draft persistence is optional. */
  }
  return {
    requestText: "",
    references: [],
    sourceFileName: null,
    linkValue: "",
  };
}

function PromptInputPanel({ id }: { id: string }) {
  const navigate = useNavigate();
  const [savedDraft] = useState(readPromptDraft);
  const [requestText, setRequestText] = useState(savedDraft.requestText);
  const [sourceFileName, setSourceFileName] = useState<string | null>(
    savedDraft.sourceFileName,
  );
  const [isReadingFile, setIsReadingFile] = useState(false);
  const [uploadMessage, setUploadMessage] = useState<SourceMessage | null>(
    null,
  );
  const [linkValue, setLinkValue] = useState(savedDraft.linkValue);
  const [references, setReferences] = useState<string[]>(savedDraft.references);
  const [linkMessage, setLinkMessage] = useState<SourceMessage | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const voiceChunksRef = useRef<Blob[]>([]);
  const voiceInitialTextRef = useRef("");
  const voiceRequestRef = useRef<Promise<void>>(Promise.resolve());
  const speechRecognitionRef = useRef<{
    continuous: boolean;
    interimResults: boolean;
    lang: string;
    start: () => void;
    stop: () => void;
  } | null>(null);
  const liveVoiceTextRef = useRef("");

  const registrationDialog = useRef<HTMLDialogElement>(null);
  const submitButton = useRef<HTMLButtonElement>(null);
  const submitting = useRef(false);
  useEffect(() => {
    try {
      sessionStorage.setItem(
        promptDraftKey,
        JSON.stringify({ requestText, references, sourceFileName, linkValue }),
      );
    } catch {
      /* Keep the current editor usable when storage is unavailable. */
    }
  }, [requestText, references, sourceFileName, linkValue]);
  function closeRegistration() {
    registrationDialog.current?.close();
    submitButton.current?.focus();
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;

    const fileName = file.name.toLocaleLowerCase();
    const isPdf = file.type === "application/pdf" || fileName.endsWith(".pdf");
    const isDocx =
      file.type ===
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
      fileName.endsWith(".docx");
    if (!isPdf && !isDocx) {
      setUploadMessage({
        kind: "error",
        text: "Choose a PDF or DOCX file.",
      });
      input.value = "";
      return;
    }

    setUploadMessage(null);
    setIsReadingFile(true);
    try {
      let text: string;
      let warnings: string[] = [];

      if (isPdf) {
        text = await extractPdfText(file);
      } else {
        const extracted = await extractDocxText(file);
        text = extracted.text;
        warnings = extracted.warnings;
      }

      if (!text.trim()) {
        throw new Error(
          isPdf
            ? "No selectable text was found. Scanned or image-only PDFs are not supported."
            : "No text was found in the DOCX file.",
        );
      }
      if (
        requestText.trim() &&
        requestText !== text &&
        !window.confirm(
          "Replace your current text with this document? Cancel to keep your draft.",
        )
      )
        return;
      setRequestText(text);
      setSourceFileName(file.name);
      const warningMessage = warnings.length
        ? ` Import warnings: ${warnings.join(" ")}`
        : "";
      setUploadMessage({
        kind: "success",
        text: `Text extracted from ${file.name}.${warningMessage}`,
      });
    } catch (error) {
      const detail =
        error instanceof Error ? error.message : "Unknown file parsing error.";
      setUploadMessage({
        kind: "error",
        text: `Could not read ${file.name}. ${detail}`,
      });
    } finally {
      setIsReadingFile(false);
      input.value = "";
    }
  }

  async function handleVoiceFileChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;

    const fileName = file.name.toLowerCase();
    const supported =
      file.type.startsWith("audio/") ||
      [".mp3", ".wav", ".m4a", ".ogg", ".flac", ".aac", ".webm"].some((extension) =>
        fileName.endsWith(extension),
      );
    if (!supported) {
      setUploadMessage({
        kind: "error",
        text: "Choose MP3, WAV, M4A, OGG, FLAC, AAC, or WebM.",
      });
      input.value = "";
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setUploadMessage({
        kind: "error",
        text: "Choose a voice recording smaller than 25 MB.",
      });
      input.value = "";
      return;
    }

    setUploadMessage(null);
    setIsReadingFile(true);
    try {
      const form = new FormData();
      form.append("audio", file, file.name);
      const response = await fetch("/api/source/voice/transcribe", {
        method: "POST",
        body: form,
        signal: AbortSignal.timeout(120000),
      });
      const result = (await response.json().catch(() => null)) as {
        text?: string;
        detail?: string;
        error?: string;
      } | null;
      if (!response.ok) {
        throw new Error(
          result?.detail || result?.error || "Voice transcription failed.",
        );
      }
      if (!result?.text) throw new Error("No speech could be recognized.");
      const voiceText = result.text;
      setRequestText((current) =>
        current.trim() ? `${current.trim()} ${voiceText}` : voiceText,
      );
      setSourceFileName(file.name);
      setUploadMessage({
        kind: "success",
        text: `Voice text extracted from ${file.name}.`,
      });
    } catch (error) {
      setUploadMessage({
        kind: "error",
        text:
          error instanceof Error
            ? error.message
            : "Voice transcription failed.",
      });
    } finally {
      setIsReadingFile(false);
      input.value = "";
    }
  }

  function updateRequestText(value: string) {
    setRequestText(value);
    setUploadMessage(null);
  }

  function clearPrompt() {
    if (
      (requestText.trim() || references.length || linkValue.trim()) &&
      !window.confirm("Clear this prompt and its references?")
    )
      return;
    setRequestText("");
    setSourceFileName(null);
    setUploadMessage(null);
    setLinkValue("");
    setReferences([]);
    setLinkMessage(null);
  }

  async function addLinkReference() {
    let url: URL;
    try {
      url = new URL(linkValue.trim());
    } catch {
      setLinkMessage({
        kind: "error",
        text: "Enter a valid HTTPS link.",
      });
      return;
    }

    if (url.protocol !== "https:") {
      setLinkMessage({
        kind: "error",
        text: "Only HTTPS links can be added.",
      });
      return;
    }

    setIsReadingFile(true);
    setLinkMessage(null);
    try {
      const response = await fetch("/api/source/fetch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.href }),
        signal: AbortSignal.timeout(25000),
      });
      const result = (await response.json().catch(() => null)) as {
        text?: string;
        error?: string;
        detail?: string;
      } | null;
      if (!response.ok)
        throw new Error(
          result?.detail || result?.error || "The source URL could not be fetched.",
        );
      if (!result?.text)
        throw new Error("No readable text was found at this source.");
      const sourceText = result.text;
      setRequestText((current) =>
        current.trim() ? `${current.trim()}\n\n${sourceText}` : sourceText,
      );
      setReferences((current) =>
        current.includes(url.href) ? current : [...current, url.href],
      );
      setLinkValue("");
      setSourceFileName(url.hostname);
      setLinkMessage({
        kind: "success",
        text: "Source text added to the source box.",
      });
    } catch (error) {
      setLinkMessage({
        kind: "error",
        text:
          error instanceof Error
            ? error.message
            : "The source URL could not be fetched.",
      });
    } finally {
      setIsReadingFile(false);
    }
  }

  function removeLinkReference(reference: string) {
    setReferences((current) => current.filter((item) => item !== reference));
  }

  function directSourceUrl(value: string): URL | null {
    const trimmed = value.trim();
    if (!/^https?:\/\//i.test(trimmed) || /\s/.test(trimmed)) return null;
    try {
      const url = new URL(trimmed);
      return url.protocol === "https:" || url.protocol === "http:" ? url : null;
    } catch {
      return null;
    }
  }

  async function fetchSourceText(url: URL): Promise<{ text: string; href: string }> {
    setIsReadingFile(true);
    setUploadMessage(null);
    try {
      const response = await fetch("/api/source/fetch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.href }),
        signal: AbortSignal.timeout(25000),
      });
      const result = (await response.json().catch(() => null)) as {
        text?: string;
        error?: string;
        detail?: string;
      } | null;
      if (!response.ok) {
        throw new Error(
          result?.detail || result?.error || "The source URL could not be fetched.",
        );
      }
      if (!result?.text) throw new Error("No readable text was found at this source.");
      return { text: result.text, href: url.href };
    } finally {
      setIsReadingFile(false);
    }
  }

  async function handlePromptPaste(event: ClipboardEvent<HTMLTextAreaElement>) {
    const pasted = event.clipboardData.getData("text").trim();
    const url = directSourceUrl(pasted);
    if (!url || requestText.trim()) return;
    event.preventDefault();
    try {
      const source = await fetchSourceText(url);
      setRequestText(source.text);
      setSourceFileName(url.hostname);
      setReferences((current) =>
        current.includes(source.href) ? current : [...current, source.href],
      );
      setUploadMessage({
        kind: "success",
        text: "URL content added to the source text box.",
      });
    } catch (error) {
      setUploadMessage({
        kind: "error",
        text:
          error instanceof Error
            ? error.message
            : "The source URL could not be fetched.",
      });
    }
  }

  async function toggleVoiceInput() {
      if (isListening) {
        mediaRecorderRef.current?.stop();
        if (speechRecognitionRef.current) {
          speechRecognitionRef.current.stop();
          speechRecognitionRef.current = null;
        }
        setIsListening(false);
        return;
      }
      const speechWindow = window as unknown as {
        SpeechRecognition?: new () => {
          continuous: boolean;
          interimResults: boolean;
          lang: string;
          start: () => void;
          stop: () => void;
          onresult: ((event: {
            resultIndex: number;
            results: ArrayLike<{
              isFinal: boolean;
              0: { transcript: string };
            }>;
          }) => void) | null;
          onerror: (() => void) | null;
          onend: (() => void) | null;
        };
        webkitSpeechRecognition?: new () => {
          continuous: boolean;
          interimResults: boolean;
          lang: string;
          start: () => void;
          stop: () => void;
          onresult: ((event: {
            resultIndex: number;
            results: ArrayLike<{
              isFinal: boolean;
              0: { transcript: string };
            }>;
          }) => void) | null;
          onerror: (() => void) | null;
          onend: (() => void) | null;
        };
      };
      const Recognition = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
      if (Recognition) {
        const recognition = new Recognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = "en-US";
        voiceInitialTextRef.current = requestText;
        liveVoiceTextRef.current = "";
        recognition.onresult = (event) => {
          let liveInterim = "";
          for (let index = event.resultIndex; index < event.results.length; index += 1) {
            const phrase = event.results[index][0].transcript.trim();
            if (event.results[index].isFinal) {
              liveVoiceTextRef.current = `${liveVoiceTextRef.current} ${phrase}`.trim();
            } else {
              liveInterim += `${phrase} `;
            }
          }
          const spoken = `${liveVoiceTextRef.current} ${liveInterim}`.trim();
          setRequestText(
            voiceInitialTextRef.current.trim()
              ? `${voiceInitialTextRef.current.trim()} ${spoken}`.trim()
              : spoken,
          );
        };
        recognition.onerror = () => {
          setUploadMessage({
            kind: "error",
            text: "Live voice recognition stopped. Check microphone permission.",
          });
        };
        recognition.onend = () => {
          if (speechRecognitionRef.current === recognition) {
            try { recognition.start(); } catch { /* Recognition may already be restarting. */ }
          }
        };
        speechRecognitionRef.current = recognition;
        try {
          recognition.start();
          setIsListening(true);
          setUploadMessage(null);
          return;
        } catch {
          speechRecognitionRef.current = null;
        }
      }
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
        setUploadMessage({
          kind: "error",
          text: "Voice input is not supported by this browser.",
        });
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const recorder = new MediaRecorder(stream);
        voiceChunksRef.current = [];
        voiceInitialTextRef.current = requestText;
        let latestVoiceChunk = 0;
        recorder.ondataavailable = (event) => {
          if (!event.data.size) return;
          const chunkIndex = voiceChunksRef.current.length;
          voiceChunksRef.current.push(event.data);
          if (chunkIndex < latestVoiceChunk) return;
          latestVoiceChunk = chunkIndex + 1;
          const recording = new Blob([event.data], {
            type: recorder.mimeType || "audio/webm",
          });
          voiceRequestRef.current = voiceRequestRef.current.then(async () => {
            try {
              const form = new FormData();
              form.append("audio", recording, "voice-live.webm");
              const response = await fetch("/api/source/voice/transcribe", {
                method: "POST",
                body: form,
                signal: AbortSignal.timeout(120000),
              });
              const result = (await response.json().catch(() => null)) as {
                text?: string;
                detail?: string;
              } | null;
              if (!response.ok || !result?.text) return;
              setRequestText(
                voiceInitialTextRef.current.trim()
                  ? `${voiceInitialTextRef.current.trim()} ${result.text}`
                  : result.text,
              );
            } catch {
              // Keep recording if one rolling transcription request is delayed or fails.
            }
          });
        };
        recorder.onstop = async () => {
          stream.getTracks().forEach((track) => track.stop());
          setIsListening(false);
          await voiceRequestRef.current;
          setUploadMessage({
            kind: "success",
            text: "Voice recording complete.",
          });
        };
        mediaRecorderRef.current = recorder;
        recorder.start(1400);
        setIsListening(true);
        setUploadMessage(null);
      } catch (error) {
        setUploadMessage({
          kind: "error",
          text:
            error instanceof Error
              ? `Microphone access failed: ${error.message}`
              : "Microphone access failed.",
        });
      }
  }

  async function submitReport() {
    if (submitting.current || isReadingFile) return;
    if (linkValue.trim()) {
      setLinkMessage({
        kind: "error",
        text: "Add the reference link or clear it before submitting.",
      });
      return;
    }
    if (requestText.trim() && !navigator.onLine) {
      setUploadMessage({
        kind: "error",
        text: "Analysis requires a connection. Your draft is kept here; reconnect and try again.",
      });
      return;
    }
    if (!requestText.trim() && references.length === 0) {
      setUploadMessage({
        kind: "error",
        text: "Enter prompt text, upload a file, or add a link before submitting.",
      });
      return;
    }

    setUploadMessage(null);
    submitting.current = true;
    setIsSubmitting(true);
    try {
      let sourceText = requestText;
      const directUrl = directSourceUrl(requestText);
      if (directUrl) {
        const source = await fetchSourceText(directUrl);
        sourceText = source.text;
        setRequestText(sourceText);
        setSourceFileName(directUrl.hostname);
        setReferences((current) =>
          current.includes(source.href) ? current : [...current, source.href],
        );
      }
      const analysis: PromptAnalysis = sourceText.trim()
        ? await analyzeGuestRequest(sourceText)
        : createEmptyPromptAnalysis(sourceText);
      navigate(routes.report.href, {
        state: {
          requestText: sourceText,
          references,
          sourceFileName,
          clarificationAnswers: [],
          analysis,
        },
      });
    } catch (error) {
      if (error instanceof GuestAllowanceUsed) {
        registrationDialog.current?.showModal();
        return;
      }
      const detail =
        error instanceof Error
          ? error.message
          : "An unexpected error occurred.";
      setUploadMessage({
        kind: "error",
        text: `Could not analyze this prompt. ${detail}`,
      });
    } finally {
      submitting.current = false;
      setIsSubmitting(false);
    }
  }

  const fileInputId = `${id}-source`;
  const linkInputId = `${id}-link`;
  const voiceInputId = `${id}-voice`;

  return (
    <div className="quality-flow">
      <GuestRegistrationDialog
        dialogRef={registrationDialog}
        onClose={closeRegistration}
      />
      <section
        className="quality-input-panel"
        aria-labelledby={`${id}-input-title`}
        aria-busy={isReadingFile || isSubmitting}
      >
        <div className="sheet-label">
          <span className="mini-icon" aria-hidden="true">
            ≋
          </span>
          <div>
            <h3 id={`${id}-input-title`}>Quality Analysis</h3>
            <p>One free analysis. No account required.</p>
          </div>
        </div>
        <div className="quality-label-row">
          <label className="quality-field-label" htmlFor={`${id}-prompt`}>
            Prompt or source text
          </label>
          <span>
            {requestText.trim() ? requestText.trim().split(/\s+/u).length : 0}{" "}
            words
          </span>
        </div>
        <textarea
          id={`${id}-prompt`}
          className="quality-prompt-input"
          value={requestText}
          onChange={(event) => updateRequestText(event.currentTarget.value)}
          onPaste={handlePromptPaste}
          placeholder="Paste prompt text or a public website/Google Drive URL..."
          rows={7}
          disabled={isReadingFile || isSubmitting}
        />
        <div className="quality-text-actions">
          <span>{requestText.length} characters</span>
          <div className="quality-text-action-buttons">
            <button
              type="button"
              className={`quality-mic-button${isListening ? " listening" : ""}`}
              onClick={() => void toggleVoiceInput()}
              disabled={isReadingFile || isSubmitting}
              aria-label={isListening ? "Stop voice recording" : "Start voice input"}
              title={isListening ? "Stop and transcribe" : "Voice input"}
            >
              {isListening ? <Square size={16} /> : <Mic size={17} />}
            </button>
            <button
              type="button"
              className="quality-clear-button"
              onClick={clearPrompt}
              disabled={
                (!requestText && !references.length && !linkValue) ||
                isReadingFile ||
                isSubmitting
              }
            >
              Clear
            </button>
          </div>
        </div>
        <div className="quality-source-grid">
          <div className="quality-source-option">
            <label className="quality-field-label" htmlFor={fileInputId}>
              Upload a file
            </label>
            <p className="quality-source-help">
              PDF or DOCX · up to 10 MB · extracted locally
            </p>
            <div className="quality-upload-control">
              <label
                className="button secondary quality-upload-button"
                htmlFor={fileInputId}
              >
                Upload PDF or DOCX
              </label>
              <input
                id={fileInputId}
                className="quality-file-input"
                type="file"
                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={handleFileChange}
                disabled={isReadingFile || isSubmitting}
                aria-label="Upload a PDF or DOCX file"
              />
            </div>
            {sourceFileName ? (
              <p className="quality-selected-file">
                <span>Selected</span>
                {sourceFileName}
                <button type="button" onClick={() => setSourceFileName(null)}>
                  Remove
                </button>
              </p>
            ) : null}
          </div>
          <div className="quality-source-option">
            <label className="quality-field-label" htmlFor={linkInputId}>
              Add a web link
            </label>
            <div className="quality-link-row">
              <input
                id={linkInputId}
                className="quality-link-input"
                type="url"
                value={linkValue}
                disabled={isSubmitting}
                onChange={(event) => {
                  setLinkValue(event.currentTarget.value);
                  setLinkMessage(null);
                }}
                placeholder="https://example.com"
              />
              <button
                className="button secondary quality-link-button"
                type="button"
                onClick={addLinkReference}
                disabled={!linkValue.trim() || isSubmitting}
              >
                Add link
              </button>
            </div>
          </div>
          <div className="quality-source-option">
            <label className="quality-field-label" htmlFor={voiceInputId}>
              Upload voice recording
            </label>
            <p className="quality-source-help">
              MP3, WAV, M4A, OGG, FLAC, AAC or WebM · up to 25 MB
            </p>
            <div className="quality-upload-control">
              <label
                className="button secondary quality-upload-button"
                htmlFor={voiceInputId}
              >
                Upload voice
              </label>
              <input
                id={voiceInputId}
                className="quality-file-input"
                type="file"
                accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac,.aac,.webm"
                onChange={handleVoiceFileChange}
                disabled={isReadingFile || isSubmitting}
                aria-label="Upload a voice recording"
              />
            </div>
          </div>
        </div>
        {isReadingFile ? (
          <p className="quality-upload-message" role="status">
            Extracting file text in your browser…
          </p>
        ) : null}
        {uploadMessage ? (
          <p
            className={`quality-upload-message ${uploadMessage.kind}`}
            role={uploadMessage.kind === "error" ? "alert" : "status"}
          >
            {uploadMessage.text}
          </p>
        ) : null}
        {linkMessage ? (
          <p
            className={`quality-upload-message ${linkMessage.kind}`}
            role={linkMessage.kind === "error" ? "alert" : "status"}
          >
            {linkMessage.text}
          </p>
        ) : null}
        {references.length ? (
          <ul className="quality-link-list" aria-label="Saved links">
            {references.map((reference) => (
              <li key={reference}>
                <a href={reference} target="_blank" rel="noopener noreferrer">
                  {reference}
                </a>
                <button
                  type="button"
                  onClick={() => removeLinkReference(reference)}
                  aria-label={`Remove ${reference}`}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="quality-submit-row">
          {isSubmitting ? (
            <p className="quality-analysis-status" role="status">
              Analysis is in progress. Keep this page open while the request is
              processed.
            </p>
          ) : null}
          <button
            ref={submitButton}
            className="button primary quality-submit-button"
            type="button"
            onClick={submitReport}
            disabled={isReadingFile || isSubmitting}
          >
            {isSubmitting ? "Analyzing…" : "Submit"}
          </button>
        </div>
      </section>
    </div>
  );
}

export function EvidenceDemo() {
  const [selected, setSelected] = useState(0);
  const finding = findings[selected];
  return (
    <div className="evidence-demo">
      <div className="evidence-source">
        <span className="example-label">Example client message</span>
        <blockquote>
          I need a website with{" "}
          <mark className={selected === 0 ? "confirmed highlighted" : ""}>
            online payment
          </mark>
          . Make it{" "}
          <mark className={selected === 1 ? "unclear highlighted" : ""}>
            premium
          </mark>{" "}
          and deliver it{" "}
          <mark className={selected === 2 ? "unclear highlighted" : ""}>
            ASAP
          </mark>
          .
        </blockquote>
        <p>
          {finding.phrase ? (
            <>
              Source phrase: <strong>“{finding.phrase}”</strong>
            </>
          ) : (
            "Not specified in the original request."
          )}
        </p>
        <span className="evidence-connector" aria-hidden="true" />
      </div>
      <div className="finding-selector" aria-label="Select an example finding">
        {findings.map((item, i) => (
          <button
            key={item.title}
            aria-pressed={i === selected}
            onClick={() => setSelected(i)}
          >
            <span>{item.title}</span>
            <StatusLabel status={item.status} />
          </button>
        ))}
      </div>
      <div className="finding-detail" aria-live="polite">
        <StatusLabel status={finding.status} />
        <h3>{finding.title}</h3>
        <p>{finding.explanation}</p>
        <div className="next-action">
          <span className="eyebrow">Your next action</span>
          <p>{finding.action}</p>
        </div>
      </div>
    </div>
  );
}

export function OutputsPreview() {
  const [selected, setSelected] = useState(0);
  return (
    <div className="outputs-preview">
      <Tabs
        id="project-outputs"
        labels={["Project Brief", "Deliverables", "Client Questions"]}
        selected={selected}
        onSelect={setSelected}
      >
        <article className="document">
          <div className="document-top">
            <span>BR / Clothing website</span>
            <span>Example · For review</span>
          </div>
          <h3>
            {
              [
                "A clearer project brief.",
                "A scope you can work with.",
                "The conversation to have next.",
              ][selected]
            }
          </h3>
          {selected === 0 ? (
            <>
              <p>
                Build a clothing website with online payment. Confirm the open
                decisions with the client before development.
              </p>
              <h4>Confirmed scope</h4>
              <ul className="check-list">
                <li>Clothing website development</li>
                <li>Online payment functionality</li>
              </ul>
              <h4>
                Open decisions <span className="tbc">To Be Confirmed</span>
              </h4>
              <dl className="decision-list">
                <div>
                  <dt>Appearance & login</dt>
                  <dd>
                    Visual references and whether customer accounts are required
                  </dd>
                </div>
                <div>
                  <dt>Timeline & payment</dt>
                  <dd>Exact deadline and payment provider</dd>
                </div>
                <div>
                  <dt>Pages & content</dt>
                  <dd>Required pages and content responsibilities</dd>
                </div>
                <div>
                  <dt>Acceptance</dt>
                  <dd>Criteria for approving the completed project</dd>
                </div>
              </dl>
              <p className="exclusion">
                <strong>Explicit exclusion</strong> Blog functionality is
                outside the requested scope.
              </p>
            </>
          ) : selected === 1 ? (
            <>
              <p>
                A sample checklist of confirmed work. Open decisions still need
                agreement.
              </p>
              <ul className="deliverables">
                <li>
                  <span className="empty-check" aria-hidden="true" />
                  <div>
                    <strong>Clothing website development</strong>
                    <p>
                      Required pages, content ownership and visual direction: To
                      Be Confirmed.
                    </p>
                  </div>
                </li>
                <li>
                  <span className="empty-check" aria-hidden="true" />
                  <div>
                    <strong>Online payment implementation</strong>
                    <p>
                      Provider, payment methods and acceptance criteria: To Be
                      Confirmed.
                    </p>
                  </div>
                </li>
              </ul>
              <p className="exclusion">
                <strong>Excluded, not a deliverable</strong> Blog functionality.
              </p>
            </>
          ) : (
            <>
              <p>Resolve the decisions that affect scope and delivery first.</p>
              <ol className="questions">
                <li>
                  <strong>What is the exact delivery deadline?</strong>
                  <span>Agree on a date and any launch priorities.</span>
                </li>
                <li>
                  <strong>Which payment provider should we use?</strong>
                  <span>
                    Confirm supported payment methods and account setup.
                  </span>
                </li>
                <li>
                  <strong>Which pages are required for launch?</strong>
                  <span>Define the initial website scope.</span>
                </li>
                <li>
                  <strong>Who will provide the content?</strong>
                  <span>
                    Assign product descriptions, images and other copy.
                  </span>
                </li>
              </ol>
            </>
          )}
          <div className="document-bottom">
            <span>Prepared from a predefined example</span>
            <span>Human review required</span>
          </div>
        </article>
      </Tabs>
    </div>
  );
}

export function DevicePreview({
  selected: controlled,
  onSelect,
}: { selected?: number; onSelect?: (index: number) => void } = {}) {
  const [localSelection, setLocalSelection] = useState(0);
  const selected = controlled ?? localSelection;
  const setSelected = onSelect ?? setLocalSelection;
  return (
    <div className="device-demo">
      <Tabs
        id="device-preview"
        labels={["Desktop", "Tablet", "Mobile"]}
        selected={selected}
        onSelect={setSelected}
      >
        <div className={`device-frame device-${selected}`}>
          <div className="device-top">
            <span>ScopeSeed.</span>
            <span>Example brief</span>
          </div>
          <div className="device-content">
            <div className="device-sidebar">
              <span>Project Brief</span>
              <span>Deliverables</span>
              <span>Client Questions</span>
            </div>
            <div className="device-document">
              <span className="eyebrow">Clothing website</span>
              <h3>A plan to build on.</h3>
              <StatusLabel status="confirmed" />
              <p>Clothing website with online payment.</p>
              <div className="device-divider" />
              <StatusLabel status="unclear" />
              <p>Deadline and visual direction to be confirmed.</p>
            </div>
          </div>
        </div>
        <p className="device-caption">
          Illustrative {["desktop", "tablet", "mobile"][selected].toLowerCase()}{" "}
          preview · browser-based experience
        </p>
      </Tabs>
    </div>
  );
}
