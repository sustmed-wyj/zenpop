export interface InvitePayload {
  transport: 'local-room' | 'supabase';
  roomCode: string;
  supabaseUrl?: string;
  supabaseAnonKey?: string;
}

const PREFIX = 'ZENPOP:';

function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(b64url: string): string {
  const padded = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/** Encode a ZenPop couple/friend room invite into a shareable compact code. */
export function encodeInviteCode(payload: InvitePayload): string {
  const clean: InvitePayload = {
    transport: payload.transport,
    roomCode: payload.roomCode.trim(),
  };
  if (payload.transport === 'supabase') {
    if (payload.supabaseUrl) clean.supabaseUrl = payload.supabaseUrl.trim();
    if (payload.supabaseAnonKey) clean.supabaseAnonKey = payload.supabaseAnonKey.trim();
  }
  return `${PREFIX}${toBase64Url(JSON.stringify(clean))}`;
}

/**
 * Decode either a `ZENPOP:...` invite code or a full URL containing `?invite=...`.
 * Returns `null` if invalid.
 */
export function decodeInviteCode(input: string): InvitePayload | null {
  try {
    const trimmed = input.trim();
    if (!trimmed) return null;

    let code = trimmed;
    if (trimmed.includes('invite=')) {
      try {
        const u = new URL(trimmed);
        const param = u.searchParams.get('invite');
        if (param) code = decodeURIComponent(param);
      } catch {
        const match = trimmed.match(/[?&]invite=([^&#]+)/);
        if (match) code = decodeURIComponent(match[1]);
      }
    }

    if (!code.startsWith(PREFIX)) return null;
    const raw = fromBase64Url(code.slice(PREFIX.length));
    const parsed = JSON.parse(raw) as Partial<InvitePayload>;

    if (
      (parsed.transport !== 'local-room' && parsed.transport !== 'supabase') ||
      typeof parsed.roomCode !== 'string' ||
      !parsed.roomCode.trim()
    ) {
      return null;
    }

    if (parsed.transport === 'supabase') {
      if (typeof parsed.supabaseUrl !== 'string' || !parsed.supabaseUrl.trim()) return null;
      if (typeof parsed.supabaseAnonKey !== 'string' || !parsed.supabaseAnonKey.trim()) return null;
      return {
        transport: 'supabase',
        roomCode: parsed.roomCode.trim(),
        supabaseUrl: parsed.supabaseUrl.trim(),
        supabaseAnonKey: parsed.supabaseAnonKey.trim(),
      };
    }

    return {
      transport: 'local-room',
      roomCode: parsed.roomCode.trim(),
    };
  } catch {
    return null;
  }
}

/** Build a full shareable URL that auto-joins the room on open. */
export function buildInviteUrl(payload: InvitePayload): string {
  const code = encodeInviteCode(payload);
  const base =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'http://localhost:5173/';
  return `${base}?invite=${encodeURIComponent(code)}`;
}
