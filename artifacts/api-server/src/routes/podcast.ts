import { Router } from "express";
import fs from "fs";
import path from "path";
import { GoogleGenAI, Type } from "@google/genai";
import { logger } from "../lib/logger";

const router = Router();

// ─── DB Utilities ─────────────────────────────────────────────────────────────
const DB_PATH = path.join(process.cwd(), "local_database.json");

function readDb(): any {
  let db: any;
  try {
    if (fs.existsSync(DB_PATH)) {
      db = JSON.parse(fs.readFileSync(DB_PATH, "utf-8"));
    }
  } catch {
    logger.warn("Local DB read failed, using defaults");
  }
  if (!db) {
    db = {
      settings: {
        studioName: "استوديو الأثير الرقمي الذكي 2026",
        primaryModel: "gemini-2.0-flash",
        backupModel: "gemini-1.5-flash",
        ttsSpeed: 1.1,
        ttsPitch: 1.0,
        enableTtsFallback: true,
        autoPlayNext: false,
        provider: "google-gemini",
        customApiKey: "",
        apiKeys: [],
        nvidiaApiKey: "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",
        textProvider: "google-gemini",
        soundFxVolume: 0.5,
        showAgentLogs: true,
      },
      projects: [],
    };
  }
  if (!db.settings) db.settings = {};
  if (!db.settings.apiKeys) db.settings.apiKeys = [];
  if (!db.settings.textProvider) db.settings.textProvider = "google-gemini";
  if (!db.settings.nvidiaApiKey) {
    db.settings.nvidiaApiKey = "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";
  }
  if (!db.settings.primaryModel) db.settings.primaryModel = "gemini-2.0-flash";
  // Migrate single key to list
  if (db.settings.customApiKey?.trim() && db.settings.apiKeys.length === 0) {
    db.settings.apiKeys.push({
      id: "key_default",
      key: db.settings.customApiKey,
      status: "active",
      label: "المفتاح المستورد الأساسي",
      errorReason: "",
    });
  }
  return db;
}

function writeDb(data: any): boolean {
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), "utf-8");
    return true;
  } catch (err) {
    logger.error({ err }, "Local DB write failed");
    return false;
  }
}

// ─── Voice Profiles ────────────────────────────────────────────────────────────
const VOICE_PROFILES: Record<string, { voiceName: string; speed: number; pitch: number }> = {
  majid:  { voiceName: "Fenrir",  speed: 0.90, pitch: 0.90 },
  omran:  { voiceName: "Fenrir",  speed: 0.85, pitch: 0.82 },
  jaber:  { voiceName: "Charon",  speed: 0.90, pitch: 0.95 },
  sultan: { voiceName: "Fenrir",  speed: 0.85, pitch: 0.98 },
  hassan: { voiceName: "Charon",  speed: 0.95, pitch: 0.85 },
  nidal:  { voiceName: "Fenrir",  speed: 0.95, pitch: 1.05 },
  hisham: { voiceName: "Charon",  speed: 1.00, pitch: 0.90 },
  basma:  { voiceName: "Kore",    speed: 1.00, pitch: 1.05 },
  fares:  { voiceName: "Fenrir",  speed: 1.00, pitch: 1.10 },
  layan:  { voiceName: "Puck",    speed: 1.05, pitch: 1.15 },
  noor:   { voiceName: "Aoede",   speed: 1.00, pitch: 1.00 },
  samer:  { voiceName: "Zephyr",  speed: 1.00, pitch: 0.95 },
  charon: { voiceName: "Charon",  speed: 1.00, pitch: 1.00 },
  fenrir: { voiceName: "Fenrir",  speed: 1.00, pitch: 1.00 },
  kore:   { voiceName: "Kore",    speed: 1.00, pitch: 1.00 },
  aoede:  { voiceName: "Aoede",   speed: 1.00, pitch: 1.00 },
  puck:   { voiceName: "Puck",    speed: 1.00, pitch: 1.00 },
  zephyr: { voiceName: "Zephyr",  speed: 1.00, pitch: 1.00 },
};

// ─── API Key Rotation ──────────────────────────────────────────────────────────
interface ApiKeyInfo {
  id: string;
  key: string;
  status: "active" | "waiting" | "exhausted" | "blocked" | "invalid";
  label: string;
  errorReason?: string;
  lastFailedAt?: number;   // unix ms — for auto-recovery
  failCount?: number;      // consecutive failures
}

// Auto-recover exhausted/blocked keys after 6 hours (quota resets daily)
const AUTO_RECOVER_MS = 6 * 60 * 60 * 1000;

function autoRecoverKeys(db: any): boolean {
  const keys: ApiKeyInfo[] = db.settings?.apiKeys || [];
  const now = Date.now();
  let changed = false;
  for (const k of keys) {
    if ((k.status === "exhausted" || k.status === "blocked") && k.lastFailedAt) {
      if (now - k.lastFailedAt > AUTO_RECOVER_MS) {
        k.status = "waiting";
        k.errorReason = "";
        k.failCount = 0;
        changed = true;
        logger.info(`[rotation] Auto-recovered key ${k.label} after ${Math.round((now - k.lastFailedAt) / 3600000)}h`);
      }
    }
  }
  return changed;
}

