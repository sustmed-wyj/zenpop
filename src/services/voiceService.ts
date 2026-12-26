export const MAX_VOICE_SECONDS = 15;

export interface VoiceRecordingResult {
  audioUrl: string;
  durationSec: number;
}

export interface ActiveVoiceRecorder {
  stop: () => Promise<VoiceRecordingResult | null>;
  cancel: () => void;
}

export function isVoiceRecordingSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined'
  );
}

function pickAudioMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return undefined;
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  return candidates.find((t) => MediaRecorder.isTypeSupported(t));
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('语音读取失败'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Starts recording a lightweight voice note (capped at 15s).
 * Returns controls to stop & encode as a base64 `data:audio/...` URL, or cancel cleanly.
 */
export async function startVoiceRecorder(
  onAutoStop?: (res: VoiceRecordingResult) => void,
): Promise<ActiveVoiceRecorder> {
  if (!isVoiceRecordingSupported()) {
    throw new Error('当前环境不支持麦克风录音');
  }

  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const mimeType = pickAudioMimeType();
  const recorder = mimeType
    ? new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 24_000 })
    : new MediaRecorder(stream);

  const chunks: BlobPart[] = [];
  const startedAtMs = Date.now();
  let stopped = false;
  let cancelled = false;
  let autoTimer: number | null = null;

  const stopTracks = () => {
    stream.getTracks().forEach((t) => t.stop());
  };

  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const finishPromise = new Promise<VoiceRecordingResult | null>((resolve) => {
    recorder.onstop = async () => {
      if (autoTimer !== null) {
        window.clearTimeout(autoTimer);
        autoTimer = null;
      }
      stopTracks();
      if (cancelled || chunks.length === 0) {
        resolve(null);
        return;
      }
      try {
        const finalMime = recorder.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(chunks, { type: finalMime });
        const audioUrl = await blobToDataUrl(blob);
        const durationSec = Math.max(
          1,
          Math.min(MAX_VOICE_SECONDS, Math.round((Date.now() - startedAtMs) / 1000)),
        );
        resolve({ audioUrl, durationSec });
      } catch {
        resolve(null);
      }
    };
  });

  recorder.start();

  autoTimer = window.setTimeout(() => {
    if (stopped || cancelled) return;
    stopped = true;
    try {
      recorder.stop();
    } catch {
      stopTracks();
    }
    finishPromise.then((res) => {
      if (res && onAutoStop) onAutoStop(res);
    });
  }, MAX_VOICE_SECONDS * 1000);

  return {
    stop: async () => {
      if (cancelled) return null;
      if (!stopped) {
        stopped = true;
        try {
          recorder.stop();
        } catch {
          stopTracks();
          return null;
        }
      }
      return finishPromise;
    },
    cancel: () => {
      cancelled = true;
      stopped = true;
      if (autoTimer !== null) {
        window.clearTimeout(autoTimer);
        autoTimer = null;
      }
      try {
        if (recorder.state !== 'inactive') recorder.stop();
      } catch {
        // Ignore
      }
      stopTracks();
    },
  };
}
