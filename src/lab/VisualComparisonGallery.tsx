import React, { useState } from 'react';
import { ArrowLeft, Building2, Palette, Sparkles, SlidersHorizontal } from 'lucide-react';
import { TRAIL_V3_ASSETS, TRAIL_V3_THEMES } from '../trailsV3/types';
import { ARCH_STYLE_META } from '../landmarks3d/types';
import { ARCHITECTURAL_ASSETS } from '../landmarks3d/registry';
import { APP_VERSION, BUILD_COMMIT, BUILD_TIME } from '../services/updateService';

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
            <h1 className="text-sm font-bold tracking-wide">ZenPop · 视觉演进与设计实验室</h1>
            <p className="text-[11px] text-[#cbd5e1]">
              全局视觉规范、拖尾方案对比、3D 地标建筑与独立反方审查记录
            </p>
          </div>
        </div>

        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'overview', label: '本轮改进与已知差距', icon: SlidersHorizontal },
              { id: 'trails', label: '拖尾 V2 → V3', icon: Sparkles },
              { id: 'landmarks', label: '3D 地标微缩', icon: Building2 },
              { id: 'tokens', label: '设计 Tokens', icon: Palette },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition ${
                tab === id
                  ? 'border-[#e3cfa6]/70 bg-[#e3cfa6]/18 text-[#f7f4ee]'
                  : 'border-white/12 bg-white/5 text-[#e2e8f0] hover:bg-white/10'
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
              <div className="rounded-2xl border border-white/12 bg-[#141923] p-5">
                <h2 className="text-base font-bold text-[#f7f4ee]">独立反方审查与 Round 2 实机整改清单</h2>
                <p className="mt-1 text-xs leading-relaxed text-[#cbd5e1]">
                  本页仅记录经过真实截图验证与代码落地的变更，不展示脱离实机的概念示意盒。点击下方按钮可直接进入可旋转/可调参的真实地图实验室。
                </p>

                <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/8 p-4">
                    <div className="text-xs font-bold text-emerald-200">Round 2 已修复问题</div>
                    <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#e2e8f0]">
                      <li>· 亮图饱和度降至 0.46，暗图饱和度降至 0.34（显著削弱荧光绿与刺眼黄路）</li>
                      <li>· 同步更新 3D 塔楼 GLSL 暗夜反演矩阵，避免夜间建筑色彩偏移</li>
                      <li>· 消除浅色地图上的深色孤儿弹窗、低电量胶囊与死黑速度角标</li>
                      <li>· 修复暗色模式下「大宇 6」小数字对比度丢失问题</li>
                      <li>· 为拖尾增加短弧长度渐入（&lt;16px 隐藏，消除硬边三角碎块）</li>
                      <li>· 3D 实验室「黄昏/清晨」叠加真实大气色温蒙版并移除单视口重复角标</li>
                    </ul>
                  </div>

                  <div className="rounded-xl border border-amber-400/25 bg-amber-500/8 p-4">
                    <div className="text-xs font-bold text-amber-200">仍待长期迭代的已知差距</div>
                    <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#e2e8f0]">
                      <li>· 高德栅格瓦片仍带原生 POI 图标密度（完全低噪需矢量底图/自托管瓦片）</li>
                      <li>· 模拟头像目前仍为 Emoji 动物贴纸，建议后续统一定制插画风格</li>
                      <li>· 窄屏 390px 下多人密集聚集时头像仍可能轻微擦边，需引入聚类避让</li>
                      <li>· 平安金融中心周边暂无低模白盒体块衬托，仅自身独立立于城市底图</li>
                    </ul>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={onOpenTrailLab}
                    className="rounded-full border border-[#e3cfa6]/60 bg-[#e3cfa6]/20 px-4 py-2 text-xs font-bold text-[#f7f4ee] hover:bg-[#e3cfa6]/30"
                  >
                    打开拖尾实验室（12 真实场景）→
                  </button>
                  <button
                    type="button"
                    onClick={onOpenLandmarkLab}
                    className="rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-bold text-[#f7f4ee] hover:bg-white/15"
                  >
                    打开 3D 平安金融中心实验室 →
                  </button>
                  <button
                    type="button"
                    onClick={onExit}
                    className="rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-[#cbd5e1] hover:bg-white/10"
                  >
                    返回主地图查看实效
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <div className="rounded-2xl border border-white/12 bg-[#141923] p-4">
                  <div className="text-[11px] font-semibold text-[#cbd5e1]">当前默认运动引擎</div>
                  <div className="mt-1 text-lg font-bold text-[#f7f4ee]">V4.0 离散运动残影</div>
                  <div className="mt-1 text-[11px] text-[#cbd5e1]">不预置静态跑分；帧率需在目标手机与实验室实测</div>
                </div>
                <div className="rounded-2xl border border-white/12 bg-[#141923] p-4">
                  <div className="text-[11px] font-semibold text-[#cbd5e1]">3D 微缩地标资产库</div>
                  <div className="mt-1 text-lg font-bold tabular-nums text-[#f7f4ee]">
                    {ARCHITECTURAL_ASSETS.length} 座 3D 微缩地标
                  </div>
                  <div className="mt-1 text-[11px] text-[#cbd5e1]">WGS-84 校准 · LOD 缓冲共享 · 2D SVG 回退</div>
                </div>
                <div className="rounded-2xl border border-white/12 bg-[#141923] p-4">
                  <div className="text-[11px] font-semibold text-[#cbd5e1]">构建来源与版本</div>
                  <div className="mt-1 text-lg font-bold tabular-nums text-[#e3cfa6]">
                    v{APP_VERSION} · {BUILD_COMMIT}
                  </div>
                  <div className="mt-1 text-[11px] text-[#cbd5e1]">
                    {BUILD_TIME ? `构建日期 ${BUILD_TIME} · ` : ''}分支隔离 · 支持一键回滚
                  </div>
                </div>
              </div>
            </>
          )}

          {tab === 'trails' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold">人物移动特效：V2 → V3 → V4.0（默认离散残影）</h2>
                  <p className="text-xs text-[#cbd5e1]">
                    主地图默认采用 V4.0 离散运动残影（仅在真实地理位移下触发）；下方列出保留的 V3 连续丝带方案架构，供衣柜/实验室按需对比体验。
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenTrailLab}
                  className="rounded-full border border-[#e3cfa6]/60 bg-[#e3cfa6]/20 px-3.5 py-1.5 text-xs font-bold text-[#f7f4ee] hover:bg-[#e3cfa6]/30"
                >
                  进入 12 场景实验室 →
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {TRAIL_V3_ASSETS.map((meta) => (
                  <div
                    key={meta.id}
                    className={`rounded-2xl border p-4 ${
                      meta.id === 'living-motion'
                        ? 'border-[#e3cfa6]/60 bg-[#181d29]'
                        : 'border-white/12 bg-[#141923]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold">{meta.code}. {meta.name}</span>
                      <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-[#e3cfa6]">
                        {meta.id === 'living-motion' ? 'V3 主推参考' : 'V3 设计参考方案'}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#cbd5e1]">{meta.referenceNote} · {meta.enName}</div>
                    <p className="mt-2 text-xs text-[#e2e8f0]">{meta.shortDesc}</p>
                    <div className="mt-3 text-[11px] text-[#94a3b8]">性能需在实验室及真机环境下实测验证</div>
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === 'landmarks' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold">
                    3D 地标建筑：全部 {ARCHITECTURAL_ASSETS.length} 座（以平安金融中心 599.1 m 为基准）
                  </h2>
                  <p className="text-xs text-[#cbd5e1]">
                    50% 建筑微缩 · 30% 北欧极简 · 20% 印象光影；已校准 WGS-84 地理坐标、共享 mid/near LOD 缓冲并提供 WebGL 上下文丢失后的 2D SVG 回退。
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
                  <div key={m.id} className="rounded-2xl border border-white/12 bg-[#141923] p-4">
                    <div className="mb-2 flex items-center gap-2">
                      <span className="h-5 w-5 rounded-full border border-white/30" style={{ background: m.swatch }} />
                      <span className="text-sm font-bold">{m.code}. {m.name}</span>
                    </div>
                    <div className="text-[11px] font-semibold text-[#e3cfa6]">{m.composition}</div>
                    <p className="mt-1.5 text-xs text-[#e2e8f0]">{m.shortDesc}</p>
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === 'tokens' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-white/12 bg-[#141923] p-4">
                <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[#e3cfa6]">人物与拖尾同步主题色</h3>
                <div className="grid grid-cols-2 gap-2">
                  {TRAIL_V3_THEMES.map((t) => (
                    <div key={t.id} className="flex items-center gap-2 rounded-xl bg-white/8 p-2.5">
                      <span
                        className="h-6 w-6 rounded-full"
                        style={{ background: `linear-gradient(135deg, ${t.primaryHex}, ${t.secondaryHex})` }}
                      />
                      <div className="text-[11px]">
                        <div className="font-bold text-[#f7f4ee]">{t.label}</div>
                        <div className="font-mono text-[#cbd5e1]">{t.primaryHex}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="rounded-2xl border border-white/12 bg-[#141923] p-4">
                <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[#e3cfa6]">核心视觉规范 Tokens</h3>
                <ul className="space-y-2 text-xs leading-relaxed text-[#e2e8f0]">
                  <li><strong>Surface</strong>：浅底瓷白磨砂 `rgba(255,253,249,0.90)` / 暗底曜黑 `rgba(15,19,28,0.86)`</li>
                  <li><strong>Numbers</strong>：电量 / 速度 / 倒计时统一 `tabular-nums` 等宽防抖</li>
                  <li><strong>Z-Order</strong>：底图 1 &lt; 迷雾 2 &lt; 拖尾 3 &lt; 3D/地标 4 &lt; 头像 5–12 &lt; UI 30</li>
                  <li><strong>Motion</strong>：`cubic-bezier(0.22, 1.35, 0.36, 1)` 柔和阻尼反馈</li>
                </ul>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
