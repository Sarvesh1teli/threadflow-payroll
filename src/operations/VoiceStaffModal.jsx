import React, { useRef, useState } from "react";
import { Check, Mic, Square } from "lucide-react";
import { Modal, Notice } from "../ui";
import {
  getStoredGeminiApiKey,
  parseStaffTranscriptLocally,
  parseVoiceStaffWithGemini,
  setStoredGeminiApiKey,
} from "./voiceStaff";

export function VoiceStaffModal({ workTypes = [], onApply, onClose }) {
  const [apiKey, setApiKey] = useState(() => getStoredGeminiApiKey());
  const [mode, setMode] = useState(() =>
    getStoredGeminiApiKey() ? "ai" : "fast",
  );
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

  const startAiRecording = async (activeKey) => {
    if (!activeKey) {
      setShowKeyInput(true);
      setError(
        "Add a Gemini API key to use AI Audio mode, or switch to Fast (Browser Speech).",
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
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stopStream();
        setRecording(false);
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        if (blob.size < 100) {
          setError("No audio captured. Please try speaking again.");
          return;
        }
        setProcessing(true);
        try {
          const parsed = await parseVoiceStaffWithGemini({
            audioBlob: blob,
            mimeType: recorder.mimeType || "audio/webm",
            apiKey: activeKey,
            langHint: lang,
            workTypes,
          });
          setResult(parsed);
          setManualText(parsed.transcript);
        } catch (err) {
          setError(
            err instanceof Error ? err.message : "Unable to parse voice audio.",
          );
        } finally {
          setProcessing(false);
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch (err) {
      stopStream();
      setError(
        err instanceof Error ? err.message : "Microphone permission denied.",
      );
    }
  };

  const startVoice = async () => {
    setError("");
    setResult(null);
    const activeKey = apiKey.trim();

    if (mode === "ai") {
      await startAiRecording(activeKey);
      return;
    }

    const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Rec) {
      setError(
        "Browser Speech Recognition is not supported here. Add a Gemini API Key or type below.",
      );
      return;
    }
    try {
      const rec = new Rec();
      rec.lang = lang;
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      rec.onresult = (event) => {
        const parts = [];
        for (let i = 0; i < event.results.length; i++) {
          const text = event.results[i]?.[0]?.transcript?.trim();
          if (text) parts.push(text);
        }
        const transcript = parts.join(" ").trim();
        if (!transcript) return;
        setManualText(transcript);
        setResult(parseStaffTranscriptLocally(transcript, workTypes));
      };
      rec.onerror = (event) => {
        setRecording(false);
        if (event.error === "network") {
          if (activeKey) {
            setMode("ai");
            setError("");
            void startAiRecording(activeKey);
          } else {
            setError(
              "Browser Speech is blocked in this browser (network error). Use AI Audio (Gemini) or type below.",
            );
          }
        } else {
          setError(
            `Speech error: ${event.error || "unknown"}. You can also type below or use AI Audio (Gemini).`,
          );
        }
      };
      rec.onend = () => setRecording(false);
      speechRef.current = rec;
      rec.start();
      setRecording(true);
    } catch (err) {
      setRecording(false);
      setError(
        err instanceof Error
          ? err.message
          : "Unable to start speech recognition.",
      );
    }
  };

  const stopVoice = () => {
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
    setRecording(false);
  };

  return (
    <Modal title="Voice Staff Entry (Single or Multiple)" onClose={handleClose}>
      <div style={{ display: "grid", gap: 12 }}>
        <p style={{ margin: 0, fontSize: 13, color: "#64748b" }}>
          Speak one or multiple staff (e.g. &ldquo;Ramesh 9876543210 fixed
          15000, Suresh daily 600&rdquo;).
        </p>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 8,
            alignItems: "center",
            justifyContent: "space-between",
            padding: "8px 10px",
            background: "#f8fafc",
            border: "1px solid #e2e8f0",
            borderRadius: 8,
          }}
        >
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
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
                if (!apiKey.trim()) setShowKeyInput(true);
              }}
            >
              AI Audio (Gemini)
            </button>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            {mode === "fast" && (
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value)}
                style={{
                  padding: "4px 8px",
                  borderRadius: 6,
                  border: "1px solid #cbd5e1",
                  fontSize: 12,
                }}
              >
                <option value="en-IN">English / Hinglish (en-IN)</option>
                <option value="hi-IN">Hindi (hi-IN)</option>
                <option value="kn-IN">Kannada (kn-IN)</option>
              </select>
            )}
            <button
              type="button"
              onClick={() => setShowKeyInput((v) => !v)}
            >
              {apiKey.trim() ? "Gemini Key ✓" : "Add Gemini Key"}
            </button>
          </div>
        </div>

        {showKeyInput && (
          <div
            style={{
              display: "flex",
              gap: 8,
              alignItems: "center",
              padding: "8px 10px",
              background: "#eff6ff",
              border: "1px solid #bfdbfe",
              borderRadius: 8,
            }}
          >
            <input
              type="password"
              placeholder="Paste Gemini API key (saved locally)"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              style={{ flex: 1 }}
            />
            <button
              type="button"
              className="primary"
              onClick={() => {
                setStoredGeminiApiKey(apiKey);
                if (apiKey.trim()) setMode("ai");
                setShowKeyInput(false);
                setError("");
              }}
            >
              Save Key
            </button>
          </div>
        )}

        <div style={{ display: "flex", justifyContent: "center", padding: 6 }}>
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
              <Square size={15} /> Stop &amp; Fill Staff
            </button>
          )}
        </div>

        <div style={{ display: "grid", gap: 6 }}>
          <label style={{ fontSize: 12, fontWeight: 600 }}>
            Recognized / Test Text (separate multiple staff with comma or
            &ldquo;and&rdquo;)
          </label>
          <div style={{ display: "flex", gap: 8 }}>
            <input
              value={manualText}
              onChange={(e) => setManualText(e.target.value)}
              placeholder="e.g. Ramesh 9876543210 fixed 15000, Suresh daily 600"
              style={{ flex: 1 }}
            />
            <button
              type="button"
              disabled={!manualText.trim()}
              onClick={() =>
                setResult(parseStaffTranscriptLocally(manualText, workTypes))
              }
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
              Matched {result.items.length} Staff{" "}
              {result.items.length === 1 ? "Member" : "Members"}
            </strong>
            {result.items.map((item, idx) => (
              <div key={idx}>
                <strong>
                  #{idx + 1}: {item.name}
                </strong>{" "}
                · {item.salary_type}
                {item.salary_type === "Fixed Monthly" &&
                Number(item.monthly_salary) > 0
                  ? ` (Rs. ${item.monthly_salary})`
                  : ""}
                {item.salary_type === "Daily Wage" && Number(item.daily_rate) > 0
                  ? ` (Rs. ${item.daily_rate})`
                  : ""}
                {item.primary_work_type_name
                  ? ` · ${item.primary_work_type_name}`
                  : ""}
                {item.mobile ? ` · ${item.mobile}` : ""}
                {item.joining_date ? ` · Joined: ${item.joining_date}` : ""}
              </div>
            ))}
            {!result.items.length && (
              <div>No staff names recognized. Try speaking or typing clearly.</div>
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
