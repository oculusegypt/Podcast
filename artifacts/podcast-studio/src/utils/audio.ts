/**
 * Convert raw PCM base64 (24 kHz, 16-bit, mono) from Gemini TTS to a WAV data-URL.
 */
export function pcmToWav(base64Pcm: string, sampleRate = 24000, numChannels = 1, bitsPerSample = 16): string {
  const pcmBytes = Uint8Array.from(atob(base64Pcm), (c) => c.charCodeAt(0));
  const dataLength = pcmBytes.length;
  const buffer = new ArrayBuffer(44 + dataLength);
  const view = new DataView(buffer);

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
  new Uint8Array(buffer).set(pcmBytes, 44);

  const blob = new Blob([buffer], { type: "audio/wav" });
  return URL.createObjectURL(blob);
}

/**
 * Merge multiple WAV data-URLs (24 kHz, 16-bit, mono) into a single WAV data-URL.
 */
export async function mergeWavs(wavUrls: string[]): Promise<string> {
  const buffers: ArrayBuffer[] = await Promise.all(
    wavUrls.map(async (url) => {
      const resp = await fetch(url);
      return resp.arrayBuffer();
    })
  );

  let totalPcmBytes = 0;
  for (const buf of buffers) totalPcmBytes += buf.byteLength - 44;

  const merged = new ArrayBuffer(44 + totalPcmBytes);
  const view = new DataView(merged);
  const mergedBytes = new Uint8Array(merged);

  // Copy WAV header from first file
  mergedBytes.set(new Uint8Array(buffers[0], 0, 44), 0);

  // Update sizes
  view.setUint32(4, 36 + totalPcmBytes, true);
  view.setUint32(40, totalPcmBytes, true);

  // Copy PCM data
  let offset = 44;
  for (const buf of buffers) {
    mergedBytes.set(new Uint8Array(buf, 44), offset);
    offset += buf.byteLength - 44;
  }

  const blob = new Blob([merged], { type: "audio/wav" });
  return URL.createObjectURL(blob);
}
