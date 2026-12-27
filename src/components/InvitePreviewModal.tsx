import React, { useEffect } from 'react';
import { AlertTriangle, ShieldCheck, X } from 'lucide-react';
import type { InvitePayload } from '../utils/invite';

interface InvitePreviewModalProps {
  invite: InvitePayload | null;
  trustedSupabaseHost?: string;
  onAccept: (invite: InvitePayload) => void;
  onDecline: () => void;
}

function getHostname(url?: string): string {
  if (!url) return '';
  try {
    return new URL(url.trim()).hostname;
  } catch {
    return url.trim();
  }
}

export const InvitePreviewModal: React.FC<InvitePreviewModalProps> = ({
  invite,
  trustedSupabaseHost,
  onAccept,
  onDecline,
}) => {
  useEffect(() => {
    if (!invite) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDecline();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [invite, onDecline]);

  if (!invite) return null;

  const isSupabase = invite.transport === 'supabase';
  const targetHost = isSupabase ? getHostname(invite.supabaseUrl) : '';
  const hasTrustedHost = Boolean(trustedSupabaseHost && trustedSupabaseHost.trim());
  const isUntrustedHost =
    isSupabase &&
    hasTrustedHost &&
    targetHost.toLowerCase() !== trustedSupabaseHost!.trim().toLowerCase();

  return (
    <div className="fixed inset-0 z-[85] flex items-end justify-center bg-slate-950/75 p-3 backdrop-blur-md sm:items-center">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="确认加入房间"
        className="zen-pop-in glass-card w-full max-w-sm rounded-3xl p-5 text-white"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-pink-500/20 text-pink-300">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-black">确认加入房间？</h2>
              <p className="text-[11px] text-slate-400">加入前请核对房间与数据去向</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onDecline}
            aria-label="取消加入"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-slate-300 hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-2 rounded-2xl border border-white/10 bg-white/5 p-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-400">房间暗号</span>
            <span className="font-black text-white">{invite.roomCode}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-400">连接方式</span>
            <span className="font-semibold text-indigo-200">
              {isSupabase ? 'Supabase 云端房间' : '本机双窗口测试'}
            </span>
          </div>
          {isSupabase && targetHost && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">数据服务器</span>
              <span className="max-w-[190px] truncate font-mono text-[11px] text-slate-200">
                {targetHost}
              </span>
            </div>
          )}
        </div>

        {isUntrustedHost && (
          <div className="mt-3 flex items-start gap-2 rounded-2xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-[11px] text-amber-100">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <span>
              注意：该邀请指向与你当前配置不同的自定义服务器，请确认发送方是否可信。
            </span>
          </div>
        )}

        <div className="mt-3 space-y-1.5 rounded-2xl bg-emerald-500/10 px-3 py-2.5 text-[11px] leading-relaxed text-emerald-100">
          <div>• 加入后<strong>默认暂停位置共享</strong>，你可随时在「幽灵模式」中一键开启。</div>
          <div>• 不会自动上传你之前在其他房间或本地演示中的记录。</div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onDecline}
            className="rounded-2xl border border-white/15 bg-white/10 py-2.5 text-xs font-bold text-slate-200 hover:bg-white/20"
          >
            拒绝 / 取消
          </button>
          <button
            type="button"
            onClick={() => onAccept(invite)}
            className="rounded-2xl bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 py-2.5 text-xs font-black text-white shadow-lg hover:brightness-110 active:scale-95"
          >
            确认加入房间
          </button>
        </div>
      </div>
    </div>
  );
};
