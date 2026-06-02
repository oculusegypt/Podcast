import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import {
  Mic, Radio, Clapperboard, Podcast, Settings, FolderOpen, Sliders,
  RefreshCw, Play, Pause, Download, Loader2, AlertCircle, Check, Info,
  Users, Volume2, Sparkles, Layers, Cpu, Edit2, Plus, Trash2,
  ChevronDown, ChevronUp, Key, RotateCcw, X, Save, Globe
} from "lucide-react";
import type { AppSettings, ApiKeyInfo, HostProfile, PodcastSegment, PodcastEpisode } from "./types";
import { pcmToWav, mergeWavs } from "./utils/audio";

// ─── Constants ────────────────────────────────────────────────────────────────
const DIALECTS = [
  { id: "egyptian", name: "مصري" },
  { id: "saudi",   name: "سعودي" },
  { id: "iraqi",   name: "عراقي" },
  { id: "tunisian",name: "تونسي" },
  { id: "classic", name: "فصحى"  },
];

const ALL_VOICES = [
  { id: "hisham", label: "هشام — ذكوري رئيسي",    gender: "male"   },
  { id: "charon", label: "شارون — ذكوري ثانوي",   gender: "male"   },
  { id: "majid",  label: "ماجد — ذكوري جهير",     gender: "male"   },
  { id: "omran",  label: "عمران — ذكوري عميق",    gender: "male"   },
  { id: "jaber",  label: "جابر — ذكوري رصين",     gender: "male"   },
  { id: "sultan", label: "سلطان — ذكوري ثقيل",    gender: "male"   },
  { id: "hassan", label: "حسن — ذكوري دافئ",      gender: "male"   },
  { id: "nidal",  label: "نضال — ذكوري حيوي",     gender: "male"   },
  { id: "fares",  label: "فارس — ذكوري نشيط",     gender: "male"   },
  { id: "samer",  label: "سامر — ذكوري هادئ",     gender: "male"   },
  { id: "fenrir", label: "Fenrir — ذكوري قاعدي",  gender: "male"   },
  { id: "zephyr", label: "Zephyr — قاعدي متنوع",  gender: "male"   },
  { id: "basma",  label: "بسمة — أنثوي احترافي",  gender: "female" },
  { id: "layan",  label: "ليان — أنثوي دافئ",     gender: "female" },
  { id: "noor",   label: "نور — أنثوي ناعم",      gender: "female" },
  { id: "kore",   label: "Kore — أنثوي احترافي",  gender: "female" },
  { id: "aoede",  label: "Aoede — أنثوي مميز",    gender: "female" },
  { id: "puck",   label: "Puck — أنثوي خفيف",     gender: "female" },
];

const PODCAST_CATEGORIES = [
  { id: "tech",     name: "تكنولوجيا وذكاء اصطناعي" },
  { id: "science",  name: "علوم وفضاء"              },
  { id: "culture",  name: "ثقافة ومجتمع"             },
  { id: "history",  name: "تاريخ وحضارات"            },
  { id: "economy",  name: "اقتصاد وأعمال"            },
  { id: "health",   name: "صحة ونمط حياة"            },
  { id: "general",  name: "عام ومتنوع"               },
];

const RADIO_CATEGORIES = [
  { id: "drama",   name: "دراما وتراجيديا" },
  { id: "horror",  name: "رعب وإثارة"     },
  { id: "history", name: "تاريخي وملحمي"  },
  { id: "scifi",   name: "خيال علمي"      },
  { id: "comedy",  name: "كوميديا وظرافة" },
];

const DOCUMENTARY_CATEGORIES = [
  { id: "wildlife",  name: "طبيعة وحياة برية" },
  { id: "cosmic",    name: "كون وفضاء"        },
  { id: "history",   name: "تاريخ وحضارات"    },
  { id: "science",   name: "علوم وتكنولوجيا"  },
  { id: "biography", name: "سيرة ذاتية"        },
];

const GENERATION_STAGES = [
  { label: "🚀 التخطيط",    desc: "Planner-AI"     },
  { label: "👥 الشخصيات",   desc: "Studio-Swarm"   },
  { label: "🎙️ الأصوات",    desc: "Acoustic-AI"    },
  { label: "🎬 المراجعة",   desc: "Director-AI"    },
  { label: "📦 التجميع",    desc: "Core-Engine"    },
];

const TERMINAL_LOGS: Record<string, string[]> = {
  podcast: [
    "🚀 [Planner-AI] بدء تحليل الموضوع...",
    "🧠 [Topic-Analyzer] تفكيك الموضوع إلى محاور حوارية...",
    "👥 [Studio-Swarm] استدعاء شخصيات البودكاست...",
    "🎙️ [Acoustic-AI] معايرة اللهجات والتناغم الصوتي...",
    "📝 [Script-Engine] صياغة الحوار التعبيري...",
    "🎬 [Director-AI] مراجعة السيناريو وضبط الإيقاع...",
    "✅ [Core-Engine] اكتمل تجميع السيناريو!",
  ],
  radio: [
    "🚀 [Planner-AI] رسم الحبكة الدرامية...",
    "🎭 [Drama-Engine] صياغة شخصيات متعددة الأبعاد...",
    "💬 [Dialogue-AI] كتابة الحوار الانفعالي...",
    "🎙️ [Tone-Director] ضبط التوجيهات الصوتية...",
    "✅ [Core-Engine] اكتمل إنتاج المسلسل الإذاعي!",
  ],
  documentary: [
    "🚀 [Archive-AI] البحث الأرشيفي والاستقصاء...",
    "📚 [Fact-Finder] تجميع الحقائق والشواهد...",
    "🎙️ [Narrator-AI] ضبط نبرة الراوي الرصين...",
    "📜 [Script-Engine] صياغة الفصحى الوثائقية...",
    "✅ [Core-Engine] اكتمل إنتاج الفيلم الوثائقي!",
  ],
};

const DEFAULT_SETTINGS: AppSettings = {
  studioName:       "استوديو الأثير الرقمي الذكي 2026",
  primaryModel:     "gemini-2.0-flash",
  backupModel:      "gemini-1.5-flash",
  ttsSpeed:         1.1,
  ttsPitch:         1.0,
  enableTtsFallback:true,
  autoPlayNext:     false,
  provider:         "google-gemini",
  customApiKey:     "",
  soundFxVolume:    0.5,
  showAgentLogs:    true,
  apiKeys:          [],
  textProvider:     "google-gemini",
  nvidiaApiKey:     "",
};

// ─── Helpers ──────────────────────────────────────────────────────────────────
function modeAccent(mode: string) {
  if (mode === "radio")       return "purple";
  if (mode === "documentary") return "emerald";
  return "blue";
}

