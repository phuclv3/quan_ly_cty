export type Theme = 'light' | 'dark' | 'pink';
export const THEMES: { k: Theme; nhan: string; mo: string }[] = [
  { k: 'light', nhan: 'Sáng', mo: 'Nền trắng, nhấn xanh lá.' },
  { k: 'dark', nhan: 'Tối', mo: 'Nền tối, dịu mắt khi làm việc ban đêm.' },
  { k: 'pink', nhan: 'Hồng', mo: 'Nền hồng nhạt, nhấn hồng đậm.' },
];
const KEY = 'app-theme';
const META: Record<Theme, string> = { light: '#ffffff', dark: '#141d29', pink: '#e91e78' };

export function themeHienTai(): Theme {
  try {
    const v = localStorage.getItem(KEY);
    if (v === 'light' || v === 'dark' || v === 'pink') return v;
  } catch { /* localStorage bị chặn */ }
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function datTheme(t: Theme, luu = true): void {
  document.documentElement.dataset['theme'] = t;
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', META[t]));
  if (luu) {
    try { localStorage.setItem(KEY, t); } catch { /* bỏ qua */ }
  }
}

/** Gọi trước khi bootstrap để tránh nháy giao diện. */
export function khoiTaoTheme(): void {
  datTheme(themeHienTai(), false);
}