async function callGeminiWithRotation<T>(fn: (client: GoogleGenAI) => Promise<T>): Promise<T> {
  let attempts = 0;
  while (true) {
    const envKey = (process.env.GEMINI_API_KEY || "").trim();

    // If env key exists, use it directly (no rotation needed)
    if (envKey) {
      const client = new GoogleGenAI({ apiKey: envKey });
      return await fn(client);
    }

    // Load DB and auto-recover stale keys
    const db = readDb();
    if (autoRecoverKeys(db)) writeDb(db);
    const keys: ApiKeyInfo[] = db.settings?.apiKeys || [];

    // Pick best available key: active → waiting
    let activeIdx = keys.findIndex((k) => k.status === "active");
    if (activeIdx === -1) {
      activeIdx = keys.findIndex((k) => k.status === "waiting");
      if (activeIdx !== -1) {
        keys[activeIdx].status = "active";
        db.settings.apiKeys = keys;
        writeDb(db);
      }
    }

    const candidate = activeIdx !== -1 ? keys[activeIdx] : null;

    if (!candidate) {
      // Last resort: try any key that isn't explicitly "invalid"
      const fallback = keys.find((k) => k.status !== "invalid" && k.key?.trim());
      if (fallback) {
        logger.warn("[rotation] All keys marked failed — retrying least-bad key");
        fallback.status = "active";
        db.settings.apiKeys = keys;
        writeDb(db);
        const client = new GoogleGenAI({ apiKey: fallback.key.trim() });
        return await fn(client);
      }
      throw new Error(
        "لا توجد مفاتيح Gemini API نشطة. يرجى إضافة مفتاح جديد من إعدادات الاستوديو، أو التبديل إلى محرك NVIDIA."
      );
    }

    const keyStr = candidate.key.trim();
    if (!keyStr) {
      throw new Error("مفتاح API فارغ — يرجى إدخال مفتاح Gemini صحيح في الإعدادات.");
    }

    const client = new GoogleGenAI({ apiKey: keyStr });

    try {
      const result = await fn(client);
      // Success — reset fail count
      if ((candidate.failCount || 0) > 0) {
        const freshDb = readDb();
        const idx = freshDb.settings.apiKeys.findIndex((k: any) => k.id === candidate.id);
        if (idx !== -1) {
          freshDb.settings.apiKeys[idx].failCount = 0;
          freshDb.settings.apiKeys[idx].errorReason = "";
          writeDb(freshDb);
        }
      }
      return result;
    } catch (err: any) {
      const msg = String(err?.message || err || "").toLowerCase();
      logger.warn({ keyLabel: candidate.label, err: msg }, "[rotation] Gemini call failed");

      let newStatus: "exhausted" | "blocked" | "invalid" | null = null;
      let reason = "";

      if (
        msg.includes("unregistered callers") ||
        msg.includes("api_key_invalid") ||
        msg.includes("invalid api key") ||
        msg.includes("invalid_api_key") ||
        msg.includes("401")
      ) {
        newStatus = "invalid"; reason = "مفتاح غير صالح أو منتهي الصلاحية";
      } else if (
        msg.includes("resource_exhausted") ||
        msg.includes("quota") ||
        msg.includes("429") ||
        msg.includes("rate limit") ||
        msg.includes("limit exceeded")
      ) {
        newStatus = "exhausted"; reason = "منتهي الكوتا اليومية";
      } else if (
        msg.includes("permission_denied") ||
        msg.includes("403") ||
        msg.includes("forbidden") ||
        msg.includes("blocked")
      ) {
        newStatus = "blocked"; reason = "ممنوع الوصول";
      }

      if (newStatus) {
        const freshDb = readDb();
        const idx = freshDb.settings.apiKeys.findIndex((k: any) => k.id === candidate.id);
        if (idx !== -1) {
          const failCount = (freshDb.settings.apiKeys[idx].failCount || 0) + 1;
          freshDb.settings.apiKeys[idx].status = newStatus;
          freshDb.settings.apiKeys[idx].errorReason = reason;
          freshDb.settings.apiKeys[idx].lastFailedAt = Date.now();
          freshDb.settings.apiKeys[idx].failCount = failCount;
          // Activate next waiting key
          const nextIdx = freshDb.settings.apiKeys.findIndex((k: any) => k.status === "waiting");
          if (nextIdx !== -1) freshDb.settings.apiKeys[nextIdx].status = "active";
          writeDb(freshDb);
          logger.info(`[rotation] Key "${candidate.label}" → ${newStatus} (fail #${failCount}): ${reason}`);
        }

        attempts++;
        const maxAttempts = Math.max(keys.length + 1, 3);
        if (attempts < maxAttempts) continue;

        // All keys exhausted — throw meaningful error
        throw new Error(
          newStatus === "exhausted"
            ? `نفد رصيد كوتا Gemini API اليومية لجميع المفاتيح. الكوتا تُجدَّد تلقائياً كل 24 ساعة، أو يمكنك التبديل إلى محرك NVIDIA الآن.`
            : `فشل الاتصال بـ Gemini API: ${reason}. يرجى التحقق من المفتاح في الإعدادات.`
        );
      }

      // Unknown error — don't mark key, just propagate
      throw err;
    }
  }
}

// ─── NVIDIA NIM ───────────────────────────────────────────────────────────────
// NVIDIA NIM model priority list — ordered best-for-Arabic first
const NVIDIA_MODELS = [
  "stepfun-ai/step-3.7-flash",          // StepFun best for Arabic/multilingual
  "qwen/qwen3.5-397b-a17b",             // Qwen3.5 — excellent Arabic
  "meta/llama-3.1-70b-instruct",        // Llama 3.1 70B — solid multilingual
  "mistralai/mistral-large-2-instruct", // Mistral Large — strong Arabic
];

