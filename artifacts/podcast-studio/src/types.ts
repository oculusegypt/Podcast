export interface HostProfile {
  id: string;
  name: string;
  role: string;
  avatar: string;
  gender: "male" | "female";
  voiceName: string;
  pitch: number;
  speed: number;
}

export interface PodcastSegment {
  id: string;
  speakerId: string;
  speakerName: string;
  textClassic: string;
  textDialect: string;
  dialect: string;
  tone: string;
  audioUrl?: string;
  isGenerating?: boolean;
  generationError?: string;
  voiceOverride?: string;
  dialectOverride?: string;
}

export interface PodcastEpisode {
  id: string;
  title: string;
  topic: string;
  category: string;
  accentDialect: string;
  hosts: HostProfile[];
  segments: PodcastSegment[];
  coverUrl: string;
  createdAt: number;
  lastModified?: number;
  isGeneratingAll?: boolean;
  mode?: "podcast" | "radio" | "documentary";
}

export interface ApiKeyInfo {
  id: string;
  key: string;
  status: "active" | "waiting" | "exhausted" | "blocked" | "invalid";
  label: string;
  errorReason?: string;
}

export interface AppSettings {
  studioName: string;
  primaryModel: string;
  backupModel: string;
  ttsSpeed: number;
  ttsPitch: number;
  enableTtsFallback: boolean;
  autoPlayNext: boolean;
  provider: string;
  customApiKey: string;
  soundFxVolume: number;
  showAgentLogs: boolean;
  apiKeys: ApiKeyInfo[];
  textProvider: "google-gemini" | "nvidia-stepfun" | "alibaba-qwen";
  nvidiaApiKey: string;
  // Alibaba Cloud (DashScope)
  alibabaApiKey: string;
  alibabaTextModel: string;
  alibabaTtsEnabled: boolean;
  alibabaImageEnabled: boolean;
}
