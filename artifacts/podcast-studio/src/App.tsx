import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Mic, Radio, Clapperboard, Podcast, Settings, FolderOpen, Sliders,
  RefreshCw, Play, Pause, Download, Loader2, AlertCircle, Check,
  Users, Volume2, Sparkles, Layers, Cpu, Edit2, Plus,
  ChevronDown, ChevronUp, Key, RotateCcw, X, Save, Globe,
  FileText, Trash2, Clock, Hash, Zap, Copy, CheckCheck, Image as ImageIcon,
} from "lucide-react";
import type { AppSettings, ApiKeyInfo, HostProfile, PodcastSegment, PodcastEpisode } from "./types";
import { pcmToWav, mergeWavs, estimateDuration, formatDuration } from "./utils/audio";

// ─── Constants ────────────────────────────────────────────────────────────────
const DIALECTS = [
  { id: "egyptian", name: "مصري"  },
  { id: "saudi",    name: "سعودي" },
  { id: "iraqi",    name: "عراقي" },
  { id: "tunisian", name: "تونسي" },
  { id: "classic",  name: "فصحى"  },
];

const ALL_VOICES = [
  { id: "hisham", label: "هشام — ذكوري رئيسي",    gender: "male"   },
  { id: "charon", label: "شارون — ذكوري ثانوي",   gender: "male"   },
  { id: "majid",  label: "ماجد — جهير عميق",      gender: "male"   },
  { id: "omran",  label: "عمران — ثقيل هادئ",     gender: "male"   },
  { id: "jaber",  label: "جابر — رصين",            gender: "male"   },
  { id: "sultan", label: "سلطان — قوي",            gender: "male"   },
  { id: "hassan", label: "حسن — دافئ",             gender: "male"   },
  { id: "nidal",  label: "نضال — حيوي",            gender: "male"   },
  { id: "fares",  label: "فارس — نشيط",            gender: "male"   },
  { id: "samer",  label: "سامر — ناعم",            gender: "male"   },
  { id: "fenrir", label: "Fenrir — قاعدي",         gender: "male"   },
  { id: "zephyr", label: "Zephyr — متنوع",         gender: "male"   },
  { id: "basma",  label: "بسمة — أنثوي احترافي",  gender: "female" },
  { id: "layan",  label: "ليان — دافئ",            gender: "female" },
  { id: "noor",   label: "نور — ناعم",             gender: "female" },
  { id: "kore",   label: "Kore — قوي",             gender: "female" },
  { id: "aoede",  label: "Aoede — مميز",           gender: "female" },
  { id: "puck",   label: "Puck — خفيف",            gender: "female" },
];

const PODCAST_CATS = [
  { id: "tech",    name: "تكنولوجيا وذكاء اصطناعي" },
  { id: "science", name: "علوم وفضاء"               },
  { id: "culture", name: "ثقافة ومجتمع"              },
  { id: "history", name: "تاريخ وحضارات"             },
  { id: "economy", name: "اقتصاد وأعمال"             },
  { id: "health",  name: "صحة ونمط حياة"             },
  { id: "general", name: "عام ومتنوع"                },
];
const RADIO_CATS = [
  { id: "drama",   name: "دراما وتراجيديا" },
  { id: "horror",  name: "رعب وإثارة"     },
  { id: "history", name: "تاريخي وملحمي"  },
  { id: "scifi",   name: "خيال علمي"      },
  { id: "comedy",  name: "كوميديا"        },
];
const DOC_CATS = [
  { id: "wildlife",  name: "طبيعة وحياة برية" },
  { id: "cosmic",    name: "كون وفضاء"        },
  { id: "history",   name: "تاريخ وحضارات"    },
  { id: "science",   name: "علوم وتكنولوجيا"  },
  { id: "biography", name: "سيرة ذاتية"        },
];

const TONE_PRESETS = [
  { id: "normal",   label: "طبيعي",  emoji: "🎙️" },
  { id: "excited",  label: "حماسي",  emoji: "🔥" },
  { id: "dramatic", label: "درامي",  emoji: "🎭" },
  { id: "whisper",  label: "همس",   emoji: "🤫" },
  { id: "happy",    label: "مرح",   emoji: "😄" },
  { id: "serious",  label: "رصين",  emoji: "🎓" },
  { id: "angry",    label: "غضب",   emoji: "😤" },
  { id: "sad",      label: "حزن",   emoji: "😔" },
];

const GEN_STAGES = [
  { label: "🚀 التخطيط",  desc: "Planner-AI"   },
  { label: "👥 الشخصيات", desc: "Studio-Swarm"  },
  { label: "🎙️ الأصوات",  desc: "Acoustic-AI"  },
  { label: "🎬 المراجعة", desc: "Director-AI"   },
  { label: "📦 التجميع",  desc: "Core-Engine"  },
];
const TERM_LOGS: Record<string, string[]> = {
  podcast: [
    "🚀 [Planner-AI] بدء تحليل الموضوع...",
    "🧠 [Analyzer] تفكيك الموضوع إلى محاور...",
    "👥 [Studio-Swarm] استدعاء الشخصيات...",
    "🎙️ [Acoustic-AI] معايرة الأصوات...",
    "📝 [Script-Engine] صياغة الحوار...",
    "🎬 [Director-AI] مراجعة الإيقاع...",
    "✅ [Core] اكتمل السيناريو!",
  ],
  radio: [
    "🚀 [Planner-AI] رسم الحبكة الدرامية...",
    "🎭 [Drama-Engine] بناء الشخصيات...",
    "💬 [Dialogue-AI] كتابة الحوار الانفعالي...",
    "🎙️ [Tone-Director] ضبط التوجيهات...",
    "✅ [Core] اكتمل المسلسل الإذاعي!",
  ],
  documentary: [
    "🚀 [Archive-AI] البحث الأرشيفي...",
    "📚 [Fact-Finder] جمع الحقائق...",
    "🎙️ [Narrator-AI] ضبط نبرة الراوي...",
    "📜 [Script-Engine] صياغة الفصحى...",
    "✅ [Core] اكتمل الفيلم الوثائقي!",
  ],
};

const DEFAULT_SETTINGS: AppSettings = {
  studioName: "استوديو الأثير الرقمي الذكي 2026",
  primaryModel: "gemini-2.0-flash",
  backupModel: "gemini-1.5-flash",
  ttsSpeed: 1.1, ttsPitch: 1.0,
  enableTtsFallback: true, autoPlayNext: false,
  provider: "google-gemini", customApiKey: "",
  soundFxVolume: 0.5, showAgentLogs: true,
  apiKeys: [], textProvider: "google-gemini", nvidiaApiKey: "",
  alibabaApiKey: "", alibabaTextModel: "qwen3-max",
  alibabaTtsEnabled: false, alibabaImageEnabled: false,
};

// ─── Helpers ──────────────────────────────────────────────────────────────────
const genBtn  = (m: string) =>
  m === "radio" ? "from-purple-700 to-pink-700 hover:from-purple-600 hover:to-pink-600 shadow-purple-900/20"
  : m === "documentary" ? "from-emerald-700 to-teal-700 hover:from-emerald-600 hover:to-teal-600 shadow-emerald-900/20"
  : "from-blue-700 to-indigo-700 hover:from-blue-600 hover:to-indigo-600 shadow-blue-900/20";

const segNum  = (m: string) =>
  m === "radio" ? "bg-purple-600/15 text-purple-400"
  : m === "documentary" ? "bg-emerald-600/15 text-emerald-400"
  : "bg-blue-600/15 text-blue-400";

const audBtn  = (m: string) =>
  m === "radio" ? "bg-purple-600/20 border-purple-500/30 text-purple-300 hover:bg-purple-600/30"
  : m === "documentary" ? "bg-emerald-600/20 border-emerald-500/30 text-emerald-300 hover:bg-emerald-600/30"
  : "bg-blue-600/20 border-blue-500/30 text-blue-300 hover:bg-blue-600/30";

const modeBadge = (m: string) =>
  m === "radio" ? "bg-purple-500/10 text-purple-400 border-purple-500/20"
  : m === "documentary" ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
  : "bg-blue-500/10 text-blue-400 border-blue-500/20";

