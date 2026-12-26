export interface AvatarGradient {
  id: string;
  label: string;
  from: string;
  to: string;
}

export const AVATAR_GRADIENTS: AvatarGradient[] = [
  { id: 'pink-purple', label: '心动粉紫', from: '#ec4899', to: '#8b5cf6' },
  { id: 'sea-blue', label: '海盐蓝绿', from: '#06b6d4', to: '#3b82f6' },
  { id: 'sunset', label: '落日橘红', from: '#fb923c', to: '#f43f5e' },
  { id: 'matcha', label: '抹茶柠檬', from: '#10b981', to: '#84cc16' },
  { id: 'aurora', label: '极光星紫', from: '#6366f1', to: '#a855f7' },
  { id: 'peach', label: '蜜桃奶油', from: '#f472b6', to: '#fbbf24' },
];

/** Universally supported emojis across Windows, iOS, and Android. */
export const AVATAR_EMOJIS: string[] = [
  '😎', '🥰', '🦊', '🐱',
  '🐰', '🐼', '🐻', '🐶',
  '🐨', '🦄', '🐸', '🐧',
  '🦋', '🌸', '⚡', '🌙',
];

/**
 * Center-crop and compress an image file into a compact square JPEG data URL (~10–25KB),
 * ideal for storing locally and syncing directly inside Supabase / BroadcastChannel without a separate bucket.
 */
export function compressImageToAvatarDataUrl(
  file: File,
  size: number = 128,
  quality: number = 0.78,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取图片失败'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('图片格式不支持'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('无法创建画布'));
          return;
        }
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Compress a photo moment preserving aspect ratio (max edge `maxDim`, default 720px JPEG),
 * balancing crisp photo quality with fast Realtime sync (~45–95KB).
 */
export function compressPhotoMomentDataUrl(
  file: File,
  maxDim: number = 720,
  quality: number = 0.78,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取照片失败'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('不支持的图片格式'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('无法创建画布'));
          return;
        }
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/** Escape HTML text when injecting dynamic strings into MapLibre HTML markers. */
export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
