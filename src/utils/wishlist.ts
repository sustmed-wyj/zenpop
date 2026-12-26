import type { WishlistCategory, WishlistPin } from '../types';

export interface WishlistCategoryMeta {
  id: WishlistCategory;
  emoji: string;
  label: string;
  color: string;
}

export const WISHLIST_CATEGORIES: WishlistCategoryMeta[] = [
  { id: 'food', emoji: '🍜', label: '美食', color: '#f97316' },
  { id: 'date', emoji: '🎡', label: '约会', color: '#ec4899' },
  { id: 'park', emoji: '🌿', label: '公园', color: '#10b981' },
  { id: 'movie', emoji: '🎬', label: '影院', color: '#8b5cf6' },
  { id: 'travel', emoji: '✈️', label: '旅行', color: '#0ea5e9' },
];

export function getWishlistCategoryMeta(cat: WishlistCategory): WishlistCategoryMeta {
  return WISHLIST_CATEGORIES.find((c) => c.id === cat) ?? WISHLIST_CATEGORIES[0];
}

export function toggleWishlistStatus(
  pin: WishlistPin,
  nowMs: number = Date.now(),
): WishlistPin {
  if (pin.status === 'want') {
    return {
      ...pin,
      status: 'visited',
      visitedAtMs: nowMs,
    };
  }
  return {
    ...pin,
    status: 'want',
    visitedAtMs: null,
  };
}
