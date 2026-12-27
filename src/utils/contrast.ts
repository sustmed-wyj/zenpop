/**
 * Verified WCAG 2.2 AA (>= 4.5:1 against white #ffffff text) battery badge palette.
 * Replaces bright low-contrast badges (#16a34a 3.30:1, #0284c7 4.10:1, #f43f5e 3.67:1).
 */
export const BATTERY_BADGE_COLORS = {
  low: '#be123c', // Rose-700 (~6.47:1 vs white)
  charging: '#15803d', // Green-700 (~5.14:1 vs white)
  normal: '#0369a1', // Sky-700 (~5.93:1 vs white)
  unknown: '#475569', // Slate-600 (~7.58:1 vs white)
} as const;

export function getBatteryBadgeColor(
  battery: number | null,
  isCharging: boolean,
): string {
  if (battery === null) return BATTERY_BADGE_COLORS.unknown;
  if (battery <= 20) return BATTERY_BADGE_COLORS.low;
  if (isCharging) return BATTERY_BADGE_COLORS.charging;
  return BATTERY_BADGE_COLORS.normal;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.trim().replace(/^#/, '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = Number.parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Standard WCAG 2.2 contrast ratio between two hex colors (range 1..21). */
export function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}
