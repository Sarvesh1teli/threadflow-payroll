const GEMINI_KEY_STORAGE = "threadflow_gemini_api_key";

export function getStoredGeminiApiKey() {
  try {
    return localStorage.getItem(GEMINI_KEY_STORAGE) || "";
  } catch {
    return "";
  }
}

export function setStoredGeminiApiKey(key) {
  try {
    const clean = String(key || "").trim();
    if (clean) localStorage.setItem(GEMINI_KEY_STORAGE, clean);
    else localStorage.removeItem(GEMINI_KEY_STORAGE);
  } catch {
    // ignore storage errors
  }
}

function normalizeSalaryType(raw) {
  const lower = String(raw || "")
    .toLowerCase()
    .trim();
  if (/fixed|month/.test(lower)) return "Fixed Monthly";
  if (/daily|wage|day/.test(lower)) return "Daily Wage";
  return "Piece Rate";
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const idx = result.indexOf(",");
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () =>
      reject(reader.error || new Error("Failed to read audio"));
    reader.readAsDataURL(blob);
  });
}

export async function parseVoiceStaffWithGemini({
  audioBlob,
  mimeType,
  apiKey,
  langHint,
  workTypes = [],
}) {
  const base64Audio = await blobToBase64(audioBlob);
  const langNote =
    langHint === "kn-IN"
      ? " (likely Kannada / Kanglish)"
      : langHint === "hi-IN"
        ? " (likely Hindi / Hinglish)"
        : langHint === "en-IN"
          ? " (likely Indian English)"
          : "";
  const wtList = workTypes
    .filter((w) => w.active)
    .map((w) => `- id: "${w.id}", code: "${w.code || ""}", name: "${w.name}"`)
    .join("\n");
  const today = new Date().toISOString().slice(0, 10);

  const prompt = `You are an assistant for a garment factory payroll ERP in India.
The user is speaking to add one or MULTIPLE staff members in Hindi, Hinglish, Kannada, Kanglish, or English${langNote}.
Listen to the audio and extract EVERY staff member mentioned. Today is ${today}.
Allowed salary_type: Piece Rate, Daily Wage, Fixed Monthly
Active Work Types:
${wtList || "(none)"}

Return ONLY valid JSON matching:
{"transcript":"...","items":[{"name":"...","mobile":"","alternate_mobile":"","joining_date":"","salary_type":"Piece Rate","daily_rate":0,"monthly_salary":0,"primary_work_type_id":"","address":""}]}`;

  const cleanMime = (mimeType || "audio/webm").split(";")[0];
  const models = ["gemini-3.8-flash", "gemini-2.5-flash"];
  const payload = JSON.stringify({
    contents: [
      {
        parts: [
          { text: prompt },
          { inline_data: { mime_type: cleanMime, data: base64Audio } },
        ],
      },
    ],
    generationConfig: {
      responseMimeType: "application/json",
      temperature: 0.1,
    },
  });

  let response = null;
  for (let i = 0; i < models.length; i++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${models[i]}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload,
          signal: controller.signal,
        },
      );
    } catch (err) {
      clearTimeout(timer);
      if (err && err.name === "AbortError") {
        if (i < models.length - 1) continue;
        throw new Error(
          "Gemini timed out after 12s. Please try again or type below.",
        );
      }
      throw err;
    }
    clearTimeout(timer);
    if (response.ok) break;
    if (
      (response.status === 503 ||
        response.status === 429 ||
        response.status === 404) &&
      i < models.length - 1
    ) {
      await new Promise((resolve) => setTimeout(resolve, 600));
      continue;
    }
    break;
  }

  if (!response || !response.ok) {
    const status = response?.status || 0;
    const errText = response ? await response.text().catch(() => "") : "";
    if (status === 503) {
      throw new Error(
        "Gemini server is temporarily busy (503). Please try again in a few seconds.",
      );
    }
    throw new Error(
      `Gemini API error (${status}): ${errText.slice(0, 180) || response?.statusText || "Request failed"}`,
    );
  }

  const data = await response.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
  if (!rawText) throw new Error("Gemini returned an empty response.");

  const parsed = JSON.parse(rawText);
  const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
  const items = rawItems
    .map((item) => {
      const salary_type = normalizeSalaryType(item.salary_type);
      const wt = workTypes.find((w) => w.id === item.primary_work_type_id);
      const rawDate = String(item.joining_date || "").trim();
      return {
        name: String(item.name || "").trim(),
        mobile: String(item.mobile || "")
          .replace(/\s+/g, "")
          .trim(),
        alternate_mobile: String(item.alternate_mobile || "")
          .replace(/\s+/g, "")
          .trim(),
        joining_date: /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : "",
        salary_type,
        daily_rate:
          salary_type === "Daily Wage"
            ? String(Math.max(0, Number(item.daily_rate) || 0))
            : "0",
        monthly_salary:
          salary_type === "Fixed Monthly"
            ? String(Math.max(0, Number(item.monthly_salary) || 0))
            : "0",
        primary_work_type_id: wt ? wt.id : "",
        primary_work_type_name: wt ? wt.name : "",
        address: String(item.address || "").trim(),
      };
    })
    .filter((item) => item.name.length > 0);

  return {
    transcript: String(parsed.transcript || ""),
    items,
    engine: "gemini",
  };
}

