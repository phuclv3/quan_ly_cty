import { computed, signal } from '@angular/core';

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

const KEY_SAM = 'app-samurai';
/** Bật/tắt hoạt cảnh hai samurai đấu kiếm trên thanh trên (mặc định tắt — không hiện gì). Lưu ở localStorage. */
export const samuraiBat = signal((() => {
  try { return localStorage.getItem(KEY_SAM) === '1'; } catch { return false; }
})());
export function datSamurai(bat: boolean): void {
  if (bat && noelHienThi()) datNoel(muaNoel() ? 'tat' : 'tu-dong'); // một thời điểm chỉ một hoạt cảnh
  samuraiBat.set(bat);
  try { localStorage.setItem(KEY_SAM, bat ? '1' : '0'); } catch { /* bỏ qua */ }
}

// ── Hoạt cảnh Giáng sinh (Noel) ─────────────────────────────────────────
export type NoelCheDo = 'tu-dong' | 'bat' | 'tat';
const KEY_NOEL = 'app-noel';
const KEY_NOEL_NAM = 'app-noel-tat-nam';
/**
 * Chế độ Noel: 'tu-dong' (mặc định, hiện 19/12 → hết 26/12 giờ VN) · 'bat' (ép hiện) · 'tat'.
 * 'tat' đặt trong mùa chỉ có hiệu lực hết năm đó — năm sau tự bật lại theo ngày.
 */
export const noelCheDo = signal<NoelCheDo>((() => {
  try {
    const v = localStorage.getItem(KEY_NOEL);
    if (v === 'bat') return 'bat';
    if (v === 'tat' && localStorage.getItem(KEY_NOEL_NAM) === String(namVN())) return 'tat';
  } catch { /* localStorage bị chặn */ }
  return 'tu-dong';
})());
export function datNoel(c: NoelCheDo): void {
  noelCheDo.set(c);
  try {
    localStorage.setItem(KEY_NOEL, c);
    if (c === 'tat') localStorage.setItem(KEY_NOEL_NAM, String(namVN()));
  } catch { /* bỏ qua */ }
}
/** Noel đang hiển thị thật sự (đã tính cả lịch). */
export const noelHienThi = computed(() => {
  const c = noelCheDo();
  return c === 'bat' || (c === 'tu-dong' && muaNoel());
});
/** Samurai đang hiển thị thật sự: nhường chỗ khi Noel đang hiện. */
export const samuraiHien = computed(() => samuraiBat() && !noelHienThi());
/** Công tắc Noel ở Cấu hình: bật → tắt samurai; tắt trong mùa → nghỉ hết năm; tắt ngoài mùa → về tự động. */
export function datNoelBat(bat: boolean): void {
  if (bat) {
    datNoel(muaNoel() ? 'tu-dong' : 'bat');
    samuraiBat.set(false);
    try { localStorage.setItem(KEY_SAM, '0'); } catch { /* bỏ qua */ }
  } else {
    datNoel(muaNoel() ? 'tat' : 'tu-dong');
  }
}

function namVN(): number {
  return +(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric' }).format(new Date()));
}
/** Ngày hiện tại theo múi giờ Asia/Ho_Chi_Minh, không phụ thuộc múi giờ máy. */
function ngayVN(): { thang: number; ngay: number } {
  const p = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Ho_Chi_Minh', month: 'numeric', day: 'numeric' }).formatToParts(new Date());
  return { thang: +(p.find((x) => x.type === 'month')?.value ?? 0), ngay: +(p.find((x) => x.type === 'day')?.value ?? 0) };
}
/** Trong khoảng 19/12 → hết 26/12 (giờ Việt Nam)? */
export function trongMuaNoel(): boolean {
  const { thang, ngay } = ngayVN();
  return thang === 12 && ngay >= 19 && ngay <= 26;
}
/** Tín hiệu "đang trong mùa Noel", cập nhật định kỳ (qua nửa đêm không cần tải lại trang). */
export const muaNoel = signal(trongMuaNoel());
export function lamMoiMuaNoel(): void {
  const v = trongMuaNoel();
  if (muaNoel() !== v) muaNoel.set(v);
}
