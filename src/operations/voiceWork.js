import { getStoredGeminiApiKey, setStoredGeminiApiKey } from "./voiceStaff.js";

export { getStoredGeminiApiKey, setStoredGeminiApiKey };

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

function normalizeToken(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const GARMENT_PHRASE_ALIASES = [
  [/\bover\s+look\b/g, "overlock"],
  [/\binter\s+lock\b/g, "overlock"],
  [/\bbutton\s+hole\b/g, "buttonhole"],
  [/\bkaj\s+button\b/g, "buttonhole"],
];

const GARMENT_WORD_ALIASES = {
  call: "collar",
  caller: "collar",
  color: "collar",
  colour: "collar",
  coller: "collar",
  kolar: "collar",
  stich: "stitch",
  stiching: "stitching",
  silai: "stitch",
  cup: "cuff",
  cough: "cuff",
  kaf: "cuff",
  caf: "cuff",
  slip: "sleeve",
  slive: "sleeve",
  baju: "sleeve",
  aasteen: "sleeve",
  paint: "pant",
  pents: "pant",
  patloon: "pant",
  poket: "pocket",
  jeb: "pocket",
  batan: "button",
  batton: "button",
  buton: "button",
  overlog: "overlock",
  overlook: "overlock",
  istri: "iron",
  aeron: "iron",
  shart: "shirt",
  shert: "shirt",
  kurtha: "kurta",
  heming: "hemming",
  kating: "cutting",
  koting: "cutting",
};

function applyGarmentAliases(text) {
  let out = normalizeToken(text);
  for (const [pattern, replacement] of GARMENT_PHRASE_ALIASES) {
    out = out.replace(pattern, replacement);
  }
  return out
    .split(" ")
    .filter(Boolean)
    .map((w) => GARMENT_WORD_ALIASES[w] || w)
    .join(" ");
}

function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = i - 1;
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const temp = dp[j];
      dp[j] =
        a[i - 1] === b[j - 1]
          ? prev
          : Math.min(prev, dp[j], dp[j - 1]) + 1;
      prev = temp;
    }
  }
  return dp[b.length];
}

function wordSimilarity(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const maxLen = Math.max(a.length, b.length);
  if (maxLen < 3) return 0;
  if (b.startsWith(a) || a.startsWith(b)) {
    const ratio = Math.min(a.length, b.length) / maxLen;
    if (ratio >= 0.6) return Math.max(0.75, ratio);
  }
  const dist = levenshtein(a, b);
  return 1 - dist / maxLen;
}

const NUMBER_WORDS = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
  hundred: 100,
  ek: 1,
  do: 2,
  teen: 3,
  char: 4,
  paanch: 5,
  panch: 5,
  das: 10,
  bees: 20,
  tees: 30,
  chalis: 40,
  pachas: 50,
  sau: 100,
};

function findBestStaff(text, staff = []) {
  const norm = normalizeToken(text);
  if (!norm || !staff.length) return null;
  const spokenWords = norm.split(" ").filter((w) => w.length >= 2);
  let best = null;
  let bestScore = 0;
  for (const s of staff) {
    const full = normalizeToken(s.name);
    const num = normalizeToken(s.number);
    if (!full) continue;
    let score = 0;
    if (norm.includes(full)) score = full.length + 20;
    else if (num && norm.includes(num)) score = num.length + 15;
    else {
      const nameParts = full.split(" ").filter((p) => p.length >= 2);
      let partScore = 0;
      for (const p of nameParts) {
        let topSim = 0;
        for (const sw of spokenWords) {
          topSim = Math.max(topSim, wordSimilarity(sw, p));
        }
        if (topSim >= 0.72) partScore += topSim * 10;
      }
      score = partScore;
    }
    if (score > bestScore) {
      bestScore = score;
      best = s;
    }
  }
  return bestScore > 0 ? best : null;
}

