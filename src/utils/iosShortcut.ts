import type { SyncConfig, UserState } from '../types';

export interface IosShortcutGuide {
  ready: boolean;
  endpointUrl: string;
  headers: Record<string, string>;
  jsonTemplate: string;
  curlExample: string;
  securityNotice: string;
}

/**
 * Generates HTTP POST parameters for iPhone Shortcuts Automation ("获取 URL 内容").
 * Security note: iOS Shortcuts push directly to Supabase REST and bypass web Ghost Mode;
 * enable only with explicit consent and stop automation when pausing location sharing.
 */
export function buildIosShortcutGuide(
  syncConfig: SyncConfig,
  user: Pick<UserState, 'id' | 'name' | 'emoji' | 'colorFrom' | 'colorTo'>,
): IosShortcutGuide {
  const baseUrl = syncConfig.supabaseUrl.trim().replace(/\/$/, '');
  const anonKey = syncConfig.supabaseAnonKey.trim();
  const roomCode = syncConfig.roomCode.trim();
  const ready = Boolean(baseUrl && anonKey && roomCode);

  const endpointUrl = baseUrl
    ? `${baseUrl}/rest/v1/user_locations?on_conflict=room_code,user_id`
    : 'https://你的项目.supabase.co/rest/v1/user_locations?on_conflict=room_code,user_id';

  const headers: Record<string, string> = {
    apikey: anonKey || '你的_ANON_KEY',
    Authorization: `Bearer ${anonKey || '你的_ANON_KEY'}`,
    'Content-Type': 'application/json',
    Prefer: 'resolution=merge-duplicates',
  };

  const payload = {
    room_code: roomCode || 'love520',
    user_id: user.id || 'iphone_partner',
    display_name: user.name || '宝贝',
    emoji: user.emoji || '🥰',
    color_from: user.colorFrom || '#ec4899',
    color_to: user.colorTo || '#8b5cf6',
    lat: '<当前位置.纬度>',
    lng: '<当前位置.经度>',
    speed_kmh: 0,
    battery: '<电池电量>',
    is_charging: false,
    privacy_mode: 'precise',
    share_status: 'precise',
    source: 'gps',
    place_name: 'iPhone 快捷指令更新',
    place_emoji: '🍎',
    captured_at: '<当前日期 ISO>',
    presence_at: '<当前日期 ISO>',
    updated_at: '<当前日期 ISO>',
  };

  const jsonTemplate = JSON.stringify(payload, null, 2);
  const curlExample = [
    `curl -X POST "${endpointUrl}"`,
    `  -H "apikey: ${headers.apikey}"`,
    `  -H "Authorization: ${headers.Authorization}"`,
    `  -H "Content-Type: application/json"`,
    `  -H "Prefer: resolution=merge-duplicates"`,
    `  -d '${jsonTemplate.replace(/\n/g, ' ')}'`,
  ].join(' \\\n');

  const securityNotice =
    '安全提示：iPhone 快捷指令直接上报后端，不会自动同步网页端的“暂停/模糊/冻结”设置。暂停共享时请在「快捷指令 → 自动化」中关闭对应触发器；若使用 v2 安全 Schema，需使用用户登录后签发的 Access Token。';

  return {
    ready,
    endpointUrl,
    headers,
    jsonTemplate,
    curlExample,
    securityNotice,
  };
}