function toTitleCase(input) {
  return input
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

function extractJoiningDate(text) {
  const working = text;
  const isoMatch = working.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (isoMatch) {
    return {
      joining_date: isoMatch[1],
      cleaned: working.replace(isoMatch[0], " "),
    };
  }
  const dmyMatch = working.match(/\b(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})\b/);
  if (dmyMatch) {
    const day = dmyMatch[1].padStart(2, "0");
    const month = dmyMatch[2].padStart(2, "0");
    const year = dmyMatch[3].length === 2 ? `20${dmyMatch[3]}` : dmyMatch[3];
    if (
      Number(month) >= 1 &&
      Number(month) <= 12 &&
      Number(day) >= 1 &&
      Number(day) <= 31
    ) {
      return {
        joining_date: `${year}-${month}-${day}`,
        cleaned: working.replace(dmyMatch[0], " "),
      };
    }
  }
  if (/\byesterday\b|\bkal\b|\bninne\b/i.test(working)) {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return {
      joining_date: d.toISOString().slice(0, 10),
      cleaned: working.replace(/\b(yesterday|kal|ninne)\b/gi, " "),
    };
  }
  if (/\btoday\b|\baaj\b|\bivattu\b/i.test(working)) {
    return {
      joining_date: new Date().toISOString().slice(0, 10),
      cleaned: working.replace(/\b(today|aaj|ivattu)\b/gi, " "),
    };
  }
  return { joining_date: "", cleaned: working };
}

function parseSingleStaffSegment(segment, workTypes = []) {
  let working = segment.trim();
  if (!working) return null;

  const dateParsed = extractJoiningDate(working);
  const joining_date = dateParsed.joining_date;
  working = dateParsed.cleaned;

  let mobile = "";
  const compactDigits = working.replace(/(\d)\s+(?=\d)/g, "$1");
  const mobileMatch = compactDigits.match(/\b([6-9]\d{9}|\d{10})\b/);
  if (mobileMatch) {
    mobile = mobileMatch[1];
    working = compactDigits.replace(mobileMatch[0], " ");
  }

  let primary_work_type_id = "";
  let primary_work_type_name = "";
  const lowerWorking = working.toLowerCase();
  const activeTypes = workTypes.filter((w) => w.active);
  for (const wt of activeTypes) {
    const nameMatch =
      wt.name && lowerWorking.includes(String(wt.name).toLowerCase());
    const codeMatch =
      wt.code &&
      new RegExp(`\\b${String(wt.code).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(
        working,
      );
    if (nameMatch || codeMatch) {
      primary_work_type_id = wt.id;
      primary_work_type_name = wt.name;
      if (nameMatch) {
        working = working.replace(
          new RegExp(String(wt.name).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "ig"),
          " ",
        );
      }
      if (codeMatch) {
        working = working.replace(
          new RegExp(`\\b${String(wt.code).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "ig"),
          " ",
        );
      }
      break;
    }
  }

  let salary_type = "Piece Rate";
  let daily_rate = "0";
  let monthly_salary = "0";

  if (/\bfixed\b|\bmonthly\b|\bmonth\b|\bsalary\b/i.test(working)) {
    salary_type = "Fixed Monthly";
    const amtMatch = working.match(/\b(\d{3,6})\b/);
    if (amtMatch) {
      monthly_salary = String(Number(amtMatch[1]) || 0);
      working = working.replace(amtMatch[0], " ");
    }
  } else if (/\bdaily\b|\bwage\b|\bper\s*day\b/i.test(working)) {
    salary_type = "Daily Wage";
    const amtMatch = working.match(/\b(\d{2,5})\b/);
    if (amtMatch) {
      daily_rate = String(Number(amtMatch[1]) || 0);
      working = working.replace(amtMatch[0], " ");
    }
  } else if (/\bpiece\s*rate\b|\bpiece\b/i.test(working)) {
    salary_type = "Piece Rate";
  }

  working = working
    .replace(
      /\b(add|new|staff|employee|tailor|helper|cutting|master|mobile|phone|number|no|fixed|monthly|month|salary|daily|wage|per|day|piece|rate|rs|rupees|joining|joined|date|on)\b/gi,
      " ",
    )
    .replace(/[^a-zA-Z\u0900-\u097F\u0C80-\u0CFF\s.-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!working) return null;
  const name = /^[a-zA-Z\s.-]+$/.test(working) ? toTitleCase(working) : working;

  return {
    name,
    mobile,
    alternate_mobile: "",
    joining_date,
    salary_type,
    daily_rate,
    monthly_salary,
    primary_work_type_id,
    primary_work_type_name,
    address: "",
  };
}

export function parseStaffTranscriptLocally(transcript, workTypes = []) {
  const text = String(transcript || "").trim();
  if (!text) return { transcript: "", items: [], engine: "local" };

  const segments = text
    .split(/[,;\n]+|\s+(?:and|aur|mattu|next)\s+/i)
    .map((s) => s.trim())
    .filter(Boolean);

  const items = segments
    .map((seg) => parseSingleStaffSegment(seg, workTypes))
    .filter(Boolean);

  return {
    transcript: text,
    items,
    engine: "local",
  };
}
