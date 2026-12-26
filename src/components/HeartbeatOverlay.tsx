import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

interface HeartbeatOverlayProps {
  open: boolean;
  partnerName: string | null;
  onSendPulse: () => void;
  onClose: () => void;
}

export const HeartbeatOverlay: React.FC<HeartbeatOverlayProps> = ({
  open,
  partnerName,
  onSendPulse,
  onClose,
}) => {
  const [pulseCount, setPulseCount] = useState(0);
  const [ripples, setRipples] = useState<number[]>([]);
  const [holding, setHolding] = useState(false);
  const holdTimerRef = useRef<number | null>(null);
  const rippleIdRef = useRef(1);

  const stopHold = () => {
    setHolding(false);
    if (holdTimerRef.current !== null) {
      window.clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  useEffect(() => {
    if (!open) {
      stopHold();
      setPulseCount(0);
      setRipples([]);
    }
    return stopHold;
  }, [open]);

  if (!open) return null;

  const fire = () => {
    onSendPulse();
    setPulseCount((c) => c + 1);
    const id = rippleIdRef.current++;
    setRipples((prev) => [...prev.slice(-5), id]);
    window.setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r !== id));
    }, 1050);
  };

  const handlePointerDown = () => {
    fire();
    stopHold();
    setHolding(true);
    holdTimerRef.current = window.setInterval(fire, 550);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-md">
      <div className="zen-pop-in glass-card relative flex w-full max-w-xs flex-col items-center rounded-3xl border border-pink-400/35 px-6 py-7 text-center text-white">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3.5 top-3.5 flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-slate-300 hover:bg-white/20"
          aria-label="关闭同频心跳"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="text-sm font-black text-pink-100">💓 实时同频心跳</div>
        <div className="mt-1 text-[11px] text-slate-300">
          {partnerName ? `按住或轻点，传给「${partnerName}」` : '按住或轻点，感受同频跳动'}
        </div>

        <div className="relative my-8 flex h-36 w-36 items-center justify-center">
          {ripples.map((id) => (
            <span
              key={id}
              className="zen-heart-ripple pointer-events-none absolute inset-0 rounded-full border-2 border-pink-400"
            />
          ))}
          <button
            type="button"
            onPointerDown={handlePointerDown}
            onPointerUp={stopHold}
            onPointerLeave={stopHold}
            onPointerCancel={stopHold}
            className={`relative z-10 flex h-28 w-28 select-none items-center justify-center rounded-full bg-gradient-to-br from-rose-500 via-pink-500 to-fuchsia-500 text-5xl shadow-[0_0_45px_rgba(244,63,94,0.65)] transition-transform ${
              holding ? 'scale-95' : 'hover:scale-105'
            }`}
            aria-label="发送心跳"
          >
            💓
          </button>
        </div>

        <div className="rounded-full border border-pink-300/30 bg-pink-500/20 px-3.5 py-1 text-xs font-extrabold text-pink-100">
          已传递 {pulseCount} 次心跳
        </div>
        <p className="mt-2.5 text-[10px] text-slate-400">
          长按每 0.55 秒持续传递 · 对方手机将同步震动与泛起波纹
        </p>
      </div>
    </div>
  );
};

interface IncomingHeartbeatPulseProps {
  incoming: { fromName: string; seq: number } | null;
}

export const IncomingHeartbeatPulse: React.FC<IncomingHeartbeatPulseProps> = ({
  incoming,
}) => {
  if (!incoming) return null;

  return (
    <div
      key={incoming.seq}
      className="pointer-events-none fixed inset-0 z-40 flex flex-col items-center justify-center"
    >
      <div className="relative flex h-44 w-44 items-center justify-center">
        <span className="zen-heart-ripple absolute inset-0 rounded-full border-[3px] border-rose-400/90" />
        <span
          className="zen-heart-ripple absolute inset-0 rounded-full border-2 border-pink-300/80"
          style={{ animationDelay: '0.22s' }}
        />
        <span className="text-6xl drop-shadow-[0_0_24px_rgba(244,63,94,0.9)]">💓</span>
      </div>
      <div className="zen-pop-in glass-pill mt-2 rounded-full border-pink-400/60 bg-pink-500/35 px-4 py-1.5 text-xs font-black text-white shadow-xl">
        💓 {incoming.fromName} 传来了心跳
      </div>
    </div>
  );
};