// ─── App ──────────────────────────────────────────────────────────────────────
export default function App() {
  const [mode, setMode]     = useState<"podcast"|"radio"|"documentary">("podcast");
  const [tab, setTab]       = useState<"config"|"projects"|"settings">("config");
  const [topic, setTopic]   = useState("");
  const [dialect, setDialect] = useState("egyptian");
  const [category, setCategory] = useState("tech");
  const [episode, setEpisode] = useState<PodcastEpisode|null>(null);
  const [projects, setProjects] = useState<PodcastEpisode[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);

  // Generation
  const [genScript, setGenScript]   = useState(false);
  const [genStage, setGenStage]     = useState(0);
  const [genPct, setGenPct]         = useState(0);
  const [termLogs, setTermLogs]     = useState<string[]>([]);
  const [batchCurrent, setBatchCurrent] = useState(0);
  const [batchTotal, setBatchTotal]     = useState(0);

  // Audio / UI
  const [masterUrl, setMasterUrl]   = useState("");
  const [isMixing, setIsMixing]     = useState(false);
  const [mixStep, setMixStep]       = useState("");
  const [isPlayingAll, setIsPlayingAll] = useState(false);
  const [coverLoading, setCoverLoading] = useState(false);
  const [error, setError]           = useState("");
  const [settingsSaved, setSettingsSaved] = useState(false);
  const [expandedSeg, setExpandedSeg]   = useState<string|null>(null);
  const [showTranscript, setShowTranscript] = useState(false);
  const [copied, setCopied]         = useState(false);

  // Keys
  const [showAddKey, setShowAddKey] = useState(false);
  const [newKeyInput, setNewKeyInput] = useState("");
  const [newKeyLabel, setNewKeyLabel] = useState("");

  const queueRef    = useRef<HTMLAudioElement|null>(null);
  const autoSaveRef = useRef<ReturnType<typeof setTimeout>|null>(null);

  // ─── Bootstrap ─────────────────────────────────────────────────────────────
  useEffect(() => {
    (async () => {
      try {
        const [sRes, pRes] = await Promise.all([
          fetch("/api/database-settings"),
          fetch("/api/database-projects"),
        ]);
        if (sRes.ok) { const s = await sRes.json(); setSettings(p => ({ ...p, ...s })); }
        if (pRes.ok) { const p = await pRes.json(); setProjects(p || []); }
      } catch { /* server not ready */ }
    })();
  }, []);

  // ─── Category reset ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (mode === "podcast") setCategory("tech");
    else if (mode === "radio") setCategory("drama");
    else setCategory("wildlife");
  }, [mode]);

  // ─── Generation animation ───────────────────────────────────────────────────
  useEffect(() => {
    if (!genScript) return;
    const logs = TERM_LOGS[mode] || TERM_LOGS.podcast;
    setGenPct(0); setGenStage(0); setTermLogs([]);
    let pct = 0, logIdx = 0;
    const t = setInterval(() => {
      pct = Math.min(pct + Math.random() * 7 + 1, 95);
      setGenPct(Math.round(pct));
      setGenStage(Math.min(Math.floor(pct / 25), 4));
      if (logIdx < logs.length) setTermLogs(prev => [...prev, logs[logIdx++]]);
    }, 800);
    return () => clearInterval(t);
  }, [genScript, mode]);

  // ─── Persist settings ───────────────────────────────────────────────────────
  const saveSettings = useCallback(async (s: AppSettings) => {
    try {
      await fetch("/api/database-settings", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(s),
      });
      setSettingsSaved(true);
      setTimeout(() => setSettingsSaved(false), 2500);
    } catch { /* silent */ }
  }, []);

  // ─── Persist episode ─────────────────────────────────────────────────────────
  const saveEpisode = useCallback(async (ep: PodcastEpisode) => {
    try {
      await fetch("/api/database-projects", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(ep),
      });
      setProjects(prev => {
        const i = prev.findIndex(p => p.id === ep.id);
        return i >= 0 ? prev.map(p => p.id === ep.id ? ep : p) : [ep, ...prev];
      });
    } catch { /* silent */ }
  }, []);

  // ─── Delete project ─────────────────────────────────────────────────────────
  const deleteProject = useCallback(async (id: string) => {
    try {
      await fetch("/api/database-projects-delete", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }),
      });
      setProjects(prev => prev.filter(p => p.id !== id));
      if (episode?.id === id) { setEpisode(null); setMasterUrl(""); }
    } catch { /* silent */ }
  }, [episode]);

  // ─── Auto-save debounce ─────────────────────────────────────────────────────
  const scheduleAutoSave = useCallback((ep: PodcastEpisode) => {
    if (autoSaveRef.current) clearTimeout(autoSaveRef.current);
    autoSaveRef.current = setTimeout(() => saveEpisode(ep), 1500);
  }, [saveEpisode]);

  // ─── Generate script ─────────────────────────────────────────────────────────
  const generateScript = useCallback(async () => {
    if (!topic.trim()) return;
    setGenScript(true); setError(""); setMasterUrl(""); setEpisode(null);
    try {
      const endpoint =
        mode === "radio"       ? "/api/generate-radio-script" :
        mode === "documentary" ? "/api/generate-documentary-script" :
        "/api/generate-script";
      const body: Record<string, string> = { topic: topic.trim(), category };
      if (mode !== "documentary") body.dialect = dialect;

      const res = await fetch(endpoint, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      });
      if (!res.ok) {
        const e = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
        throw new Error(e.error || `HTTP ${res.status}`);
      }
      const data = await res.json();
      const ep: PodcastEpisode = {
        id: `ep_${Date.now()}`,
        title: data.title || `حلقة: ${topic.trim()}`,
        topic: data.topic || topic.trim(),
        category: data.category || category,
        accentDialect: mode === "documentary" ? "classic" : dialect,
        hosts: (data.hosts || []) as HostProfile[],
        segments: (data.segments || []).map((s: any) => ({
          ...s, audioUrl: undefined, isGenerating: false, generationError: undefined,
        })) as PodcastSegment[],
        coverUrl: "", createdAt: Date.now(), mode,
      };
      setGenPct(100); setEpisode(ep);
      await saveEpisode(ep);
      triggerCover(ep.title);
    } catch (err: any) {
      setError(err?.message || "فشل توليد السيناريو");
    } finally {
      setGenScript(false);
    }
  }, [topic, mode, dialect, category, saveEpisode]);

  // ─── Cover art ───────────────────────────────────────────────────────────────
  const triggerCover = useCallback(async (title: string) => {
    setCoverLoading(true);
    try {
      const res = await fetch("/api/generate-cover", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: title, mode, category }),
      });
      if (!res.ok) return;
      const d = await res.json();
      const url = d.imageUrl || d.url;
      if (!url) return;
      setEpisode(prev => {
        if (!prev) return prev;
        const up = { ...prev, coverUrl: url };
        saveEpisode(up);
        return up;
      });
    } finally { setCoverLoading(false); }
  }, [mode, category, saveEpisode]);

  // ─── Host voice ──────────────────────────────────────────────────────────────
  const setHostVoice = (hostId: string, ch: Partial<HostProfile>) => {
    setEpisode(prev => {
      if (!prev) return prev;
      const up = { ...prev, hosts: prev.hosts.map(h => h.id === hostId ? { ...h, ...ch } : h) };
      scheduleAutoSave(up);
      return up;
    });
  };

  // ─── Update segment ──────────────────────────────────────────────────────────
  const updateSeg = useCallback((segId: string, ch: Partial<PodcastSegment>) => {
    setEpisode(prev => {
      if (!prev) return prev;
      const up = { ...prev, segments: prev.segments.map(s => s.id === segId ? { ...s, ...ch } : s) };
      return up;
    });
  }, []);

  const updateSegWithSave = useCallback((segId: string, ch: Partial<PodcastSegment>) => {
    setEpisode(prev => {
      if (!prev) return prev;
      const up = { ...prev, segments: prev.segments.map(s => s.id === segId ? { ...s, ...ch } : s) };
      scheduleAutoSave(up);
      return up;
    });
  }, [scheduleAutoSave]);

  // ─── Generate segment audio ──────────────────────────────────────────────────
  const genSegAudio = useCallback(async (segId: string, epOverride?: PodcastEpisode) => {
    const ep = epOverride || episode;
    if (!ep) return;
    const seg = ep.segments.find(s => s.id === segId);
    if (!seg) return;
    const host = ep.hosts.find(h => h.id === seg.speakerId);
    const voiceName = seg.voiceOverride || host?.voiceName || "hisham";
    const tone = seg.tone || "normal";

    updateSeg(segId, { isGenerating: true, generationError: undefined });

    try {
      const res = await fetch("/api/generate-audio-segment", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: seg.textDialect || seg.textClassic,
          voiceName, speed: host?.speed ?? 1.0, pitch: host?.pitch ?? 1.0, tone,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);

      const wavUrl = pcmToWav(data.audio, data.sampleRate || 24000);

      setEpisode(prev => {
        if (!prev) return prev;
        const up = {
          ...prev,
          segments: prev.segments.map(s =>
            s.id === segId ? { ...s, audioUrl: wavUrl, isGenerating: false, generationError: undefined } : s
          ),
        };
        saveEpisode(up);
        return up;
      });
    } catch (err: any) {
      updateSeg(segId, { isGenerating: false, generationError: err?.message || "فشل" });
    }
  }, [episode, updateSeg, saveEpisode]);

  // ─── Generate all segments ───────────────────────────────────────────────────
  const genAllAudios = useCallback(async () => {
    if (!episode) return;
    const todo = episode.segments.filter(s => !s.audioUrl || s.generationError);
    if (!todo.length) return;
    setBatchTotal(todo.length); setBatchCurrent(0);
    setEpisode(prev => prev ? { ...prev, isGeneratingAll: true } : prev);
    for (let i = 0; i < todo.length; i++) {
      setBatchCurrent(i + 1);
      await genSegAudio(todo[i].id);
      await new Promise(r => setTimeout(r, 350));
    }
    setBatchTotal(0); setBatchCurrent(0);
    setEpisode(prev => prev ? { ...prev, isGeneratingAll: false } : prev);
  }, [episode, genSegAudio]);

  // ─── Mix ─────────────────────────────────────────────────────────────────────
  const mixAll = useCallback(async () => {
    if (!episode) return;
    const urls = episode.segments.filter(s => s.audioUrl).map(s => s.audioUrl!);
    if (!urls.length) return;
    setIsMixing(true); setMixStep("جاري الدمج...");
    try {
      const merged = await mergeWavs(urls);
      setMasterUrl(merged); setMixStep("اكتمل!");
    } catch { setMixStep("فشل المزج"); }
    finally { setIsMixing(false); }
  }, [episode]);

  // ─── Play all ────────────────────────────────────────────────────────────────
  const playAll = useCallback(() => {
    if (!episode) return;
    const urls = episode.segments.filter(s => s.audioUrl).map(s => s.audioUrl!);
    if (!urls.length) return;
    if (isPlayingAll && queueRef.current) {
      queueRef.current.pause(); queueRef.current = null;
      setIsPlayingAll(false); return;
    }
    setIsPlayingAll(true); let i = 0;
    const next = () => {
      if (i >= urls.length) { setIsPlayingAll(false); return; }
      const a = new Audio(urls[i++]);
      queueRef.current = a;
      a.onended = next; a.onerror = () => setIsPlayingAll(false);
      a.play().catch(() => setIsPlayingAll(false));
    };
    next();
  }, [episode, isPlayingAll]);

  // ─── API keys ────────────────────────────────────────────────────────────────
  const addKey = async () => {
    if (!newKeyInput.trim()) return;
    const k: ApiKeyInfo = {
      id: `key_${Date.now()}`, key: newKeyInput.trim(),
      status: settings.apiKeys.length === 0 ? "active" : "waiting",
      label: newKeyLabel.trim() || `مفتاح ${settings.apiKeys.length + 1}`, errorReason: "",
    };
    const up = { ...settings, apiKeys: [...settings.apiKeys, k] };
    setSettings(up); await saveSettings(up);
    setNewKeyInput(""); setNewKeyLabel(""); setShowAddKey(false);
  };
  const removeKey = async (id: string) => {
    const up = { ...settings, apiKeys: settings.apiKeys.filter(k => k.id !== id) };
    setSettings(up); await saveSettings(up);
  };
  const resetKey = async (id: string) => {
    const up = { ...settings, apiKeys: settings.apiKeys.map(k =>
      k.id === id ? { ...k, status: "waiting" as const, errorReason: "" } : k) };
    setSettings(up); await saveSettings(up);
  };

  // ─── Transcript copy ─────────────────────────────────────────────────────────
  const copyTranscript = () => {
    if (!episode) return;
    const text = episode.segments
      .map(s => `【${s.speakerName}】\n${s.textClassic || s.textDialect}`)
      .join("\n\n");
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true); setTimeout(() => setCopied(false), 2000);
    });
  };

  // ─── Computed ────────────────────────────────────────────────────────────────
  const cats = mode === "radio" ? RADIO_CATS : mode === "documentary" ? DOC_CATS : PODCAST_CATS;
  const epMode = episode?.mode || mode;

  const totalWords = episode?.segments.reduce((acc, s) =>
    acc + (s.textClassic || s.textDialect || "").split(/\s+/).filter(Boolean).length, 0) || 0;
  const estimatedSecs = episode?.segments.reduce((acc, s) =>
    acc + estimateDuration(s.textClassic || s.textDialect || ""), 0) || 0;
  const generatedCount = episode?.segments.filter(s => s.audioUrl).length || 0;
  const totalSegs = episode?.segments.length || 0;
  const activeKeys = settings.apiKeys.filter(k => k.status === "active" || k.status === "waiting").length;

  // ─── Render ───────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-[#080808] text-zinc-100 flex flex-col font-sans" dir="rtl">

      {/* ── Header ── */}
      <header className="h-14 sticky top-0 z-50 bg-[#080808]/95 backdrop-blur-md border-b border-white/5 flex items-center justify-between px-4 gap-3 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className={`h-7 w-7 rounded-lg flex items-center justify-center ${
            mode === "radio" ? "bg-purple-600/20" : mode === "documentary" ? "bg-emerald-600/20" : "bg-blue-600/20"}`}>
            {mode === "radio" ? <Radio className="h-4 w-4 text-purple-400" /> :
             mode === "documentary" ? <Clapperboard className="h-4 w-4 text-emerald-400" /> :
             <Podcast className="h-4 w-4 text-blue-400" />}
          </div>
          <span className="text-sm font-bold text-zinc-100 hidden sm:block">{settings.studioName}</span>
        </div>

        {/* Mode toggle */}
        <div className="flex items-center gap-1 bg-black/70 rounded-xl p-1 border border-white/5">
          {(["podcast","radio","documentary"] as const).map(m => (
            <button key={m} onClick={() => { setMode(m); setEpisode(null); setMasterUrl(""); setError(""); }}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1.5 ${
                mode === m ? (m === "radio" ? "bg-purple-600 text-white" : m === "documentary" ? "bg-emerald-600 text-white" : "bg-blue-600 text-white")
                : "text-zinc-400 hover:text-zinc-200"}`}>
              {m === "podcast" ? <><Podcast className="h-3 w-3" /><span className="hidden sm:inline">بودكاست</span></> :
               m === "radio"   ? <><Radio className="h-3 w-3" /><span className="hidden sm:inline">إذاعي</span></> :
               <><Clapperboard className="h-3 w-3" /><span className="hidden sm:inline">وثائقي</span></>}
            </button>
          ))}
        </div>

        {/* Right side: key status + branding */}
        <div className="flex items-center gap-3">
          {/* Key status indicator */}
          <div className="flex items-center gap-1.5 bg-black/50 border border-white/5 rounded-lg px-2.5 py-1">
            <div className={`h-1.5 w-1.5 rounded-full ${activeKeys > 0 ? "bg-green-500 shadow-[0_0_6px_#22c55e]" : "bg-red-500"}`} />
            <span className="text-[10px] font-mono text-zinc-500">
              <Key className="h-2.5 w-2.5 inline ml-0.5" />
              {activeKeys}/{settings.apiKeys.length || 0}
            </span>
          </div>
          <span className="text-[10px] font-mono text-zinc-700 hidden md:block">AI STUDIO 2026</span>
        </div>
      </header>

      {/* ── Body ── */}
      <div className="flex-1 flex overflow-hidden">

        {/* ── Sticky Sidebar ── */}
        <aside className="w-72 xl:w-80 shrink-0 sticky top-14 h-[calc(100vh-3.5rem)] flex flex-col bg-[#0b0b0b] border-l border-white/5 overflow-y-auto">
          {/* Tabs */}
          <div className="flex border-b border-white/5 shrink-0">
            {(["config","projects","settings"] as const).map(t => (
              <button key={t} onClick={() => setTab(t)}
                className={`flex-1 py-2.5 text-[11px] font-bold transition-colors flex items-center justify-center gap-1 ${
                  tab === t ? "text-blue-400 border-b-2 border-blue-500 bg-blue-950/10" : "text-zinc-500 hover:text-zinc-300"}`}>
                {t === "config" ? <><Sliders className="h-3 w-3" />إعداد</> :
                 t === "projects" ? <><FolderOpen className="h-3 w-3" />مشاريع</> :
                 <><Settings className="h-3 w-3" />إعدادات</>}
              </button>
            ))}
          </div>

          <div className="flex-1 p-4 flex flex-col gap-4">

            {/* ── Config Tab ── */}
            {tab === "config" && <>
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">
                  {mode === "podcast" ? "موضوع الحلقة" : mode === "radio" ? "فكرة المسلسل" : "موضوع الوثائقي"}
                </label>
                <textarea value={topic} onChange={e => setTopic(e.target.value)} rows={3}
                  placeholder={mode === "podcast" ? "أدخل موضوع البودكاست..." : mode === "radio" ? "أدخل فكرة المسلسل..." : "أدخل موضوع الوثائقي..."}
                  className="bg-black/60 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-blue-500/50 resize-none" />
              </div>

              {mode !== "documentary" && (
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">اللهجة</label>
                  <div className="grid grid-cols-3 gap-1">
                    {DIALECTS.map(d => (
                      <button key={d.id} onClick={() => setDialect(d.id)}
                        className={`py-1.5 rounded-lg text-[11px] font-bold transition-all border ${
                          dialect === d.id ? "bg-blue-600/20 border-blue-500/40 text-blue-300"
                          : "bg-black/40 border-white/5 text-zinc-400 hover:border-white/15 hover:text-zinc-200"}`}>
                        {d.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">التصنيف</label>
                <select value={category} onChange={e => setCategory(e.target.value)}
                  className="bg-black border border-white/10 rounded-xl px-3 py-2 text-sm text-zinc-200 focus:outline-none cursor-pointer">
                  {cats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>

              <button onClick={generateScript} disabled={genScript || !topic.trim()}
                className={`w-full h-11 rounded-xl font-bold text-sm flex items-center justify-center gap-2 bg-gradient-to-r ${genBtn(mode)} text-white shadow-lg transition-all disabled:opacity-40 disabled:cursor-not-allowed`}>
                {genScript ? <><Loader2 className="h-4 w-4 animate-spin" />جاري التوليد...</>
                : <><Sparkles className="h-4 w-4" />{mode === "podcast" ? "توليد السيناريو" : mode === "radio" ? "إنتاج المسلسل" : "توليد الوثائقي"}</>}
              </button>

              {/* Master mix / playback */}
              {episode && (
                <div className="border-t border-white/5 pt-3">
                  {masterUrl ? (
                    <div className="flex flex-col gap-2">
                      <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">الماستر النهائي</p>
                      <div className="flex items-center gap-2 bg-black/60 rounded-xl p-2 border border-white/5">
                        <button onClick={playAll}
                          className="h-8 w-8 rounded-lg bg-blue-600 hover:bg-blue-500 flex items-center justify-center text-white shrink-0">
                          {isPlayingAll ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                        </button>
                        <audio src={masterUrl} controls className="flex-1 h-7 min-w-0" />
                        <a href={masterUrl} download={`${episode.title}.wav`}
                          className="h-8 w-8 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center shrink-0">
                          <Download className="h-3.5 w-3.5 text-zinc-300" />
                        </a>
                      </div>
                    </div>
                  ) : (
                    <button onClick={mixAll} disabled={isMixing || !episode.segments.some(s => s.audioUrl)}
                      className="w-full h-10 rounded-xl border border-white/5 bg-black/40 hover:bg-white/5 text-zinc-300 font-bold text-xs flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed transition">
                      {isMixing ? <><Loader2 className="h-3.5 w-3.5 animate-spin text-blue-500" /><span className="text-blue-400 font-mono text-[10px]">{mixStep}</span></>
                      : <><Layers className="h-3.5 w-3.5 text-blue-400" />دمج المقاطع في ملف نهائي</>}
                    </button>
                  )}
                </div>
              )}
            </>}

            {/* ── Projects Tab ── */}
            {tab === "projects" && (
              <div className="flex flex-col gap-2">
                {projects.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 text-zinc-600">
                    <FolderOpen className="h-8 w-8 mb-3 opacity-30" />
                    <p className="text-xs">لا توجد مشاريع محفوظة</p>
                  </div>
                ) : projects.map(p => (
                  <div key={p.id}
                    className={`text-right p-3 rounded-xl border transition-all ${
                      episode?.id === p.id ? "bg-blue-950/15 border-blue-500/30" : "bg-black/40 border-white/5 hover:border-white/15"}`}>
                    <div className="flex items-start gap-2">
                      <button onClick={() => { setEpisode(p); setMode(p.mode || "podcast"); setTab("config"); }}
                        className="flex-1 text-right flex flex-col gap-1 min-w-0">
                        <div className="flex items-center gap-2">
                          {p.mode === "radio" ? <Radio className="h-3 w-3 text-purple-400 shrink-0" /> :
                           p.mode === "documentary" ? <Clapperboard className="h-3 w-3 text-emerald-400 shrink-0" /> :
                           <Podcast className="h-3 w-3 text-blue-400 shrink-0" />}
                          <span className="text-[11px] font-bold text-zinc-200 truncate">{p.title}</span>
                        </div>
                        <span className="text-[10px] text-zinc-500 truncate">{p.topic}</span>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-[9px] font-mono text-zinc-600">{new Date(p.createdAt).toLocaleDateString("ar")}</span>
                          <span className="text-[9px] text-zinc-600">{p.segments?.length || 0} مقطع</span>
                          <span className="text-[9px] text-emerald-600">{p.segments?.filter(s => s.audioUrl).length || 0} ✓</span>
                        </div>
                      </button>
                      {/* Delete button */}
                      <button onClick={() => deleteProject(p.id)}
                        className="h-6 w-6 rounded-lg bg-white/5 hover:bg-red-900/30 flex items-center justify-center shrink-0 transition"
                        title="حذف المشروع">
                        <Trash2 className="h-3 w-3 text-zinc-600 hover:text-red-400" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* ── Settings Tab ── */}
            {tab === "settings" && (
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">اسم الاستوديو</label>
                  <input type="text" value={settings.studioName}
                    onChange={e => setSettings(p => ({ ...p, studioName: e.target.value }))}
                    className="bg-black border border-white/10 rounded-xl px-3 py-2 text-xs text-zinc-200 focus:outline-none focus:border-blue-500/40" />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">نموذج Gemini</label>
                  <select value={settings.primaryModel} onChange={e => setSettings(p => ({ ...p, primaryModel: e.target.value }))}
                    className="bg-black border border-white/10 rounded-xl px-3 py-2 text-xs text-zinc-200 focus:outline-none cursor-pointer">
                    <option value="gemini-2.0-flash">Gemini 2.0 Flash</option>
                    <option value="gemini-2.5-flash-preview-05-20">Gemini 2.5 Flash Preview</option>
                    <option value="gemini-1.5-flash">Gemini 1.5 Flash</option>
                    <option value="gemini-1.5-pro">Gemini 1.5 Pro</option>
                  </select>
                </div>

                {/* Text provider — 3 engines */}
                <div className="flex flex-col gap-2">
                  <label className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">محرك توليد النص</label>
                  <div className="grid grid-cols-3 gap-1.5">
                    <button onClick={() => setSettings(p => ({ ...p, textProvider: "google-gemini" }))}
                      className={`py-2 rounded-xl border text-[10px] font-bold flex flex-col items-center justify-center gap-0.5 transition-all ${
                        settings.textProvider === "google-gemini" ? "bg-blue-600/15 border-blue-500/40 text-blue-300" : "bg-black/40 border-white/5 text-zinc-500 hover:text-zinc-300"}`}>
                      <Globe className="h-3 w-3" />Gemini
                    </button>
                    <button onClick={() => setSettings(p => ({ ...p, textProvider: "nvidia-stepfun" }))}
                      className={`py-2 rounded-xl border text-[10px] font-bold flex flex-col items-center justify-center gap-0.5 transition-all ${
                        settings.textProvider === "nvidia-stepfun" ? "bg-green-600/15 border-green-500/40 text-green-300" : "bg-black/40 border-white/5 text-zinc-500 hover:text-zinc-300"}`}>
                      <Cpu className="h-3 w-3" />NVIDIA
                    </button>
                    <button onClick={() => setSettings(p => ({ ...p, textProvider: "alibaba-qwen" }))}
                      className={`py-2 rounded-xl border text-[10px] font-bold flex flex-col items-center justify-center gap-0.5 transition-all ${
                        settings.textProvider === "alibaba-qwen" ? "bg-orange-600/15 border-orange-500/40 text-orange-300" : "bg-black/40 border-white/5 text-zinc-500 hover:text-zinc-300"}`}>
                      <Zap className="h-3 w-3" />Alibaba
                    </button>
                  </div>
                  {settings.textProvider === "nvidia-stepfun" && (
                    <input type="password" placeholder="مفتاح NVIDIA (اختياري)" value={settings.nvidiaApiKey || ""}
                      onChange={e => setSettings(p => ({ ...p, nvidiaApiKey: e.target.value }))}
                      className="bg-black border border-white/10 rounded-xl px-3 py-2 text-xs text-zinc-200 focus:outline-none focus:border-green-500/40 font-mono" />
                  )}
                </div>

                {/* ── Alibaba Cloud DashScope settings ── */}
                <div className={`flex flex-col gap-2 rounded-2xl border p-3 transition-all ${
                  settings.textProvider === "alibaba-qwen" || settings.alibabaTtsEnabled || settings.alibabaImageEnabled
                    ? "border-orange-500/25 bg-orange-950/10" : "border-white/5 bg-black/20"}`}>
                  <div className="flex items-center gap-2">
                    <div className="h-5 w-5 rounded-lg bg-orange-500/10 border border-orange-500/20 flex items-center justify-center">
                      <Zap className="h-2.5 w-2.5 text-orange-400" />
                    </div>
                    <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Alibaba Cloud — DashScope</span>
                  </div>

                  <input type="password" placeholder="sk-xxxxxxxxxxxxxxxx  ← DashScope API Key"
                    value={settings.alibabaApiKey || ""}
                    onChange={e => setSettings(p => ({ ...p, alibabaApiKey: e.target.value }))}
                    className="bg-black border border-white/10 rounded-xl px-3 py-2 text-xs text-zinc-200 focus:outline-none focus:border-orange-500/40 font-mono" />

                  {/* Text model selector */}
                  {settings.textProvider === "alibaba-qwen" && (
                    <div className="flex flex-col gap-1">
                      <label className="text-[9px] text-zinc-600 uppercase tracking-wider">نموذج النص</label>
                      <select value={settings.alibabaTextModel || "qwen3-max"}
                        onChange={e => setSettings(p => ({ ...p, alibabaTextModel: e.target.value }))}
                        className="bg-black border border-white/10 rounded-xl px-3 py-2 text-xs text-zinc-200 focus:outline-none cursor-pointer">
                        <optgroup label="── Qwen3 — جودة قصوى">
                          <option value="qwen3-max">qwen3-max — Qwen3 Max (أقوى)</option>
                          <option value="qwen3.7-max">qwen3.7-max — Qwen3.7 Max (أحدث)</option>
                          <option value="qwen3-235b-a22b">qwen3-235b-a22b — 235B (ضخم)</option>
                          <option value="qwen3.5-397b-a17b">qwen3.5-397b-a17b — 397B (عملاق)</option>
                        </optgroup>
                        <optgroup label="── DeepSeek — ممتاز للعربية">
                          <option value="deepseek-v4-pro">deepseek-v4-pro — DeepSeek V4 Pro</option>
                          <option value="deepseek-v4-flash">deepseek-v4-flash — DeepSeek V4 Flash</option>
                          <option value="deepseek-v3.2">deepseek-v3.2 — DeepSeek V3.2</option>
                        </optgroup>
                        <optgroup label="── Qwen3 — سريع ورخيص">
                          <option value="qwen3.5-flash">qwen3.5-flash — Qwen3.5 Flash</option>
                          <option value="qwen-max">qwen-max — Qwen Max</option>
                          <option value="qwq-plus">qwq-plus — QwQ Plus (تفكير)</option>
                        </optgroup>
                      </select>
                    </div>
                  )}

                  {/* TTS toggle */}
                  <button onClick={() => setSettings(p => ({ ...p, alibabaTtsEnabled: !p.alibabaTtsEnabled }))}
                    className={`flex items-center justify-between px-3 py-2 rounded-xl border transition-all text-xs ${
                      settings.alibabaTtsEnabled
                        ? "border-orange-500/40 bg-orange-950/20 text-orange-300"
                        : "border-white/5 bg-black/30 text-zinc-500 hover:text-zinc-300"}`}>
                    <span className="flex items-center gap-1.5 font-bold">
                      <Volume2 className="h-3 w-3" />صوت CosyVoice v2 (عربي)
                    </span>
                    <span className={`text-[9px] px-1.5 py-0.5 rounded font-mono ${settings.alibabaTtsEnabled ? "bg-orange-500/20 text-orange-400" : "bg-white/5 text-zinc-600"}`}>
                      {settings.alibabaTtsEnabled ? "مُفعَّل" : "معطَّل"}
                    </span>
                  </button>

                  {/* Image toggle */}
                  <button onClick={() => setSettings(p => ({ ...p, alibabaImageEnabled: !p.alibabaImageEnabled }))}
                    className={`flex items-center justify-between px-3 py-2 rounded-xl border transition-all text-xs ${
                      settings.alibabaImageEnabled
                        ? "border-orange-500/40 bg-orange-950/20 text-orange-300"
                        : "border-white/5 bg-black/30 text-zinc-500 hover:text-zinc-300"}`}>
                    <span className="flex items-center gap-1.5 font-bold">
                      <ImageIcon className="h-3 w-3" />صور Wanx2.1-T2I (غلاف)
                    </span>
                    <span className={`text-[9px] px-1.5 py-0.5 rounded font-mono ${settings.alibabaImageEnabled ? "bg-orange-500/20 text-orange-400" : "bg-white/5 text-zinc-600"}`}>
                      {settings.alibabaImageEnabled ? "مُفعَّل" : "معطَّل"}
                    </span>
                  </button>

                  <p className="text-[9px] text-zinc-600 leading-relaxed">
                    احصل على مفتاحك من{" "}
                    <span className="text-orange-500/70 font-mono">dashscope.aliyuncs.com</span>
                    {" "}← API Keys. الكوتا المجانية: 1,000,000 رمز/نموذج.
                  </p>
                </div>

                {/* API Key Rotation */}
                <div className="flex flex-col gap-2 border-t border-white/5 pt-3">
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider flex items-center gap-1">
                      <Key className="h-3 w-3" />مفاتيح API ({settings.apiKeys.length})
                    </label>
                    <button onClick={() => setShowAddKey(p => !p)}
                      className="text-[10px] text-blue-400 hover:text-blue-300 flex items-center gap-1 transition">
                      <Plus className="h-3 w-3" />إضافة
                    </button>
                  </div>

                  {showAddKey && (
                    <div className="bg-black/70 rounded-xl p-3 border border-white/10 flex flex-col gap-2">
                      <input type="text" placeholder="التسمية (اختياري)" value={newKeyLabel}
                        onChange={e => setNewKeyLabel(e.target.value)}
                        className="bg-black/60 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-zinc-200 focus:outline-none" />
                      <input type="password" placeholder="AIzaSy..." value={newKeyInput}
                        onChange={e => setNewKeyInput(e.target.value)}
                        onKeyDown={e => e.key === "Enter" && addKey()}
                        className="bg-black/60 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-zinc-200 focus:outline-none font-mono" />
                      <div className="flex gap-2">
                        <button onClick={addKey} disabled={!newKeyInput.trim()}
                          className="flex-1 py-1.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-40 rounded-lg text-xs font-bold text-white transition">إضافة</button>
                        <button onClick={() => setShowAddKey(false)}
                          className="px-3 py-1.5 bg-black/60 border border-white/10 rounded-lg text-xs text-zinc-400 hover:text-zinc-200 transition">إلغاء</button>
                      </div>
                    </div>
                  )}

                  {settings.apiKeys.length === 0 ? (
                    <p className="text-[10px] text-zinc-600 text-center py-2">لا توجد مفاتيح مضافة</p>
                  ) : (
                    <div className="flex flex-col gap-1.5">
                      {settings.apiKeys.map(k => (
                        <div key={k.id} className={`p-2.5 rounded-xl border flex items-center gap-2 ${
                          k.status === "active"   ? "border-green-500/30 bg-green-950/10"
                          : k.status === "waiting" ? "border-blue-500/20 bg-blue-950/5"
                          : "border-white/5 bg-black/20 opacity-60"}`}>
                          <div className={`h-2 w-2 rounded-full shrink-0 ${
                            k.status === "active"   ? "bg-green-500 shadow-[0_0_8px_#22c55e]"
                            : k.status === "waiting" ? "bg-blue-400"
                            : "bg-zinc-600"}`} />
                          <div className="flex-1 min-w-0">
                            <p className="text-[10px] font-bold text-zinc-300 truncate">{k.label}</p>
                            <p className="text-[9px] font-mono text-zinc-600">{
                              k.status === "active" ? "● نشط" : k.status === "waiting" ? "○ انتظار"
                              : k.status === "exhausted" ? "✗ كوتا منتهية" : k.status === "blocked" ? "✗ محظور" : "✗ غير صالح"}</p>
                            {k.errorReason && <p className="text-[9px] text-zinc-700 font-mono truncate">{k.errorReason}</p>}
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {(k.status === "exhausted" || k.status === "blocked" || k.status === "invalid") && (
                              <button onClick={() => resetKey(k.id)} title="إعادة التفعيل"
                                className="h-5 w-5 rounded-md bg-white/5 hover:bg-white/10 flex items-center justify-center transition">
                                <RotateCcw className="h-2.5 w-2.5 text-zinc-400" />
                              </button>
                            )}
                            <button onClick={() => removeKey(k.id)}
                              className="h-5 w-5 rounded-md bg-white/5 hover:bg-red-900/30 flex items-center justify-center transition">
                              <X className="h-2.5 w-2.5 text-zinc-500" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <button onClick={() => saveSettings(settings)}
                  className={`w-full h-10 rounded-xl border font-bold text-sm flex items-center justify-center gap-2 transition-all ${
                    settingsSaved ? "bg-emerald-600/20 border-emerald-500/40 text-emerald-300"
                    : "bg-blue-600/10 border-blue-500/20 text-blue-400 hover:bg-blue-600/20"}`}>
                  {settingsSaved ? <><Check className="h-4 w-4" />تم الحفظ!</> : <><Save className="h-4 w-4" />حفظ الإعدادات</>}
                </button>
              </div>
            )}
          </div>
        </aside>

        {/* ── Main Content ── */}
        <main className="flex-1 overflow-y-auto p-4 xl:p-6 flex flex-col gap-6 min-w-0">

          {/* Error */}
          {error && (
            <div className="bg-red-500/10 border border-red-500/20 rounded-2xl p-4 flex gap-3 text-red-400 text-xs items-start">
              <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
              <div className="flex-1"><p className="font-bold mb-0.5">خطأ</p><p>{error}</p></div>
              <button onClick={() => setError("")} className="shrink-0 hover:text-red-300 transition"><X className="h-4 w-4" /></button>
            </div>
          )}

          {/* ── Empty state ── */}
          {!episode && !genScript && (
            <div className="flex-1 min-h-[500px] bg-[#111111] border border-white/5 rounded-3xl flex flex-col items-center justify-center text-center p-12">
              <div className={`h-16 w-16 rounded-full flex items-center justify-center mb-6 border ${
                mode === "radio" ? "bg-purple-600/10 text-purple-400 border-purple-500/15"
                : mode === "documentary" ? "bg-emerald-600/10 text-emerald-400 border-emerald-500/15"
                : "bg-blue-600/10 text-blue-400 border-blue-500/15"}`}>
                {mode === "radio" ? <Radio className="h-8 w-8 animate-pulse" /> :
                 mode === "documentary" ? <Clapperboard className="h-8 w-8 animate-pulse" /> :
                 <Podcast className="h-8 w-8 animate-pulse" />}
              </div>
              <h3 className="text-xl font-extrabold text-zinc-200 mb-3">
                {mode === "podcast" ? "ابدأ رحلة إنتاج البودكاست الفوري"
                : mode === "radio" ? "عالم الدراما الإذاعية المشوقة"
                : "إنتاج الأفلام الوثائقية المهيبة"}
              </h3>
              <p className="text-sm text-zinc-500 max-w-md leading-relaxed mb-8">
                {mode === "podcast" ? "اكتب موضوعك في الشريط الجانبي ودع عملاء AI يصنعون حلقة احترافية بأصوات عربية متنوعة."
                : mode === "radio" ? "اكتب فكرتك الدرامية وسيصيغ المنتج الذكي حوارات مشوقة بأصوات إذاعية رصينة."
                : "اكتب موضوع استقصائك وسينتج النظام فيلماً ملحمياً بأسلوب الراوي الفخم."}
              </p>
              <div className="flex flex-wrap gap-3 justify-center">
                {["☑️ شخصيات 2-4 متنوعة", "☑️ 18 صوتاً عربياً", "☑️ 8 نبرات صوتية", "☑️ دمج WAV فوري", "☑️ حفظ تلقائي دائم"].map(f => (
                  <span key={f} className="text-[10px] bg-black px-3 py-1.5 rounded-full text-zinc-500 font-mono">{f}</span>
                ))}
              </div>
            </div>
          )}

          {/* ── Generating ── */}
          {genScript && (
            <div className="bg-[#111111] border border-white/5 rounded-3xl p-6 flex flex-col gap-5">
              <div className="flex items-center justify-between border-b border-white/5 pb-4 gap-4">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-black border border-white/10 flex items-center justify-center relative overflow-hidden shrink-0">
                    <div className="absolute inset-0 bg-gradient-to-tr from-blue-500/10 to-indigo-500/10 animate-pulse" />
                    {genStage === 0 ? <Sparkles className="h-5 w-5 text-blue-400 animate-spin-slow" /> :
                     genStage === 1 ? <Users className="h-5 w-5 text-purple-400 animate-pulse" /> :
                     genStage === 2 ? <Volume2 className="h-5 w-5 text-amber-400 animate-bounce" /> :
                     genStage === 3 ? <Clapperboard className="h-5 w-5 text-emerald-400 animate-pulse" /> :
                     <Cpu className="h-5 w-5 text-pink-400 animate-spin-slow" />}
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-zinc-200">{GEN_STAGES[genStage]?.label}</p>
                    <p className="text-[10px] font-mono text-zinc-600">{GEN_STAGES[genStage]?.desc}</p>
                  </div>
                </div>
                <div className="bg-black/50 border border-white/5 rounded-2xl px-4 py-2 text-center shrink-0">
                  <span className="text-2xl font-mono font-black text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-indigo-400">{genPct}</span>
                  <span className="text-xs text-zinc-400 font-bold">%</span>
                </div>
              </div>

              <div className="relative h-2 w-full bg-black rounded-full overflow-hidden border border-white/5">
                <div className={`h-full transition-all duration-500 bg-gradient-to-r ${genBtn(mode).split(" ")[0]} ${genBtn(mode).split(" ")[1]}`}
                  style={{ width: `${genPct}%` }} />
              </div>

              <div className="grid grid-cols-5 gap-2">
                {GEN_STAGES.map((st, idx) => {
                  const active = genStage === idx, done = genStage > idx;
                  return (
                    <div key={idx} className={`p-2 rounded-xl border text-center transition-all ${
                      active ? "bg-blue-950/15 border-blue-500/30 scale-[1.03]"
                      : done  ? "bg-zinc-900/50 border-emerald-500/25 opacity-70"
                      : "bg-black/30 border-white/5 opacity-40"}`}>
                      <div className={`h-4 w-4 rounded-full border mx-auto mb-1 flex items-center justify-center ${
                        done ? "bg-emerald-500/15 border-emerald-500 text-emerald-400"
                        : active ? "border-blue-500 bg-blue-500/10 animate-pulse" : "border-zinc-700"}`}>
                        {done && <Check className="h-2.5 w-2.5" />}
                      </div>
                      <p className={`text-[10px] font-bold truncate ${active ? "text-white" : "text-zinc-400"}`}>{st.label}</p>
                    </div>
                  );
                })}
              </div>

              <div className="bg-black/80 rounded-2xl border border-white/5 p-4">
                <div className="flex items-center gap-2 border-b border-white/5 pb-2 mb-3">
                  <span className="h-2 w-2 rounded-full bg-blue-500 animate-pulse" />
                  <span className="text-[10px] font-mono text-blue-400 font-bold tracking-wider">LIVE AGENT CONSOLE</span>
                </div>
                <div className="flex flex-col gap-1.5 max-h-28 overflow-y-auto font-mono text-[10px] text-zinc-400">
                  {termLogs.map((log, i) => <div key={i}>{log}</div>)}
                  <span className="inline-block h-3 w-0.5 bg-blue-500 animate-pulse" />
                </div>
              </div>
            </div>
          )}

          {/* ── Episode ── */}
          {episode && !genScript && (
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-6">

              {/* Cover + Info */}
              <div className="bg-[#111111] rounded-3xl p-5 border border-white/5 grid grid-cols-1 md:grid-cols-12 gap-5 relative overflow-hidden">
                <div className="absolute top-0 left-0 h-48 w-48 bg-blue-600/5 rounded-full blur-3xl pointer-events-none" />

                {/* Cover */}
                <div className="md:col-span-3 flex flex-col gap-2">
                  <div className="relative aspect-square w-full bg-black border border-white/5 rounded-2xl overflow-hidden group">
                    {episode.coverUrl
                      ? <img src={episode.coverUrl} alt="Cover" className="w-full h-full object-cover group-hover:scale-105 transition duration-700" referrerPolicy="no-referrer" />
                      : <div className="w-full h-full flex items-center justify-center"><Podcast className="h-12 w-12 text-zinc-700" /></div>}
                    {coverLoading && (
                      <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center gap-2">
                        <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
                        <span className="text-[10px] text-zinc-300 font-mono">جاري تخليق الغلاف...</span>
                      </div>
                    )}
                  </div>
                  <button onClick={() => triggerCover(episode.title)} disabled={coverLoading}
                    className="text-[10px] text-zinc-500 hover:text-blue-400 transition flex items-center justify-center gap-1.5 bg-black/40 rounded-lg py-1.5 border border-white/10">
                    <RefreshCw className={`h-3 w-3 ${coverLoading ? "animate-spin" : ""}`} />
                    تجديد الغلاف بالذكاء الاصطناعي
                  </button>
                </div>

                {/* Info */}
                <div className="md:col-span-9 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      <span className={`text-[10px] font-bold px-2.5 py-1 rounded-md border ${modeBadge(epMode)}`}>
                        {episode.category}
                      </span>
                      {epMode !== "documentary" && (
                        <span className="text-[10px] font-bold bg-white/5 border border-white/10 text-zinc-300 px-2.5 py-1 rounded-md">
                          {DIALECTS.find(d => d.id === episode.accentDialect)?.name || "عربي"}
                        </span>
                      )}
                    </div>
                    <h2 className="text-xl font-extrabold text-zinc-100 leading-snug">{episode.title}</h2>
                    <p className="text-xs text-zinc-500 mt-1">"{episode.topic}"</p>

                    {/* ── Stats bar ── */}
                    <div className="mt-4 flex flex-wrap gap-3">
                      <div className="flex items-center gap-1.5 bg-black/50 border border-white/5 rounded-lg px-3 py-1.5">
                        <Hash className="h-3 w-3 text-zinc-600" />
                        <span className="text-[11px] text-zinc-400 font-mono">{totalWords} كلمة</span>
                      </div>
                      <div className="flex items-center gap-1.5 bg-black/50 border border-white/5 rounded-lg px-3 py-1.5">
                        <Clock className="h-3 w-3 text-zinc-600" />
                        <span className="text-[11px] text-zinc-400 font-mono">~{formatDuration(estimatedSecs)}</span>
                      </div>
                      <div className="flex items-center gap-1.5 bg-black/50 border border-white/5 rounded-lg px-3 py-1.5">
                        <Sliders className="h-3 w-3 text-zinc-600" />
                        <span className="text-[11px] text-zinc-400 font-mono">{totalSegs} مقطع</span>
                      </div>
                      <div className={`flex items-center gap-1.5 border rounded-lg px-3 py-1.5 ${
                        generatedCount === totalSegs && totalSegs > 0
                          ? "bg-emerald-500/10 border-emerald-500/20"
                          : "bg-black/50 border-white/5"}`}>
                        <Mic className={`h-3 w-3 ${generatedCount === totalSegs && totalSegs > 0 ? "text-emerald-500" : "text-zinc-600"}`} />
                        <span className={`text-[11px] font-bold font-mono ${generatedCount === totalSegs && totalSegs > 0 ? "text-emerald-400" : "text-zinc-400"}`}>
                          {generatedCount}/{totalSegs} صوت
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 pt-4 border-t border-white/10 flex flex-wrap gap-2">
                    <button onClick={genAllAudios} disabled={episode.isGeneratingAll}
                      className={`h-9 px-4 rounded-xl text-white font-bold text-xs flex items-center gap-1.5 bg-gradient-to-r ${genBtn(epMode)} transition-all disabled:opacity-50 shadow-lg`}>
                      {episode.isGeneratingAll
                        ? <><Loader2 className="h-3.5 w-3.5 animate-spin" />
                            {batchTotal > 0 ? `${batchCurrent}/${batchTotal} مقطع...` : "جاري التوليد..."}</>
                        : <><Zap className="h-3.5 w-3.5" />توليد أصوات الجميع</>}
                    </button>

                    <button onClick={playAll} disabled={!episode.segments.some(s => s.audioUrl)}
                      className="h-9 px-4 rounded-xl bg-white/5 border border-white/10 text-zinc-200 text-xs font-bold flex items-center gap-1.5 hover:bg-white/10 transition disabled:opacity-40">
                      {isPlayingAll ? <><Pause className="h-3.5 w-3.5" />إيقاف</> : <><Play className="h-3.5 w-3.5" />تشغيل الكل</>}
                    </button>

                    <button onClick={() => setShowTranscript(true)}
                      className="h-9 px-3 rounded-xl bg-white/5 border border-white/10 text-zinc-400 text-xs font-bold flex items-center gap-1.5 hover:bg-white/10 hover:text-zinc-200 transition">
                      <FileText className="h-3.5 w-3.5" />السيناريو
                    </button>
                  </div>
                </div>
              </div>

              {/* Batch progress bar */}
              {batchTotal > 0 && (
                <div className="bg-[#111111] border border-white/5 rounded-2xl p-4 flex flex-col gap-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-400 font-bold">توليد الأصوات</span>
                    <span className="font-mono text-blue-400">{batchCurrent}/{batchTotal}</span>
                  </div>
                  <div className="h-2 bg-black/60 rounded-full border border-white/5 overflow-hidden">
                    <div className={`h-full bg-gradient-to-r ${genBtn(epMode).split(" ")[0]} ${genBtn(epMode).split(" ")[1]} transition-all duration-500`}
                      style={{ width: `${(batchCurrent / batchTotal) * 100}%` }} />
                  </div>
                </div>
              )}

              {/* Hosts */}
              <div className="bg-[#111111] rounded-3xl p-5 border border-white/5">
                <div className="flex items-center gap-2 mb-4 border-b border-white/10 pb-3">
                  <Users className="h-5 w-5 text-blue-400" />
                  <h3 className="font-bold text-sm text-zinc-200">الشخصيات والأصوات ({episode.hosts.length})</h3>
                </div>
                <div className={`grid gap-3 ${
                  episode.hosts.length <= 2 ? "grid-cols-1 md:grid-cols-2"
                  : episode.hosts.length === 3 ? "grid-cols-1 md:grid-cols-3"
                  : "grid-cols-1 md:grid-cols-2 xl:grid-cols-4"}`}>
                  {episode.hosts.map(host => (
                    <div key={host.id} className="bg-black/50 border border-white/5 rounded-2xl p-4 flex flex-col gap-3">
                      <div className="flex items-center gap-2.5">
                        <div className="h-9 w-9 rounded-xl bg-blue-600/10 flex items-center justify-center text-xl border border-blue-500/10 shrink-0">
                          {host.gender === "male" ? "👨‍💼" : "👩‍💼"}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1">
                            <input type="text" value={host.name}
                              onChange={e => setHostVoice(host.id, { name: e.target.value })}
                              className="bg-transparent border-b border-transparent hover:border-white/10 focus:border-blue-500 text-xs font-bold text-zinc-100 focus:outline-none py-0.5 w-20 truncate" />
                            <Edit2 className="h-2.5 w-2.5 text-zinc-600 shrink-0" />
                          </div>
                          <p className="text-[10px] text-zinc-500 truncate">{host.role}</p>
                        </div>
                      </div>
                      <div className="flex flex-col gap-2 border-t border-white/5 pt-2">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-zinc-500 shrink-0">الصوت:</span>
                          <select value={host.voiceName} onChange={e => setHostVoice(host.id, { voiceName: e.target.value })}
                            className="bg-black border border-white/10 rounded-lg px-2 py-1 text-[10px] text-zinc-200 focus:outline-none cursor-pointer flex-1 min-w-0">
                            {ALL_VOICES.map(v => <option key={v.id} value={v.id}>{v.label}</option>)}
                          </select>
                        </div>
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="text-zinc-500">السرعة:</span>
                          <span className="font-mono text-blue-400">{host.speed}x</span>
                        </div>
                        <input type="range" min="0.75" max="1.5" step="0.05" value={host.speed}
                          onChange={e => setHostVoice(host.id, { speed: parseFloat(e.target.value) })}
                          className="w-full accent-blue-600 h-1 rounded cursor-pointer" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Segments */}
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <Sliders className="h-5 w-5 text-blue-500" />
                    <h3 className="font-bold text-sm text-zinc-100">مسار الحوار ({totalSegs} مقطع)</h3>
                  </div>
                  <span className="text-[10px] text-zinc-600">انقر لتوسيع · تغيير الصوت والنبرة</span>
                </div>

                {episode.segments.map((seg, idx) => {
                  const host = episode.hosts.find(h => h.id === seg.speakerId);
                  const expanded = expandedSeg === seg.id;
                  const currentTone = seg.tone || "normal";

                  return (
                    <motion.div key={seg.id}
                      initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.02 }}
                      className="bg-[#111111] border border-white/5 rounded-2xl overflow-hidden">

                      {/* Segment header */}
                      <div className="p-4 flex items-start gap-3">
                        <div className={`h-7 w-7 rounded-lg flex items-center justify-center text-[11px] font-bold shrink-0 mt-0.5 ${segNum(epMode)}`}>
                          {idx + 1}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                            <span className="text-[11px] font-bold text-zinc-300">{seg.speakerName}</span>
                            <span className="text-[9px] bg-white/5 border border-white/10 text-zinc-500 px-2 py-0.5 rounded-full">
                              {TONE_PRESETS.find(t => t.id === currentTone)?.emoji} {TONE_PRESETS.find(t => t.id === currentTone)?.label || seg.tone}
                            </span>
                          </div>

                          {expanded ? (
                            <textarea
                              value={seg.textDialect || seg.textClassic}
                              onChange={e => updateSegWithSave(seg.id, { textDialect: e.target.value })}
                              rows={3}
                              className="w-full bg-black/60 border border-white/10 rounded-xl px-3 py-2 text-xs text-zinc-200 focus:outline-none focus:border-blue-500/50 resize-none" />
                          ) : (
                            <p onClick={() => setExpandedSeg(seg.id)}
                              className="text-xs text-zinc-400 leading-relaxed line-clamp-2 cursor-pointer hover:text-zinc-300 transition">
                              {seg.textDialect || seg.textClassic}
                            </p>
                          )}
                        </div>

                        <button onClick={() => setExpandedSeg(expanded ? null : seg.id)}
                          className="shrink-0 text-zinc-600 hover:text-zinc-300 transition mt-1">
                          {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                        </button>
                      </div>

                      {/* Expanded controls */}
                      {expanded && (
                        <div className="border-t border-white/5 px-4 py-3 flex flex-col gap-3">
                          {/* Tone presets */}
                          <div className="flex flex-col gap-1.5">
                            <span className="text-[10px] text-zinc-600">النبرة الصوتية:</span>
                            <div className="flex flex-wrap gap-1.5">
                              {TONE_PRESETS.map(tp => (
                                <button key={tp.id}
                                  onClick={() => updateSegWithSave(seg.id, { tone: tp.id })}
                                  className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-all ${
                                    currentTone === tp.id
                                      ? "bg-blue-600/20 border-blue-500/40 text-blue-300"
                                      : "bg-black/40 border-white/5 text-zinc-500 hover:border-white/15 hover:text-zinc-300"}`}>
                                  {tp.emoji} {tp.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* Voice override */}
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[10px] text-zinc-600 shrink-0">صوت المقطع:</span>
                            <select
                              value={seg.voiceOverride || host?.voiceName || "hisham"}
                              onChange={e => {
                                const v = e.target.value;
                                updateSegWithSave(seg.id, {
                                  voiceOverride: v === (host?.voiceName || "hisham") ? undefined : v,
                                });
                              }}
                              className="bg-black border border-white/10 rounded-lg px-2 py-1 text-[10px] text-zinc-300 focus:outline-none cursor-pointer">
                              {ALL_VOICES.map(v => <option key={v.id} value={v.id}>{v.label}</option>)}
                            </select>
                            {seg.voiceOverride && (
                              <span className="text-[8px] bg-amber-500/10 text-amber-400 border border-amber-500/20 px-1.5 py-0.5 rounded">مُخصص</span>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Bottom controls */}
                      <div className="border-t border-white/5 px-4 py-2.5 flex items-center gap-2 flex-wrap">
                        {/* Inline voice (collapsed) */}
                        {!expanded && (
                          <div className="flex items-center gap-1.5">
                            <span className="text-[9px] text-zinc-600 shrink-0">صوت:</span>
                            <select
                              value={seg.voiceOverride || host?.voiceName || "hisham"}
                              onChange={e => {
                                const v = e.target.value;
                                updateSeg(seg.id, { voiceOverride: v === (host?.voiceName || "hisham") ? undefined : v });
                              }}
                              className="bg-black border border-white/10 rounded-lg px-2 py-1 text-[10px] text-zinc-300 focus:outline-none cursor-pointer">
                              {ALL_VOICES.map(v => <option key={v.id} value={v.id}>{v.label}</option>)}
                            </select>
                            {seg.voiceOverride && (
                              <span className="text-[8px] bg-amber-500/10 text-amber-400 border border-amber-500/20 px-1.5 py-0.5 rounded">مُخصص</span>
                            )}
                          </div>
                        )}

                        {/* Audio controls */}
                        <div className="flex items-center gap-2 mr-auto flex-wrap">
                          {seg.generationError && (
                            <span className="text-[9px] text-red-400 bg-red-950/20 border border-red-500/20 rounded-lg px-2 py-1 max-w-40 truncate" title={seg.generationError}>
                              {seg.generationError}
                            </span>
                          )}
                          {seg.audioUrl && (
                            <audio src={seg.audioUrl} controls className="h-7" style={{ width: "120px" }} />
                          )}
                          {seg.audioUrl && (
                            <button onClick={() => genSegAudio(seg.id)} disabled={seg.isGenerating} title="إعادة التوليد"
                              className="h-7 w-7 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-zinc-400 hover:text-blue-400 transition disabled:opacity-40">
                              {seg.isGenerating ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
                            </button>
                          )}
                          {!seg.audioUrl && (
                            <button onClick={() => genSegAudio(seg.id)} disabled={seg.isGenerating}
                              className={`h-8 px-3 rounded-xl text-[10px] font-bold flex items-center gap-1.5 border transition-all disabled:opacity-50 ${audBtn(epMode)}`}>
                              {seg.isGenerating ? <><Loader2 className="h-3 w-3 animate-spin" />جاري...</> : <><Mic className="h-3 w-3" />توليد الصوت</>}
                            </button>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </motion.div>
          )}
        </main>
      </div>

      {/* ── Transcript Modal ── */}
      <AnimatePresence>
        {showTranscript && episode && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
            onClick={() => setShowTranscript(false)}>
            <motion.div initial={{ scale: 0.95, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, y: 20 }}
              onClick={e => e.stopPropagation()}
              className="bg-[#111111] border border-white/10 rounded-3xl w-full max-w-2xl max-h-[80vh] flex flex-col overflow-hidden shadow-2xl">

              {/* Modal header */}
              <div className="flex items-center justify-between p-5 border-b border-white/5 shrink-0">
                <div className="flex items-center gap-3">
                  <FileText className="h-5 w-5 text-blue-400" />
                  <div>
                    <h3 className="font-bold text-sm text-zinc-100">{episode.title}</h3>
                    <p className="text-[10px] text-zinc-500 mt-0.5">{totalSegs} مقطع · {totalWords} كلمة · ~{formatDuration(estimatedSecs)}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={copyTranscript}
                    className="h-8 px-3 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-zinc-300 flex items-center gap-1.5 transition">
                    {copied ? <><CheckCheck className="h-3.5 w-3.5 text-emerald-400" />تم النسخ!</> : <><Copy className="h-3.5 w-3.5" />نسخ السيناريو</>}
                  </button>
                  <button onClick={() => setShowTranscript(false)}
                    className="h-8 w-8 rounded-lg bg-white/5 hover:bg-white/10 flex items-center justify-center transition">
                    <X className="h-4 w-4 text-zinc-400" />
                  </button>
                </div>
              </div>

              {/* Transcript content */}
              <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-5">
                {episode.segments.map((seg, idx) => (
                  <div key={seg.id} className="flex flex-col gap-1.5">
                    <div className="flex items-center gap-2">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${segNum(epMode)}`}>{idx + 1}</span>
                      <span className="text-[11px] font-bold text-zinc-300">{seg.speakerName}</span>
                      <span className="text-[9px] text-zinc-600">
                        {TONE_PRESETS.find(t => t.id === (seg.tone || "normal"))?.emoji}
                      </span>
                      {seg.audioUrl && <span className="text-[9px] text-emerald-500">✓ صوت جاهز</span>}
                    </div>
                    <p className="text-sm text-zinc-300 leading-relaxed pr-7 border-r-2 border-white/5">
                      {seg.textClassic || seg.textDialect}
                    </p>
                    {seg.textDialect && seg.textDialect !== seg.textClassic && (
                      <p className="text-xs text-zinc-600 italic leading-relaxed pr-7">
                        [{seg.textDialect}]
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
