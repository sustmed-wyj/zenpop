import React, { useEffect, useRef } from 'react';
import maplibregl, { type StyleSpecification } from 'maplibre-gl';
import type {
  FogCell,
  Friend,
  HangoutSession,
  LatLng,
  MapStyleId,
  MidpointTarget,
  PhotoMoment,
  PingWave,
  PrivacySettings,
  TrackPoint,
  UserState,
  WishlistPin,
} from '../types';
import {
  distanceMeters,
  formatDistance,
  formatSpeedLabel,
  fromMapCoord,
  toMapCoord,
} from '../utils/coordTransform';
import { resolveVisibleLocation } from '../utils/privacy';
import { escapeHtml } from '../utils/avatar';
import { getBatteryBadgeColor } from '../utils/contrast';
import { usePrefersReducedMotion } from '../utils/reducedMotion';
import { getMoodMeta } from '../utils/moods';
import { MAP_LANDMARKS, type MapLandmark, renderLandmarkSvg } from '../utils/landmarks';
import { ArtTrailEngine } from '../trails/trailEngine';
import {
  type ArtTrailSubject,
  DEFAULT_TRAIL_PARAMS,
  type TrailSkinId,
} from '../trails/types';
import { pickPaletteForId } from '../trails/palettes';
import { LivingMotionEngine } from '../trailsV3/renderer';
import {
  DEFAULT_TRAIL_V3_PARAMS,
  type GeoTrailPoint,
  type TrailV3SchemeId,
  type TrailV3Subject,
} from '../trailsV3/types';
import { DiscreteMotionEngine } from '../motionV4/engine';
import {
  DEFAULT_MOTION_V4_PARAMS,
  type MotionSkinV4Id,
  type MotionV4Subject,
} from '../motionV4/types';
import {
  type ArchLightingId,
  type ArchStyleId,
} from '../landmarks3d/types';
import {
  ARCHITECTURAL_ASSETS,
  ARCHITECTURAL_LANDMARK_IDS,
} from '../landmarks3d/registry';
import { ArchitecturalLandmarkLayer } from '../landmarks3d/customLayer';

interface ZenMapProps {
  mapStyle: MapStyleId;
  user: UserState;
  friends: Friend[];
  selectedFriendId: string | null;
  privacy: PrivacySettings;
  fogEnabled: boolean;
  fogCells: Record<string, FogCell>;
  pingWaves: PingWave[];
  photoMoments: PhotoMoment[];
  trackPoints: TrackPoint[];
  replayCoord: LatLng | null;
  midpoint: MidpointTarget | null;
  hangout: HangoutSession | null;
  wishlistPins: WishlistPin[];
  friendTrails: Record<string, Array<{ lat: number; lng: number }>>;
  rainbowTrailsEnabled: boolean;
  trailSkin: TrailSkinId;
  trailEngineMode?: 'v4' | 'v3' | 'v2';
  trailV3Scheme?: TrailV3SchemeId;
  motionSkinV4?: MotionSkinV4Id;
  showLandmarks: boolean;
  archStyle?: ArchStyleId;
  archLighting?: ArchLightingId;
  visitedLandmarkIds: string[];
  isPlacingWish: boolean;
  isSimWalk: boolean;
  pitch3d: boolean;
  cameraCommand: { seq: number; coord: LatLng; zoom?: number; pitch?: number } | null;
  onSelectFriend: (friendId: string | null) => void;
  onSelectPhoto: (moment: PhotoMoment) => void;
  onSelectWishlistPin: (pin: WishlistPin) => void;
  onSelectLandmark: (landmark: MapLandmark) => void;
  onMapClickCoord: (wgsCoord: LatLng) => void;
  onMapReady?: () => void;
  onTileFallback?: (reason: 'offline' | 'tiles' | 'webgl') => void;
  onTileHealthy?: () => void;
  paused?: boolean;
  getFriendScreenPosRef: React.MutableRefObject<((friendId: string) => { x: number; y: number } | null) | null>;
}

export function buildMapStyleSpec(styleId: MapStyleId): StyleSpecification {
  if (styleId === 'amap-satellite') {
    return {
      version: 8,
      sources: {
        'amap-sat': {
          type: 'raster',
          tiles: [
            'https://webst01.is.autonavi.com/appmaptile?style=6&x={x}&y={y}&z={z}',
            'https://webst02.is.autonavi.com/appmaptile?style=6&x={x}&y={y}&z={z}',
            'https://webst03.is.autonavi.com/appmaptile?style=6&x={x}&y={y}&z={z}',
            'https://webst04.is.autonavi.com/appmaptile?style=6&x={x}&y={y}&z={z}',
          ],
          tileSize: 256,
          maxzoom: 18,
          attribution: '© 高德地图',
        },
        'amap-labels': {
          type: 'raster',
          tiles: [
            'https://webst01.is.autonavi.com/appmaptile?style=8&x={x}&y={y}&z={z}',
            'https://webst02.is.autonavi.com/appmaptile?style=8&x={x}&y={y}&z={z}',
            'https://webst03.is.autonavi.com/appmaptile?style=8&x={x}&y={y}&z={z}',
            'https://webst04.is.autonavi.com/appmaptile?style=8&x={x}&y={y}&z={z}',
          ],
          tileSize: 256,
          maxzoom: 18,
        },
      },
      layers: [
        { id: 'sat-bg', type: 'background', paint: { 'background-color': '#0b1120' } },
        { id: 'sat-layer', type: 'raster', source: 'amap-sat', minzoom: 0, maxzoom: 20 },
        { id: 'sat-labels', type: 'raster', source: 'amap-labels', minzoom: 0, maxzoom: 20 },
      ],
    };
  }

  if (styleId === 'osm-global') {
    return {
      version: 8,
      sources: {
        carto: {
          type: 'raster',
          tiles: [
            'https://a.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}@2x.png',
            'https://b.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}@2x.png',
            'https://c.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}@2x.png',
          ],
          tileSize: 256,
          maxzoom: 19,
          attribution: '© OpenStreetMap · CARTO',
        },
      },
      layers: [
        { id: 'osm-bg', type: 'background', paint: { 'background-color': '#0f172a' } },
        { id: 'osm-layer', type: 'raster', source: 'carto', minzoom: 0, maxzoom: 20 },
      ],
    };
  }

  // amap-vivid & amap-dark share Amap high-DPI street tiles (style=8, scale=2)
  return {
    version: 8,
    sources: {
      amap: {
        type: 'raster',
        tiles: [
          'https://webrd01.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=2&style=8&x={x}&y={y}&z={z}',
          'https://webrd02.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=2&style=8&x={x}&y={y}&z={z}',
          'https://webrd03.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=2&style=8&x={x}&y={y}&z={z}',
          'https://webrd04.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=2&style=8&x={x}&y={y}&z={z}',
        ],
        tileSize: 256,
        maxzoom: 18,
        attribution: '© 高德地图',
      },
    },
    layers: [
      { id: 'amap-bg', type: 'background', paint: { 'background-color': '#0f172a' } },
      { id: 'amap-layer', type: 'raster', source: 'amap', minzoom: 0, maxzoom: 20 },
    ],
  };
}

/** Generate a GeoJSON polygon approximating a circle of `radiusMeters` around WGS-84 `center`. */
function createCirclePolygon(
  center: LatLng,
  radiusMeters: number,
  mapStyle: MapStyleId,
  segments = 48,
): GeoJSON.Feature<GeoJSON.Polygon> {
  const coords: Array<[number, number]> = [];
  for (let i = 0; i <= segments; i++) {
    const angle = (i / segments) * Math.PI * 2;
    const dLat = (Math.sin(angle) * radiusMeters) / 111320;
    const dLng =
      (Math.cos(angle) * radiusMeters) /
      (111320 * Math.cos((center.lat * Math.PI) / 180));
    const p = toMapCoord({ lat: center.lat + dLat, lng: center.lng + dLng }, mapStyle);
    coords.push([p.lng, p.lat]);
  }
  return {
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'Polygon',
      coordinates: [coords],
    },
  };
}

function renderAvatarInnerHtml(avatarUrl: string | null | undefined, emoji: string): string {
  if (avatarUrl) {
    return `<img src="${escapeHtml(avatarUrl)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:9999px;" />`;
  }
  return escapeHtml(emoji || '😎');
}

