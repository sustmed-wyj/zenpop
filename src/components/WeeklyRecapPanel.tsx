import React, { useState } from 'react';
import { Download, Sparkles } from 'lucide-react';
import type { DailyInteractionStats } from '../types';
import { formatDistance } from '../utils/coordTransform';

export interface WeeklyRecapData {
  meName: string;
  partnerName: string;
  daysTogether: number | null;
  trackDistanceMeters: number;
  bumpsCount: number;
  hangoutsCount: number;
  messagesCount: number;
  topEmoji: string;
  citiesCount: number;
  sharedCitiesCount: number;
  photosCount: number;
  wishlistVisitedCount: number;
}

export function renderWeeklyPosterDataUrl(data: WeeklyRecapData): string {
  const w = 1080;
  const h = 1440;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Neon gradient background
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#0f172a');
  bg.addColorStop(0.45, '#312e81');
  bg.addColorStop(1, '#831843');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Decorative glow blobs
  const blob1 = ctx.createRadialGradient(220, 260, 40, 220, 260, 420);
  blob1.addColorStop(0, 'rgba(236, 72, 153, 0.45)');
  blob1.addColorStop(1, 'rgba(236, 72, 153, 0)');
  ctx.fillStyle = blob1;
  ctx.fillRect(0, 0, w, h);

  const blob2 = ctx.createRadialGradient(880, 1140, 60, 880, 1140, 460);
  blob2.addColorStop(0, 'rgba(99, 102, 241, 0.45)');
  blob2.addColorStop(1, 'rgba(99, 102, 241, 0)');
  ctx.fillStyle = blob2;
  ctx.fillRect(0, 0, w, h);

  // Title header
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = 'bold 34px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText('ZENPOP · 每周足迹纪念海报', w / 2, 130);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(`${data.meName}  💕  ${data.partnerName}`, w / 2, 235);

  if (data.daysTogether !== null) {
    ctx.fillStyle = '#fbcfe8';
    ctx.font = 'bold 42px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(`我们已经在一起 第 ${data.daysTogether} 天`, w / 2, 315);
  }

  // Metric card helper
  const drawCard = (x: number, y: number, cw: number, ch: number, label: string, val: string, accent: string) => {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.56)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 3;
    const r = 36;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + cw - r, y);
    ctx.quadraticCurveTo(x + cw, y, x + cw, y + r);
    ctx.lineTo(x + cw, y + ch - r);
    ctx.quadraticCurveTo(x + cw, y + ch, x + cw - r, y + ch);
    ctx.lineTo(x + r, y + ch);
    ctx.quadraticCurveTo(x, y + ch, x, y + ch - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
    ctx.font = 'bold 30px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(label, x + 40, y + 66);

    ctx.fillStyle = accent;
    ctx.font = 'bold 68px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(val, x + 40, y + 152);
  };

  const margin = 80;
  const gap = 36;
  const cw = (w - margin * 2 - gap) / 2;
  const ch = 210;
  const startY = 400;

  drawCard(margin, startY, cw, ch, '今日记录里程', formatDistance(data.trackDistanceMeters), '#7dd3fc');
  drawCard(margin + cw + gap, startY, cw, ch, '碰一碰回忆', `${data.bumpsCount} 次`, '#fcd34d');
  drawCard(margin, startY + ch + gap, cw, ch, '微聊互动', `${data.messagesCount} 条`, '#f9a8d4');
  drawCard(margin + cw + gap, startY + ch + gap, cw, ch, '最常互发表情', data.topEmoji || '❤️', '#ffffff');
  drawCard(margin, startY + (ch + gap) * 2, cw, ch, '已点亮城市', `${data.citiesCount} 城`, '#a5b4fc');
  drawCard(margin + cw + gap, startY + (ch + gap) * 2, cw, ch, '共同去过城市', `${data.sharedCitiesCount} 城`, '#fda4af');

  // Bottom summary bar
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = 'bold 32px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(
    `同框见面 ${data.hangoutsCount} 次  ·  地图照片 ${data.photosCount} 张  ·  打卡心愿 ${data.wishlistVisitedCount} 处`,
    w / 2,
    1215,
  );

  const dateStr = new Date().toLocaleDateString('zh-CN');
  ctx.fillStyle = 'rgba(255,255,255,0.52)';
  ctx.font = '28px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(`生成于 ${dateStr} · 与你同行，点亮每一座城市`, w / 2, 1320);

  return canvas.toDataURL('image/png');
}

interface WeeklyRecapPanelProps {
  meName: string;
  partnerName: string;
  daysTogether: number | null;
  trackDistanceMeters: number;
  bumpsCount: number;
  hangoutsCount: number;
  dailyStats: DailyInteractionStats;
  citiesCount: number;
  sharedCitiesCount: number;
  photosCount: number;
  wishlistVisitedCount: number;
  onToast: (msg: string) => void;
}