async function generateTextNvidia(prompt: string, systemInstruction: string, schema: any): Promise<string> {
  const db = readDb();
  const defaultKey = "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";
  const key = (db.settings?.nvidiaApiKey || "").trim() || defaultKey;

  const fullPrompt = `${prompt}\n\nIMPORTANT: Return ONLY strictly valid JSON matching this schema. No markdown, no \`\`\`json, no explanations. Pure JSON.\nSchema:\n${JSON.stringify(schema, null, 2)}`;

  let lastErr = "";
  for (const model of NVIDIA_MODELS) {
    try {
      const res = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: systemInstruction },
            { role: "user", content: fullPrompt },
          ],
          response_format: { type: "json_object" },
          temperature: 0.7,
          max_tokens: 4000,
        }),
      });

      if (!res.ok) {
        const txt = await res.text();
        lastErr = `NVIDIA ${model} failed ${res.status}: ${txt}`;
        logger.warn({ model, status: res.status }, "[nvidia] model failed, trying next");
        continue;
      }

      const data = await res.json();
      const text = data?.choices?.[0]?.message?.content;
      if (!text) { lastErr = `No content from NVIDIA ${model}`; continue; }
      logger.info({ model }, "[nvidia] success");
      return text;
    } catch (err: any) {
      lastErr = `NVIDIA ${model} error: ${err?.message}`;
      logger.warn({ model, err: err?.message }, "[nvidia] model threw, trying next");
    }
  }
  throw new Error(`جميع نماذج NVIDIA فشلت. آخر خطأ: ${lastErr}`);
}

// ─── Alibaba Cloud DashScope ─────────────────────────────────────────────────
// OpenAI-compatible base for text; dedicated endpoints for TTS and image
const DASHSCOPE_BASE = "https://dashscope-intl.aliyuncs.com";

// Best models from user's Alibaba quota list (ordered: quality → speed)
const ALIBABA_TEXT_MODELS = [
  "qwen3-max",           // Qwen3 Max — أقوى نموذج للجودة القصوى
  "qwen3.7-max",         // Qwen3.7 Max — أحدث جيل من Qwen
  "qwen3-235b-a22b",     // 235B parameters — نموذج ضخم جداً
  "deepseek-v4-pro",     // DeepSeek V4 Pro — ممتاز للعربية
  "deepseek-v4-flash",   // DeepSeek V4 Flash — سريع وقوي
  "qwen3.5-flash",       // Qwen3.5 Flash — للاستجابات الفورية
];

// CosyVoice v2 Arabic voice mapping (our 18 voices → DashScope voice IDs)
const COSYVOICE_VOICES: Record<string, string> = {
  // Male voices
  hisham: "longshu",   majid: "longchen",  omran: "longhua",
  jaber:  "longjing",  sultan: "longchen", hassan: "longshu",
  nidal:  "longhua",   fares: "longjing",  samer: "longchen",
  charon: "longshu",   fenrir: "longhua",  zephyr: "longjing",
  // Female voices
  basma: "loongstella", layan: "longxiaochun", noor: "loongstella",
  kore:  "longxiaomiao", aoede: "loongstella", puck: "longxiaochun",
};