function makeFriendMarkerDom(friend: Friend, isSelected: boolean): HTMLDivElement {
  const root = document.createElement('div');
  root.className = 'zen-marker-root';
  root.dataset.friendId = friend.id;

  const container = document.createElement('div');
  container.className = 'zen-marker-inner';

  const bubble = document.createElement('div');
  bubble.className = 'zen-avatar-bubble';

  const inner = document.createElement('div');
  inner.className = 'zen-avatar-inner';
  bubble.appendChild(inner);

  const battery = document.createElement('div');
  battery.className = 'zen-battery-badge';
  bubble.appendChild(battery);

  const speedBadge = document.createElement('div');
  speedBadge.className = 'zen-speed-badge';
  speedBadge.style.display = 'none';
  bubble.appendChild(speedBadge);

  const moodBadge = document.createElement('div');
  moodBadge.className = 'zen-mood-badge';
  moodBadge.style.display = 'none';
  bubble.appendChild(moodBadge);

  const statusChip = document.createElement('div');
  statusChip.className = 'zen-status-chip';
  statusChip.style.display = 'none';

  const pointer = document.createElement('div');
  pointer.className = 'zen-marker-pointer';

  const dot = document.createElement('div');
  dot.className = 'zen-ground-dot';

  const nameLabel = document.createElement('div');
  nameLabel.className = 'zen-name-label';

  container.appendChild(statusChip);
  container.appendChild(bubble);
  container.appendChild(pointer);
  container.appendChild(dot);
  container.appendChild(nameLabel);
  root.appendChild(container);

  updateFriendMarkerDom(root, friend, isSelected);
  return root;
}

function updateFriendMarkerDom(root: HTMLDivElement, friend: Friend, isSelected: boolean): void {
  const bubble = root.querySelector('.zen-avatar-bubble') as HTMLDivElement | null;
  if (bubble) {
    const isStale =
      Boolean(friend.isRealFriend) &&
      friend.capturedAtMs != null &&
      Date.now() - friend.capturedAtMs > 15 * 60_000;
    bubble.style.background = `linear-gradient(135deg, ${friend.colorFrom}, ${friend.colorTo})`;
    bubble.style.opacity = isStale
      ? '0.55'
      : friend.isRealFriend && friend.isOnline === false
        ? '0.68'
        : '1';
    bubble.classList.toggle('zen-avatar-moving', friend.speedKmh >= 1.5 && !isStale);
  }

  const inner = root.querySelector('.zen-avatar-inner') as HTMLDivElement | null;
  if (inner) {
    const key = friend.avatarUrl ?? `emoji:${friend.emoji}`;
    if (inner.dataset.avatarKey !== key) {
      inner.dataset.avatarKey = key;
      inner.style.overflow = 'hidden';
      inner.innerHTML = renderAvatarInnerHtml(friend.avatarUrl, friend.emoji);
    }
  }

  const nameLabel = root.querySelector('.zen-name-label') as HTMLDivElement | null;
  if (nameLabel) {
    const isStale =
      Boolean(friend.isRealFriend) &&
      friend.capturedAtMs != null &&
      Date.now() - friend.capturedAtMs > 15 * 60_000;
    const onlinePrefix = friend.isRealFriend
      ? isStale
        ? '🕘 '
        : friend.isOnline === false
          ? '⚪ '
          : '🟢 '
      : '';
    nameLabel.textContent = `${onlinePrefix}${friend.name}`;
  }

  const battery = root.querySelector('.zen-battery-badge') as HTMLDivElement | null;
  if (battery) {
    if (friend.battery === null) {
      battery.style.display = 'none';
    } else {
      battery.style.display = 'block';
      battery.textContent = `${friend.isCharging ? '⚡' : ''}${friend.battery}%`;
      battery.style.backgroundColor = getBatteryBadgeColor(friend.battery, friend.isCharging);
    }
  }

  const speedBadge = root.querySelector('.zen-speed-badge') as HTMLDivElement | null;
  if (speedBadge) {
    if (friend.speedKmh >= 1.5) {
      const info = formatSpeedLabel(friend.speedKmh);
      speedBadge.textContent = `${info.emoji}${Math.round(friend.speedKmh)}`;
      speedBadge.style.display = 'block';
    } else {
      speedBadge.style.display = 'none';
    }
  }

  const moodBadge = root.querySelector('.zen-mood-badge') as HTMLDivElement | null;
  if (moodBadge) {
    const mood = getMoodMeta(friend.moodSticker);
    if (mood) {
      moodBadge.textContent = mood.emoji;
      moodBadge.style.background = mood.badgeBg;
      moodBadge.style.display = 'flex';
      moodBadge.classList.toggle('zen-mood-sleep', mood.id === 'sleep');
    } else {
      moodBadge.style.display = 'none';
      moodBadge.classList.remove('zen-mood-sleep');
    }
  }

  const statusChip = root.querySelector('.zen-status-chip') as HTMLDivElement | null;
  if (statusChip) {
    const hasFreshBubble =
      Boolean(friend.statusBubble) &&
      (!friend.statusBubbleExpiresAt || friend.statusBubbleExpiresAt > Date.now());
    if (hasFreshBubble && (isSelected || friend.isRealFriend)) {
      statusChip.textContent = friend.statusBubble;
      statusChip.style.display = 'block';
    } else if (friend.battery !== null && friend.battery <= 20) {
      statusChip.textContent = '⚠️ 低电量';
      statusChip.style.display = 'block';
    } else if (friend.isRealFriend && friend.privacyMode === 'blurred') {
      statusChip.textContent = '🟡 模糊位置';
      statusChip.style.display = 'block';
    } else if (friend.isRealFriend && friend.privacyMode === 'frozen') {
      statusChip.textContent = '🧊 已冻结';
      statusChip.style.display = 'block';
    } else if (
      friend.isRealFriend &&
      friend.placeName &&
      friend.placeName !== '实时在线' &&
      friend.placeName !== '实时位置'
    ) {
      statusChip.textContent = `${friend.placeEmoji} ${friend.placeName}`;
      statusChip.style.display = 'block';
    } else {
      statusChip.style.display = 'none';
    }
  }
}

function updateMeMarkerDom(root: HTMLDivElement, user: UserState): void {
  const chip = root.querySelector('.zen-status-chip') as HTMLDivElement | null;
  const bubble = root.querySelector('.zen-avatar-bubble') as HTMLDivElement | null;
  const inner = root.querySelector('.zen-avatar-inner') as HTMLDivElement | null;
  const label = root.querySelector('.zen-name-label') as HTMLDivElement | null;
  const battery = root.querySelector('.zen-battery-badge') as HTMLDivElement | null;
  const speedBadge = root.querySelector('.zen-speed-badge') as HTMLDivElement | null;
  const moodBadge = root.querySelector('.zen-mood-badge') as HTMLDivElement | null;

  const grad = `linear-gradient(135deg, ${user.colorFrom || '#6366f1'}, ${user.colorTo || '#ec4899'})`;
  if (bubble) bubble.style.background = grad;
  if (label) {
    label.style.background = grad;
    label.textContent = user.name || '我';
  }
  if (inner) {
    const key = user.avatarUrl ?? `emoji:${user.emoji}`;
    if (inner.dataset.avatarKey !== key) {
      inner.dataset.avatarKey = key;
      inner.style.overflow = 'hidden';
      inner.innerHTML = renderAvatarInnerHtml(user.avatarUrl, user.emoji);
    }
  }
  if (battery) {
    if (user.battery === null) {
      battery.style.display = 'none';
    } else {
      battery.style.display = 'block';
      battery.textContent = `${user.isCharging ? '⚡' : ''}${user.battery}%`;
      battery.style.backgroundColor = getBatteryBadgeColor(user.battery, user.isCharging);
    }
  }
  if (speedBadge) {
    if (user.speedKmh >= 1.5) {
      const info = formatSpeedLabel(user.speedKmh);
      speedBadge.textContent = `${info.emoji}${Math.round(user.speedKmh)}`;
      speedBadge.style.display = 'block';
    } else {
      speedBadge.style.display = 'none';
    }
  }
  if (moodBadge) {
    const mood = getMoodMeta(user.moodSticker);
    if (mood) {
      moodBadge.textContent = mood.emoji;
      moodBadge.style.background = mood.badgeBg;
      moodBadge.style.display = 'flex';
      moodBadge.classList.toggle('zen-mood-sleep', mood.id === 'sleep');
    } else {
      moodBadge.style.display = 'none';
      moodBadge.classList.remove('zen-mood-sleep');
    }
  }
  if (chip) {
    const active = Boolean(user.statusBubble) && user.statusBubbleExpiresAt > Date.now();
    if (active) {
      chip.textContent = user.statusBubble;
      chip.style.display = 'block';
    } else {
      chip.style.display = 'none';
    }
  }
}

