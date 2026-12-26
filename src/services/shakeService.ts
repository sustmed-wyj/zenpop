interface DeviceMotionEventiOS {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

/**
 * Request motion sensor permission on iOS 13+ Safari.
 * On Android / desktop browsers this resolves immediately to true.
 */
export async function requestShakePermission(): Promise<boolean> {
  if (typeof window === 'undefined' || typeof DeviceMotionEvent === 'undefined') {
    return false;
  }
  const maybeIOS = DeviceMotionEvent as unknown as DeviceMotionEventiOS;
  if (typeof maybeIOS.requestPermission === 'function') {
    try {
      const result = await maybeIOS.requestPermission();
      return result === 'granted';
    } catch {
      return false;
    }
  }
  return true;
}

/**
 * Starts listening to `devicemotion` for a physical phone shake gesture.
 * Triggers `onShake` when delta acceleration magnitude spikes > 21 twice within 450ms,
 * followed by a 3000ms cooldown.
 */
export function startShakeDetector(onShake: () => void): () => void {
  if (typeof window === 'undefined' || typeof DeviceMotionEvent === 'undefined') {
    return () => {};
  }

  let lastX = 0;
  let lastY = 0;
  let lastZ = 0;
  let hasBaseline = false;
  let spikeCount = 0;
  let firstSpikeMs = 0;
  let lastTriggerMs = 0;

  const SPIKE_THRESHOLD = 21;
  const SPIKE_WINDOW_MS = 450;
  const COOLDOWN_MS = 3000;

  const handleMotion = (ev: DeviceMotionEvent) => {
    const acc = ev.accelerationIncludingGravity ?? ev.acceleration;
    if (!acc || acc.x === null || acc.y === null || acc.z === null) return;

    const x = acc.x;
    const y = acc.y;
    const z = acc.z;

    if (!hasBaseline) {
      lastX = x;
      lastY = y;
      lastZ = z;
      hasBaseline = true;
      return;
    }

    const dx = x - lastX;
    const dy = y - lastY;
    const dz = z - lastZ;
    lastX = x;
    lastY = y;
    lastZ = z;

    const mag = Math.sqrt(dx * dx + dy * dy + dz * dz);
    const now = Date.now();
    if (now - lastTriggerMs < COOLDOWN_MS) return;

    if (mag > SPIKE_THRESHOLD) {
      if (spikeCount === 0 || now - firstSpikeMs > SPIKE_WINDOW_MS) {
        spikeCount = 1;
        firstSpikeMs = now;
      } else {
        spikeCount += 1;
        if (spikeCount >= 2) {
          spikeCount = 0;
          lastTriggerMs = now;
          onShake();
        }
      }
    }
  };

  window.addEventListener('devicemotion', handleMotion, { passive: true });
  return () => {
    window.removeEventListener('devicemotion', handleMotion);
  };
}
