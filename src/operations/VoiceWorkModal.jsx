import React, { useRef, useState } from "react";
import { Check, Mic, Square } from "lucide-react";
import { Modal, Notice } from "../ui";
import { money } from "../api";
import {
  getStoredGeminiApiKey,
  parseVoiceWorkWithGemini,
  parseWorkTranscriptLocally,
  setStoredGeminiApiKey,
} from "./voiceWork";

export function VoiceWorkModal({
  staff = [],
  workTypes = [],
  owner = false,
  bulk = false,
  defaultDate = "",
  onApply,
  onClose,
}) {
  const [apiKey, setApiKey] = useState(() => getStoredGeminiApiKey());
  const [mode, setMode] = useState("fast");
  const [showKeyInput, setShowKeyInput] = useState(false);
  const [lang, setLang] = useState("en-IN");
  const [recording, setRecording] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [manualText, setManualText] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const speechRef = useRef(null);

  const stopStream = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  const handleClose = () => {
    try {
      mediaRecorderRef.current?.stop();
    } catch {
      // ignore
    }
    try {
      speechRef.current?.stop();
    } catch {
      // ignore
    }
    stopStream();
    setRecording(false);
    setProcessing(false);
    onClose();
  };

  const parseLocally = (text) =>
    parseWorkTranscriptLocally(text, {
      staff,
      workTypes,
      owner,
      defaultDate,
    });

  const startAiRecording = async (activeKey) => {
    if (!activeKey) {
      setShowKeyInput(true);
      setError(
        "Add a Gemini API key to use AI Audio mode, or use Fast (Browser Speech).",
      );
      return;
    }
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setError("Microphone recording is unavailable in this browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
          ? "audio/webm"
          : "";
      const recorder = mime
        ? new MediaRecorder(stream, {
            mimeType: mime,
            audioBitsPerSecond: 16000,
          })
        : new MediaRecorder(stream, { audioBitsPerSecond: 16000 });
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0)
          chunksRef.current.push(event.data);
      };
      recorder.onstop = async () => {
        stopStream();
        const blob = new Blob(chunksRef.current, {
          type: mime || "audio/webm",
        });
        if (blob.size < 400) {
          setProcessing(false);
          setError("No audio captured. Please speak clearly and try again.");
          return;
        }
        setProcessing(true);
        setError("");
        try {
          const parsed = await parseVoiceWorkWithGemini({
            audioBlob: blob,
            mimeType: mime || "audio/webm",
            apiKey: activeKey,
            langHint: lang,
            staff,
            workTypes,
            owner,
            defaultDate,
          });
          setManualText(parsed.transcript);
          setResult(parsed);
        } catch (err) {
          setError(
            err instanceof Error ? err.message : "Unable to process voice.",
          );
        } finally {
          setProcessing(false);
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setError("");
      setResult(null);
      setRecording(true);
    } catch (err) {
      stopStream();
      setError(
        err instanceof Error ? err.message : "Microphone access denied.",
      );
    }
  };

  const startFastSpeech = () => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError(
        "Browser speech recognition is unavailable here. Type or paste text below, or switch to AI Audio (Gemini).",
      );
      return;
    }
    try {
      const recognition = new SpeechRecognition();
      recognition.lang = lang === "auto" ? "en-IN" : lang;
      recognition.interimResults = true;
      recognition.continuous = true;
      let latest = "";
      recognition.onresult = (event) => {
        let text = "";
        for (let i = 0; i < event.results.length; i++) {
          text += event.results[i][0].transcript + " ";
        }
        latest = text.trim();
        setManualText(latest);
        if (latest) setResult(parseLocally(latest));
      };
      recognition.onerror = (event) => {
        setRecording(false);
        if (event.error !== "aborted") {
          setError(`Speech recognition error: ${event.error}`);
        }
      };
      recognition.onend = () => {
        setRecording(false);
        if (latest) setResult(parseLocally(latest));
      };
      speechRef.current = recognition;
      setError("");
      setResult(null);
      setRecording(true);
      recognition.start();
    } catch (err) {
      setRecording(false);
      setError(
        err instanceof Error
          ? err.message
          : "Unable to start speech recognition.",
      );
    }
  };

  const startVoice = () => {
    if (mode === "ai") startAiRecording(apiKey.trim());
    else startFastSpeech();
  };

  const stopVoice = () => {
    setRecording(false);
    if (mode === "ai") {
      try {
        mediaRecorderRef.current?.stop();
      } catch {
        // ignore
      }
    } else {
      try {
        speechRef.current?.stop();
      } catch {
        // ignore
      }
    }
  };

  const sampleHint = owner
    ? bulk
      ? "e.g. Ramesh 25 shirt stitching, Suresh 15 collar"
      : "e.g. Ramesh 25 shirt stitching, 15 collar"
    : "e.g. Today 25 shirt stitching, 15 collar";

  return (
    <Modal title="Voice Work Entry" onClose={handleClose}>
      <div style={{ display: "grid", gap: 12 }}>
        <p style={{ margin: 0, fontSize: 13, color: "#475569" }}>
          Speak one or more work entries (separate multiple rows with comma or
          &ldquo;and&rdquo;). Review matched rows before saving.
        </p>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 8,
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <button
              type="button"
              className={mode === "fast" ? "primary" : ""}
              onClick={() => {
                setMode("fast");
                setError("");
              }}
            >
              Fast (Browser Speech)
            </button>
            <button
              type="button"
              className={mode === "ai" ? "primary" : ""}
              onClick={() => {
                setMode("ai");
                setError("");
                if (!apiKey) setShowKeyInput(true);
              }}
            >
              AI Audio (Gemini)
            </button>
          </div>
          {mode === "ai" && (
            <button
              type="button"
              onClick={() => setShowKeyInput((v) => !v)}
            >
              {apiKey ? "API Key Saved" : "Set API Key"}
            </button>
          )}
        </div>

        {mode === "ai" && showKeyInput && (
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="Paste Gemini API key (stored locally)"
              style={{ flex: 1 }}
            />
            <button
              type="button"
              className="primary"
              onClick={() => {
                setStoredGeminiApiKey(apiKey);
                setShowKeyInput(false);
                setError("");
              }}
            >
              Save Key
            </button>
          </div>
        )}

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 8,
            alignItems: "center",
          }}
        >
          <select
            aria-label="Voice language"
            value={lang}
            onChange={(e) => setLang(e.target.value)}
          >
            <option value="en-IN">English (India)</option>
            <option value="hi-IN">Hindi / Hinglish</option>
            <option value="kn-IN">Kannada / Kanglish</option>
            <option value="auto">Auto Detect</option>
          </select>

          {!recording ? (
            <button
              type="button"
              className="primary"
              disabled={processing}
              onClick={startVoice}
            >
              <Mic size={16} />{" "}
              {processing ? "Understanding voice..." : "Start Speaking"}
            </button>
          ) : (
            <button type="button" onClick={stopVoice}>
              <Square size={15} /> Stop &amp; Fill Work
            </button>
          )}
        </div>

        <div style={{ display: "grid", gap: 6 }}>
          <label style={{ fontSize: 12, fontWeight: 600 }}>
            Recognized / Quick Text (separate multiple entries with comma or
            &ldquo;and&rdquo;)
          </label>
          <div style={{ display: "flex", gap: 8 }}>
            <input
              value={manualText}
              onChange={(e) => setManualText(e.target.value)}
              placeholder={sampleHint}
              style={{ flex: 1 }}
            />
            <button
              type="button"
              disabled={!manualText.trim()}
              onClick={() => setResult(parseLocally(manualText))}
            >
              Parse Text
            </button>
          </div>
        </div>

        <Notice message={error} />

        {result && (
          <div
            style={{
              padding: "10px 12px",
              background: result.items.length ? "#f0fdf4" : "#fef2f2",
              border: `1px solid ${result.items.length ? "#bbf7d0" : "#fecaca"}`,
              borderRadius: 8,
              display: "grid",
              gap: 4,
              fontSize: 13,
            }}
          >
            <strong>
              Matched {result.items.length} Work{" "}
              {result.items.length === 1 ? "Entry" : "Entries"}
              {result.work_date ? ` · Date: ${result.work_date}` : ""}
            </strong>
            {result.items.map((item, idx) => {
              const est =
                item.rate != null && Number(item.quantity) > 0
                  ? Math.round(Number(item.rate) * Number(item.quantity) * 100) /
                    100
                  : null;
              return (
                <div key={idx}>
                  <strong>#{idx + 1}:</strong>{" "}
                  {owner && (item.staff_name ? `${item.staff_name} · ` : "Staff: (select) · ")}
                  {item.work_type_name
                    ? `${item.work_type_code ? `${item.work_type_code} · ` : ""}${item.work_type_name}`
                    : "Work Type: (select)"}
                  {item.quantity ? ` × ${item.quantity} ${item.unit}` : " × (qty)"}
                  {est != null ? ` = ${money(est)}` : ""}
                </div>
              );
            })}
            {!result.items.length && (
              <div>
                No work type or quantity recognized. Try speaking or typing clearly.
              </div>
            )}
          </div>
        )}

        <div className="actions">
          <button type="button" onClick={handleClose}>
            Cancel
          </button>
          <button
            type="button"
            className="primary"
            disabled={!result || result.items.length === 0}
            onClick={() => {
              if (result && result.items.length > 0) {
                onApply(result);
                handleClose();
              }
            }}
          >
            <Check size={15} /> Apply to Form
          </button>
        </div>
      </div>
    </Modal>
  );
}