function genBtnCls(mode: string) {
  if (mode === "radio")       return "from-purple-700 to-pink-700 hover:from-purple-600 hover:to-pink-600 shadow-purple-900/20";
  if (mode === "documentary") return "from-emerald-700 to-teal-700 hover:from-emerald-600 hover:to-teal-600 shadow-emerald-900/20";
  return "from-blue-700 to-indigo-700 hover:from-blue-600 hover:to-indigo-600 shadow-blue-900/20";
}

function segNumCls(mode: string) {
  if (mode === "radio")       return "bg-purple-600/15 text-purple-400";
  if (mode === "documentary") return "bg-emerald-600/15 text-emerald-400";
  return "bg-blue-600/15 text-blue-400";
}

function audioGenBtnCls(mode: string) {
  if (mode === "radio")       return "bg-purple-600/20 border-purple-500/30 text-purple-300 hover:bg-purple-600/30";
  if (mode === "documentary") return "bg-emerald-600/20 border-emerald-500/30 text-emerald-300 hover:bg-emerald-600/30";
  return "bg-blue-600/20 border-blue-500/30 text-blue-300 hover:bg-blue-600/30";
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const [mode, setMode]               = useState<"podcast"|"radio"|"documentary">("podcast");
  const [sidebarTab, setSidebarTab]   = useState<"config"|"projects"|"settings">("config");
  const [topic, setTopic]             = useState("");
  const [dialect, setDialect]         = useState("egyptian");
  const [category, setCategory]       = useState("tech");
  const [currentEpisode, setCurrentEpisode] = useState<PodcastEpisode|null>(null);
  const [projects, setProjects]       = useState<PodcastEpisode[]>([]);
  const [settings, setSettings]       = useState<AppSettings>(DEFAULT_SETTINGS);

  const [isGeneratingScript, setIsGeneratingScript] = useState(false);
  const [generationStage, setGenerationStage]       = useState(0);
  const [generationPercent, setGenerationPercent]   = useState(0);
  const [activeTerminalLogs, setActiveTerminalLogs] = useState<string[]>([]);

  const [masterAudioUrl, setMasterAudioUrl] = useState("");
  const [isMixing, setIsMixing]           = useState(false);
  const [mixingStep, setMixingStep]       = useState("");
  const [isPlayingAll, setIsPlayingAll]   = useState(false);
  const [coverLoading, setCoverLoading]   = useState(false);
  const [errorNotice, setErrorNotice]     = useState("");
  const [settingsSaved, setSettingsSaved] = useState(false);
  const [expandedSegment, setExpandedSegment] = useState<string|null>(null);

  // API key form
  const [showAddKey, setShowAddKey]   = useState(false);
  const [newKeyInput, setNewKeyInput] = useState("");
  const [newKeyLabel, setNewKeyLabel] = useState("");

  const audioQueueRef = useRef<HTMLAudioElement|null>(null);

  // ─── Bootstrap ──────────────────────────────────────────────────────────────
  useEffect(() => {
    (async () => {
      try {
        const [sRes, pRes] = await Promise.all([
          fetch("/api/database-settings"),
          fetch("/api/database-projects"),
        ]);
        if (sRes.ok) { const s = await sRes.json(); setSettings(prev => ({ ...prev, ...s })); }
        if (pRes.ok) { const p = await pRes.json(); setProjects(p || []); }
      } catch { /* server not ready */ }
    })();
  }, []);

  // ─── Reset category on mode change ──────────────────────────────────────────
  useEffect(() => {
    if (mode === "podcast")      setCategory("tech");
    else if (mode === "radio")   setCategory("drama");
    else                         setCategory("wildlife");
  }, [mode]);

  // ─── Generation animation ────────────────────────────────────────────────────
  useEffect(() => {
    if (!isGeneratingScript) return;
    const logs = TERMINAL_LOGS[mode] || TERMINAL_LOGS.podcast;
    setGenerationPercent(0); setGenerationStage(0); setActiveTerminalLogs([]);
    let pct = 0, logIdx = 0;
    const t = setInterval(() => {
      pct = Math.min(pct + Math.random() * 6 + 1, 95);
      setGenerationPercent(Math.round(pct));
      setGenerationStage(Math.min(Math.floor(pct / 25), 4));
      if (logIdx < logs.length) setActiveTerminalLogs(prev => [...prev, logs[logIdx++]]);
    }, 800);
    return () => clearInterval(t);
  }, [isGeneratingScript, mode]);

  // ─── Persist settings ───────────────────────────────────────────────────────
  const saveSettings = useCallback(async (s: AppSettings) => {
    try {
      await fetch("/api/database-settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(s),
      });
      setSettingsSaved(true);
      setTimeout(() => setSettingsSaved(false), 2500);
    } catch { /* silent */ }
  }, []);

  // ─── Persist episode ─────────────────────────────────────────────────────────
  const saveEpisode = useCallback(async (ep: PodcastEpisode) => {
    try {
      await fetch("/api/database-projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(ep),
      });
      setProjects(prev => {
        const idx = prev.findIndex(p => p.id === ep.id);
        return idx >= 0 ? prev.map(p => p.id === ep.id ? ep : p) : [ep, ...prev];
      });
    } catch { /* silent */ }
  }, []);

  // ─── Generate script ─────────────────────────────────────────────────────────
  const generateScript = useCallback(async () => {
    if (!topic.trim()) return;
    setIsGeneratingScript(true);
    setErrorNotice("");
    setMasterAudioUrl("");
    setCurrentEpisode(null);

    try {
      const endpoint =
        mode === "radio"       ? "/api/generate-radio-script" :
        mode === "documentary" ? "/api/generate-documentary-script" :
        "/api/generate-script";

      const body: Record<string,string> = { topic: topic.trim(), category };
      if (mode !== "documentary") body.dialect = dialect;

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
        throw new Error(err.error || `HTTP ${res.status}`);
      }

      const data = await res.json();
      const episode: PodcastEpisode = {
        id:            `ep_${Date.now()}`,
        title:         data.title || `حلقة: ${topic.trim()}`,
        topic:         data.topic || topic.trim(),
        category:      data.category || category,
        accentDialect: mode === "documentary" ? "classic" : dialect,
        hosts:         (data.hosts || []) as HostProfile[],
        segments:      (data.segments || []).map((s: any) => ({
          ...s, audioUrl: undefined, isGenerating: false, generationError: undefined,
        })) as PodcastSegment[],
        coverUrl:  "",
        createdAt: Date.now(),
        mode,
      };

      setGenerationPercent(100);
      setCurrentEpisode(episode);
      await saveEpisode(episode);
      triggerCoverArt(episode.title);
    } catch (err: any) {
      setErrorNotice(err?.message || "فشل توليد السيناريو، تحقق من مفاتيح API");
    } finally {
      setIsGeneratingScript(false);
    }
  }, [topic, mode, dialect, category, saveEpisode]);

  // ─── Cover art ───────────────────────────────────────────────────────────────
  const triggerCoverArt = useCallback(async (title: string) => {
    setCoverLoading(true);
    try {
      const res = await fetch("/api/generate-cover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: title, mode, category }),
      });
      if (!res.ok) return;
      const data = await res.json();
      const url = data.imageUrl || data.url;
      if (!url) return;
      setCurrentEpisode(prev => {
        if (!prev) return prev;
        const updated = { ...prev, coverUrl: url };
        saveEpisode(updated);
        return updated;
      });
    } finally { setCoverLoading(false); }
  }, [mode, category, saveEpisode]);

  // ─── Host voice change ───────────────────────────────────────────────────────
  const handleHostVoiceChange = (hostId: string, changes: Partial<HostProfile>) => {
    setCurrentEpisode(prev => {
      if (!prev) return prev;
      const updated = { ...prev, hosts: prev.hosts.map(h => h.id === hostId ? { ...h, ...changes } : h) };
      saveEpisode(updated);
      return updated;
    });
  };

  // ─── Update segment ──────────────────────────────────────────────────────────
  const updateSegment = (segId: string, changes: Partial<PodcastSegment>) => {
    setCurrentEpisode(prev => {
      if (!prev) return prev;
      return { ...prev, segments: prev.segments.map(s => s.id === segId ? { ...s, ...changes } : s) };
    });
  };

  // ─── Generate segment audio ──────────────────────────────────────────────────
  const generateSegmentAudio = useCallback(async (segId: string) => {
    if (!currentEpisode) return;
    const seg = currentEpisode.segments.find(s => s.id === segId);
    if (!seg) return;
    const host = currentEpisode.hosts.find(h => h.id === seg.speakerId);
    const voiceName = seg.voiceOverride || host?.voiceName || "hisham";
    const speed = host?.speed ?? 1.0;
    const pitch = host?.pitch ?? 1.0;

    updateSegment(segId, { isGenerating: true, generationError: undefined });

    try {
      const res = await fetch("/api/generate-audio-segment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: seg.textDialect || seg.textClassic, voiceName, speed, pitch }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);

      const wavUrl = pcmToWav(data.audio, data.sampleRate || 24000);

      setCurrentEpisode(prev => {
        if (!prev) return prev;
        const updated = {
          ...prev,
          segments: prev.segments.map(s =>
            s.id === segId ? { ...s, audioUrl: wavUrl, isGenerating: false, generationError: undefined } : s
          ),
        };
        saveEpisode(updated);
        return updated;
      });
    } catch (err: any) {
      updateSegment(segId, { isGenerating: false, generationError: err?.message || "فشل توليد الصوت" });
    }
  }, [currentEpisode, saveEpisode]);

  // ─── Generate all segments ───────────────────────────────────────────────────
  const generateAllAudios = useCallback(async () => {
    if (!currentEpisode) return;
    setCurrentEpisode(prev => prev ? { ...prev, isGeneratingAll: true } : prev);
    for (const seg of currentEpisode.segments) {
      if (!seg.audioUrl || seg.generationError) {
        await generateSegmentAudio(seg.id);
        await new Promise(r => setTimeout(r, 500));
      }
    }
    setCurrentEpisode(prev => prev ? { ...prev, isGeneratingAll: false } : prev);
  }, [currentEpisode, generateSegmentAudio]);

  // ─── Mix all ─────────────────────────────────────────────────────────────────
  const mixFullPodcast = useCallback(async () => {
    if (!currentEpisode) return;
    const urls = currentEpisode.segments.filter(s => s.audioUrl).map(s => s.audioUrl!);
    if (!urls.length) return;
    setIsMixing(true); setMixingStep("جاري دمج المقاطع...");
    try {
      const merged = await mergeWavs(urls);
      setMasterAudioUrl(merged); setMixingStep("اكتمل المزج!");
    } catch { setMixingStep("فشل المزج"); }
    finally { setIsMixing(false); }
  }, [currentEpisode]);

  // ─── Play all sequential ─────────────────────────────────────────────────────
  const playAll = useCallback(() => {
    if (!currentEpisode) return;
    const urls = currentEpisode.segments.filter(s => s.audioUrl).map(s => s.audioUrl!);
    if (!urls.length) return;
    if (isPlayingAll && audioQueueRef.current) {
      audioQueueRef.current.pause(); audioQueueRef.current = null;
      setIsPlayingAll(false); return;
    }
    setIsPlayingAll(true);
    let i = 0;
    const next = () => {
      if (i >= urls.length) { setIsPlayingAll(false); return; }
      const a = new Audio(urls[i++]);
      audioQueueRef.current = a;
      a.onended = next;
      a.onerror = () => setIsPlayingAll(false);
      a.play().catch(() => setIsPlayingAll(false));
    };
    next();
  }, [currentEpisode, isPlayingAll]);

  // ─── API key management ──────────────────────────────────────────────────────
  const addApiKey = async () => {
    if (!newKeyInput.trim()) return;
    const k: ApiKeyInfo = {
      id: `key_${Date.now()}`,
      key: newKeyInput.trim(),
      status: settings.apiKeys.length === 0 ? "active" : "waiting",
      label: newKeyLabel.trim() || `مفتاح ${settings.apiKeys.length + 1}`,
      errorReason: "",
    };
    const updated = { ...settings, apiKeys: [...settings.apiKeys, k] };
    setSettings(updated); await saveSettings(updated);
    setNewKeyInput(""); setNewKeyLabel(""); setShowAddKey(false);
  };

  const removeApiKey = async (id: string) => {
    const updated = { ...settings, apiKeys: settings.apiKeys.filter(k => k.id !== id) };
    setSettings(updated); await saveSettings(updated);
  };

  const resetKeyStatus = async (id: string) => {
    const updated = {
      ...settings,
      apiKeys: settings.apiKeys.map(k =>
        k.id === id ? { ...k, status: "waiting" as const, errorReason: "" } : k
      ),
    };
    setSettings(updated); await saveSettings(updated);
  };

  const currentCats = mode === "radio" ? RADIO_CATEGORIES : mode === "documentary" ? DOCUMENTARY_CATEGORIES : PODCAST_CATEGORIES;
  const epMode = currentEpisode?.mode || mode;

  // ─── Render ───────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-[#080808] text-zinc-100 flex flex-col font-sans" dir="rtl">

      {/* ── Header ── */}
      <header className="h-14 sticky top-0 z-50 bg-[#080808]/95 backdrop-blur-md border-b border-white/5 flex items-center justify-between px-4 gap-3 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className={`h-7 w-7 rounded-lg flex items-center justify-center ${
            mode === "radio" ? "bg-purple-600/20" : mode === "documentary" ? "bg-emerald-600/20" : "bg-blue-600/20"
          }`}>
            {mode === "radio" ? <Radio className="h-4 w-4 text-purple-400" /> :
             mode === "documentary" ? <Clapperboard className="h-4 w-4 text-emerald-400" /> :
             <Podcast className="h-4 w-4 text-blue-400" />}
          </div>
          <span className="text-sm font-bold text-zinc-100 hidden sm:block">{settings.studioName}</span>
        </div>

        {/* Mode toggle */}
        <div className="flex items-center gap-1 bg-black/70 rounded-xl p-1 border border-white/5">
          {(["podcast", "radio", "documentary"] as const).map(m => (
            <button
              key={m}
              onClick={() => { setMode(m); setCurrentEpisode(null); setMasterAudioUrl(""); setErrorNotice(""); }}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1.5 ${
                mode === m
                  ? m === "radio" ? "bg-purple-600 text-white"
                    : m === "documentary" ? "bg-emerald-600 text-white"
                    : "bg-blue-600 text-white"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {m === "podcast"      ? <><Podcast className="h-3 w-3" /><span className="hidden sm:inline">بودكاست</span></> :
               m === "radio"        ? <><Radio className="h-3 w-3" /><span className="hidden sm:inline">إذاعي</span></> :
               <><Clapperboard className="h-3 w-3" /><span className="hidden sm:inline">وثائقي</span></>}
            </button>
          ))}
        </div>

        <span className="text-[10px] font-mono text-zinc-700 hidden md:block">AI STUDIO 2026</span>
      </header>

      {/* ── Body ── */}
      <div className="flex-1 flex overflow-hidden">

        {/* ── Sticky Sidebar ── */}
        <aside className="w-72 xl:w-80 shrink-0 sticky top-14 h-[calc(100vh-3.5rem)] flex flex-col bg-[#0b0b0b] border-l border-white/5 overflow-y-auto">

          {/* Sidebar tabs */}
          <div className="flex border-b border-white/5 shrink-0">
            {(["config","projects","settings"] as const).map(tab => (
              <button
                key={tab}
                onClick={() => setSidebarTab(tab)}
                className={`flex-1 py-2.5 text-[11px] font-bold transition-colors flex items-center justify-center gap-1 ${
                  sidebarTab === tab
                    ? "text-blue-400 border-b-2 border-blue-500 bg-blue-950/10"
                    : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                {tab === "config"    ? <><Sliders className="h-3 w-3" />إعداد</> :
                 tab === "projects"  ? <><FolderOpen className="h-3 w-3" />مشاريع</> :
                 <><Settings className="h-3 w-3" />إعدادات</>}
              </button>
            ))}
          </div>

          <div className="flex-1 p-4 flex flex-col gap-4">

            {/* ── Config Tab ── */}
            {sidebarTab === "config" && <>
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">
                  {mode === "podcast" ? "موضوع الحلقة" : mode === "radio" ? "فكرة المسلسل" : "موضوع الوثائقي"}
                </label>
                <textarea
                  value={topic}
                  onChange={e => setTopic(e.target.value)}
                  rows={3}
                  placeholder={mode === "podcast" ? "أدخل موضوع البودكاست..." : mode === "radio" ? "أدخل فكرة المسلسل الإذاعي..." : "أدخل موضوع الفيلم الوثائقي..."}
                  className="bg-black/60 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-blue-500/50 resize-none"
                />
              </div>

              {mode !== "documentary" && (
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">اللهجة</label>
                  <div className="grid grid-cols-3 gap-1">
                    {DIALECTS.map(d => (
                      <button
                        key={d.id}
                        onClick={() => setDialect(d.id)}
                        className={`py-1.5 rounded-lg text-[11px] font-bold transition-all border ${
                          dialect === d.id
                            ? "bg-blue-600/20 border-blue-500/40 text-blue-300"
                            : "bg-black/40 border-white/5 text-zinc-400 hover:border-white/15 hover:text-zinc-200"
                        }`}
                      >{d.name}</button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">التصنيف</label>
                <select
                  value={category}
                  onChange={e => setCategory(e.target.value)}
                  className="bg-black border border-white/10 rounded-xl px-3 py-2 text-sm text-zinc-200 focus:outline-none cursor-pointer"
                >
                  {currentCats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>

              <button
                onClick={generateScript}
                disabled={isGeneratingScript || !topic.trim()}
                className={`w-full h-11 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all shadow-lg bg-gradient-to-r ${genBtnCls(mode)} text-white disabled:opacity-40 disabled:cursor-not-allowed`}
              >
                {isGeneratingScript
                  ? <><Loader2 className="h-4 w-4 animate-spin" />جاري التوليد...</>
                  : <><Sparkles className="h-4 w-4" />{mode === "podcast" ? "توليد السيناريو" : mode === "radio" ? "إنتاج المسلسل" : "توليد الوثائقي"}</>}
              </button>

              {currentEpisode && (
                <div className="border-t border-white/5 pt-3">
                  {masterAudioUrl ? (
                    <div className="flex flex-col gap-2">
                      <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">الملف النهائي الماستر</p>
                      <div className="flex items-center gap-2 bg-black/60 rounded-xl p-2 border border-white/5">
                        <button
                          onClick={playAll}
                          className="h-8 w-8 rounded-lg bg-blue-600 hover:bg-blue-500 flex items-center justify-center text-white shrink-0"
                        >
                          {isPlayingAll ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                        </button>
                        <audio src={masterAudioUrl} controls className="flex-1 h-7 min-w-0" />
                        <a
                          href={masterAudioUrl}
                          download={`${currentEpisode.title}_2026.wav`}
                          className="h-8 w-8 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center shrink-0"
                        >
                          <Download className="h-3.5 w-3.5 text-zinc-300" />
                        </a>
                      </div>
                    </div>
                  ) : (
                    <button
                      onClick={mixFullPodcast}
                      disabled={isMixing || !currentEpisode.segments.some(s => s.audioUrl)}
                      className="w-full h-10 rounded-xl border border-white/5 bg-black/40 hover:bg-white/5 text-zinc-300 font-bold text-xs flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed transition"
                    >
                      {isMixing
                        ? <><Loader2 className="h-3.5 w-3.5 animate-spin text-blue-500" /><span className="text-blue-400 font-mono text-[10px]">{mixingStep}</span></>
                        : <><Layers className="h-3.5 w-3.5 text-blue-400" />دمج المقاطع في ملف نهائي</>}
                    </button>
                  )}
                </div>
              )}
            </>}

            {/* ── Projects Tab ── */}
            {sidebarTab === "projects" && (
              <div className="flex flex-col gap-2">
                {projects.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 text-zinc-600">
                    <FolderOpen className="h-8 w-8 mb-3 opacity-30" />
                    <p className="text-xs">لا توجد مشاريع محفوظة</p>
                  </div>
                ) : projects.map(p => (
                  <button
                    key={p.id}
                    onClick={() => { setCurrentEpisode(p); setMode(p.mode || "podcast"); setSidebarTab("config"); }}
                    className={`text-right p-3 rounded-xl border transition-all flex flex-col gap-1 ${
                      currentEpisode?.id === p.id
                        ? "bg-blue-950/15 border-blue-500/30"
                        : "bg-black/40 border-white/5 hover:border-white/15"
                    }`}
                  >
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
                    </div>
                  </button>
                ))}
              </div>
            )}

            {/* ── Settings Tab ── */}
            {sidebarTab === "settings" && (
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">اسم الاستوديو</label>
                  <input
                    type="text"
                    value={settings.studioName}
                    onChange={e => setSettings(p => ({ ...p, studioName: e.target.value }))}
                    className="bg-black border border-white/10 rounded-xl px-3 py-2 text-xs text-zinc-200 focus:outline-none focus:border-blue-500/40"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">نموذج Gemini</label>
                  <select
                    value={settings.primaryModel}
                    onChange={e => setSettings(p => ({ ...p, primaryModel: e.target.value }))}
                    className="bg-black border border-white/10 rounded-xl px-3 py-2 text-xs text-zinc-200 focus:outline-none cursor-pointer"
                  >
                    <option value="gemini-2.0-flash">Gemini 2.0 Flash</option>
                    <option value="gemini-2.5-flash-preview-05-20">Gemini 2.5 Flash Preview</option>
                    <option value="gemini-1.5-flash">Gemini 1.5 Flash</option>
                    <option value="gemini-1.5-pro">Gemini 1.5 Pro</option>
                  </select>
                </div>

                {/* Text provider */}
                <div className="flex flex-col gap-2">
                  <label className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">محرك توليد النص</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      onClick={() => setSettings(p => ({ ...p, textProvider: "google-gemini" }))}
                      className={`py-2 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all ${
                        settings.textProvider !== "nvidia-stepfun"
                          ? "bg-blue-600/15 border-blue-500/40 text-blue-300"
                          : "bg-black/40 border-white/5 text-zinc-500 hover:text-zinc-300"
                      }`}
                    >
                      <Globe className="h-3 w-3" />Google Gemini
                    </button>
                    <button
                      onClick={() => setSettings(p => ({ ...p, textProvider: "nvidia-stepfun" }))}
                      className={`py-2 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all ${
                        settings.textProvider === "nvidia-stepfun"
                          ? "bg-green-600/15 border-green-500/40 text-green-300"
                          : "bg-black/40 border-white/5 text-zinc-500 hover:text-zinc-300"
                      }`}
                    >
                      <Cpu className="h-3 w-3" />NVIDIA Step-3.7
                    </button>
                  </div>
                  {settings.textProvider === "nvidia-stepfun" && (
                    <input
                      type="password"
                      placeholder="مفتاح NVIDIA API (اختياري)"
                      value={settings.nvidiaApiKey || ""}
                      onChange={e => setSettings(p => ({ ...p, nvidiaApiKey: e.target.value }))}
                      className="bg-black border border-white/10 rounded-xl px-3 py-2 text-xs text-zinc-200 focus:outline-none focus:border-green-500/40 font-mono"
                    />
                  )}
                </div>

                {/* API Key Rotation */}
                <div className="flex flex-col gap-2 border-t border-white/5 pt-3">
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider flex items-center gap-1">
                      <Key className="h-3 w-3" />دوران مفاتيح API
                    </label>
                    <button
                      onClick={() => setShowAddKey(p => !p)}
                      className="text-[10px] text-blue-400 hover:text-blue-300 flex items-center gap-1 transition"
                    >
                      <Plus className="h-3 w-3" />إضافة مفتاح
                    </button>
                  </div>

                  {showAddKey && (
                    <div className="bg-black/70 rounded-xl p-3 border border-white/10 flex flex-col gap-2">
                      <input
                        type="text"
                        placeholder="تسمية (اختياري)"
                        value={newKeyLabel}
                        onChange={e => setNewKeyLabel(e.target.value)}
                        className="bg-black/60 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-zinc-200 focus:outline-none"
                      />
                      <input
                        type="password"
                        placeholder="AIzaSy..."
                        value={newKeyInput}
                        onChange={e => setNewKeyInput(e.target.value)}
                        onKeyDown={e => e.key === "Enter" && addApiKey()}
                        className="bg-black/60 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-zinc-200 focus:outline-none font-mono"
                      />
                      <div className="flex gap-2">
                        <button
                          onClick={addApiKey}
                          disabled={!newKeyInput.trim()}
                          className="flex-1 py-1.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-40 rounded-lg text-xs font-bold text-white transition"
                        >إضافة</button>
                        <button
                          onClick={() => setShowAddKey(false)}
                          className="px-3 py-1.5 bg-black/60 border border-white/10 rounded-lg text-xs text-zinc-400 hover:text-zinc-200 transition"
                        >إلغاء</button>
                      </div>
                    </div>
                  )}

                  {settings.apiKeys.length === 0 ? (
                    <p className="text-[10px] text-zinc-600 text-center py-2">لا توجد مفاتيح مضافة</p>
                  ) : (
                    <div className="flex flex-col gap-1.5">
                      {settings.apiKeys.map(k => (
                        <div
                          key={k.id}
                          className={`p-2.5 rounded-xl border flex items-center gap-2 ${
                            k.status === "active"  ? "border-green-500/30 bg-green-950/10"
                            : k.status === "waiting"? "border-blue-500/20 bg-blue-950/5"
                            : "border-white/5 bg-black/20 opacity-60"
                          }`}
                        >
                          {/* Status dot */}
                          <div className={`h-2 w-2 rounded-full shrink-0 ${
                            k.status === "active"  ? "bg-green-500 shadow-[0_0_8px_#22c55e]"
                            : k.status === "waiting"? "bg-blue-400"
                            : "bg-zinc-600"
                          }`} />
                          <div className="flex-1 min-w-0">
                            <p className="text-[10px] font-bold text-zinc-300 truncate">{k.label}</p>
                            {k.errorReason && (
                              <p className="text-[9px] text-zinc-600 font-mono">{k.errorReason}</p>
                            )}
                            <p className="text-[9px] font-mono text-zinc-700">{
                              k.status === "active"   ? "● نشط" :
                              k.status === "waiting"  ? "○ انتظار" :
                              k.status === "exhausted"? "✗ منتهي الكوتا" :
                              k.status === "blocked"  ? "✗ محظور" : "✗ غير صالح"
                            }</p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {(k.status === "exhausted" || k.status === "blocked" || k.status === "invalid") && (
                              <button
                                onClick={() => resetKeyStatus(k.id)}
                                title="إعادة التفعيل"
                                className="h-5 w-5 rounded-md bg-white/5 hover:bg-white/10 flex items-center justify-center transition"
                              >
                                <RotateCcw className="h-2.5 w-2.5 text-zinc-400" />
                              </button>
                            )}
                            <button
                              onClick={() => removeApiKey(k.id)}
                              className="h-5 w-5 rounded-md bg-white/5 hover:bg-red-900/30 flex items-center justify-center transition"
                            >
                              <X className="h-2.5 w-2.5 text-zinc-500" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  onClick={() => saveSettings(settings)}
                  className={`w-full h-10 rounded-xl border font-bold text-sm flex items-center justify-center gap-2 transition-all ${
                    settingsSaved
                      ? "bg-emerald-600/20 border-emerald-500/40 text-emerald-300"
                      : "bg-blue-600/10 border-blue-500/20 text-blue-400 hover:bg-blue-600/20"
                  }`}
                >
                  {settingsSaved ? <><Check className="h-4 w-4" />تم الحفظ!</> : <><Save className="h-4 w-4" />حفظ الإعدادات</>}
                </button>
              </div>
            )}
          </div>
        </aside>

        {/* ── Main Content ── */}
        <main className="flex-1 overflow-y-auto p-4 xl:p-6 flex flex-col gap-6 min-w-0">

          {/* Error banner */}
          {errorNotice && (
            <div className="bg-red-500/10 border border-red-500/20 rounded-2xl p-4 flex gap-3 text-red-400 text-xs items-start">
              <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="font-bold mb-0.5">خطأ</p>
                <p>{errorNotice}</p>
              </div>
              <button onClick={() => setErrorNotice("")} className="shrink-0 hover:text-red-300 transition"><X className="h-4 w-4" /></button>
            </div>
          )}

          {/* ── Empty state ── */}
          {!currentEpisode && !isGeneratingScript && (
            <div className="flex-1 min-h-[500px] bg-[#111111] border border-white/5 rounded-3xl flex flex-col items-center justify-center text-center p-12">
              <div className={`h-16 w-16 rounded-full flex items-center justify-center mb-6 border ${
                mode === "radio"       ? "bg-purple-600/10 text-purple-400 border-purple-500/15"
                : mode === "documentary"? "bg-emerald-600/10 text-emerald-400 border-emerald-500/15"
                : "bg-blue-600/10 text-blue-400 border-blue-500/15"
              }`}>
                {mode === "radio" ? <Radio className="h-8 w-8 animate-pulse" /> :
                 mode === "documentary" ? <Clapperboard className="h-8 w-8 animate-pulse" /> :
                 <Podcast className="h-8 w-8 animate-pulse" />}
              </div>
              <h3 className="text-xl font-extrabold text-zinc-200 mb-3">
                {mode === "podcast"      ? "ابدأ رحلة إنتاج البودكاست الفوري"
                : mode === "radio"       ? "عالم الدراما الإذاعية المشوقة"
                : "إنتاج الأفلام الوثائقية المهيبة"}
              </h3>
              <p className="text-sm text-zinc-500 max-w-md leading-relaxed">
                {mode === "podcast"      ? "اكتب موضوعك في الشريط الجانبي ودع عملاء الذكاء الاصطناعي يصنعون لك حلقة بودكاست احترافية بأصوات عربية متنوعة."
                : mode === "radio"       ? "اكتب فكرتك الدرامية ودع المنتج الذكي يصيغ فصولاً وحواراً انفعالياً مشوقاً بأصوات إذاعية رصينة."
                : "اكتب موضوع استقصائك ودع نظام AI ينتج فيلماً وثائقياً ملحمياً بأسلوب الراوي الفخم والخبراء."}
              </p>
              <div className="mt-8 flex flex-wrap gap-3 justify-center">
                <span className="text-[10px] bg-black px-3 py-1.5 rounded-full text-zinc-500 font-mono">☑️ شخصيات متعددة حتى 4</span>
                <span className="text-[10px] bg-black px-3 py-1.5 rounded-full text-zinc-500 font-mono">☑️ {ALL_VOICES.length} صوت عربي وقاعدي</span>
                <span className="text-[10px] bg-black px-3 py-1.5 rounded-full text-zinc-500 font-mono">☑️ دمج صوتي فوري WAV</span>
              </div>
            </div>
          )}

          {/* ── Generating state ── */}
          {isGeneratingScript && (
            <div className="bg-[#111111] border border-white/5 rounded-3xl p-6 flex flex-col gap-5">
              <div className="flex items-center justify-between border-b border-white/5 pb-4 gap-4">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-black border border-white/10 flex items-center justify-center relative overflow-hidden shrink-0">
                    <div className="absolute inset-0 bg-gradient-to-tr from-blue-500/10 to-indigo-500/10 animate-pulse" />
                    {generationStage === 0 ? <Sparkles className="h-5 w-5 text-blue-400 animate-spin-slow" /> :
                     generationStage === 1 ? <Users className="h-5 w-5 text-purple-400 animate-pulse" /> :
                     generationStage === 2 ? <Volume2 className="h-5 w-5 text-amber-400 animate-bounce" /> :
                     generationStage === 3 ? <Clapperboard className="h-5 w-5 text-emerald-400 animate-pulse" /> :
                     <Cpu className="h-5 w-5 text-pink-400 animate-spin-slow" />}
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-zinc-500 font-bold block">المرحلة النشطة</span>
                    <p className="text-sm font-bold text-zinc-200">{GENERATION_STAGES[generationStage]?.label}</p>
                    <p className="text-[10px] font-mono text-zinc-600">{GENERATION_STAGES[generationStage]?.desc}</p>
                  </div>
                </div>
                <div className="bg-black/50 border border-white/5 rounded-2xl px-4 py-2 text-center shrink-0">
                  <span className="text-2xl font-mono font-black text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-indigo-400">{generationPercent}</span>
                  <span className="text-xs text-zinc-400 font-bold">%</span>
                </div>
              </div>

              {/* Progress bar */}
              <div className="relative h-2 w-full bg-black rounded-full overflow-hidden border border-white/5">
                <div
                  className={`h-full transition-all duration-500 bg-gradient-to-r ${
                    mode === "radio" ? "from-purple-600 to-pink-600"
                    : mode === "documentary" ? "from-emerald-600 to-teal-600"
                    : "from-blue-600 to-indigo-600"
                  }`}
                  style={{ width: `${generationPercent}%` }}
                />
              </div>

              {/* Stage grid */}
              <div className="grid grid-cols-5 gap-2">
                {GENERATION_STAGES.map((st, idx) => {
                  const isActive = generationStage === idx;
                  const isDone   = generationStage > idx;
                  return (
                    <div
                      key={idx}
                      className={`p-2 rounded-xl border transition-all text-center ${
                        isActive ? "bg-blue-950/15 border-blue-500/30 scale-[1.03]"
                        : isDone  ? "bg-zinc-900/50 border-emerald-500/25 opacity-70"
                        : "bg-black/30 border-white/5 opacity-40"
                      }`}
                    >
                      <div className={`h-4 w-4 rounded-full border mx-auto mb-1 flex items-center justify-center ${
                        isDone  ? "bg-emerald-500/15 border-emerald-500 text-emerald-400"
                        : isActive? "border-blue-500 bg-blue-500/10 animate-pulse"
                        : "border-zinc-700"
                      }`}>
                        {isDone && <Check className="h-2.5 w-2.5" />}
                      </div>
                      <p className={`text-[10px] font-bold truncate ${isActive ? "text-white" : "text-zinc-400"}`}>{st.label}</p>
                      <p className="text-[9px] font-mono text-zinc-600">{st.desc}</p>
                    </div>
                  );
                })}
              </div>

              {/* Terminal */}
              <div className="bg-black/80 rounded-2xl border border-white/5 p-4">
                <div className="flex items-center gap-2 border-b border-white/5 pb-2 mb-3">
                  <span className="h-2 w-2 rounded-full bg-blue-500 animate-pulse" />
                  <span className="text-[10px] font-mono text-blue-400 font-bold tracking-wider">LIVE AGENT CONSOLE</span>
                </div>
                <div className="flex flex-col gap-1.5 max-h-32 overflow-y-auto font-mono text-[10px] text-zinc-400">
                  {activeTerminalLogs.map((log, i) => (
                    <div key={i} className="animate-in slide-in-from-bottom-1 duration-200">{log}</div>
                  ))}
                  <span className="inline-block h-3 w-0.5 bg-blue-500 animate-pulse" />
                </div>
              </div>

              <div className="flex items-center gap-2 bg-black/30 p-3 rounded-xl border border-white/5 text-xs text-zinc-500">
                <Info className="h-4 w-4 shrink-0 text-blue-500" />
                <span>{mode === "documentary" ? "الوثائقي يستخدم الفصحى الفخمة بالكامل." : "محاكي الحوار يعمل بالتوازي لإنتاج أفضل نتيجة."}</span>
              </div>
            </div>
          )}

          {/* ── Episode content ── */}
          {currentEpisode && !isGeneratingScript && (
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-6">

              {/* Cover + Info */}
              <div className="bg-[#111111] rounded-3xl p-5 border border-white/5 grid grid-cols-1 md:grid-cols-12 gap-5 relative overflow-hidden">
                <div className="absolute top-0 left-0 h-48 w-48 bg-blue-600/5 rounded-full blur-3xl pointer-events-none" />

                {/* Cover */}
                <div className="md:col-span-3 flex flex-col gap-2">
                  <div className="relative aspect-square w-full bg-black border border-white/5 rounded-2xl overflow-hidden group">
                    {currentEpisode.coverUrl
                      ? <img src={currentEpisode.coverUrl} alt="Cover" className="w-full h-full object-cover group-hover:scale-105 transition duration-700" referrerPolicy="no-referrer" />
                      : <div className="w-full h-full flex items-center justify-center"><Podcast className="h-12 w-12 text-zinc-700" /></div>}
                    {coverLoading && (
                      <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center gap-2">
                        <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
                        <span className="text-[10px] text-zinc-300 font-mono">جاري تخليق الغلاف...</span>
                      </div>
                    )}
                  </div>
                  <button
                    onClick={() => triggerCoverArt(currentEpisode.title)}
                    disabled={coverLoading}
                    className="text-[10px] text-zinc-500 hover:text-blue-400 transition flex items-center justify-center gap-1.5 bg-black/40 rounded-lg py-1.5 border border-white/10"
                  >
                    <RefreshCw className={`h-3 w-3 ${coverLoading ? "animate-spin" : ""}`} />
                    تجديد الغلاف بالذكاء الاصطناعي
                  </button>
                </div>

                {/* Info */}
                <div className="md:col-span-9 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      <span className={`text-[10px] font-bold px-2.5 py-1 rounded-md border ${
                        epMode === "radio" ? "bg-purple-500/10 text-purple-400 border-purple-500/20"
                        : epMode === "documentary" ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                        : "bg-blue-500/10 text-blue-400 border-blue-500/20"
                      }`}>{currentEpisode.category}</span>
                      {epMode !== "documentary" && (
                        <span className="text-[10px] font-bold bg-white/5 border border-white/10 text-zinc-300 px-2.5 py-1 rounded-md">
                          {DIALECTS.find(d => d.id === currentEpisode.accentDialect)?.name || "عربي"}
                        </span>
                      )}
                      <span className="text-[10px] font-mono text-zinc-600">{currentEpisode.hosts.length} شخصيات · {currentEpisode.segments.length} مقطع</span>
                    </div>
                    <h2 className="text-xl font-extrabold text-zinc-100 leading-snug">{currentEpisode.title}</h2>
                    <p className="text-xs text-zinc-500 mt-1">"{currentEpisode.topic}"</p>
                  </div>

                  <div className="mt-4 pt-4 border-t border-white/10 flex flex-wrap gap-2">
                    <button
                      onClick={generateAllAudios}
                      disabled={currentEpisode.isGeneratingAll}
                      className={`h-9 px-4 rounded-xl text-white font-bold text-xs flex items-center gap-1.5 bg-gradient-to-r ${genBtnCls(epMode)} transition-all disabled:opacity-50 shadow-lg`}
                    >
                      {currentEpisode.isGeneratingAll
                        ? <><Loader2 className="h-3.5 w-3.5 animate-spin" />جاري توليد الأصوات...</>
                        : <><Mic className="h-3.5 w-3.5" />توليد أصوات الجميع</>}
                    </button>
                    <button
                      onClick={playAll}
                      disabled={!currentEpisode.segments.some(s => s.audioUrl)}
                      className="h-9 px-4 rounded-xl bg-white/5 border border-white/10 text-zinc-200 text-xs font-bold flex items-center gap-1.5 hover:bg-white/10 transition disabled:opacity-40"
                    >
                      {isPlayingAll ? <><Pause className="h-3.5 w-3.5" />إيقاف</> : <><Play className="h-3.5 w-3.5" />تشغيل الكل</>}
                    </button>
                  </div>
                </div>
              </div>

              {/* Hosts grid */}
              <div className="bg-[#111111] rounded-3xl p-5 border border-white/5">
                <div className="flex items-center gap-2 mb-4 border-b border-white/10 pb-3">
                  <Users className="h-5 w-5 text-blue-400" />
                  <h3 className="font-bold text-sm text-zinc-200">الشخصيات والأصوات</h3>
                  <span className="text-xs text-zinc-600">({currentEpisode.hosts.length} شخصية)</span>
                </div>
                <div className={`grid gap-3 ${
                  currentEpisode.hosts.length <= 2 ? "grid-cols-1 md:grid-cols-2"
                  : currentEpisode.hosts.length === 3 ? "grid-cols-1 md:grid-cols-3"
                  : "grid-cols-1 md:grid-cols-2 xl:grid-cols-4"
                }`}>
                  {currentEpisode.hosts.map(host => (
                    <div key={host.id} className="bg-black/50 border border-white/5 rounded-2xl p-4 flex flex-col gap-3">
                      <div className="flex items-center gap-2.5">
                        <div className="h-9 w-9 rounded-xl bg-blue-600/10 flex items-center justify-center text-xl border border-blue-500/10 shrink-0">
                          {host.gender === "male" ? "👨‍💼" : "👩‍💼"}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              value={host.name}
                              onChange={e => handleHostVoiceChange(host.id, { name: e.target.value })}
                              className="bg-transparent border-b border-transparent hover:border-white/10 focus:border-blue-500 text-xs font-bold text-zinc-100 focus:outline-none py-0.5 w-20 truncate"
                            />
                            <Edit2 className="h-2.5 w-2.5 text-zinc-600 shrink-0" />
                          </div>
                          <p className="text-[10px] text-zinc-500 truncate">{host.role}</p>
                        </div>
                      </div>

                      <div className="flex flex-col gap-2 border-t border-white/5 pt-2">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-zinc-500 shrink-0">الصوت:</span>
                          <select
                            value={host.voiceName}
                            onChange={e => handleHostVoiceChange(host.id, { voiceName: e.target.value })}
                            className="bg-black border border-white/10 rounded-lg px-2 py-1 text-[10px] text-zinc-200 focus:outline-none cursor-pointer flex-1 min-w-0"
                          >
                            {ALL_VOICES.map(v => <option key={v.id} value={v.id}>{v.label}</option>)}
                          </select>
                        </div>
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="text-zinc-500">السرعة:</span>
                          <span className="font-mono text-blue-400">{host.speed}x</span>
                        </div>
                        <input
                          type="range" min="0.75" max="1.5" step="0.05"
                          value={host.speed}
                          onChange={e => handleHostVoiceChange(host.id, { speed: parseFloat(e.target.value) })}
                          className="w-full accent-blue-600 h-1 rounded cursor-pointer"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Segments list */}
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <Sliders className="h-5 w-5 text-blue-500" />
                    <h3 className="font-bold text-sm text-zinc-100">مسار الحوار</h3>
                    <span className="text-xs text-zinc-600">({currentEpisode.segments.length} مقطع)</span>
                  </div>
                  <span className="text-[10px] text-zinc-600">انقر لتوسيع وتحرير المقطع</span>
                </div>

                {currentEpisode.segments.map((seg, idx) => {
                  const host       = currentEpisode.hosts.find(h => h.id === seg.speakerId);
                  const isExpanded = expandedSegment === seg.id;

                  return (
                    <motion.div
                      key={seg.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.025 }}
                      className="bg-[#111111] border border-white/5 rounded-2xl overflow-hidden"
                    >
                      {/* Header row */}
                      <div className="p-4 flex items-start gap-3">
                        <div className={`h-7 w-7 rounded-lg flex items-center justify-center text-[11px] font-bold shrink-0 mt-0.5 ${segNumCls(epMode)}`}>
                          {idx + 1}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                            <span className="text-[11px] font-bold text-zinc-300">{seg.speakerName}</span>
                            {seg.tone && (
                              <span className="text-[9px] bg-white/5 border border-white/10 text-zinc-500 px-2 py-0.5 rounded-full">{seg.tone}</span>
                            )}
                          </div>
                          {isExpanded ? (
                            <textarea
                              value={seg.textDialect || seg.textClassic}
                              onChange={e => updateSegment(seg.id, { textDialect: e.target.value })}
                              rows={3}
                              className="w-full bg-black/60 border border-white/10 rounded-xl px-3 py-2 text-xs text-zinc-200 focus:outline-none focus:border-blue-500/50 resize-none"
                            />
                          ) : (
                            <p
                              className="text-xs text-zinc-400 leading-relaxed line-clamp-2 cursor-pointer hover:text-zinc-300 transition"
                              onClick={() => setExpandedSegment(seg.id)}
                            >
                              {seg.textDialect || seg.textClassic}
                            </p>
                          )}
                        </div>

                        <button
                          onClick={() => setExpandedSegment(isExpanded ? null : seg.id)}
                          className="shrink-0 text-zinc-600 hover:text-zinc-300 transition mt-1"
                        >
                          {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                        </button>
                      </div>

                      {/* Controls row */}
                      <div className="border-t border-white/5 px-4 py-2.5 flex items-center gap-2 flex-wrap">
                        {/* Per-segment voice override */}
                        <div className="flex items-center gap-1.5">
                          <span className="text-[9px] text-zinc-600 shrink-0">صوت:</span>
                          <select
                            value={seg.voiceOverride || host?.voiceName || "hisham"}
                            onChange={e => {
                              const v = e.target.value;
                              updateSegment(seg.id, {
                                voiceOverride: v === (host?.voiceName || "hisham") ? undefined : v
                              });
                            }}
                            className="bg-black border border-white/10 rounded-lg px-2 py-1 text-[10px] text-zinc-300 focus:outline-none cursor-pointer"
                          >
                            {ALL_VOICES.map(v => <option key={v.id} value={v.id}>{v.label}</option>)}
                          </select>
                          {seg.voiceOverride && (
                            <span className="text-[8px] bg-amber-500/10 text-amber-400 border border-amber-500/20 px-1.5 py-0.5 rounded">مُخصص</span>
                          )}
                        </div>

                        {/* Audio controls (right side) */}
                        <div className="flex items-center gap-2 mr-auto flex-wrap">
                          {seg.generationError && (
                            <span className="text-[9px] text-red-400 bg-red-950/20 border border-red-500/20 rounded-lg px-2 py-1 max-w-40 truncate" title={seg.generationError}>
                              {seg.generationError}
                            </span>
                          )}

                          {seg.audioUrl && (
                            <audio src={seg.audioUrl} controls className="h-7" style={{ width: "120px" }} />
                          )}

                          {/* Regenerate button (when audio exists) */}
                          {seg.audioUrl && (
                            <button
                              onClick={() => generateSegmentAudio(seg.id)}
                              disabled={seg.isGenerating}
                              title="إعادة توليد الصوت"
                              className="h-7 w-7 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-zinc-400 hover:text-blue-400 transition disabled:opacity-40"
                            >
                              {seg.isGenerating
                                ? <Loader2 className="h-3 w-3 animate-spin" />
                                : <RefreshCw className="h-3 w-3" />}
                            </button>
                          )}

                          {/* Generate button (when no audio) */}
                          {!seg.audioUrl && (
                            <button
                              onClick={() => generateSegmentAudio(seg.id)}
                              disabled={seg.isGenerating}
                              className={`h-8 px-3 rounded-xl text-[10px] font-bold flex items-center gap-1.5 border transition-all disabled:opacity-50 ${audioGenBtnCls(epMode)}`}
                            >
                              {seg.isGenerating
                                ? <><Loader2 className="h-3 w-3 animate-spin" />جاري...</>
                                : <><Mic className="h-3 w-3" />توليد الصوت</>}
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
    </div>
  );
}
