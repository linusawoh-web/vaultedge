let sharedAudioCtx: AudioContext | null = null;
let sharedCompressor: DynamicsCompressorNode | null = null;
let audioUnlocked = false;

function getAudioContext(): { ctx: AudioContext; out: AudioNode } | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    try {
      sharedAudioCtx = new Ctx();
      // Compressor keeps the alarm maximally LOUD without harsh digital clipping
      sharedCompressor = sharedAudioCtx.createDynamicsCompressor();
      sharedCompressor.threshold.setValueAtTime(-12, sharedAudioCtx.currentTime);
      sharedCompressor.knee.setValueAtTime(6, sharedAudioCtx.currentTime);
      sharedCompressor.ratio.setValueAtTime(10, sharedAudioCtx.currentTime);
      sharedCompressor.attack.setValueAtTime(0.002, sharedAudioCtx.currentTime);
      sharedCompressor.release.setValueAtTime(0.12, sharedAudioCtx.currentTime);
      sharedCompressor.connect(sharedAudioCtx.destination);
    } catch {
      return null;
    }
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => undefined);
  }
  if (sharedAudioCtx.state === 'running') {
    audioUnlocked = true;
  }
  return {
    ctx: sharedAudioCtx,
    out: sharedCompressor || sharedAudioCtx.destination,
  };
}

/**
 * Unlocks Web Audio immediately on the first user gesture so loud incoming alarms always fire.
 */
export function unlockSupportAudio(): boolean {
  const bundle = getAudioContext();
  if (!bundle) return false;
  try {
    if (bundle.ctx.state === 'suspended') {
      void bundle.ctx.resume().then(() => {
        audioUnlocked = true;
      }).catch(() => undefined);
    }
    // Play a tiny inaudible tick to prime mobile Safari / Chrome audio hardware
    const buffer = bundle.ctx.createBuffer(1, 1, 22050);
    const src = bundle.ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(bundle.ctx.destination);
    src.start(0);
    audioUnlocked = bundle.ctx.state === 'running';
  } catch {
    // ignore
  }
  return audioUnlocked;
}

export function isSupportAudioUnlocked(): boolean {
  return audioUnlocked || sharedAudioCtx?.state === 'running';
}

function scheduleTone(
  ctx: AudioContext,
  out: AudioNode,
  type: OscillatorType,
  freq: number,
  startOffset: number,
  duration: number,
  volume: number,
  endFreq?: number
): void {
  const t0 = ctx.currentTime + startOffset;
  const t1 = t0 + duration;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (endFreq && endFreq !== freq) {
    osc.frequency.linearRampToValueAtTime(endFreq, t1);
  }
  gain.gain.setValueAtTime(0.001, t0);
  gain.gain.linearRampToValueAtTime(volume, t0 + 0.015);
  gain.gain.setValueAtTime(volume, Math.max(t0 + 0.02, t1 - 0.04));
  gain.gain.exponentialRampToValueAtTime(0.001, t1);
  osc.connect(gain);
  gain.connect(out);
  osc.start(t0);
  osc.stop(t1 + 0.01);
}

/**
 * Plays loud, impossible-to-ignore notification alarms for the admin,
 * and a clear soft chime for visitors.
 */
export function playSupportChime(
  variant: 'admin' | 'admin-open' | 'admin-message' | 'visitor' = 'admin'
): void {
  try {
    const bundle = getAudioContext();
    if (!bundle) return;
    const { ctx, out } = bundle;

    if (variant === 'visitor') {
      // Clear friendly chime when support replies to a visitor
      scheduleTone(ctx, out, 'triangle', 587.33, 0.0, 0.16, 0.35);
      scheduleTone(ctx, out, 'triangle', 880.0, 0.13, 0.24, 0.35);
    } else if (variant === 'admin-open') {
      // LOUD urgent triple-burst doorbell/siren when a visitor clicks Live Support
      for (let burst = 0; burst < 3; burst++) {
        const base = burst * 0.56;
        // Piercing dual-harmonic ringtone chord (square + sawtooth for max loudness)
        scheduleTone(ctx, out, 'sawtooth', 880, base, 0.2, 0.52, 1174.66);
        scheduleTone(ctx, out, 'square', 1318.5, base, 0.2, 0.34, 1567.98);
        scheduleTone(ctx, out, 'sawtooth', 1174.66, base + 0.21, 0.24, 0.54, 880);
        scheduleTone(ctx, out, 'square', 1760, base + 0.21, 0.24, 0.32, 1318.5);
      }
    } else {
      // LOUD urgent insistent alert when a visitor sends a message
      const pattern = [
        { f1: 1046.5, f2: 1567.98, t: 0.0, d: 0.16 },
        { f1: 1396.91, f2: 1760.0, t: 0.18, d: 0.18 },
        { f1: 1046.5, f2: 1567.98, t: 0.42, d: 0.16 },
        { f1: 1567.98, f2: 2093.0, t: 0.60, d: 0.28 },
        { f1: 1046.5, f2: 1567.98, t: 0.96, d: 0.16 },
        { f1: 1567.98, f2: 2093.0, t: 1.14, d: 0.32 },
      ];
      for (const note of pattern) {
        scheduleTone(ctx, out, 'sawtooth', note.f1, note.t, note.d, 0.55);
        scheduleTone(ctx, out, 'square', note.f2, note.t, note.d, 0.38);
      }
    }
  } catch {
    // Ignore autoplay restrictions gracefully
  }

  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      if (variant === 'visitor') {
        navigator.vibrate([100]);
      } else if (variant === 'admin-open') {
        navigator.vibrate([320, 100, 320, 100, 420]);
      } else {
        navigator.vibrate([260, 90, 260, 90, 360]);
      }
    }
  } catch {
    // Ignore unsupported vibration API
  }
}

export function getBrowserNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

export async function requestBrowserNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function showSupportBrowserNotification(
  title: string,
  body: string,
  onClick?: () => void
): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    const n = new Notification(title, {
      body,
      tag: 'webthreeledgerbackup-live-support',
      renotify: true,
      requireInteraction: true,
    } as NotificationOptions);
    n.onclick = () => {
      try {
        window.focus();
      } catch {
        // ignore
      }
      onClick?.();
      n.close();
    };
  } catch {
    // Some mobile browsers require ServiceWorkerRegistration; ignore safely
  }
}
