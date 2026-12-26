import type { LatLng } from '../types';
import { wgs84ToGcj02 } from './coordTransform';

export interface AmapUrlSet {
  androidUrl: string;
  iosUrl: string;
  webUrl: string;
}

export function buildAmapSearchUrls(wgsCoord: LatLng, keyword: string): AmapUrlSet {
  const gcj = wgs84ToGcj02(wgsCoord.lat, wgsCoord.lng);
  const encKw = encodeURIComponent(keyword.trim() || '美食');
  const lng = gcj.lng.toFixed(6);
  const lat = gcj.lat.toFixed(6);
  return {
    androidUrl: `androidamap://arroundpoi?sourceApplication=zenpop&keywords=${encKw}&lat=${lat}&lon=${lng}&dev=0`,
    iosUrl: `iosamap://poi?sourceApplication=zenpop&name=${encKw}&lat=${lat}&lon=${lng}&dev=0`,
    webUrl: `https://uri.amap.com/search?keyword=${encKw}&center=${lng},${lat}&callnative=1`,
  };
}

export function buildAmapNavUrls(wgsCoord: LatLng, destName: string): AmapUrlSet {
  const gcj = wgs84ToGcj02(wgsCoord.lat, wgsCoord.lng);
  const encName = encodeURIComponent(destName.trim() || '目的地');
  const lng = gcj.lng.toFixed(6);
  const lat = gcj.lat.toFixed(6);
  return {
    androidUrl: `androidamap://route/plan/?sourceApplication=zenpop&dlat=${lat}&dlon=${lng}&dname=${encName}&dev=0&t=2`,
    iosUrl: `iosamap://path?sourceApplication=zenpop&dlat=${lat}&dlon=${lng}&dname=${encName}&dev=0&t=2`,
    webUrl: `https://uri.amap.com/navigation?to=${lng},${lat},${encName}&mode=walk&src=zenpop&coordinate=gaode&callnative=1`,
  };
}

function launchAmapUrls(urls: AmapUrlSet): void {
  if (typeof window === 'undefined') return;
  const ua = navigator.userAgent || '';
  const isAndroid = /Android/i.test(ua);
  const isIOS = /iPhone|iPad|iPod/i.test(ua);

  if (!isAndroid && !isIOS) {
    window.open(urls.webUrl, '_blank', 'noopener,noreferrer');
    return;
  }

  const nativeUrl = isAndroid ? urls.androidUrl : urls.iosUrl;
  let didHide = false;
  const onVis = () => {
    if (document.visibilityState === 'hidden') didHide = true;
  };
  document.addEventListener('visibilitychange', onVis);

  const timer = window.setTimeout(() => {
    document.removeEventListener('visibilitychange', onVis);
    if (!didHide) {
      window.location.href = urls.webUrl;
    }
  }, 1100);

  try {
    window.location.href = nativeUrl;
  } catch {
    window.clearTimeout(timer);
    document.removeEventListener('visibilitychange', onVis);
    window.location.href = urls.webUrl;
  }
}

export function openAmapAroundSearch(wgsCoord: LatLng, keyword: string): void {
  launchAmapUrls(buildAmapSearchUrls(wgsCoord, keyword));
}

export function openAmapNavigation(wgsCoord: LatLng, destName: string): void {
  launchAmapUrls(buildAmapNavUrls(wgsCoord, destName));
}
