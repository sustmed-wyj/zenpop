export const APP_VERSION =
  typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.8.0';
export const BUILD_COMMIT =
  typeof __BUILD_COMMIT__ !== 'undefined' ? __BUILD_COMMIT__ : 'dev';
export const BUILD_TIME =
  typeof __BUILD_TIME__ !== 'undefined' ? __BUILD_TIME__ : '';
export const DEFAULT_APK_URL =
  'https://github.com/sustmed-wyj/zenpop/releases/latest/download/ZenPop.apk';
const VERSION_MANIFEST_URL = 'https://sustmed-wyj.github.io/zenpop/version.json';

export interface AppUpdateInfo {
  checked: boolean;
  currentVersion: string;
  latestVersion: string;
  hasUpdate: boolean;
  apkUrl: string;
  notes: string;
  buildDate: string;
}

export function compareVersions(a: string, b: string): number {
  const pa = a.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i++) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

export async function checkForAppUpdate(): Promise<AppUpdateInfo> {
  try {
    const res = await fetch(`${VERSION_MANIFEST_URL}?t=${Date.now()}`, {
      cache: 'no-store',
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const json = (await res.json()) as Partial<{
      version: string;
      buildDate: string;
      apkUrl: string;
      notes: string;
    }>;
    const latestVersion = typeof json.version === 'string' && json.version.trim()
      ? json.version.trim()
      : APP_VERSION;
    return {
      checked: true,
      currentVersion: APP_VERSION,
      latestVersion,
      hasUpdate: compareVersions(latestVersion, APP_VERSION) > 0,
      apkUrl: typeof json.apkUrl === 'string' && json.apkUrl.trim()
        ? json.apkUrl.trim()
        : DEFAULT_APK_URL,
      notes: typeof json.notes === 'string' ? json.notes : '',
      buildDate: typeof json.buildDate === 'string' ? json.buildDate : '',
    };
  } catch {
    return {
      checked: false,
      currentVersion: APP_VERSION,
      latestVersion: APP_VERSION,
      hasUpdate: false,
      apkUrl: DEFAULT_APK_URL,
      notes: '暂时无法连接更新源，请稍后重试或点下方直链查看',
      buildDate: '',
    };
  }
}