async function generateTextAlibaba(
  prompt: string,
  systemInstruction: string,
  schema: any,
  preferredModel?: string
): Promise<string> {
  const db = readDb();
  const key = (db.settings?.alibabaApiKey || "").trim();
  if (!key) throw new Error("لم يتم إدخال مفتاح Alibaba Cloud API في الإعدادات");

  const models = preferredModel
    ? [preferredModel, ...ALIBABA_TEXT_MODELS.filter((m) => m !== preferredModel)]
    : ALIBABA_TEXT_MODELS;

  const fullPrompt = `${prompt}\n\nIMPORTANT: Return ONLY strictly valid JSON. No markdown, no \`\`\`json. Pure JSON.\nSchema: ${JSON.stringify(schema)}`;
  let lastErr = "";

  for (const model of models) {
    try {
      const res = await fetch(`${DASHSCOPE_BASE}/compatible-mode/v1/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: systemInstruction },
            { role: "user",   content: fullPrompt },
          ],
          response_format: { type: "json_object" },
          temperature: 0.72,
          max_tokens: 4000,
        }),
      });

      if (!res.ok) {
        const txt = await res.text();
        lastErr = `Alibaba ${model} → ${res.status}: ${txt.slice(0, 200)}`;
        logger.warn({ model, status: res.status }, "[alibaba-text] model failed, trying next");
        continue;
      }

      const data = await res.json();
      const text = data?.choices?.[0]?.message?.content;
      if (!text) { lastErr = `Empty response from ${model}`; continue; }
      logger.info({ model }, "[alibaba-text] success");
      return text;
    } catch (err: any) {
      lastErr = `${model}: ${err?.message}`;
      logger.warn({ model, err: err?.message }, "[alibaba-text] threw, trying next");
    }
  }
  throw new Error(`جميع نماذج Alibaba فشلت. آخر خطأ: ${lastErr}`);
}

async function generateAudioAlibaba(
  text: string,
  voiceId: string,
  speed = 1.0,
  tone = "normal"
): Promise<string> {
  const db = readDb();
  const key = (db.settings?.alibabaApiKey || "").trim();
  if (!key) throw new Error("لم يتم إدخال مفتاح Alibaba Cloud API");

  const cosyVoice = COSYVOICE_VOICES[voiceId?.toLowerCase()] || "longshu";

  // Emotion tags supported by CosyVoice v2
  const toneTag: Record<string, string> = {
    excited: "<|HAPPY|>", happy: "<|HAPPY|>", sad: "<|SAD|>",
    angry: "<|ANGRY|>", dramatic: "<|SURPRISED|>", whisper: "<|FEARFUL|>",
    serious: "<|DISGUST|>", normal: "",
  };
  const tag = toneTag[(tone || "normal").toLowerCase()] || "";
  const finalText = tag ? `${tag}${text}` : text;

  const res = await fetch(`${DASHSCOPE_BASE}/api/v1/services/audio/tts/call`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      "X-DashScope-Async": "disable",
    },
    body: JSON.stringify({
      model: "cosyvoice-v2",
      input: { text: finalText, voice: cosyVoice },
      parameters: { format: "pcm", sample_rate: 24000, volume: 60, rate: speed },
    }),
  });

  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`CosyVoice TTS فشل ${res.status}: ${txt.slice(0, 300)}`);
  }

  const contentType = res.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    const data = await res.json();
    const audio = data?.output?.audio;
    if (!audio) throw new Error("لا توجد بيانات صوتية في رد CosyVoice");
    return audio;
  }
  const buffer = await res.arrayBuffer();
  return Buffer.from(buffer).toString("base64");
}

async function generateCoverAlibaba(prompt: string): Promise<string> {
  const db = readDb();
  const key = (db.settings?.alibabaApiKey || "").trim();
  if (!key) throw new Error("لم يتم إدخال مفتاح Alibaba Cloud API");

  const visualPrompt = `Futuristic 3D podcast studio cover art: ${prompt}. Purple cyan neon lights, cyberpunk 2026 aesthetic, square format, no text, ultra HD 8K.`;

  // Step 1: Submit async image generation task
  const createRes = await fetch(`${DASHSCOPE_BASE}/api/v1/services/aigc/text2image/image-synthesis`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      "X-DashScope-Async": "enable",
    },
    body: JSON.stringify({
      model: "wanx2.1-t2i-turbo",
      input: { prompt: visualPrompt },
      parameters: { size: "1024*1024", n: 1, prompt_language: "en" },
    }),
  });

  if (!createRes.ok) {
    const txt = await createRes.text();
    throw new Error(`Wanx إنشاء المهمة فشل ${createRes.status}: ${txt.slice(0, 300)}`);
  }

  const createData = await createRes.json();
  const taskId = createData?.output?.task_id;
  if (!taskId) throw new Error(`لا يوجد task_id من Wanx: ${JSON.stringify(createData?.output)}`);
  logger.info({ taskId }, "[alibaba-image] task submitted, polling...");

  // Step 2: Poll until SUCCEEDED (max ~60s)
  let imageUrl = "";
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const pollRes = await fetch(`${DASHSCOPE_BASE}/api/v1/tasks/${taskId}`, {
      headers: { Authorization: `Bearer ${key}` },
    });
    const pd = await pollRes.json();
    const status = pd?.output?.task_status;
    logger.info({ taskId, status, attempt: i + 1 }, "[alibaba-image] poll");
    if (status === "SUCCEEDED") {
      imageUrl = pd?.output?.results?.[0]?.url || "";
      break;
    }
    if (status === "FAILED") {
      throw new Error(`Wanx image generation فشل: ${pd?.output?.message || "unknown"}`);
    }
  }

  if (!imageUrl) throw new Error("Wanx image generation انتهى وقت الانتظار");

  // Step 3: Fetch image → base64
  const imgRes = await fetch(imageUrl);
  const buf = await imgRes.arrayBuffer();
  return Buffer.from(buf).toString("base64");
}

// ─── Shared schema builder ────────────────────────────────────────────────────
function buildPodcastSchema() {
  return {
    type: Type.OBJECT,
    properties: {
      title: { type: Type.STRING },
      category: { type: Type.STRING },
      topic: { type: Type.STRING },
      hosts: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            name: { type: Type.STRING },
            role: { type: Type.STRING },
            avatar: { type: Type.STRING },
            gender: { type: Type.STRING },
            voiceName: { type: Type.STRING },
            pitch: { type: Type.NUMBER },
            speed: { type: Type.NUMBER },
          },
          required: ["id", "name", "role", "avatar", "gender", "voiceName", "pitch", "speed"],
        },
      },
      segments: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            speakerId: { type: Type.STRING },
            speakerName: { type: Type.STRING },
            textClassic: { type: Type.STRING },
            textDialect: { type: Type.STRING },
            dialect: { type: Type.STRING },
            tone: { type: Type.STRING },
          },
          required: ["id", "speakerId", "speakerName", "textClassic", "textDialect", "dialect", "tone"],
        },
      },
    },
    required: ["title", "category", "topic", "hosts", "segments"],
  };
}

async function runScriptGeneration(prompt: string, systemInstruction: string, db: any): Promise<string> {
  const textProvider = db.settings?.textProvider || "google-gemini";
  const alibabaModel = db.settings?.alibabaTextModel || "qwen3-max";
  const schema = buildPodcastSchema();
  let responseText = "";
  let lastError: any = null;

  // ── Primary: NVIDIA ───────────────────────────────────────────────────────
  if (textProvider === "nvidia-stepfun") {
    try {
      responseText = await generateTextNvidia(prompt, systemInstruction, schema);
    } catch (err: any) {
      logger.warn({ err: err?.message }, "[script] NVIDIA failed, will fallback");
      lastError = err;
    }
  }

  // ── Primary: Alibaba Cloud (Qwen / DeepSeek) ──────────────────────────────
  if (textProvider === "alibaba-qwen" && !responseText) {
    try {
      responseText = await generateTextAlibaba(prompt, systemInstruction, schema, alibabaModel);
    } catch (err: any) {
      logger.warn({ err: err?.message }, "[script] Alibaba failed, will fallback to Gemini");
      lastError = err;
    }
  }

  // ── Primary / Fallback: Gemini ────────────────────────────────────────────
  if (!responseText) {
    try {
      responseText = await callGeminiWithRotation(async (client) => {
        const model = db.settings?.primaryModel || "gemini-2.0-flash";
        const response = await client.models.generateContent({
          model,
          contents: prompt,
          config: {
            systemInstruction,
            responseMimeType: "application/json",
            responseSchema: schema,
          },
        });
        return response.text || "";
      });
    } catch (err: any) {
      logger.error({ err: err?.message }, "[script] Gemini failed");
      lastError = err;

      // Last-resort fallbacks in order
      if (textProvider !== "nvidia-stepfun") {
        try {
          responseText = await generateTextNvidia(prompt, systemInstruction, schema);
        } catch (nvErr: any) {
          logger.warn({ err: nvErr?.message }, "[script] NVIDIA last-resort failed");
        }
      }
      if (!responseText && textProvider !== "alibaba-qwen") {
        try {
          responseText = await generateTextAlibaba(prompt, systemInstruction, schema, alibabaModel);
        } catch (aliErr: any) {
          logger.warn({ err: aliErr?.message }, "[script] Alibaba last-resort failed");
        }
      }
    }
  }

  if (!responseText) throw lastError || new Error("فشلت جميع محاولات توليد السيناريو.");
  return responseText;
}

// ─── SVG Fallback Cover ───────────────────────────────────────────────────────
function escapeXML(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

function generatePremiumSVG(title: string, mode = "podcast"): string {
  const clean = escapeXML(title.trim());
  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if (lines.length >= 3) break;
    if ((cur + " " + w).trim().length <= 22) { cur = (cur + " " + w).trim(); }
    else { if (cur) { lines.push(cur); cur = w; } else { lines.push(w.substring(0, 22)); } }
  }
  if (cur && lines.length < 3) lines.push(cur);

  let g1 = "#1e3a8a", g2 = "#3b82f6", acc = "#60a5fa", label = "بث حواري رقمي ذكي", tag = "PODCAST STUDIO";
  if (mode === "radio") { g1 = "#581c87"; g2 = "#d946ef"; acc = "#f472b6"; label = "مسلسل درامي إذاعي مشوق"; tag = "SPEECH DRAMA STAGE"; }
  else if (mode === "documentary") { g1 = "#064e3b"; g2 = "#14b8a6"; acc = "#2dd4bf"; label = "فيلم وثائقي استقصائي"; tag = "DOCUMENTARY ARCHIVE"; }

  let yStart = lines.length === 1 ? 200 : lines.length === 2 ? 185 : 175;
  const textEls = lines.map((l, i) => `<text x="50%" y="${yStart + i * 38}" text-anchor="middle" fill="#fff" font-family="system-ui,sans-serif" font-weight="800" font-size="28" filter="url(#tg)">${l}</text>`).join("");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 500"><defs><linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#0a0a0c"/><stop offset="100%" stop-color="#171720"/></linearGradient><linearGradient id="ag" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stop-color="${g1}"/><stop offset="100%" stop-color="${g2}"/></linearGradient><filter id="glow"><feGaussianBlur stdDeviation="35" result="b"/><feComposite in="SourceGraphic" in2="b" operator="over"/></filter><filter id="tg"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><rect width="500" height="500" fill="url(#bg)"/><circle cx="250" cy="180" r="140" fill="${g1}" opacity="0.25" filter="url(#glow)"/><rect x="25" y="25" width="450" height="450" rx="20" fill="none" stroke="#fff" stroke-opacity="0.04" stroke-width="2.5"/><g transform="translate(45,52)" opacity="0.75"><rect width="6" height="6" fill="${acc}"/><text x="14" y="7" fill="${acc}" font-family="monospace" font-size="9" font-weight="700" letter-spacing="0.1em">RTX SYSTEM 2026</text></g><text x="455" y="59" text-anchor="end" fill="#fff" font-family="monospace" font-size="9" font-weight="500" opacity="0.5">${tag}</text>${textEls}<rect x="180" y="360" width="140" height="1.5" rx="1" fill="url(#ag)" opacity="0.7"/><text x="50%" y="390" text-anchor="middle" fill="#9ca3af" font-family="system-ui,sans-serif" font-weight="700" font-size="12">${label}</text></svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg.trim()).toString("base64")}`;
}

// ─── Routes ───────────────────────────────────────────────────────────────────

// POST /api/generate-script
router.post("/generate-script", async (req, res) => {
  try {
    const { topic, dialect, category } = req.body;
    if (!topic) return res.status(400).json({ error: "الرجاء إدخال موضوع البودكاست" });

    const dialectLabel: Record<string, string> = {
      egyptian: "اللهجة المصرية الحديثة والعفوية",
      saudi: "اللهجة السعودية المعاصرة اللبقة",
      iraqi: "اللهجة العراقية الدافئة الأصيلة",
      tunisian: "اللهجة التونسية الرائعة الذكية",
      classic: "اللغة العربية الفصحى المبسطة",
    };

    const prompt = `أنت منتج بودكاست محترف وخبير ذكاء اصطناعي لعام 2026.
قم بإنشاء حلقة بودكاست متكاملة وممتعة جداً تدور حول الموضوع التالي:
الموضوع: "${topic}"
التصنيف: "${category || "عام"}"
اللهجة: "${dialectLabel[dialect] || "العربية الفصحى"}" (الرمز: ${dialect})

أنشئ 2 إلى 4 شخصيات حوارية ممتعة وحيوية تتفاعل بأسلوب مشوق. 
للذكور: الأول يجب أن يكون "hisham"، والثاني "charon"، وللباقين اختر من (majid, omran, jaber, sultan, hassan, nidal, samer, fenrir, zephyr).
للإناث: اختر من (basma, layan, noor, kore, aoede, puck).

لكل سطر حواري:
1. "textClassic": الحوار بالعربية الفصحى للعرض على الشاشة.
2. "textDialect": الحوار باللهجة المختارة للنطق الصوتي الطبيعي.

صمم الحوار ليتراوح بين 6 إلى 12 سطراً متبادلة تشمل مقدمة مشوقة ونقاشاً ثرياً وخاتمة دافئة.`;

    const db = readDb();
    const responseText = await runScriptGeneration(
      prompt,
      "أنت منتج ومعد بودكاست عربي محترف ومبدع. تولد سيناريوهات بودكاست احترافية بصيغة JSON دقيقة للغاية.",
      db
    );
    res.json(JSON.parse(responseText));
  } catch (err: any) {
    req.log.error({ err }, "generate-script failed");
    res.status(500).json({ error: err?.message || "فشل توليد محتوى البودكاست" });
  }
});

// POST /api/generate-radio-script
router.post("/generate-radio-script", async (req, res) => {
  try {
    const { topic, dialect, category } = req.body;
    if (!topic) return res.status(400).json({ error: "الرجاء إدخال فكرة أو موضوع المسلسل الإذاعي" });

    const dialectLabel: Record<string, string> = {
      egyptian: "اللهجة المصرية الحديثة الدرامية المشوقة",
      saudi: "اللهجة السعودية المعاصرة العميقة",
      iraqi: "اللهجة العراقية البليغة العاطفية",
      tunisian: "اللهجة التونسية الحيوية التعبيرية",
      classic: "اللغة العربية الفصحى الملحمية للروايات الكبرى",
    };
    const categoryLabel: Record<string, string> = {
      drama: "عمل درامي تراجيدي يحرك المشاعر",
      horror: "قصة رعب وإثارة وغموض مليئة بالمؤثرات",
      history: "ملحمة تاريخية وفانتازيا تحاكي العصور",
      scifi: "خيال علمي مستقبلي مشوق عن الذكاء الاصطناعي",
      comedy: "كوميديا ومفارقات طريفة وخفيفة الظل",
    };

    const prompt = `أنت كاتب ومنتج مسلسلات إذاعية رائد لعام 2026.
قم بتوليد سيناريو مسلسل إذاعي متكامل ومشوق يدور حول:
الفكرة والقصة: "${topic}"
نوع العمل: "${categoryLabel[category] || "درامي"}" (الرمز: ${category})
اللهجة والأسلوب: "${dialectLabel[dialect] || "الفصحى"}" (الرمز: ${dialect})

أنشئ 2 إلى 4 شخصيات درامية ذات أبعاد حقيقية تتفاعل بديناميكية عالية.
للذكور: الأول "hisham"، الثاني "charon"، للباقين من (majid, omran, jaber, sultan, hassan, nidal, samer).
للإناث: من (basma, layan, noor, kore, aoede, puck).

اكتب 6 إلى 12 مشهداً حوارياً متسلسلاً يبني حبكة درامية مشوقة مع توجيهات صوتية تعبيرية قوية في حقل "tone".`;

    const db = readDb();
    const responseText = await runScriptGeneration(
      prompt,
      "أنت كاتب مسلسلات إذاعية موهوب ومحترف. تصيغ سيناريوهات درامية مشوقة بصيغة JSON دقيقة.",
      db
    );
    res.json(JSON.parse(responseText));
  } catch (err: any) {
    req.log.error({ err }, "generate-radio-script failed");
    res.status(500).json({ error: err?.message || "فشل توليد محتوى المسلسل الإذاعي" });
  }
});

// POST /api/generate-documentary-script
router.post("/generate-documentary-script", async (req, res) => {
  try {
    const { topic, category } = req.body;
    if (!topic) return res.status(400).json({ error: "الرجاء إدخال فكرة أو موضوع الفيلم الوثائقي" });

    const categoryLabel: Record<string, string> = {
      wildlife: "فيلم وثائقي عن أسرار الطبيعة والحياة البرية",
      cosmic: "رحلة وثائقية لاستكشاف الكون الفسيح والفضاء",
      history: "تحقيق وثائقي تاريخي عن الحضارات القديمة",
      science: "فيلم وثائقي علمي وتكنولوجي عن الابتكار الحديث",
      biography: "فيلم وثائقي رصين عن حياة شخصية مؤثرة",
    };

    const prompt = `أنت مخرج وموثق سينمائي رائد لعام 2026.
قم بتوليد سيناريو فيلم وثائقي رصين وفخم يدور حول:
الفكرة والاستقصاء: "${topic}"
تصنيف الفيلم: "${categoryLabel[category] || "وثائقي استقصائي"}" (الرمز: ${category})

أنشئ 2 إلى 4 شخصيات: راوٍ رئيسي وخبراء أو شهود.
للذكور: الأول "hisham"، الثاني "charon"، للباقين من (majid, fenrir, nidal, hassan).
للإناث: من (basma, noor, kore, aoede).

السرد يجب أن يكون بالفصحى الفخمة والمؤثرة. حقل "textDialect" = "textClassic" (نفس الفصحى لأن dialect = classic).
اكتب 6 إلى 12 مشهداً سردياً مهيباً مع توجيهات صوتية رصينة في حقل "tone".`;

    const db = readDb();
    const responseText = await runScriptGeneration(
      prompt,
      "أنت صانع أفلام وثائقية محترف ملم بالتاريخ والعلوم. تصيغ سيناريوهات وثائقية ملحمية بصيغة JSON دقيقة.",
      db
    );
    res.json(JSON.parse(responseText));
  } catch (err: any) {
    req.log.error({ err }, "generate-documentary-script failed");
    res.status(500).json({ error: err?.message || "فشل توليد محتوى الفيلم الوثائقي" });
  }
});

// POST /api/status
router.get("/status", (_req, res) => {
  try {
    const db = readDb();
    const keys: ApiKeyInfo[] = db.settings?.apiKeys || [];
    const envKey = (process.env.GEMINI_API_KEY || "").trim();
    const activeCount = envKey
      ? keys.length + 1
      : keys.filter((k) => k.status === "active" || k.status === "waiting").length;
    const totalCount = envKey ? keys.length + 1 : keys.length;
    res.json({
      ok: activeCount > 0,
      envKeyPresent: !!envKey,
      activeKeys: activeCount,
      totalKeys: totalCount,
      keys: keys.map((k) => ({ id: k.id, label: k.label, status: k.status, errorReason: k.errorReason })),
      textProvider: db.settings?.textProvider || "google-gemini",
    });
  } catch {
    res.status(500).json({ error: "فشل جلب الحالة" });
  }
});

// POST /api/generate-audio-segment
router.post("/generate-audio-segment", async (req, res) => {
  try {
    const { text, voiceName, speed, pitch, tone } = req.body;
    if (!text) return res.status(400).json({ error: "النص مطلوب لتوليد الصوت" });

    // Resolve voice profile → actual Gemini voice name
    const profileKey = (voiceName || "hisham").toLowerCase();
    const profile = VOICE_PROFILES[profileKey];
    const geminiVoice = profile ? profile.voiceName : (voiceName || "Charon");

    // Tone-aware TTS instruction
    const toneMap: Record<string, string> = {
      normal:   "بنبرة حوارية طبيعية وعفوية",
      excited:  "بنبرة حماسية ومتحمسة جداً",
      dramatic: "بنبرة درامية انفعالية عميقة",
      whisper:  "بصوت همس هادئ ومنخفض جداً",
      happy:    "بنبرة مرحة وخفيفة الظل",
      serious:  "بنبرة رصينة ومحترمة",
      angry:    "بنبرة غاضبة ومتوترة",
      sad:      "بنبرة حزينة وعاطفية",
    };
    const toneKey = (tone || "normal").toLowerCase().trim();
    const toneInstr = toneMap[toneKey] || toneMap.normal;
    const speechText = `انطق العبارة التالية ${toneInstr}: ${text}`;

    let base64Audio = "";
    let lastError: any = null;

    // Try with key rotation
    try {
      base64Audio = await callGeminiWithRotation(async (client) => {
        const resp = await client.models.generateContent({
          model: "gemini-2.5-flash-preview-tts",
          contents: [{ parts: [{ text: speechText }] }],
          config: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              voiceConfig: { prebuiltVoiceConfig: { voiceName: geminiVoice } },
            },
          },
        });
        const audio = resp.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (!audio) {
          // Try fallback TTS model
          const resp2 = await client.models.generateContent({
            model: "gemini-1.5-flash",
            contents: [{ parts: [{ text: speechText }] }],
            config: {
              responseModalities: ["AUDIO"],
              speechConfig: {
                voiceConfig: { prebuiltVoiceConfig: { voiceName: geminiVoice } },
              },
            },
          });
          const audio2 = resp2.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
          if (!audio2) throw new Error("لم يتم استلام بيانات صوتية من النموذج");
          return audio2;
        }
        return audio;
      });
    } catch (err: any) {
      lastError = err;
      req.log.warn({ err: err?.message }, "[audio] TTS failed");
    }

    // ── Fallback: Alibaba CosyVoice v2 TTS ───────────────────────────────────
    if (!base64Audio) {
      const db2 = readDb();
      if (db2.settings?.alibabaTtsEnabled && db2.settings?.alibabaApiKey?.trim()) {
        try {
          base64Audio = await generateAudioAlibaba(text, profileKey, speed || 1.0, toneKey);
          req.log.info({ voice: profileKey }, "[audio] CosyVoice v2 (Alibaba) succeeded");
        } catch (aliErr: any) {
          req.log.warn({ err: aliErr?.message }, "[audio] Alibaba CosyVoice failed");
          lastError = lastError || aliErr;
        }
      }
    }

    if (!base64Audio) {
      const msg = String(lastError?.message || lastError || "");
      if (msg.includes("401") || msg.includes("invalid api key") || msg.includes("api_key_invalid")) {
        return res.status(401).json({ error: "مفتاح API غير صالح أو منتهي الصلاحية. يرجى التحقق من مفتاح API في الإعدادات.", category: "invalid_key" });
      } else if (msg.includes("429") || msg.includes("quota") || msg.includes("resource_exhausted")) {
        return res.status(429).json({ error: "نفد رصيد الاستخدام (الكوتا). يرجى استبدال المفتاح أو الترقية.", category: "quota_exhausted" });
      }
      return res.status(500).json({ error: lastError?.message || "فشل توليد الصوت", category: "general_error" });
    }

    res.json({ audio: base64Audio, format: "pcm", sampleRate: 24000 });
  } catch (err: any) {
    req.log.error({ err }, "generate-audio-segment failed");
    res.status(500).json({ error: err?.message || "حدث خطأ أثناء توليد الصوت" });
  }
});

// POST /api/generate-cover
router.post("/generate-cover", async (req, res) => {
  try {
    const { prompt, mode, category } = req.body;
    if (!prompt) return res.status(400).json({ error: "الوصف مطلوب لتوليد الغلاف" });

    const visualPrompt = `A high-resolution futuristic 3D digital podcast cover: ${prompt}. Cyberpunk studio aesthetic, purple and cyan neon lights, clean modern 2026 design, no text, square format.`;
    let base64Image = "";
    let lastError: any = null;

    try {
      base64Image = await callGeminiWithRotation(async (client) => {
        const imgResp = await client.models.generateContent({
          model: "gemini-2.0-flash-preview-image-generation",
          contents: { parts: [{ text: visualPrompt }] },
          config: { responseModalities: ["IMAGE", "TEXT"] },
        });
        for (const part of imgResp.candidates?.[0]?.content?.parts || []) {
          if ((part as any).inlineData?.data) return (part as any).inlineData.data;
        }
        throw new Error("No image data in response");
      });
    } catch (err: any) {
      lastError = err;
      req.log.warn({ err: err?.message }, "[cover] Image generation failed, using SVG fallback");
    }

    // ── Fallback: Alibaba Wanx2.1-T2I ────────────────────────────────────────
    if (!base64Image) {
      const db2 = readDb();
      if (db2.settings?.alibabaImageEnabled && db2.settings?.alibabaApiKey?.trim()) {
        try {
          base64Image = await generateCoverAlibaba(prompt);
          req.log.info("[cover] Alibaba Wanx2.1 image succeeded");
        } catch (aliErr: any) {
          req.log.warn({ err: aliErr?.message }, "[cover] Alibaba Wanx failed, using SVG");
        }
      }
    }

    if (!base64Image) {
      return res.json({ imageUrl: generatePremiumSVG(prompt, mode || "podcast"), isFallback: true });
    }

    res.json({ imageUrl: `data:image/png;base64,${base64Image}` });
  } catch (err: any) {
    req.log.error({ err }, "generate-cover failed");
    res.status(500).json({ error: err?.message || "فشل توليد غلاف الحلقة" });
  }
});

// GET /api/database-settings
router.get("/database-settings", (_req, res) => {
  try {
    const db = readDb();
    res.json(db.settings || {});
  } catch {
    res.status(500).json({ error: "فشل استيراد الإعدادات" });
  }
});

// POST /api/database-settings
router.post("/database-settings", (req, res) => {
  try {
    const db = readDb();
    db.settings = { ...db.settings, ...req.body };
    writeDb(db);
    res.json({ success: true, settings: db.settings });
  } catch {
    res.status(500).json({ error: "فشل حفظ الإعدادات" });
  }
});

// GET /api/database-projects
router.get("/database-projects", (_req, res) => {
  try {
    const db = readDb();
    res.json(db.projects || []);
  } catch {
    res.status(500).json({ error: "فشل جلب المشاريع" });
  }
});

// POST /api/database-projects
router.post("/database-projects", (req, res) => {
  try {
    const project = req.body;
    if (!project?.id) return res.status(400).json({ error: "بيانات المشروع غير صالحة" });
    const db = readDb();
    if (!db.projects) db.projects = [];
    const idx = db.projects.findIndex((p: any) => p.id === project.id);
    if (idx > -1) db.projects[idx] = { ...db.projects[idx], ...project, lastModified: Date.now() };
    else db.projects.push({ ...project, lastModified: Date.now() });
    writeDb(db);
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: "فشل حفظ المشروع" });
  }
});

// POST /api/database-projects-bulk
router.post("/database-projects-bulk", (req, res) => {
  try {
    const projects = req.body;
    if (!Array.isArray(projects)) return res.status(400).json({ error: "البيانات يجب أن تكون مصفوفة" });
    const db = readDb();
    db.projects = projects;
    writeDb(db);
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: "فشل الحفظ الجماعي" });
  }
});

// POST /api/database-projects-delete
router.post("/database-projects-delete", (req, res) => {
  try {
    const { id } = req.body;
    if (!id) return res.status(400).json({ error: "المعرّف مطلوب" });
    const db = readDb();
    db.projects = (db.projects || []).filter((p: any) => p.id !== id);
    writeDb(db);
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: "فشل حذف المشروع" });
  }
});

export default router;