function findBestWorkType(text, workTypes = []) {
  const norm = applyGarmentAliases(text);
  if (!norm || !workTypes.length) return null;
  const spokenWords = norm.split(" ").filter((w) => w.length >= 2);
  const wordSet = new Set(spokenWords);
  let best = null;
  let bestScore = 0;
  for (const wt of workTypes) {
    if (!wt.active) continue;
    const name = applyGarmentAliases(wt.name);
    const code = normalizeToken(wt.code);
    let score = 0;
    if (code && wordSet.has(code)) score = code.length + 30;
    else if (name && norm.includes(name)) score = name.length + 25;
    else if (name) {
      const wtWords = name.split(" ").filter((w) => w.length >= 2);
      let matchedWeight = 0;
      let hitCount = 0;
      for (const w of wtWords) {
        if (norm.includes(w)) {
          matchedWeight += w.length + 6;
          hitCount++;
        } else {
          let topSim = 0;
          for (const sw of spokenWords) {
            topSim = Math.max(topSim, wordSimilarity(sw, w));
          }
          if (topSim >= 0.65) {
            matchedWeight += topSim * (w.length + 4);
            hitCount++;
          }
        }
      }
      if (hitCount > 0) {
        // Reward matching a higher proportion of the work type's words
        const coverage = hitCount / wtWords.length;
        score = matchedWeight + coverage * 6;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      best = wt;
    }
  }
  return bestScore > 0 ? best : null;
}

function extractQuantity(segment) {
  const numeric = segment.match(/(?:^|\s)(\d+(?:\.\d+)?)(?:\s|$)/);
  if (numeric) {
    const val = Number(numeric[1]);
    if (Number.isFinite(val) && val > 0) return val;
  }
  const tokens = normalizeToken(segment).split(" ");
  for (const tok of tokens) {
    if (NUMBER_WORDS[tok]) return NUMBER_WORDS[tok];
  }
  return 0;
}

function detectDateCue(transcript, defaultDate) {
  const lower = String(transcript || "").toLowerCase();
  const base = new Date();
  if (/\byesterday\b|\bkal\b/.test(lower)) {
    base.setDate(base.getDate() - 1);
    return base.toISOString().slice(0, 10);
  }
  if (/\btoday\b|\baaj\b/.test(lower)) {
    return base.toISOString().slice(0, 10);
  }
  return defaultDate || base.toISOString().slice(0, 10);
}

function splitContinuousSegments(chunk, { staff = [], workTypes = [], owner = false } = {}) {
  const tokens = chunk.split(/\s+/).filter(Boolean);
  if (tokens.length <= 2) return [chunk];
  const segments = [];
  let cur = [];
  let seenQty = false;
  let seenWork = false;
  let curStaffId = "";
  let curWorkId = "";

  const isQty = (tok) =>
    /^\d+(?:\.\d+)?$/.test(tok) || Boolean(NUMBER_WORDS[normalizeToken(tok)]);

  for (const tok of tokens) {
    const qtyHit = isQty(tok);
    const staffHit = owner && cur.length > 0 ? findBestStaff(tok, staff) : null;
    const workHit = findBestWorkType(tok, workTypes);

    if (seenQty && seenWork) {
      if (qtyHit) {
        segments.push(cur.join(" "));
        cur = [tok];
        seenQty = true;
        seenWork = false;
        curWorkId = "";
        curStaffId = "";
        continue;
      }
      if (staffHit && staffHit.id !== curStaffId) {
        segments.push(cur.join(" "));
        cur = [tok];
        seenQty = false;
        seenWork = false;
        curStaffId = staffHit.id;
        curWorkId = "";
        continue;
      }
      if (workHit && workHit.id !== curWorkId && !applyGarmentAliases(
        workTypes.find((w) => w.id === curWorkId)?.name || "",
      ).includes(applyGarmentAliases(tok))) {
        segments.push(cur.join(" "));
        cur = [tok];
        seenQty = false;
        seenWork = true;
        curWorkId = workHit.id;
        curStaffId = "";
        continue;
      }
    }

    cur.push(tok);
    if (qtyHit) seenQty = true;
    if (staffHit) curStaffId = staffHit.id;
    const phraseWork = findBestWorkType(cur.join(" "), workTypes);
    if (phraseWork) {
      seenWork = true;
      curWorkId = phraseWork.id;
    } else if (workHit) {
      seenWork = true;
      curWorkId = workHit.id;
    }
  }
  if (cur.length) segments.push(cur.join(" "));
  return segments;
}

export function parseWorkTranscriptLocally(
  transcript,
  { staff = [], workTypes = [], owner = false, defaultDate = "" } = {},
) {
  const clean = String(transcript || "").trim();
  const work_date = detectDateCue(clean, defaultDate);
  if (!clean) {
    return { transcript: "", work_date, items: [] };
  }

  const rawChunks = clean
    .split(/(?:,|;|\band\b|\baur\b|&|\n)+/i)
    .map((s) => s.trim())
    .filter(Boolean);

  const segments = rawChunks.flatMap((chunk) =>
    splitContinuousSegments(chunk, { staff, workTypes, owner }),
  );

  let lastStaff = owner ? findBestStaff(segments[0] || clean, staff) : null;
  const items = [];

  for (const seg of segments) {
    const matchedStaff = owner ? findBestStaff(seg, staff) || lastStaff : null;
    if (matchedStaff) lastStaff = matchedStaff;
    const wt = findBestWorkType(seg, workTypes);
    const qty = extractQuantity(seg);
    if (!wt && qty <= 0) continue;

    items.push({
      staff_id: matchedStaff?.id || "",
      staff_name: matchedStaff?.name || "",
      work_type_id: wt?.id || "",
      work_type_code: wt?.code || "",
      work_type_name: wt?.name || "",
      rate: wt?.rate ?? null,
      unit: wt?.unit || "Piece",
      quantity: qty || "",
      remarks: "",
    });
  }

  return { transcript: clean, work_date, items };
}

export async function parseVoiceWorkWithGemini({
  audioBlob,
  mimeType,
  apiKey,
  langHint,
  staff = [],
  workTypes = [],
  owner = false,
  defaultDate = "",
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
    .map(
      (w) =>
        `- id: "${w.id}", code: "${w.code || ""}", name: "${w.name}", unit: "${w.unit || "Piece"}"`,
    )
    .join("\n");
  const staffList = owner
    ? staff
        .filter((s) => s.status === "Active")
        .map((s) => `- id: "${s.id}", number: "${s.number || ""}", name: "${s.name}"`)
        .join("\n")
    : "";
  const todayStr = defaultDate || new Date().toISOString().slice(0, 10);

  const prompt = `You are an assistant for a garment factory payroll ERP in India.
The user is speaking to record completed daily work entries in Hindi, Hinglish, Kannada, Kanglish, or English${langNote}.
Extract EVERY work entry row mentioned. Today is ${todayStr}.
${owner ? `Active Staff:\n${staffList || "(none)"}\n` : ""}
Active Work Types:
${wtList || "(none)"}

Return ONLY valid JSON matching:
{"transcript":"...","work_date":"${todayStr}","items":[{"staff_id":"","work_type_id":"","quantity":0,"remarks":""}]}`;

  const cleanMime = (mimeType || "audio/webm").split(";")[0];
  const models = ["gemini-2.5-flash", "gemini-2.0-flash"];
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
      temperature: 0.1,
      response_mime_type: "application/json",
    },
  });

  let data = null;
  let lastErr = "Gemini request failed.";
  for (const model of models) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
      },
    );
    if (res.ok) {
      data = await res.json();
      break;
    }
    const errText = await res.text().catch(() => "");
    lastErr = `Gemini API error (${res.status}): ${errText.slice(0, 180)}`;
    if (res.status !== 404) break;
  }
  if (!data) throw new Error(lastErr);

  const rawText =
    data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") ||
    "{}";
  const jsonText = rawText
    .replace(/^```json\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  const parsed = JSON.parse(jsonText);

  const items = Array.isArray(parsed.items)
    ? parsed.items.map((item) => {
        const matchedStaff = owner
          ? staff.find((s) => s.id === item.staff_id) ||
            findBestStaff(item.staff_name || "", staff)
          : null;
        const wt =
          workTypes.find((w) => w.id === item.work_type_id) ||
          findBestWorkType(item.work_type_name || "", workTypes);
        const qty = Number(item.quantity);
        return {
          staff_id: matchedStaff?.id || "",
          staff_name: matchedStaff?.name || "",
          work_type_id: wt?.id || "",
          work_type_code: wt?.code || "",
          work_type_name: wt?.name || "",
          rate: wt?.rate ?? null,
          unit: wt?.unit || "Piece",
          quantity: Number.isFinite(qty) && qty > 0 ? qty : "",
          remarks: String(item.remarks || "").trim(),
        };
      })
    : [];

  return {
    transcript: String(parsed.transcript || "").trim(),
    work_date:
      /^\d{4}-\d{2}-\d{2}$/.test(String(parsed.work_date || "")) &&
      parsed.work_date <= new Date().toISOString().slice(0, 10)
        ? parsed.work_date
        : todayStr,
    items: items.filter((r) => r.work_type_id || r.quantity),
  };
}
