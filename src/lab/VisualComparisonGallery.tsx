import React, { useState } from 'react';
import { ArrowLeft, Building2, Layers, Palette, Sparkles } from 'lucide-react';
import { TRAIL_V3_ASSETS, TRAIL_V3_THEMES } from '../trailsV3/types';
import { ARCH_STYLE_META } from '../landmarks3d/types';

interface VisualComparisonGalleryProps {
  onOpenTrailLab: () => void;
  onOpenLandmarkLab: () => void;
  onExit: () => void;
}

type GalleryTab = 'overview' | 'trails' | 'landmarks' | 'tokens';

export const VisualComparisonGallery: React.FC<VisualComparisonGalleryProps> = ({
  onOpenTrailLab,
  onOpenLandmarkLab,
  onExit,
}) => {
  const [tab, setTab] = useState<GalleryTab>('overview');
  const [previewDark, setPreviewDark] = useState(false);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#0e1117] text-[#f4f1ea]">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#12161f]/95 px-4 py-3 backdrop-blur-md">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onExit}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-[#f4f1ea] hover:bg-white/12"
            aria-label="返回地图"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="text-sm font-bold tracking-wide">Atelier Atlas · 全局视觉对比画廊</h1>
            <p className="text-[10px] text-[#9aa5b6]">
              Overnight Autonomous Engineering · 审美体系、方案演进与实时实验室总览
            </p>
          </div>
        </div>

        <div className="flex gap-1 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'overview', label: '地图与 UI 升级', icon: Layers },
              { id: 'trails', label: '拖尾 V2 → V3', icon: Sparkles },
              { id: 'landmarks', label: '3D 地标微缩', icon: Building2 },
              { id: 'tokens', label: '设计规范 Tokens', icon: Palette },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition ${
                tab === id
                  ? 'border-[#e3cfa6]/70 bg-[#e3cfa6]/18 text-[#f7f4ee]'
                  : 'border-white/10 bg-white/5 text-[#cbd5e1] hover:bg-white/10'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </header>

      <main className="flex-1 overflow-y-auto p-4 md:p-6">
        <div className="mx-auto max-w-5xl space-y-5">
          {tab === 'overview' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold">全局视觉层级重构：从模板拼接到 Atelier Atlas</h2>
                  <p className="text-xs text-[#9aa5b6]">
                    统一地图底图、自适应玻璃表面、底栏交互密度与成就反馈，消除霓虹渐变与视觉竞争。
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewDark((d) => !d)}
                  className="rounded-full border border-white/15 bg-white/8 px-3 py-1.5 text-[11px] font-semibold hover:bg-white/15"
                >
                  切换预览：{previewDark ? '曜黑暗图' : '瓷白亮图'}
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {/* Before Card */}
                <div className="rounded-2xl border border-rose-400/25 bg-[#151923] p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="rounded-full bg-rose-500/20 px-2.5 py-0.5 text-[10px] font-bold text-rose-200">
                      BEFORE · 旧版基线
                    </span>
                    <span className="text-[10px] text-[#9aa5b6]">风格割裂 / 噪声过高</span>
                  </div>
                  <div className="space-y-3 rounded-xl bg-[#f7f4dc] p-4 text-slate-900">
                    <div className="inline-flex items-center gap-2 rounded-full bg-slate-900/80 px-3 py-1.5 text-xs font-bold text-white shadow-lg">
                      <span>😎</span><span>我</span><span className="rounded-full bg-white/15 px-1.5 text-[10px]">深圳</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <span className="rounded-full border border-pink-400/60 bg-pink-500/40 px-2.5 py-1 text-[10px] font-bold text-white">po图</span>
                      <span className="rounded-full border border-amber-400/60 bg-amber-500/40 px-2.5 py-1 text-[10px] font-bold text-white">心愿</span>
                      <span className="rounded-full bg-gradient-to-r from-pink-500 to-amber-500 px-2.5 py-1 text-[10px] font-bold text-white">碰一碰</span>
                    </div>
                    <div className="rounded-xl bg-gradient-to-r from-amber-500 via-rose-500 to-fuchsia-600 px-3 py-2 text-[11px] font-black text-white">
                      🏆 发现隐藏彩蛋！（高饱和弹窗）
                    </div>
                  </div>
                  <ul className="mt-3 space-y-1 text-[11px] text-[#aeb7c4]">
                    <li>· 亮黄高饱和底图压制人物头像与地标</li>
                    <li>· 浅色地图上漂浮厚重深灰胶囊，违和感强</li>
                    <li>· 底栏 8 枚彩虹边框各自抢焦，手机端右缘无渐隐提示</li>
                  </ul>
                </div>

                {/* After Card */}
                <div className="rounded-2xl border border-[#e3cfa6]/45 bg-[#151923] p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="rounded-full bg-[#e3cfa6]/20 px-2.5 py-0.5 text-[10px] font-bold text-[#e3cfa6]">
                      AFTER · Atelier Atlas
                    </span>
                    <span className="text-[10px] text-[#9aa5b6]">自适应克制高级感</span>
                  </div>
                  <div className={`space-y-3 rounded-xl p-4 transition ${previewDark ? 'zen-theme-dark bg-[#111927]' : 'zen-theme-light bg-[#eceff3]'}`}>
                    <div className="aa-hud-pill inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold">
                      <span>😎</span><span>我</span><span className="aa-hud-chip-subtle rounded-full px-1.5 text-[10px]">深圳</span>
                    </div>
                    <div className="aa-hud-pill inline-flex items-center gap-1 rounded-full p-1 text-[10px] font-semibold">
                      <span className="rounded-full px-2 py-0.5">回到我</span>
                      <span className="rounded-full px-2 py-0.5">po图</span>
                      <span className="rounded-full px-2 py-0.5">心愿</span>
                      <span className="aa-hud-active rounded-full px-2 py-0.5">气泡</span>
                    </div>
                    <div className="rounded-xl border border-[#e3cfa6]/45 bg-[#141821]/92 px-3 py-2 text-[11px] font-bold text-[#f4f1ea]">
                      <span className="text-[#e3cfa6]">发现隐藏彩蛋</span> · 香槟金箔低调提示卡
                    </div>
                  </div>
                  <ul className="mt-3 space-y-1 text-[11px] text-[#aeb7c4]">
                    <li>· 地图降低饱和度退居背景层，暗夜绿地告别荧光绿</li>
                    <li>· 浅图自动切温润瓷白玻璃，暗图切曜黑熏玻璃</li>
                    <li>· 底栏收束为统一药丸轨 + 移动端左右边缘渐隐提示</li>
                  </ul>
                </div>
              </div>
            </>
          )}

          {tab === 'trails' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold">人物移动拖尾：V2 薄膜干涉 → V3.0 Living Motion</h2>
                  <p className="text-xs text-[#9aa5b6]">
                    彻底消除灰暗塑料薄膜感，直接绑定头像环主题色；支持在设置中一键回滚对比 V2。
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenTrailLab}
                  className="rounded-full border border-[#e3cfa6]/60 bg-[#e3cfa6]/20 px-3.5 py-1.5 text-xs font-bold text-[#f7f4ee] hover:bg-[#e3cfa6]/30"
                >
                  进入 12 场景实时实验室 →
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {[
                  { meta: TRAIL_V3_ASSETS[0], score: '8.88', perf: '0.10–0.20 ms' },
                  { meta: TRAIL_V3_ASSETS[1], score: '8.96', perf: '0.10–0.30 ms' },
                  { meta: TRAIL_V3_ASSETS[2], score: '8.79', perf: '0.10–0.20 ms' },
                  { meta: TRAIL_V3_ASSETS[3], score: '9.28 ★', perf: '0.10–0.40 ms' },
                ].map(({ meta, score, perf }) => (
                  <div
                    key={meta.id}
                    className={`rounded-2xl border p-4 ${
                      meta.id === 'living-motion'
                        ? 'border-[#e3cfa6]/60 bg-[#181d29]'
                        : 'border-white/10 bg-[#141822]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold">{meta.code}. {meta.name}</span>
                      <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold tabular-nums text-[#e3cfa6]">
                        {score} / 10
                      </span>
                    </div>
                    <div className="mt-0.5 text-[10px] text-[#9aa5b6]">{meta.referenceNote} · {meta.enName}</div>
                    <p className="mt-2 text-xs text-[#cbd5e1]">{meta.shortDesc}</p>
                    <div className="mt-3 text-[10px] font-mono text-emerald-300">实测帧耗：{perf} · 60 FPS</div>
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === 'landmarks' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold">3D 地标建筑：深圳平安金融中心（599.1 m）</h2>
                  <p className="text-xs text-[#9aa5b6]">
                    50% 建筑微缩 · 30% 北欧极简 · 20% 印象光影；新增南广场双层入口雨棚、水景台与拉丝钢倒角高光。
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenLandmarkLab}
                  className="rounded-full border border-[#e3cfa6]/60 bg-[#e3cfa6]/20 px-3.5 py-1.5 text-xs font-bold text-[#f7f4ee] hover:bg-[#e3cfa6]/30"
                >
                  进入 A/B/C 同步 3D 实验室 →
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {ARCH_STYLE_META.map((m) => (
                  <div key={m.id} className="rounded-2xl border border-white/10 bg-[#141822] p-4">
                    <div className="mb-2 flex items-center gap-2">
                      <span className="h-5 w-5 rounded-full border border-white/30" style={{ background: m.swatch }} />
                      <span className="text-sm font-bold">{m.code}. {m.name}</span>
                    </div>
                    <div className="text-[10px] font-semibold text-[#e3cfa6]">{m.composition}</div>
                    <p className="mt-1.5 text-xs text-[#cbd5e1]">{m.shortDesc}</p>
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === 'tokens' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-white/10 bg-[#141822] p-4">
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#e3cfa6]">人物与拖尾同步主题色</h3>
                <div className="grid grid-cols-2 gap-2">
                  {TRAIL_V3_THEMES.map((t) => (
                    <div key={t.id} className="flex items-center gap-2 rounded-xl bg-white/5 p-2">
                      <span
                        className="h-6 w-6 rounded-full"
                        style={{ background: `linear-gradient(135deg, ${t.primaryHex}, ${t.secondaryHex})` }}
                      />
                      <div className="text-[10px]">
                        <div className="font-bold">{t.label}</div>
                        <div className="font-mono text-[#9aa5b6]">{t.primaryHex}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#141822] p-4">
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#e3cfa6]">排版 / 材质 / 动效原则</h3>
                <ul className="space-y-1.5 text-xs text-[#cbd5e1]">
                  <li><strong>Surface</strong>：浅底瓷白磨砂 `rgba(255,253,249,0.86)` / 暗底曜黑 `rgba(15,19,28,0.82)`</li>
                  <li><strong>Numbers</strong>：电量/速度/倒计时统一 `tabular-nums` 等宽数字防抖</li>
                  <li><strong>Hierarchy</strong>：地图 1 &lt; 迷雾 2 &lt; 拖尾 3 &lt; 3D/地标 4 &lt; 头像 5–12 &lt; UI 30</li>
                  <li><strong>Motion</strong>：`cubic-bezier(0.22, 1.35, 0.36, 1)` 克制弹簧，无无意义闪烁</li>
                </ul>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