export const ZenMap: React.FC<ZenMapProps> = ({
  mapStyle,
  user,
  friends,
  selectedFriendId,
  privacy,
  fogEnabled,
  fogCells,
  pingWaves,
  photoMoments,
  trackPoints,
  replayCoord,
  midpoint,
  hangout,
  wishlistPins,
  friendTrails,
  rainbowTrailsEnabled,
  trailSkin,
  trailEngineMode = 'v4',
  trailV3Scheme = 'living-motion',
  motionSkinV4 = 'auto',
  showLandmarks,
  archStyle = 'architectural-impressionism',
  archLighting = 'auto',
  visitedLandmarkIds,
  isPlacingWish,
  isSimWalk,
  pitch3d,
  cameraCommand,
  onSelectFriend,
  onSelectPhoto,
  onSelectWishlistPin,
  onSelectLandmark,
  onMapClickCoord,
  onMapReady,
  onTileFallback,
  onTileHealthy,
  paused = false,
  getFriendScreenPosRef,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const fogCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const trailLayerRef = useRef<HTMLDivElement | null>(null);
  const trailEngineRef = useRef<ArtTrailEngine | null>(null);
  const trailV3EngineRef = useRef<LivingMotionEngine | null>(null);
  const motionV4EngineRef = useRef<DiscreteMotionEngine | null>(null);
  const archLayerRef = useRef<ArchitecturalLandmarkLayer | null>(null);
  const friendStoppedAtRef = useRef<Record<string, number>>({});
  const friendMarkersRef = useRef<Map<string, maplibregl.Marker>>(new Map());
  const photoMarkersRef = useRef<Map<string, maplibregl.Marker>>(new Map());
  const wishlistMarkersRef = useRef<Map<string, maplibregl.Marker>>(new Map());
  const landmarkMarkersRef = useRef<Map<string, maplibregl.Marker>>(new Map());
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const meMarkerRef = useRef<maplibregl.Marker | null>(null);
  const ghostMarkerRef = useRef<maplibregl.Marker | null>(null);
  const distBadgeMarkerRef = useRef<maplibregl.Marker | null>(null);
  const replayMarkerRef = useRef<maplibregl.Marker | null>(null);
  const midpointMarkerRef = useRef<maplibregl.Marker | null>(null);
  const hangoutMarkerRef = useRef<maplibregl.Marker | null>(null);
  const pingMarkersRef = useRef<Map<number, maplibregl.Marker>>(new Map());
  const currentStyleRef = useRef<MapStyleId>(mapStyle);
  const webglLostRef = useRef(false);
  const tileErrorTimesRef = useRef<number[]>([]);
  const reducedMotion = usePrefersReducedMotion();
  const reducedMotionRef = useRef(reducedMotion);
  reducedMotionRef.current = reducedMotion;

  const ensureActiveTrailEngine = (mode: 'v4' | 'v3' | 'v2') => {
    const layer = trailLayerRef.current;
    if (!layer) return;
    if (mode !== 'v4' && motionV4EngineRef.current) {
      motionV4EngineRef.current.destroy();
      motionV4EngineRef.current = null;
    }
    if (mode !== 'v3' && trailV3EngineRef.current) {
      trailV3EngineRef.current.dispose();
      trailV3EngineRef.current = null;
    }
    if (mode !== 'v2' && trailEngineRef.current) {
      trailEngineRef.current.dispose();
      trailEngineRef.current = null;
    }
    if (mode === 'v4' && !motionV4EngineRef.current) {
      motionV4EngineRef.current = new DiscreteMotionEngine(layer);
    } else if (mode === 'v3' && !trailV3EngineRef.current) {
      trailV3EngineRef.current = new LivingMotionEngine(layer);
    } else if (mode === 'v2' && !trailEngineRef.current) {
      trailEngineRef.current = new ArtTrailEngine(layer);
    }
  };

  const latestRef = useRef({
    mapStyle,
    user,
    friends,
    selectedFriendId,
    privacy,
    fogEnabled,
    fogCells,
    trackPoints,
    replayCoord,
    midpoint,
    friendTrails,
    rainbowTrailsEnabled,
    trailSkin,
    trailEngineMode,
    trailV3Scheme,
    motionSkinV4,
    showLandmarks,
    archStyle,
    archLighting,
    isPlacingWish,
    isSimWalk,
    onSelectFriend,
    onSelectPhoto,
    onSelectWishlistPin,
    onSelectLandmark,
    onMapClickCoord,
  });
  latestRef.current = {
    mapStyle,
    user,
    friends,
    selectedFriendId,
    privacy,
    fogEnabled,
    fogCells,
    trackPoints,
    replayCoord,
    midpoint,
    friendTrails,
    rainbowTrailsEnabled,
    trailSkin,
    trailEngineMode,
    trailV3Scheme,
    motionSkinV4,
    showLandmarks,
    archStyle,
    archLighting,
    isPlacingWish,
    isSimWalk,
    onSelectFriend,
    onSelectPhoto,
    onSelectWishlistPin,
    onSelectLandmark,
    onMapClickCoord,
  };

  useEffect(() => {
    getFriendScreenPosRef.current = (friendId: string) => {
      const map = mapRef.current;
      const f = latestRef.current.friends.find((x) => x.id === friendId);
      if (!map || !f) return null;
      const p = toMapCoord(f.coord, latestRef.current.mapStyle);
      const pt = map.project([p.lng, p.lat]);
      return { x: pt.x, y: pt.y - 24 };
    };
  }, [getFriendScreenPosRef]);

  const drawFog = () => {
    const map = mapRef.current;
    const canvas = fogCanvasRef.current;
    if (!map || !canvas) return;

    const { fogEnabled: enabled, fogCells: cells, mapStyle: style } = latestRef.current;
    const rect = map.getContainer().getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (
      canvas.width !== Math.round(rect.width * dpr) ||
      canvas.height !== Math.round(rect.height * dpr)
    ) {
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);
    if (!enabled) return;

    ctx.fillStyle = 'rgba(11, 18, 38, 0.72)';
    ctx.fillRect(0, 0, rect.width, rect.height);

    ctx.globalCompositeOperation = 'destination-out';
    const zoom = map.getZoom();
    const radiusPx = Math.max(12, Math.min(120, Math.pow(2, zoom - 14.5) * 44));

    const values = Object.values(cells);
    for (let i = 0; i < values.length; i++) {
      const c = values[i];
      const mapPt = toMapCoord({ lat: c.lat, lng: c.lng }, style);
      const screen = map.project([mapPt.lng, mapPt.lat]);
      if (
        screen.x < -radiusPx ||
        screen.x > rect.width + radiusPx ||
        screen.y < -radiusPx ||
        screen.y > rect.height + radiusPx
      ) {
        continue;
      }
      const grad = ctx.createRadialGradient(
        screen.x,
        screen.y,
        radiusPx * 0.25,
        screen.x,
        screen.y,
        radiusPx,
      );
      grad.addColorStop(0, 'rgba(0, 0, 0, 1)');
      grad.addColorStop(0.62, 'rgba(0, 0, 0, 0.92)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(screen.x, screen.y, radiusPx, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  };

  const drawTrails = (timeSec: number = performance.now() / 1000) => {
    const map = mapRef.current;
    if (!map || !trailLayerRef.current) return;

    const {
      user: curUser,
      privacy: curPrivacy,
      friends: curFriends,
      friendTrails: trailsMap,
      rainbowTrailsEnabled: enabled,
      trailSkin: defaultSkin,
      trailEngineMode: engineMode,
      trailV3Scheme: v3Scheme,
      motionSkinV4: curSkinV4,
      mapStyle: style,
    } = latestRef.current;
    const rect = map.getContainer().getBoundingClientRect();
    const isDarkMap = style === 'amap-dark' || style === 'amap-satellite';

    if (!enabled || reducedMotionRef.current) {
      motionV4EngineRef.current?.clear();
      trailEngineRef.current?.render(rect.width, rect.height, [], DEFAULT_TRAIL_PARAMS, timeSec, isDarkMap);
      trailV3EngineRef.current?.render(
        rect.width,
        rect.height,
        [],
        DEFAULT_TRAIL_V3_PARAMS,
        timeSec,
        isDarkMap,
        (lng, lat) => {
          const p = map.project([lng, lat]);
          return { x: p.x, y: p.y };
        },
      );
      return;
    }

    ensureActiveTrailEngine(engineMode);
    const v2Engine = trailEngineRef.current;
    const v3Engine = trailV3EngineRef.current;
    const v4Engine = motionV4EngineRef.current;
    const nowMs = Date.now();

    if (engineMode === 'v4' && v4Engine) {
      const v4Subjects: MotionV4Subject[] = [];
      for (const f of curFriends) {
        if (f.privacyMode === 'blurred' || f.privacyMode === 'frozen') continue;
        if (f.isRealFriend && (f.shareStatus === 'off' || f.capturedAtMs == null)) continue;
        v4Subjects.push({
          id: f.id,
          name: f.name,
          emoji: f.emoji,
          skin: f.isRealFriend ? (f.motionSkinV4 ?? 'auto') : curSkinV4,
          primaryHex: f.colorFrom || '#7c3aed',
          secondaryHex: f.colorTo || '#ec4899',
          coord: f.coord,
          headingDeg: f.heading,
          speedKmh: f.speedKmh,
          capturedAtMs: f.isRealFriend ? f.capturedAtMs : nowMs,
          isPausedOrStopped: f.speedKmh < 1.5,
        });
      }

      const myVisibleLoc = resolveVisibleLocation(curUser.coord, curPrivacy);
      if (myVisibleLoc.mode === 'precise') {
        v4Subjects.push({
          id: `me:${curUser.id}`,
          name: curUser.name,
          emoji: curUser.emoji,
          skin: curUser.motionSkinV4 ?? curSkinV4,
          primaryHex: curUser.colorFrom || '#6366f1',
          secondaryHex: curUser.colorTo || '#ec4899',
          coord: curUser.coord,
          headingDeg: curUser.heading,
          speedKmh: curUser.speedKmh,
          capturedAtMs: curUser.isRealGps ? curUser.capturedAtMs : nowMs,
          isPausedOrStopped: curUser.speedKmh < 1.5,
        });
      }

      v4Engine.updateAndRender(
        rect.width,
        rect.height,
        v4Subjects,
        DEFAULT_MOTION_V4_PARAMS,
        nowMs,
        isDarkMap,
        (lng, lat) => {
          const mp = toMapCoord({ lat, lng }, style);
          const sp = map.project([mp.lng, mp.lat]);
          return { x: sp.x, y: sp.y };
        },
      );
      return;
    }

    // Clear V4 layer when inspecting legacy V3/V2 rollback engines
    v4Engine?.clear();

    if (engineMode === 'v3' && v3Engine) {
      // Clear V2 layer when V3 is active
      v2Engine?.render(rect.width, rect.height, [], DEFAULT_TRAIL_PARAMS, timeSec, isDarkMap);

      const v3Subjects: TrailV3Subject[] = [];
      for (const f of curFriends) {
        if (f.privacyMode === 'blurred' || f.privacyMode === 'frozen') continue;

        const moving = f.speedKmh >= 1.5;
        let stoppedSec = 0;
        if (moving) {
          delete friendStoppedAtRef.current[f.id];
        } else {
          if (!friendStoppedAtRef.current[f.id]) {
            friendStoppedAtRef.current[f.id] = nowMs;
          }
          stoppedSec = (nowMs - friendStoppedAtRef.current[f.id]) / 1000;
          if (stoppedSec > DEFAULT_TRAIL_V3_PARAMS.dissolveSec) continue;
        }

        const rawPts = trailsMap[f.id] ?? [];
        if (!moving && rawPts.length < 2) continue;

        const geoPoints: GeoTrailPoint[] = rawPts.map((pt, idx) => ({
          lat: pt.lat,
          lng: pt.lng,
          speedKmh: f.speedKmh,
          timestampMs: nowMs - (rawPts.length - idx) * 1000,
        }));

        v3Subjects.push({
          id: f.id,
          name: f.name,
          emoji: f.emoji,
          schemeId: v3Scheme,
          primaryHex: f.colorFrom || '#7c3aed',
          secondaryHex: f.colorTo || '#ec4899',
          geoPoints,
          currentCoord: f.coord,
          headingDeg: f.heading,
          speedKmh: f.speedKmh,
          accelKmhPerSec: 0,
          stoppedSec,
        });
      }

      v3Engine.render(
        rect.width,
        rect.height,
        v3Subjects,
        { ...DEFAULT_TRAIL_V3_PARAMS, trailLengthPx: 220, bodyWidthPx: 14 },
        timeSec,
        isDarkMap,
        (lng, lat) => {
          const mp = toMapCoord({ lat, lng }, style);
          const sp = map.project([mp.lng, mp.lat]);
          return { x: sp.x, y: sp.y };
        },
      );
      return;
    }

    // Clear V3 layer when V2 rollback mode is selected
    v3Engine?.render(
      rect.width,
      rect.height,
      [],
      DEFAULT_TRAIL_V3_PARAMS,
      timeSec,
      isDarkMap,
      (lng, lat) => {
        const p = map.project([lng, lat]);
        return { x: p.x, y: p.y };
      },
    );

    if (!v2Engine) return;
    const subjects: ArtTrailSubject[] = [];

    for (const f of curFriends) {
      if (f.privacyMode === 'blurred' || f.privacyMode === 'frozen') continue;

      const moving = f.speedKmh >= 1.5;
      let stoppedSec = 0;
      if (moving) {
        delete friendStoppedAtRef.current[f.id];
      } else {
        if (!friendStoppedAtRef.current[f.id]) {
          friendStoppedAtRef.current[f.id] = nowMs;
        }
        stoppedSec = (nowMs - friendStoppedAtRef.current[f.id]) / 1000;
        if (stoppedSec > 4.6) continue;
      }

      const rawPts = trailsMap[f.id] ?? [];
      if (!moving && rawPts.length < 2) continue;

      const pts: Array<{ x: number; y: number }> = [];
      for (const pt of rawPts) {
        const mp = toMapCoord({ lat: pt.lat, lng: pt.lng }, style);
        const sp = map.project([mp.lng, mp.lat]);
        pts.push({ x: sp.x, y: sp.y });
      }
      const headMap = toMapCoord(f.coord, style);
      const headScreen = map.project([headMap.lng, headMap.lat]);
      const prevPt = pts[pts.length - 1];
      if (!prevPt || Math.hypot(headScreen.x - prevPt.x, headScreen.y - prevPt.y) > 0.5) {
        pts.push({ x: headScreen.x, y: headScreen.y });
      }

      subjects.push({
        id: f.id,
        skin: f.trailSkin ?? defaultSkin,
        paletteId: pickPaletteForId(f.id),
        points: pts,
        headingDeg: f.heading,
        speedKmh: f.speedKmh,
        stoppedSec,
      });
    }

    v2Engine.render(rect.width, rect.height, subjects, DEFAULT_TRAIL_PARAMS, timeSec, isDarkMap);
  };

  // Run 60fps motion charm/trail animation when enabled, not reduced-motion, & any character is moving or fading
  const hasActiveTrailFriend =
    rainbowTrailsEnabled &&
    !reducedMotion &&
    (user.speedKmh >= 1.5 ||
      Boolean(motionV4EngineRef.current?.hasActiveParticles()) ||
      friends.some((f) => {
        if (f.privacyMode === 'blurred' || f.privacyMode === 'frozen') return false;
        if (f.speedKmh >= 1.5) return true;
        const stoppedAt = friendStoppedAtRef.current[f.id];
        return Boolean(stoppedAt && Date.now() - stoppedAt <= 4600);
      }));
  useEffect(() => {
    if (paused) {
      return;
    }
    if (!hasActiveTrailFriend) {
      drawTrails();
      return;
    }
    let rafId = 0;
    const stopLoop = () => {
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };
    const tick = (nowMs: number) => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        rafId = 0;
        return;
      }
      drawTrails(nowMs / 1000);
      rafId = window.requestAnimationFrame(tick);
    };
    const startLoop = () => {
      if (rafId !== 0) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      rafId = window.requestAnimationFrame(tick);
    };
    const onVisChange = () => {
      if (document.visibilityState === 'hidden') {
        stopLoop();
      } else {
        startLoop();
      }
    };
    startLoop();
    document.addEventListener('visibilitychange', onVisChange);
    return () => {
      stopLoop();
      document.removeEventListener('visibilitychange', onVisChange);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasActiveTrailFriend, rainbowTrailsEnabled, reducedMotion, trailSkin, trailEngineMode, trailV3Scheme, motionSkinV4, paused]);

  const syncOverlays = () => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;

    const {
      mapStyle: style,
      user: curUser,
      friends: curFriends,
      selectedFriendId: selId,
      privacy: priv,
    } = latestRef.current;

    const ensureSource = (id: string, data: GeoJSON.FeatureCollection) => {
      const existing = map.getSource(id) as maplibregl.GeoJSONSource | undefined;
      if (existing) {
        existing.setData(data);
        return true;
      }
      map.addSource(id, { type: 'geojson', data });
      return false;
    };

    // 1. Privacy blur circles (for Me + any real friend in blurred mode)
    const visibleLoc = resolveVisibleLocation(curUser.coord, priv);
    const blurFeatures: GeoJSON.Feature[] = [];
    if (visibleLoc.mode === 'blurred' && visibleLoc.blurRadiusMeters > 0) {
      blurFeatures.push(createCirclePolygon(visibleLoc.coord, visibleLoc.blurRadiusMeters, style));
    }
    for (const f of curFriends) {
      if (f.isRealFriend && f.privacyMode === 'blurred' && (f.blurRadiusMeters ?? 0) > 0) {
        blurFeatures.push(createCirclePolygon(f.coord, f.blurRadiusMeters!, style));
      }
    }
    const hasBlurSrc = ensureSource('zen-blur-src', {
      type: 'FeatureCollection',
      features: blurFeatures,
    });
    if (!hasBlurSrc) {
      map.addLayer({
        id: 'zen-blur-fill',
        type: 'fill',
        source: 'zen-blur-src',
        paint: {
          'fill-color': '#f59e0b',
          'fill-opacity': 0.16,
        },
      });
      map.addLayer({
        id: 'zen-blur-line',
        type: 'line',
        source: 'zen-blur-src',
        paint: {
          'line-color': '#fbbf24',
          'line-width': 2.5,
          'line-dasharray': [3, 2],
        },
      });
    }

    // 2. Frozen tether line
    const tetherFeatures: GeoJSON.Feature[] = [];
    if (visibleLoc.isFrozen && priv.frozenCoord) {
      const p1 = toMapCoord(curUser.coord, style);
      const p2 = toMapCoord(priv.frozenCoord, style);
      tetherFeatures.push({
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'LineString',
          coordinates: [
            [p1.lng, p1.lat],
            [p2.lng, p2.lat],
          ],
        },
      });
    }
    const hasTetherSrc = ensureSource('zen-tether-src', {
      type: 'FeatureCollection',
      features: tetherFeatures,
    });
    if (!hasTetherSrc) {
      map.addLayer({
        id: 'zen-tether-line',
        type: 'line',
        source: 'zen-tether-src',
        paint: {
          'line-color': '#38bdf8',
          'line-width': 2.5,
          'line-dasharray': [2, 2],
          'line-opacity': 0.9,
        },
      });
    }

    // 3. Selected friend glowing connection line
    const linkFeatures: GeoJSON.Feature[] = [];
    const selFriend = selId ? curFriends.find((f) => f.id === selId) : null;
    if (selFriend) {
      const p1 = toMapCoord(curUser.coord, style);
      const p2 = toMapCoord(selFriend.coord, style);
      linkFeatures.push({
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'LineString',
          coordinates: [
            [p1.lng, p1.lat],
            [p2.lng, p2.lat],
          ],
        },
      });
    }
    const hasLinkSrc = ensureSource('zen-link-src', {
      type: 'FeatureCollection',
      features: linkFeatures,
    });
    if (!hasLinkSrc) {
      map.addLayer({
        id: 'zen-link-glow',
        type: 'line',
        source: 'zen-link-src',
        paint: {
          'line-color': '#a855f7',
          'line-width': 6,
          'line-opacity': 0.35,
        },
      });
      map.addLayer({
        id: 'zen-link-core',
        type: 'line',
        source: 'zen-link-src',
        paint: {
          'line-color': '#f0abfc',
          'line-width': 2.5,
          'line-dasharray': [2, 1.5],
        },
      });
    }

    // 4. Today's track playback line (only shown while replaying)
    const trackFeatures: GeoJSON.Feature[] = [];
    const { trackPoints: curTrack, replayCoord: curReplay } = latestRef.current;
    if (curReplay && curTrack.length >= 2) {
      const coords = curTrack.map((pt) => {
        const mp = toMapCoord({ lat: pt.lat, lng: pt.lng }, style);
        return [mp.lng, mp.lat] as [number, number];
      });
      trackFeatures.push({
        type: 'Feature',
        properties: {},
        geometry: { type: 'LineString', coordinates: coords },
      });
    }
    const hasTrackSrc = ensureSource('zen-track-src', {
      type: 'FeatureCollection',
      features: trackFeatures,
    });
    if (!hasTrackSrc) {
      map.addLayer({
        id: 'zen-track-glow',
        type: 'line',
        source: 'zen-track-src',
        paint: {
          'line-color': '#38bdf8',
          'line-width': 8,
          'line-opacity': 0.35,
        },
      });
      map.addLayer({
        id: 'zen-track-core',
        type: 'line',
        source: 'zen-track-src',
        paint: {
          'line-color': '#f472b6',
          'line-width': 3.5,
          'line-opacity': 0.95,
        },
      });
    }

    // 5. Meet-in-the-middle dashed lines (from Me & partner to midpoint)
    const midFeatures: GeoJSON.Feature[] = [];
    const curMid = latestRef.current.midpoint;
    if (curMid) {
      const mp = toMapCoord(curMid.coord, style);
      const myP = toMapCoord(curUser.coord, style);
      midFeatures.push({
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'LineString',
          coordinates: [
            [myP.lng, myP.lat],
            [mp.lng, mp.lat],
          ],
        },
      });
      const partner = curFriends.find((f) => f.id === curMid.friendId);
      if (partner) {
        const pp = toMapCoord(partner.coord, style);
        midFeatures.push({
          type: 'Feature',
          properties: {},
          geometry: {
            type: 'LineString',
            coordinates: [
              [pp.lng, pp.lat],
              [mp.lng, mp.lat],
            ],
          },
        });
      }
    }
    const hasMidSrc = ensureSource('zen-midpoint-src', {
      type: 'FeatureCollection',
      features: midFeatures,
    });
    if (!hasMidSrc) {
      map.addLayer({
        id: 'zen-midpoint-line',
        type: 'line',
        source: 'zen-midpoint-src',
        paint: {
          'line-color': '#f472b6',
          'line-width': 2.5,
          'line-dasharray': [2, 2],
          'line-opacity': 0.9,
        },
      });
    }
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const initCenter = toMapCoord(latestRef.current.user.coord, latestRef.current.mapStyle);
    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container,
        style: buildMapStyleSpec(latestRef.current.mapStyle),
        center: [initCenter.lng, initCenter.lat],
        zoom: 14.5,
        pitch: 42,
        bearing: 0,
        maxZoom: 18,
        minZoom: 3,
        attributionControl: { compact: true },
      });
    } catch (err) {
      container.innerHTML = `<div style="display:flex;height:100%;align-items:center;justify-content:center;padding:24px;text-align:center;color:#e2e8f0;background:#0b1120;"><div><div style="font-size:28px;">🗺️</div><div style="margin-top:8px;font-weight:800;">地图引擎初始化失败</div><div style="margin-top:4px;font-size:12px;color:#94a3b8;">${err instanceof Error ? escapeHtml(err.message) : 'WebGL 可能被系统暂停，请关闭后重新打开'}</div></div></div>`;
      return;
    }
    mapRef.current = map;

    const fogCanvas = document.createElement('canvas');
    fogCanvas.className = 'zen-fog-canvas';
    map.getCanvasContainer().appendChild(fogCanvas);
    fogCanvasRef.current = fogCanvas;

    const trailLayer = document.createElement('div');
    trailLayer.className = 'zen-trail-layer';
    map.getCanvasContainer().appendChild(trailLayer);
    trailLayerRef.current = trailLayer;
    // Lazy-mount ONLY the active motion engine (zero idle WebGL/V3 canvases under default V4)
    ensureActiveTrailEngine(latestRef.current.trailEngineMode);

    const archLayer = new ArchitecturalLandmarkLayer(ARCHITECTURAL_ASSETS, {
      styleId: latestRef.current.archStyle,
      lightingId: latestRef.current.archLighting,
      mapStyle: latestRef.current.mapStyle,
      visible: latestRef.current.showLandmarks,
    });
    archLayerRef.current = archLayer;

    const ensureArchLayerAttached = () => {
      if (!map.getLayer(archLayer.id)) {
        try {
          map.addLayer(archLayer);
        } catch {
          // Ignore if style is still switching
        }
      }
      archLayer.updateConfig({
        styleId: latestRef.current.archStyle,
        lightingId: latestRef.current.archLighting,
        mapStyle: latestRef.current.mapStyle,
        visible: latestRef.current.showLandmarks,
      });
    };

    const syncLandmarkZoomClass = () => {
      const wrapEl = wrapperRef.current;
      if (!wrapEl) return;
      const z = map.getZoom();
      const canShow3d =
        z >= 10.2 && !webglLostRef.current && Boolean(archLayerRef.current?.isReady());
      wrapEl.classList.toggle('zen-hide-landmarks', z < 5.5);
      wrapEl.classList.toggle('zen-landmarks-far-lod', !canShow3d);
      wrapEl.classList.toggle('zen-landmarks-3d-active', canShow3d);
    };

    const canvasEl = map.getCanvas();
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      webglLostRef.current = true;
      syncLandmarkZoomClass();
      onTileFallback?.('webgl');
    };
    const handleContextRestored = () => {
      webglLostRef.current = false;
      ensureArchLayerAttached();
      syncLandmarkZoomClass();
      onTileHealthy?.();
    };
    canvasEl.addEventListener('webglcontextlost', handleContextLost);
    canvasEl.addEventListener('webglcontextrestored', handleContextRestored);

    map.on('error', (ev) => {
      const msg = String((ev as { error?: { message?: string } })?.error?.message ?? '');
      if (/tile|fetch|network|failed|load/i.test(msg)) {
        const now = Date.now();
        const recent = tileErrorTimesRef.current.filter((t) => now - t < 8000);
        recent.push(now);
        tileErrorTimesRef.current = recent;
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          onTileFallback?.('offline');
        } else if (recent.length >= 3) {
          onTileFallback?.('tiles');
        }
      }
    });

    map.on('sourcedata', (ev) => {
      if (ev.isSourceLoaded && ev.sourceId && /amap|carto/i.test(ev.sourceId)) {
        tileErrorTimesRef.current = [];
        onTileHealthy?.();
      }
    });

    map.on('load', () => {
      ensureArchLayerAttached();
      syncOverlays();
      drawFog();
      drawTrails();
      syncLandmarkZoomClass();
      onMapReady?.();
    });

    map.on('style.load', () => {
      ensureArchLayerAttached();
      syncLandmarkZoomClass();
    });

    map.on('styledata', () => {
      ensureArchLayerAttached();
      syncLandmarkZoomClass();
      syncOverlays();
      drawFog();
      drawTrails();
    });

    map.on('move', () => {
      drawFog();
      drawTrails();
    });
    map.on('zoom', () => {
      drawFog();
      drawTrails();
      syncLandmarkZoomClass();
    });
    map.on('resize', () => {
      drawFog();
      drawTrails();
    });

    map.on('click', (e) => {
      const target = e.originalEvent.target as HTMLElement | null;
      if (target && target.closest('.maplibregl-marker')) return;
      if (latestRef.current.isSimWalk || latestRef.current.isPlacingWish) {
        const wgs = fromMapCoord({ lat: e.lngLat.lat, lng: e.lngLat.lng }, latestRef.current.mapStyle);
        latestRef.current.onMapClickCoord(wgs);
      } else {
        latestRef.current.onSelectFriend(null);
      }
    });

    return () => {
      friendMarkersRef.current.forEach((m) => m.remove());
      friendMarkersRef.current.clear();
      photoMarkersRef.current.forEach((m) => m.remove());
      photoMarkersRef.current.clear();
      wishlistMarkersRef.current.forEach((m) => m.remove());
      wishlistMarkersRef.current.clear();
      landmarkMarkersRef.current.forEach((m) => m.remove());
      landmarkMarkersRef.current.clear();
      pingMarkersRef.current.forEach((m) => m.remove());
      pingMarkersRef.current.clear();
      meMarkerRef.current?.remove();
      meMarkerRef.current = null;
      ghostMarkerRef.current?.remove();
      ghostMarkerRef.current = null;
      distBadgeMarkerRef.current?.remove();
      distBadgeMarkerRef.current = null;
      replayMarkerRef.current?.remove();
      replayMarkerRef.current = null;
      midpointMarkerRef.current?.remove();
      midpointMarkerRef.current = null;
      hangoutMarkerRef.current?.remove();
      hangoutMarkerRef.current = null;
      fogCanvas.remove();
      trailEngineRef.current?.dispose();
      trailEngineRef.current = null;
      trailV3EngineRef.current?.dispose();
      trailV3EngineRef.current = null;
      motionV4EngineRef.current?.destroy();
      motionV4EngineRef.current = null;
      archLayerRef.current = null;
      canvasEl.removeEventListener('webglcontextlost', handleContextLost);
      canvasEl.removeEventListener('webglcontextrestored', handleContextRestored);
      trailLayer.remove();
      map.remove();
      mapRef.current = null;
      fogCanvasRef.current = null;
      trailLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || currentStyleRef.current === mapStyle) return;
    const prevStyle = currentStyleRef.current;
    const curCenter = map.getCenter();
    const wgsCenter = fromMapCoord({ lat: curCenter.lat, lng: curCenter.lng }, prevStyle);
    const nextCenter = toMapCoord(wgsCenter, mapStyle);
    currentStyleRef.current = mapStyle;
    // Use diff: false so MapLibre cleanly tears down and emits style.load to re-attach the 3D custom layer
    map.setStyle(buildMapStyleSpec(mapStyle), { diff: false });
    map.jumpTo({ center: [nextCenter.lng, nextCenter.lat] });
  }, [mapStyle]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const targetPitch = fogEnabled ? 0 : pitch3d ? 42 : 0;
    map.easeTo({ pitch: targetPitch, duration: 420 });
    drawFog();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fogEnabled, pitch3d]);

  useEffect(() => {
    drawFog();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fogCells, mapStyle]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !cameraCommand) return;
    const p = toMapCoord(cameraCommand.coord, mapStyle);
    const defaultPitch = fogEnabled ? 0 : pitch3d ? 42 : 0;
    map.flyTo({
      center: [p.lng, p.lat],
      zoom: cameraCommand.zoom ?? Math.max(map.getZoom(), 14.8),
      pitch: cameraCommand.pitch ?? defaultPitch,
      duration: 750,
      essential: true,
    });
  }, [cameraCommand, mapStyle, fogEnabled, pitch3d]);

  // Sync Me marker & ghost/frozen marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const p = toMapCoord(user.coord, mapStyle);
    const vis = resolveVisibleLocation(user.coord, privacy);

    if (!meMarkerRef.current) {
      const root = document.createElement('div');
      root.className = 'zen-marker-root';
      root.innerHTML = `
        <div class="zen-marker-inner">
          <div class="zen-pulse-ring" style="background: rgba(99, 102, 241, 0.28); border: 2px solid rgba(129, 140, 248, 0.58);"></div>
          <div class="zen-status-chip" style="display:none; background:rgba(236,72,153,0.92); border-color:rgba(255,255,255,0.4);"></div>
          <div class="zen-avatar-bubble">
            <div class="zen-avatar-inner" style="background:#1e1b4b;"></div>
            <div class="zen-battery-badge"></div>
            <div class="zen-speed-badge" style="display:none;"></div>
            <div class="zen-mood-badge" style="display:none;"></div>
          </div>
          <div class="zen-marker-pointer"></div>
          <div class="zen-ground-dot"></div>
          <div class="zen-name-label"></div>
        </div>
      `;
      updateMeMarkerDom(root, user);
      const marker = new maplibregl.Marker({ element: root, anchor: 'bottom' })
        .setLngLat([p.lng, p.lat])
        .addTo(map);
      marker.getElement().classList.add('zen-marker-me');
      meMarkerRef.current = marker;
    } else {
      meMarkerRef.current.setLngLat([p.lng, p.lat]);
      updateMeMarkerDom(meMarkerRef.current.getElement() as HTMLDivElement, user);
    }

    if (vis.isFrozen && privacy.frozenCoord) {
      const gp = toMapCoord(privacy.frozenCoord, mapStyle);
      if (!ghostMarkerRef.current) {
        const el = document.createElement('div');
        el.className = 'zen-marker-root';
        el.innerHTML = `
          <div class="zen-marker-inner">
            <div class="zen-avatar-bubble" style="background: linear-gradient(135deg, #38bdf8, #0ea5e9); width:40px; height:40px; opacity:0.88;">
              <div class="zen-avatar-inner" style="font-size:19px;">🧊</div>
            </div>
            <div class="zen-ground-dot"></div>
            <div class="zen-name-label" style="background:rgba(14,165,233,0.85);">冻结位置</div>
          </div>
        `;
        ghostMarkerRef.current = new maplibregl.Marker({ element: el, anchor: 'bottom' })
          .setLngLat([gp.lng, gp.lat])
          .addTo(map);
      } else {
        ghostMarkerRef.current.setLngLat([gp.lng, gp.lat]);
      }
    } else if (ghostMarkerRef.current) {
      ghostMarkerRef.current.remove();
      ghostMarkerRef.current = null;
    }

    syncOverlays();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    user.coord,
    user.emoji,
    user.avatarUrl,
    user.name,
    user.colorFrom,
    user.colorTo,
    user.battery,
    user.isCharging,
    user.speedKmh,
    user.statusBubble,
    user.statusBubbleExpiresAt,
    user.moodSticker,
    privacy,
    mapStyle,
  ]);

  // Sync Friend markers & midpoint distance badge
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // Never plot real friends who have paused sharing or have no captured coordinate yet
    const drawableFriends = friends.filter(
      (f) => !(f.isRealFriend && (f.shareStatus === 'off' || f.capturedAtMs == null)),
    );
    const liveIds = new Set(drawableFriends.map((f) => f.id));
    friendMarkersRef.current.forEach((m, id) => {
      if (!liveIds.has(id)) {
        m.remove();
        friendMarkersRef.current.delete(id);
      }
    });

    drawableFriends.forEach((f) => {
      const p = toMapCoord(f.coord, mapStyle);
      const isSelected = f.id === selectedFriendId;
      const existing = friendMarkersRef.current.get(f.id);

      if (!existing) {
        const el = makeFriendMarkerDom(f, isSelected);
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          latestRef.current.onSelectFriend(f.id);
        });
        const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' })
          .setLngLat([p.lng, p.lat])
          .addTo(map);
        if (isSelected) marker.getElement().classList.add('zen-marker-selected');
        friendMarkersRef.current.set(f.id, marker);
      } else {
        existing.setLngLat([p.lng, p.lat]);
        updateFriendMarkerDom(existing.getElement() as HTMLDivElement, f, isSelected);
        existing.getElement().classList.toggle('zen-marker-selected', isSelected);
      }
    });

    const selFriend = selectedFriendId
      ? drawableFriends.find((f) => f.id === selectedFriendId)
      : null;
    if (selFriend) {
      const p1 = toMapCoord(user.coord, mapStyle);
      const p2 = toMapCoord(selFriend.coord, mapStyle);
      const midLng = (p1.lng + p2.lng) / 2;
      const midLat = (p1.lat + p2.lat) / 2;
      const distText = formatDistance(distanceMeters(user.coord, selFriend.coord));

      if (!distBadgeMarkerRef.current) {
        const badge = document.createElement('div');
        badge.className =
          'rounded-full border border-fuchsia-300/60 bg-slate-950/88 px-2.5 py-0.5 text-[11px] font-black text-fuchsia-200 shadow-lg pointer-events-none';
        badge.textContent = distText;
        distBadgeMarkerRef.current = new maplibregl.Marker({ element: badge, anchor: 'center' })
          .setLngLat([midLng, midLat])
          .addTo(map);
      } else {
        distBadgeMarkerRef.current.getElement().textContent = distText;
        distBadgeMarkerRef.current.setLngLat([midLng, midLat]);
      }
    } else if (distBadgeMarkerRef.current) {
      distBadgeMarkerRef.current.remove();
      distBadgeMarkerRef.current = null;
    }

    syncOverlays();
    drawTrails();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [friends, friendTrails, selectedFriendId, user.coord, mapStyle]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const activeIds = new Set(pingWaves.map((w) => w.id));
    pingMarkersRef.current.forEach((m, id) => {
      if (!activeIds.has(id)) {
        m.remove();
        pingMarkersRef.current.delete(id);
      }
    });

    pingWaves.forEach((w) => {
      if (pingMarkersRef.current.has(w.id)) return;
      const p = toMapCoord(w.coord, mapStyle);
      const el = document.createElement('div');
      el.style.pointerEvents = 'none';
      el.innerHTML = `
        <div style="position:relative;width:1px;height:1px;">
          <div class="zen-ping-wave" style="color:${w.color};"></div>
          <div class="zen-ping-wave" style="color:${w.color}; animation-delay:0.25s;"></div>
        </div>
      `;
      const marker = new maplibregl.Marker({ element: el, anchor: 'center' })
        .setLngLat([p.lng, p.lat])
        .addTo(map);
      pingMarkersRef.current.set(w.id, marker);
    });
  }, [pingWaves, mapStyle]);

  // Render Polaroid photo moment pins on map (bare outer marker root!)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const activeIds = new Set(photoMoments.map((pm) => pm.id));
    photoMarkersRef.current.forEach((m, id) => {
      if (!activeIds.has(id)) {
        m.remove();
        photoMarkersRef.current.delete(id);
      }
    });

    photoMoments.forEach((pm) => {
      const p = toMapCoord(pm.coord, mapStyle);
      const existing = photoMarkersRef.current.get(pm.id);
      if (existing) {
        existing.setLngLat([p.lng, p.lat]);
        return;
      }
      const el = document.createElement('div');
      el.className = 'zen-marker-root';
      el.innerHTML = `
        <div class="zen-photo-pin">
          <div class="zen-photo-card">
            <img src="${escapeHtml(pm.imageUrl)}" alt="" />
          </div>
          <div class="zen-marker-pointer" style="border-top-color:#fff;"></div>
          <div class="zen-ground-dot" style="background:#ec4899;"></div>
        </div>
      `;
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        latestRef.current.onSelectPhoto(pm);
      });
      const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' })
        .setLngLat([p.lng, p.lat])
        .addTo(map);
      photoMarkersRef.current.set(pm.id, marker);
    });
  }, [photoMoments, mapStyle]);

  // Render track playback glowing dot + polyline overlay
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (replayCoord) {
      const p = toMapCoord(replayCoord, mapStyle);
      if (!replayMarkerRef.current) {
        const el = document.createElement('div');
        el.style.pointerEvents = 'none';
        el.innerHTML = '<div class="zen-replay-dot"></div>';
        replayMarkerRef.current = new maplibregl.Marker({ element: el, anchor: 'center' })
          .setLngLat([p.lng, p.lat])
          .addTo(map);
      } else {
        replayMarkerRef.current.setLngLat([p.lng, p.lat]);
      }
    } else if (replayMarkerRef.current) {
      replayMarkerRef.current.remove();
      replayMarkerRef.current = null;
    }
    syncOverlays();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [replayCoord, trackPoints, mapStyle]);

  // Render meet-in-the-middle midpoint pin (bare outer marker root!)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (midpoint) {
      const p = toMapCoord(midpoint.coord, mapStyle);
      if (!midpointMarkerRef.current) {
        const el = document.createElement('div');
        el.className = 'zen-marker-root';
        el.innerHTML = `
          <div class="zen-midpoint-pin">
            <div class="zen-midpoint-bubble">💑 约会中点</div>
            <div class="zen-marker-pointer" style="border-top-color:#ec4899;"></div>
            <div class="zen-ground-dot" style="background:#ec4899;"></div>
          </div>
        `;
        midpointMarkerRef.current = new maplibregl.Marker({ element: el, anchor: 'bottom' })
          .setLngLat([p.lng, p.lat])
          .addTo(map);
      } else {
        midpointMarkerRef.current.setLngLat([p.lng, p.lat]);
      }
    } else if (midpointMarkerRef.current) {
      midpointMarkerRef.current.remove();
      midpointMarkerRef.current = null;
    }
    syncOverlays();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [midpoint, user.coord, friends, mapStyle]);

  // Render Hangout Mode flame pin when together (< 80m enter / 120m exit)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (hangout) {
      const p = toMapCoord(hangout.coord, mapStyle);
      if (!hangoutMarkerRef.current) {
        const el = document.createElement('div');
        el.className = 'zen-marker-root';
        el.innerHTML = `
          <div class="zen-flame-pin">
            <div class="zen-flame-aura"></div>
            <div class="zen-flame-badge">🔥 同框中</div>
          </div>
        `;
        hangoutMarkerRef.current = new maplibregl.Marker({ element: el, anchor: 'bottom' })
          .setLngLat([p.lng, p.lat])
          .addTo(map);
      } else {
        hangoutMarkerRef.current.setLngLat([p.lng, p.lat]);
      }
    } else if (hangoutMarkerRef.current) {
      hangoutMarkerRef.current.remove();
      hangoutMarkerRef.current = null;
    }
  }, [hangout, mapStyle]);

  // Render Couple Wishlist pins (bare outer marker root!)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const liveIds = new Set(wishlistPins.map((wp) => wp.id));
    wishlistMarkersRef.current.forEach((m, id) => {
      if (!liveIds.has(id)) {
        m.remove();
        wishlistMarkersRef.current.delete(id);
      }
    });

    wishlistPins.forEach((wp) => {
      const p = toMapCoord(wp.coord, mapStyle);
      const badgeHtml = `
        <div class="zen-wish-pin">
          <div class="zen-wish-badge ${wp.status === 'visited' ? 'visited' : ''}">
            <span>${escapeHtml(wp.emoji)}</span>
            <span>${escapeHtml(wp.title.slice(0, 8))}</span>
            ${wp.status === 'visited' ? '<span>✅</span>' : ''}
          </div>
          <div class="zen-marker-pointer" style="border-top-color:${wp.status === 'visited' ? '#10b981' : '#ec4899'};"></div>
          <div class="zen-ground-dot" style="background:${wp.status === 'visited' ? '#10b981' : '#ec4899'};"></div>
        </div>
      `;
      const existing = wishlistMarkersRef.current.get(wp.id);
      if (existing) {
        existing.setLngLat([p.lng, p.lat]);
        const el = existing.getElement() as HTMLDivElement;
        const key = `${wp.emoji}|${wp.title}|${wp.status}`;
        if (el.dataset.wishKey !== key) {
          el.dataset.wishKey = key;
          el.innerHTML = badgeHtml;
        }
        return;
      }
      const el = document.createElement('div');
      el.className = 'zen-marker-root';
      el.dataset.wishKey = `${wp.emoji}|${wp.title}|${wp.status}`;
      el.innerHTML = badgeHtml;
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const latest = wishlistPins.find((x) => x.id === wp.id) ?? wp;
        latestRef.current.onSelectWishlistPin(latest);
      });
      const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' })
        .setLngLat([p.lng, p.lat])
        .addTo(map);
      wishlistMarkersRef.current.set(wp.id, marker);
    });
  }, [wishlistPins, mapStyle]);

  // Sync 3D architectural landmark layer configuration
  useEffect(() => {
    const map = mapRef.current;
    const layer = archLayerRef.current;
    if (!map || !layer) return;
    layer.updateConfig({
      styleId: archStyle,
      lightingId: archLighting,
      mapStyle,
      visible: showLandmarks,
    });
    map.triggerRepaint();
  }, [archStyle, archLighting, mapStyle, showLandmarks]);

  // Render miniature illustrated SVG landmarks & universities (bare outer marker root, z=4 below avatars!)
  // For landmarks upgraded to real 3D WebGL geometry, show only a restrained clickable ground label pill.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!showLandmarks) {
      landmarkMarkersRef.current.forEach((m) => m.remove());
      landmarkMarkersRef.current.clear();
      return;
    }

    const visitedSet = new Set(visitedLandmarkIds);
    MAP_LANDMARKS.forEach((lm) => {
      const p = toMapCoord(lm.coord, mapStyle);
      const isVisited = visitedSet.has(lm.id);
      const is3D = ARCHITECTURAL_LANDMARK_IDS.has(lm.id);
      const html = is3D
        ? `
        <div class="zen-landmark-inner zen-landmark-3d">
          <div class="zen-landmark-svg zen-landmark-far-svg">${renderLandmarkSvg(lm.artId)}</div>
          <div class="zen-landmark-3d-dot"></div>
          <div class="zen-landmark-3d-label">${lm.kind === 'university' ? '🎓 ' : ''}${escapeHtml(lm.name)}${isVisited ? ' ✓' : ''}</div>
        </div>
      `
        : `
        <div class="zen-landmark-inner">
          <div class="zen-landmark-svg">${renderLandmarkSvg(lm.artId)}</div>
          <div class="zen-landmark-label">${lm.kind === 'university' ? '🎓 ' : ''}${escapeHtml(lm.name)}${isVisited ? ' ✅' : ''}</div>
        </div>
      `;
      const existing = landmarkMarkersRef.current.get(lm.id);
      if (existing) {
        existing.setLngLat([p.lng, p.lat]);
        const el = existing.getElement() as HTMLDivElement;
        const key = `${isVisited ? '1' : '0'}:${is3D ? '3d' : '2d'}`;
        if (el.dataset.visitedKey !== key) {
          el.dataset.visitedKey = key;
          el.innerHTML = html;
        }
        return;
      }
      const el = document.createElement('div');
      el.className = 'zen-marker-root';
      el.dataset.visitedKey = `${isVisited ? '1' : '0'}:${is3D ? '3d' : '2d'}`;
      el.innerHTML = html;
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        latestRef.current.onSelectLandmark(lm);
      });
      const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' })
        .setLngLat([p.lng, p.lat])
        .addTo(map);
      marker.getElement().classList.add('zen-marker-landmark');
      landmarkMarkersRef.current.set(lm.id, marker);
    });
  }, [showLandmarks, visitedLandmarkIds, mapStyle]);

  const wrapperClass =
    mapStyle === 'amap-dark'
      ? 'zen-map-dark'
      : mapStyle === 'amap-vivid'
        ? 'zen-map-vivid'
        : '';

  return (
    <div ref={wrapperRef} className={`relative h-full w-full ${wrapperClass}`}>
      <div
        ref={containerRef}
        className={`h-full w-full ${isSimWalk || isPlacingWish ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'}`}
      />
      {isPlacingWish ? (
        <div className="pointer-events-none fixed left-1/2 top-[98px] z-20 -translate-x-1/2 rounded-full border border-amber-400/60 bg-slate-950/85 px-3.5 py-1.5 text-[11px] font-bold text-amber-100 shadow-lg backdrop-blur-md">
          点击地图任意位置，插下一颗心愿钉 📌
        </div>
      ) : isSimWalk ? (
        <div className="pointer-events-none fixed left-1/2 top-[98px] z-20 -translate-x-1/2 rounded-full border border-sky-400/50 bg-slate-950/80 px-3 py-1 text-[11px] font-bold text-sky-200 shadow-lg backdrop-blur-md">
          点击地图任意位置，模拟漫步过去并擦开迷雾
        </div>
      ) : null}
    </div>
  );
};
