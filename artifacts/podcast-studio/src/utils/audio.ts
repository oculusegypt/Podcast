/**
 * Convert raw PCM base64 (24 kHz, 16-bit, mono) from Gemini TTS to a WAV **data URL**.
 * Returns a `data:audio/wav;base64,...` string that persists across page reloads
 * (unlike blob: URLs which are session-scoped).
 */
export function pcmToWav(
  base64Pcm: string,
  sampleRate = 24000,
  numChannels = 1,
  bitsPerSample = 16,
): string {
  const pcmBytes = Uint8Array.from(atob(base64Pcm), (c) => c.charCodeAt(0));
  const dataLength = pcmBytes.length;
  const buffer = new ArrayBuffer(44 + dataLength);
  const view = new DataView(buffer);
  const wavBytes = new Uint8Array(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };

  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataLength, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeStr(36, "data");
  view.setUint32(40, dataLength, true);
  wavBytes.set(pcmBytes, 44);

  // Build data URL using btoa (self-contained, survives page reloads)
  let binary = "";
  for (let i = 0; i < wavBytes.length; i++) binary += String.fromCharCode(wavBytes[i]);
  return `data:audio/wav;base64,${btoa(binary)}`;
}

/**
 * Merge multiple WAV data-URLs (24 kHz, 16-bit, mono) into a single WAV data-URL.
 * Works with both blob: and data: URLs since fetch() handles both.
 */
export async function mergeWavs(wavUrls: string[]): Promise<string> {
  const buffers: ArrayBuffer[] = await Promise.all(
    wavUrls.map(async (url) => {
      const resp = await fetch(url);
      return resp.arrayBuffer();
    }),
  );

  let totalPcmBytes = 0;
  for (const buf of buffers) totalPcmBytes += buf.byteLength - 44;

  const merged = new ArrayBuffer(44 + totalPcmBytes);
  const view = new DataView(merged);
  const mergedBytes = new Uint8Array(merged);

  mergedBytes.set(new Uint8Array(buffers[0], 0, 44), 0);
  view.setUint32(4, 36 + totalPcmBytes, true);
  view.setUint32(40, totalPcmBytes, true);

  let offset = 44;
  for (const buf of buffers) {
    mergedBytes.set(new Uint8Array(buf, 44), offset);
    offset += buf.byteLength - 44;
  }

  const wavBytes = new Uint8Array(merged);
  let binary = "";
  for (let i = 0; i < wavBytes.length; i++) binary += String.fromCharCode(wavBytes[i]);
  return `data:audio/wav;base64,${btoa(binary)}`;
}

/** Estimate audio duration in seconds from segment text (Arabic ~2.2 words/sec) */
export function estimateDuration(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.round(words / 2.2);
}

/** Format seconds as mm:ss */
export function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m > 0 ? `${m}:${s.toString().padStart(2, "0")}` : `${s}ث`;
}