export const WeeklyRecapPanel: React.FC<WeeklyRecapPanelProps> = ({
  meName,
  partnerName,
  daysTogether,
  trackDistanceMeters,
  bumpsCount,
  hangoutsCount,
  dailyStats,
  citiesCount,
  sharedCitiesCount,
  photosCount,
  wishlistVisitedCount,
  onToast,
}) => {
  const [posterUrl, setPosterUrl] = useState<string | null>(null);

  const topEmojiEntry = Object.entries(dailyStats.emojiCounts).sort((a, b) => b[1] - a[1])[0];
  const topEmoji = topEmojiEntry ? topEmojiEntry[0] : '❤️';
  const messagesCount = dailyStats.sentMessages + dailyStats.receivedMessages;

  const data: WeeklyRecapData = {
    meName: meName || '我',
    partnerName: partnerName || 'TA',
    daysTogether,
    trackDistanceMeters,
    bumpsCount,
    hangoutsCount,
    messagesCount,
    topEmoji,
    citiesCount,
    sharedCitiesCount,
    photosCount,
    wishlistVisitedCount,
  };

  const handleExport = () => {
    const url = renderWeeklyPosterDataUrl(data);
    if (!url) {
      onToast('生成海报失败，请稍后重试');
      return;
    }
    setPosterUrl(url);
    try {
      const a = document.createElement('a');
      a.href = url;
      a.download = `ZenPop-周报海报-${new Date().toISOString().slice(0, 10)}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      onToast('高清周报海报已生成并开始下载 🖼️');
    } catch {
      onToast('已生成海报，请长按下方图片保存 🖼️');
    }
  };

  return (
    <div className="mt-4 space-y-3">
      <div className="overflow-hidden rounded-3xl border border-pink-400/35 bg-gradient-to-br from-slate-900 via-indigo-950/90 to-rose-950/85 p-4 text-white shadow-xl">
        <div className="flex items-center justify-between text-[11px] font-bold text-pink-200">
          <span className="inline-flex items-center gap-1">
            <Sparkles className="h-3.5 w-3.5" />
            <span>本周足迹纪念卡</span>
          </span>
          {daysTogether !== null && <span>💕 第 {daysTogether} 天</span>}
        </div>

        <div className="mt-2 text-center text-base font-black">
          {data.meName} 💕 {data.partnerName}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-white/8 p-2.5">
            <div className="text-[10px] text-slate-300">记录里程</div>
            <div className="text-lg font-black text-sky-300">
              {formatDistance(trackDistanceMeters)}
            </div>
          </div>
          <div className="rounded-2xl bg-white/8 p-2.5">
            <div className="text-[10px] text-slate-300">碰一碰次数</div>
            <div className="text-lg font-black text-amber-300">{bumpsCount} 次</div>
          </div>
          <div className="rounded-2xl bg-white/8 p-2.5">
            <div className="text-[10px] text-slate-300">微聊互动</div>
            <div className="text-lg font-black text-pink-300">{messagesCount} 条</div>
          </div>
          <div className="rounded-2xl bg-white/8 p-2.5">
            <div className="text-[10px] text-slate-300">最常互发表情</div>
            <div className="text-lg font-black">{topEmoji}</div>
          </div>
          <div className="rounded-2xl bg-white/8 p-2.5">
            <div className="text-[10px] text-slate-300">点亮城市 / 共同</div>
            <div className="text-sm font-black text-indigo-200">
              {citiesCount} / {sharedCitiesCount} 城
            </div>
          </div>
          <div className="rounded-2xl bg-white/8 p-2.5">
            <div className="text-[10px] text-slate-300">同框 / 心愿打卡</div>
            <div className="text-sm font-black text-emerald-200">
              {hangoutsCount} / {wishlistVisitedCount}
            </div>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={handleExport}
        className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-pink-500 via-purple-500 to-indigo-500 py-3 text-xs font-black text-white shadow-lg active:scale-[0.98]"
      >
        <Download className="h-4 w-4" />
        <span>保存高清周报海报 🖼️</span>
      </button>

      {posterUrl && (
        <div className="rounded-2xl border border-white/15 bg-slate-950/60 p-2 text-center">
          <img
            src={posterUrl}
            alt="ZenPop 周报海报"
            className="mx-auto max-h-64 rounded-xl object-contain"
          />
          <p className="mt-1.5 text-[10px] text-slate-400">
            iPhone / 手机端也可直接长按图片保存到相册
          </p>
        </div>
      )}
    </div>
  );
};
