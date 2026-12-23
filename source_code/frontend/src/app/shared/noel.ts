import {
  ChangeDetectionStrategy, Component, DestroyRef, ElementRef, NgZone, afterNextRender, effect, inject, viewChild,
} from '@angular/core';
import { lamMoiMuaNoel, noelCheDo, noelHienThi } from '../core/theme';
import { Ui } from '../core/ui';

/* ───────────────────────── Dữ liệu hình học (tính một lần) ───────────────────────── */

function rng(seed: number): () => number {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const f1 = (n: number) => Math.round(n * 10) / 10;

interface Sample { x: number; y: number; a: number }
/** Dây thông: các nhịp võng nối các điểm neo; (x, y, độ võng). */
const NEO: [number, number, number][] = [[-6, 2, 13], [128, 6, 13], [262, 4, 12], [402, 6, 9], [562, 3, 8], [640, 6, 0]];

function dungDay() {
  const r = rng(7);
  const mau: Sample[] = [];
  let d = '';
  for (let i = 0; i < NEO.length - 1; i++) {
    const [x0, y0, s] = NEO[i], [x1, y1] = NEO[i + 1];
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2 + 2 * s;
    if (i === 0) d += `M${x0} ${y0}`;
    d += ` Q${cx} ${f1(cy)} ${x1} ${y1}`;
    const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 6);
    for (let k = 0; k < n; k++) {
      const t = k / n, u = 1 - t;
      const x = u * u * x0 + 2 * u * t * cx + t * t * x1;
      const y = u * u * y0 + 2 * u * t * cy + t * t * y1;
      const dx = 2 * u * (cx - x0) + 2 * t * (x1 - cx), dy = 2 * u * (cy - y0) + 2 * t * (y1 - cy);
      mau.push({ x, y, a: Math.atan2(dy, dx) });
    }
  }
  // lá thông: 3 sắc xanh (tối → sáng) + vài cành lớn rủ xuống
  const lop = ['', '', ''];
  mau.forEach((p, i) => {
    const dam = p.x < 90 ? 1.5 : 1;
    for (const side of [-1, 1]) {
      const k = r() < 0.5 ? 0 : r() < 0.6 ? 1 : 2;
      const ang = p.a + side * (0.6 + r() * 0.8) + (side > 0 ? 0.25 : -0.1);
      const len = (5 + r() * 5) * dam;
      lop[k] += `M${f1(p.x + Math.cos(p.a + side * 1.57) * 1.5)} ${f1(p.y + Math.sin(p.a + side * 1.57) * 1.5)}l${f1(Math.cos(ang) * len)} ${f1(Math.sin(ang) * len)}`;
    }
    if (i % 5 === 0) {
      const ang = p.a + (r() < 0.5 ? 1 : -1) * (0.9 + r() * 0.5);
      const len = 10 + r() * 6;
      lop[i % 2] += `M${f1(p.x)} ${f1(p.y)}l${f1(Math.cos(ang) * len)} ${f1(Math.sin(ang) * len + 4)}`;
    }
  });
  const yTai = (x: number) => mau.reduce((b, p) => (Math.abs(p.x - x) < Math.abs(b.x - x) ? p : b)).y;
  // đèn dọc dây
  const mauDen = ['y', 'r', 'o', 'g', 'y', 'r', 'b', 'o'];
  const den: { x: number; y: number; c: string; t: number; dl: number }[] = [];
  for (let x = 24, i = 0; x < 590; x += 25 + r() * 10, i++) {
    den.push({ x: f1(x), y: f1(yTai(x)), c: mauDen[i % mauDen.length], t: f1(3.4 + r() * 3.6), dl: -f1(r() * 7) });
  }
  const qua = Array.from({ length: 16 }, () => {
    const p = mau[Math.floor(r() * mau.length)];
    return { x: f1(p.x + (r() - 0.5) * 4), y: f1(p.y + (r() - 0.5) * 4) };
  });
  // vật treo (chỉ đặt trên vùng thanh menu bên trái để không đè logo / nút ☰)
  const treo = (x: number, len: number, kieu: string, to: number, sm = false) => ({ x, y: f1(yTai(x)), len, kieu, sm, t: f1(5.5 + r() * 3.5), dl: -f1(r() * 8), to });
  return {
    d, lop,
    den, qua,
    treo: [
      treo(46, 3, 'chauD', 7, true), treo(94, 3, 'chuong', 0), treo(140, 2, 'sao', 0), treo(184, 3, 'chauV', 7),
      treo(226, 3, 'chauB', 6), treo(256, 2, 'chauD', 5),
    ],
  };
}
const DAY = dungDay();

/** Một tầng lá có mép rìa lượn sóng. */
function tang(ax: number, ay: number, by: number, hw: number, n: number): string {
  const w = (2 * hw) / n;
  let d = `M${ax} ${ay} Q${f1(ax - hw * 0.42)} ${f1(ay + (by - ay) * 0.6)} ${ax - hw} ${by - 2}`;
  for (let i = 0; i < n; i++) {
    const x0 = ax - hw + i * w;
    d += ` Q${f1(x0 + w / 2)} ${by + 9} ${f1(x0 + w)} ${by - 2}`;
  }
  return d + ` Q${f1(ax + hw * 0.42)} ${f1(ay + (by - ay) * 0.6)} ${ax} ${ay}Z`;
}
function dungCay() {
  const r = rng(21);
  const CX = 62;
  const defs = [[34, 80, 25, 3], [52, 104, 35, 4], [72, 130, 45, 5], [94, 156, 55, 6]];
  const tiers = defs.map(([ay, by, hw, n]) => ({ d: tang(CX, ay, by, hw, n), by, hw }));
  const tuyet: { x: number; y: number; rx: number; ry: number }[] = [];
  tiers.forEach((t, i) => {
    const n = [3, 4, 5, 6][i];
    const w = (2 * t.hw) / n;
    for (let k = 0; k < n; k++) tuyet.push({ x: f1(CX - t.hw + w * (k + 0.5)), y: t.by - 1.5, rx: f1(w * 0.42), ry: f1(2.6 + r() * 1.4) });
    tuyet.push({ x: CX - t.hw * 0.42, y: f1(defs[i][0] + (t.by - defs[i][0]) * 0.34), rx: 6, ry: 2.8 });
    tuyet.push({ x: CX + t.hw * 0.34, y: f1(defs[i][0] + (t.by - defs[i][0]) * 0.42), rx: 5, ry: 2.4 });
  });
  // dây đèn quấn quanh từng tầng + bóng đèn (x0, y0, x1, y1, điểm điều khiển y)
  const dayDen = [[40, 56, 84, 56, 76], [31, 80, 93, 80, 104], [21, 106, 103, 106, 134]];
  const cs = ['y', 'r', 'g', 'o', 'b', 'y'];
  let ci = 0;
  const den: { x: number; y: number; c: string; t: number; dl: number }[] = [];
  const mk = (x: number, y: number) => den.push({ x: f1(x), y: f1(y), c: cs[ci++ % cs.length], t: f1(3.2 + r() * 3.8), dl: -f1(r() * 7) });
  let dd = '';
  dayDen.forEach(([x0, y0, x1, y1, cy]) => {
    dd += `M${x0} ${y0} Q${(x0 + x1) / 2} ${cy} ${x1} ${y1} `;
    for (let k = 0; k < 5; k++) {
      const t = (k + 0.5) / 5, u = 1 - t;
      mk(u * u * x0 + 2 * u * t * ((x0 + x1) / 2) + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1);
    }
  });
  [[22, 134], [102, 132], [62, 152]].forEach(([x, y]) => mk(x, y));
  void CX;
  return { tiers, tuyet, den, dd };
}
const CAY = dungCay();
const SAO_TOP = (() => {
  const cx = 62, cy = 30, R = 11, r = 4.7;
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r : R;
    d += `${i ? 'L' : 'M'}${f1(cx + Math.cos(a) * rr)} ${f1(cy + Math.sin(a) * rr)}`;
  }
  return d + 'Z';
})();

const TUAN_LOC = [
  { x: 296, y: 108, s: 0.62, dur: 0.62, dl: -0.18, lead: false, c: 1 },
  { x: 331, y: 103, s: 0.64, dur: 0.56, dl: -0.41, lead: false, c: 0 },
  { x: 366, y: 98, s: 0.68, dur: 0.6, dl: -0.07, lead: true, c: 1 },
];
const CHAU = [
  { x: 42, y: 70, r: 4.2, g: 'R' }, { x: 80, y: 64, r: 3.8, g: 'G' }, { x: 58, y: 90, r: 4.6, g: 'S' }, { x: 84, y: 98, r: 4.6, g: 'R' },
  { x: 40, y: 115, r: 5, g: 'G' }, { x: 66, y: 116, r: 4.8, g: 'R' }, { x: 94, y: 120, r: 5, g: 'S' }, { x: 30, y: 142, r: 5.2, g: 'R' },
  { x: 58, y: 142, r: 5.2, g: 'S' }, { x: 88, y: 146, r: 5.2, g: 'G' }, { x: 112, y: 140, r: 5, g: 'R' }, { x: 62, y: 60, r: 3.8, g: 'R' },
];
const HAT = Array.from({ length: 9 }, (_, i) => {
  const r = rng(40 + i);
  return { y: f1((r() - 0.5) * 16), dy: f1((r() - 0.3) * 10), dl: -f1(i * 0.34 + r() * 0.2), dur: f1(2.1 + r() * 0.7), s: f1(0.8 + r() * 0.9) };
});

/* ───────────────────────── Cảnh trang trí (chỉ tồn tại khi đang hiện) ───────────────────────── */

@Component({
  selector: 'app-noel-canh',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: contents; }
    .nl { position: fixed; z-index: 61; pointer-events: none; user-select: none; }
    .nl svg { display: block; width: 100%; height: auto; overflow: visible; }
    .nl .o { width: 100%; }
    canvas { position: fixed; left: 0; top: 0; width: 100vw; height: 100vh; z-index: 62; pointer-events: none; }
    .nl-top { left: 0; top: 0; width: 600px; }
    .nl-bot { left: 0; bottom: 0; width: 330px; }

    /* ánh sáng: thở chậm, mỗi bóng một nhịp + độ trễ riêng */
    .gl { animation: nl-tho var(--t, 4s) ease-in-out infinite; animation-delay: var(--d, 0s); opacity: .4; }
    @keyframes nl-tho { 0%, 100% { opacity: .32; } 38% { opacity: 1; } 62% { opacity: .72; } }
    .sao-top { transform-origin: 62px 30px; animation: nl-sao 5.2s ease-in-out infinite; }
    @keyframes nl-sao { 0%, 100% { opacity: .55; transform: scale(.94); } 50% { opacity: 1; transform: scale(1.08); } }

    /* gió: vật treo đung đưa nhẹ quanh điểm treo */
    .tr { transform-origin: 0 0; animation: nl-lac var(--t, 6s) ease-in-out infinite; animation-delay: var(--d, 0s); }
    @keyframes nl-lac { 0%, 100% { transform: rotate(-2.6deg); } 50% { transform: rotate(2.6deg); } }

    /* mỗi cảnh = lớp tĩnh (vẽ một lần) + lớp động nhỏ; đung đưa / bay bằng transform trên div (chạy trên GPU) */
    .L { will-change: transform; }
    .o { position: absolute; left: 0; top: 0; }
    .cw, .fly, .fl2, .fl3 { position: absolute; inset: 0; }
    .cw { transform-origin: 15.5% 94%; animation: nl-cay 9s ease-in-out infinite; }
    @keyframes nl-cay { 0%, 100% { transform: rotate(-.45deg); } 50% { transform: rotate(.45deg); } }
    .fly { animation: nl-fx 11s ease-in-out infinite alternate; }
    .fl2 { animation: nl-fy 4.6s ease-in-out infinite alternate; }
    .fl3 { transform-origin: 44% 61%; animation: nl-fr 7.3s ease-in-out infinite alternate; }
    @keyframes nl-fx { from { transform: translateX(-5px); } to { transform: translateX(8px); } }
    @keyframes nl-fy { from { transform: translateY(-3.5px); } to { transform: translateY(4px); } }
    @keyframes nl-fr { from { transform: rotate(-1.4deg); } to { transform: rotate(1.4deg); } }

    /* tuần lộc: đùi + cẳng chân + nhún thân + gật đầu; mỗi con một nhịp riêng */
    .dr { animation: nl-nhun var(--dur) ease-in-out infinite alternate; animation-delay: var(--dl); }
    @keyframes nl-nhun { from { transform: translateY(-1.8px); } to { transform: translateY(1.6px); } }
    .dd { transform-origin: 12px -6px; animation: nl-gat calc(var(--dur) * 2) ease-in-out infinite; animation-delay: var(--dl); }
    @keyframes nl-gat { 0%, 100% { transform: rotate(-2.5deg); } 50% { transform: rotate(3deg); } }
    .th { transform-origin: 0 0; animation: nl-th var(--dur) ease-in-out infinite alternate; animation-delay: calc(var(--dl) + var(--p, 0s)); }
    .sh { transform-origin: 0 12px; animation: nl-sh calc(var(--dur) * 2) ease-in-out infinite; animation-delay: calc(var(--dl) + var(--p, 0s)); }
    @keyframes nl-th { from { transform: rotate(-32deg); } to { transform: rotate(34deg); } }
    @keyframes nl-sh { 0% { transform: rotate(10deg); } 50% { transform: rotate(14deg); } 78% { transform: rotate(58deg); } 100% { transform: rotate(10deg); } }

    /* ông già Noel: thân lắc nhẹ theo nhịp xe, mũ rung theo sau */
    .sa { transform-origin: 6px 4px; animation: nl-sa 2.6s ease-in-out infinite alternate; }
    @keyframes nl-sa { from { transform: rotate(-1.6deg); } to { transform: rotate(1.8deg); } }
    .dau { transform-origin: 0 -20px; animation: nl-dau 2.6s ease-in-out infinite alternate-reverse; }
    @keyframes nl-dau { from { transform: rotate(-1.5deg); } to { transform: rotate(1.5deg); } }
    .pom { transform-origin: 15px -34px; animation: nl-pom 1.7s ease-in-out infinite alternate; }
    @keyframes nl-pom { from { transform: rotate(-9deg); } to { transform: rotate(11deg); } }

    /* hạt sáng bay phía sau xe */
    .hat { opacity: 0; animation: nl-hat var(--dur) linear infinite; animation-delay: var(--dl); }
    @keyframes nl-hat {
      0% { opacity: 0; transform: translate(0, 0) scale(.5); }
      14% { opacity: .95; }
      100% { opacity: 0; transform: translate(-62px, var(--dy)) scale(.2); }
    }

    :host(.an) *, :host(.an) .gl { animation-play-state: paused !important; }

    /* thanh menu thu gọn / màn hình hẹp: dây đèn dẹt, bỏ vật treo để không đè logo, nút ☰ */
    .nl-top.thap svg { transform: scaleY(.42); transform-origin: 0 0; }
    .nl-top.thap .treo { display: none; }
    @media (max-width: 1100px) { .nl-top { width: 480px; } .nl-bot { width: 290px; } }
    @media (max-width: 900px) {
      .nl-top { width: 380px; }
      .nl-top svg { transform: scaleY(.42); transform-origin: 0 0; }
      .nl-top .treo { display: none; }
      .nl-bot { bottom: calc(var(--tab-h, 64px) + var(--safe-b, 0px)); width: 215px; opacity: .96; }
    }
    @media (max-width: 640px) { .nl-top { width: 300px; } .nl-bot { display: none; } }
    @media (max-height: 560px) { .nl-bot { display: none; } }
    @media (prefers-reduced-motion: reduce) {
      * { animation: none !important; }
      .gl { opacity: .85; }
      canvas, .hat { display: none; }
    }
  `,
  template: `
    <!-- gradient dùng chung -->
    <svg width="0" height="0" style="position:absolute" aria-hidden="true">
      <defs>
        <radialGradient id="nl-glY"><stop offset="0" stop-color="#ffd877" stop-opacity=".95"/><stop offset=".35" stop-color="#ffc24d" stop-opacity=".45"/><stop offset="1" stop-color="#ffb02e" stop-opacity="0"/></radialGradient>
        <radialGradient id="nl-glR"><stop offset="0" stop-color="#ff8a7a" stop-opacity=".95"/><stop offset=".35" stop-color="#ff5a48" stop-opacity=".45"/><stop offset="1" stop-color="#ff3b2b" stop-opacity="0"/></radialGradient>
        <radialGradient id="nl-glO"><stop offset="0" stop-color="#ffb26b" stop-opacity=".95"/><stop offset=".35" stop-color="#ff9140" stop-opacity=".45"/><stop offset="1" stop-color="#ff7a1f" stop-opacity="0"/></radialGradient>
        <radialGradient id="nl-glG"><stop offset="0" stop-color="#a8f0a0" stop-opacity=".95"/><stop offset=".35" stop-color="#6fdc7a" stop-opacity=".42"/><stop offset="1" stop-color="#43c75a" stop-opacity="0"/></radialGradient>
        <radialGradient id="nl-glB"><stop offset="0" stop-color="#a9e4ff" stop-opacity=".95"/><stop offset=".35" stop-color="#6cc8ff" stop-opacity=".42"/><stop offset="1" stop-color="#3fa9f0" stop-opacity="0"/></radialGradient>
        <radialGradient id="nl-bR" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ff8f84"/><stop offset=".35" stop-color="#e5352f"/><stop offset="1" stop-color="#8f1514"/></radialGradient>
        <radialGradient id="nl-bG" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff3b0"/><stop offset=".35" stop-color="#f2bf2f"/><stop offset="1" stop-color="#a8730a"/></radialGradient>
        <radialGradient id="nl-bS" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".4" stop-color="#cfd8e3"/><stop offset="1" stop-color="#7d8aa0"/></radialGradient>
        <linearGradient id="nl-lv" x1="0" x2="1"><stop offset="0" stop-color="#46b866"/><stop offset=".55" stop-color="#2a9552"/><stop offset="1" stop-color="#17703c"/></linearGradient>
        <linearGradient id="nl-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe58a"/><stop offset=".5" stop-color="#f0b429"/><stop offset="1" stop-color="#b87a0b"/></linearGradient>
        <linearGradient id="nl-red" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0473f"/><stop offset="1" stop-color="#a5161b"/></linearGradient>
        <linearGradient id="nl-fur" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c58a50"/><stop offset="1" stop-color="#8e592b"/></linearGradient>
        <linearGradient id="nl-skin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe0c4"/><stop offset="1" stop-color="#f3b996"/></linearGradient>
        <linearGradient id="nl-bear" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#dfe6ee"/></linearGradient>
        <linearGradient id="nl-snow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#e2edf6"/></linearGradient>
        <radialGradient id="nl-ground"><stop offset="0" stop-color="#0d3a24" stop-opacity=".32"/><stop offset="1" stop-color="#0d3a24" stop-opacity="0"/></radialGradient>
        <radialGradient id="nl-star"><stop offset="0" stop-color="#fff3b8" stop-opacity=".95"/><stop offset=".4" stop-color="#ffd24a" stop-opacity=".4"/><stop offset="1" stop-color="#ffc21a" stop-opacity="0"/></radialGradient>
      </defs>
    </svg>

    <!-- ═════ Góc trên trái: dây thông ═════ -->
    <div class="nl nl-top" [class.thap]="ui.sideCollapsed()" aria-hidden="true">
      <svg class="L" viewBox="0 0 640 60" xmlns="http://www.w3.org/2000/svg">
        <path [attr.d]="g.d" fill="none" stroke="#0b2a1a" stroke-opacity=".16" stroke-width="9" stroke-linecap="round" transform="translate(1.5 4)"/>
        <path [attr.d]="g.d" fill="none" stroke="#145a30" stroke-width="7" stroke-linecap="round"/>
        <path [attr.d]="g.lop[0]" fill="none" stroke="#15663a" stroke-width="2.3" stroke-linecap="round"/>
        <path [attr.d]="g.lop[1]" fill="none" stroke="#23924f" stroke-width="2.1" stroke-linecap="round"/>
        <path [attr.d]="g.lop[2]" fill="none" stroke="#4dc072" stroke-width="1.7" stroke-linecap="round"/>
        @for (q of g.qua; track $index) { <circle [attr.cx]="q.x" [attr.cy]="q.y" r="2.1" fill="#d92d2a"/><circle [attr.cx]="q.x - .6" [attr.cy]="q.y - .7" r=".7" fill="#fff" opacity=".7"/> }

        <!-- nơ đỏ ở góc -->
        <g class="treo">
          <g>
            <path d="M8 6 L-2 30 L5 26 L9 36 L13 10Z" fill="#b91c1f"/>
            <path d="M12 8 L26 32 L19 27 L15 37 L11 10Z" fill="#d6302f"/>
          </g>
        </g>
        <g>
          <path d="M10 8 C-4 -4 -6 20 9 12Z" fill="url(#nl-red)"/><path d="M10 8 C24 -5 28 18 11 12Z" fill="url(#nl-red)"/>
          <circle cx="10" cy="10" r="4" fill="#a5161b"/><circle cx="9" cy="9" r="1.4" fill="#ff8d84" opacity=".8"/>
        </g>

      </svg>
      <svg class="L o" viewBox="0 0 640 60" xmlns="http://www.w3.org/2000/svg">
        <!-- bóng đèn: mỗi bóng một nhịp thở riêng -->
        @for (b of g.den; track $index) {
          <g [attr.transform]="'translate(' + b.x + ' ' + b.y + ')'">
            <circle class="gl" cy="8" r="11" [attr.fill]="'url(#nl-gl' + b.c.toUpperCase() + ')'" [style.--t]="b.t + 's'" [style.--d]="b.dl + 's'"/>
            <line y1="0" y2="4" stroke="#0e3d22" stroke-width="1.1"/>
            <rect x="-1.7" y="3" width="3.4" height="3" rx=".8" fill="#0e3d22"/>
            <path d="M-2.4 5.6 Q-3.4 10.8 0 11.8 Q3.4 10.8 2.4 5.6Z" [attr.fill]="b.c === 'y' ? '#ffd35c' : b.c === 'r' ? '#ff5a4a' : b.c === 'o' ? '#ff9a45' : b.c === 'g' ? '#6fdc7a' : '#6cc8ff'"/>
            <ellipse cx="-.8" cy="7.6" rx=".7" ry="1.4" fill="#fff" opacity=".75"/>
          </g>
        }

        <!-- vật treo (đặt trên vùng thanh menu) -->
        @for (t of g.treo; track $index) {
          <g class="treo" [class.sm]="t.sm" [attr.transform]="'translate(' + t.x + ' ' + t.y + ')'">
            <ellipse [attr.cx]="4" [attr.cy]="t.len + 9" rx="6" ry="2" fill="#0b2a1a" opacity=".13"/>
            <g class="tr" [style.--t]="t.t + 's'" [style.--d]="t.dl + 's'">
              <line x1="0" y1="0" x2="0" [attr.y2]="t.len" stroke="#a48a3c" stroke-width="1"/>
              @switch (t.kieu) {
                @case ('chuong') {
                  <g [attr.transform]="'translate(0 ' + t.len + ')'">
                    <path d="M-7 12 Q-7 0 0 0 Q7 0 7 12 L9 14 L-9 14Z" fill="url(#nl-gold)"/>
                    <path d="M-4 3 Q-6 8 -5.4 12" stroke="#fff6c4" stroke-width="1.3" fill="none" opacity=".8"/>
                    <circle cx="0" cy="16.4" r="2.2" fill="#b87a0b"/>
                    <path d="M-4 0 Q0 -4 4 0" stroke="#d92d2a" stroke-width="2" fill="none"/>
                  </g>
                }
                @case ('sao') {
                  <path [attr.transform]="'translate(0 ' + (t.len + 8) + ')'" d="M0 -8 L2.4 -2.5 8 -2.2 3.6 1.6 5 7.4 0 4.2 -5 7.4 -3.6 1.6 -8 -2.2 -2.4 -2.5Z" fill="url(#nl-gold)" stroke="#b87a0b" stroke-width=".6"/>
                }
                @default {
                  <g [attr.transform]="'translate(0 ' + (t.len + t.to) + ')'">
                    <rect x="-2.6" [attr.y]="-t.to - 2.6" width="5.2" height="3.4" rx=".8" fill="#e8c250"/>
                    <circle r="9" [attr.fill]="t.kieu === 'chauD' ? 'url(#nl-bR)' : t.kieu === 'chauV' ? 'url(#nl-bG)' : 'url(#nl-bS)'" [attr.transform]="'scale(' + (t.to / 9 + .05) + ')'"/>
                    <ellipse [attr.cx]="-t.to * .32" [attr.cy]="-t.to * .36" [attr.rx]="t.to * .26" [attr.ry]="t.to * .16" fill="#fff" opacity=".6" transform="rotate(-30)"/>
                  </g>
                }
              }
            </g>
          </g>
        }
      </svg>
    </div>

    <!-- ═════ Góc dưới trái: cây thông + xe tuần lộc ═════ -->
    <div class="nl nl-bot" aria-hidden="true">
      <svg class="L" viewBox="0 0 400 170" xmlns="http://www.w3.org/2000/svg">
        <!-- nền tuyết + bóng đổ trên mặt đất -->
        <ellipse cx="70" cy="165" rx="92" ry="10" fill="url(#nl-snow)"/>
        <ellipse cx="62" cy="163" rx="66" ry="8" fill="url(#nl-ground)"/>

        <!-- hộp quà dưới gốc -->
        <g>
          <ellipse cx="128" cy="162" rx="22" ry="3.4" fill="#0d3a24" opacity=".2"/>
          <g><rect x="104" y="142" width="22" height="19" fill="#2f6fd6"/><path d="M104 142 L110 137 L132 137 L126 142Z" fill="#6aa3f5"/><path d="M126 142 L132 137 L132 156 L126 161Z" fill="#1f4ea3"/>
             <rect x="113" y="142" width="4" height="19" fill="#ffd24a"/><path d="M113 142 L119 137 L123 137 L117 142Z" fill="#ffe488"/>
             <path d="M115 137 C108 128 106 135 115 137 C124 128 124 135 115 137Z" fill="none" stroke="#ffd24a" stroke-width="2"/></g>
          <g><rect x="124" y="148" width="17" height="13" fill="#d92d2a"/><path d="M124 148 L128 144 L145 144 L141 148Z" fill="#ff7a6e"/><path d="M141 148 L145 144 L145 157 L141 161Z" fill="#8f1514"/>
             <rect x="131" y="148" width="3" height="13" fill="#fff"/><path d="M131 148 L135 144 L138 144 L134 148Z" fill="#ececec"/></g>
          <g><rect x="6" y="148" width="19" height="13" fill="#e0a21a"/><path d="M6 148 L10 144 L29 144 L25 148Z" fill="#ffd56a"/><path d="M25 148 L29 144 L29 157 L25 161Z" fill="#9a6a0c"/>
             <rect x="14" y="148" width="3.5" height="13" fill="#d92d2a"/><path d="M14 148 L18 144 L21.500 144 L17.500 148Z" fill="#ff8d84"/></g>
        </g>

      </svg>
      <div class="cw">
      <svg class="L" viewBox="0 0 400 170" xmlns="http://www.w3.org/2000/svg">
        <!-- cây thông -->
        <g>
          <rect x="55" y="152" width="14" height="12" rx="2" fill="#6a4423"/><rect x="55" y="152" width="5" height="12" fill="#8a5c32"/>
          @for (t of cay.tiers.slice().reverse(); track $index) {
            <path [attr.d]="t.d" fill="#05301a" opacity=".33" transform="translate(0 4)"/>
            <path [attr.d]="t.d" fill="url(#nl-lv)"/>
            <path [attr.d]="t.d" fill="none" stroke="#0e5a2f" stroke-width=".8" opacity=".5"/>
          }
          <!-- tuyết phủ trên cành -->
          @for (s of cay.tuyet; track $index) { <ellipse [attr.cx]="s.x" [attr.cy]="s.y" [attr.rx]="s.rx" [attr.ry]="s.ry" fill="#fff" opacity=".93"/> }
          <path d="M62 34 Q57 40 54 46 Q60 44 62 46 Q64 44 70 46 Q67 40 62 34Z" fill="#fff" opacity=".95"/>
          <!-- dây đèn quấn quanh -->
          <path [attr.d]="cay.dd" fill="none" stroke="#0a3a1f" stroke-width="1.2" opacity=".75"/>
          @for (b of cay.den; track $index) {
            <circle [attr.cx]="b.x" [attr.cy]="b.y" r="1.9" [attr.fill]="b.c === 'y' ? '#ffe27a' : b.c === 'r' ? '#ff6a5a' : b.c === 'o' ? '#ffa655' : b.c === 'g' ? '#7fe68a' : '#7fd2ff'"/>
          }
          <!-- quả châu -->
          @for (c of chau; track $index) {
            <circle [attr.cx]="c.x + 1" [attr.cy]="c.y + 2" [attr.r]="c.r" fill="#05301a" opacity=".25"/>
            <circle [attr.cx]="c.x" [attr.cy]="c.y" [attr.r]="c.r" [attr.fill]="'url(#nl-b' + c.g + ')'"/>
            <ellipse [attr.cx]="c.x - c.r * .3" [attr.cy]="c.y - c.r * .35" [attr.rx]="c.r * .3" [attr.ry]="c.r * .18" fill="#fff" opacity=".65"/>
          }
          <!-- ngôi sao đỉnh -->
          <path [attr.d]="saoTop" fill="url(#nl-gold)" stroke="#d9960f" stroke-width=".8" stroke-linejoin="round"/>
          <path d="M62 24 L63.800 29 L62 30 Z" fill="#fff8d0" opacity=".8"/>
        </g>

      </svg>
      <svg class="L o" viewBox="0 0 400 170" xmlns="http://www.w3.org/2000/svg">
        <circle class="sao-top" cx="62" cy="30" r="26" fill="url(#nl-star)"/>
        @for (b of cay.den; track $index) {
          <circle class="gl" [attr.cx]="b.x" [attr.cy]="b.y" r="8" [attr.fill]="'url(#nl-gl' + b.c.toUpperCase() + ')'" [style.--t]="b.t + 's'" [style.--d]="b.dl + 's'"/>
        }
      </svg>
      </div>
      <!-- đoàn xe: bay lượn nhẹ (div bọc chạy transform bằng GPU) -->
      <div class="fly"><div class="fl2"><div class="fl3">
      <svg class="L o" viewBox="0 0 400 170" xmlns="http://www.w3.org/2000/svg">
          <!-- hạt sáng phía sau xe -->
          <g transform="translate(132 112)">
            @for (h of hat; track $index) {
              <g class="hat" [style.--dur]="h.dur + 's'" [style.--dl]="h.dl + 's'" [style.--dy]="h.dy + 'px'">
                @if ($index % 3 === 0) {
                  <path [attr.transform]="'translate(0 ' + h.y + ') scale(' + h.s + ')'" d="M0 -3 L.9 -.9 3 0 .9 .9 0 3 -.9 .9 -3 0 -.9 -.9Z" fill="#fff6c8"/>
                } @else {
                  <circle [attr.cy]="h.y" [attr.r]="h.s" fill="#ffe08a"/>
                }
              </g>
            }
          </g>

          <!-- dây kéo -->
          <path d="M210 118 Q236 124 296 112 M236 122 Q268 114 331 108 M268 114 Q300 108 366 103" fill="none" stroke="#6b4a26" stroke-width="1.2"/>
          <path d="M214 98 Q246 106 300 101 Q330 99 366 98" fill="none" stroke="#c9302c" stroke-width="1.3"/>

          <!-- tuần lộc -->
          @for (d of tuanLoc; track $index) {
            <g [attr.transform]="'translate(' + d.x + ' ' + d.y + ') scale(' + d.s + ')'">
              <g class="dr" [style.--dur]="d.dur + 's'" [style.--dl]="d.dl + 's'">
                <!-- chân xa (tối) -->
                <g transform="translate(-10 5)"><g class="th" style="--p:-.12s"><path d="M-2.600 0 L2.600 0 L1.800 12 L-1.800 12Z" fill="#6c4020"/><g class="sh"><path d="M-1.800 11 L1.800 11 L1.200 24 L-1.200 24Z" fill="#6c4020"/><rect x="-2" y="23.500" width="4" height="2.800" rx="1" fill="#2a1a0e"/></g></g></g>
                <g transform="translate(10 5)"><g class="th" style="--p:-.34s"><path d="M-2.600 0 L2.600 0 L1.800 12 L-1.800 12Z" fill="#6c4020"/><g class="sh"><path d="M-1.800 11 L1.800 11 L1.200 24 L-1.200 24Z" fill="#6c4020"/><rect x="-2" y="23.500" width="4" height="2.800" rx="1" fill="#2a1a0e"/></g></g></g>
                <!-- đuôi + thân -->
                <circle cx="-16.500" cy="-3" r="3.300" fill="#fff"/>
                <ellipse cx="0" cy="0" rx="16.500" ry="8.800" fill="url(#nl-fur)"/>
                <ellipse cx="2" cy="5.200" rx="11" ry="3.400" fill="#ecd3ac" opacity=".85"/>
                <ellipse cx="-9" cy="0" rx="7" ry="6.500" fill="#5e3515" opacity=".16"/>
                <!-- chân gần -->
                <g transform="translate(-10 5)"><g class="th" style="--p:0s"><path d="M-2.800 0 L2.800 0 L1.900 12 L-1.900 12Z" fill="#a8703a"/><g class="sh"><path d="M-1.900 11 L1.900 11 L1.300 24 L-1.300 24Z" fill="#a8703a"/><rect x="-2.200" y="23.500" width="4.400" height="2.900" rx="1" fill="#2a1a0e"/></g></g></g>
                <g transform="translate(11 5)"><g class="th" style="--p:-.22s"><path d="M-2.800 0 L2.800 0 L1.900 12 L-1.900 12Z" fill="#a8703a"/><g class="sh"><path d="M-1.900 11 L1.900 11 L1.300 24 L-1.300 24Z" fill="#a8703a"/><rect x="-2.200" y="23.500" width="4.400" height="2.900" rx="1" fill="#2a1a0e"/></g></g></g>
                <!-- cổ + đầu -->
                <g class="dd">
                  <path d="M6 -6 C11 -9 14 -15 16 -21 L24 -18 C21 -11 20 -4 15 3Z" fill="url(#nl-fur)"/>
                  <path d="M23 -25 C22 -33 25 -38 24 -43 M23.600 -32 C27 -34 29 -37 30 -40 M22.600 -35 C19 -37 18 -40 18 -42" fill="none" stroke="#e3cb9d" stroke-width="1.700" stroke-linecap="round"/>
                  <path d="M19 -25 C17 -32 19 -36 17 -40 M19 -32 C15 -33 14 -36 13 -38" fill="none" stroke="#a88c5e" stroke-width="1.300" stroke-linecap="round"/>
                  <ellipse cx="20.500" cy="-25" rx="2.100" ry="4" transform="rotate(-30 20.500 -25)" fill="#b47c46"/><ellipse cx="20.800" cy="-24.800" rx="1" ry="2.500" transform="rotate(-30 20.800 -24.800)" fill="#e9a79c"/>
                  <ellipse cx="24" cy="-21" rx="7.200" ry="5.200" transform="rotate(20 24 -21)" fill="url(#nl-fur)"/>
                  <ellipse cx="30.500" cy="-18.300" rx="4.600" ry="3.300" transform="rotate(25 30.500 -18.300)" fill="#dcb88f"/>
                  <circle cx="34" cy="-17.500" r="2.100" [attr.fill]="d.lead ? '#ff3b30' : '#3a2616'"/>
                  @if (d.lead) { <circle class="gl" cx="34" cy="-17.500" r="7" fill="url(#nl-glR)" style="--t:2.6s"/> }
                  <circle cx="26" cy="-22.500" r="1.200" fill="#1b1209"/><circle cx="26.400" cy="-22.900" r=".4" fill="#fff"/>
                  <path d="M10 -7 Q14 -4 17 -1" fill="none" stroke="#c62828" stroke-width="3.400" stroke-linecap="round"/>
                  <circle cx="14.500" cy="-1.500" r="2.300" fill="url(#nl-gold)"/>
                </g>
              </g>
            </g>
          }

          <!-- xe trượt tuyết -->
          <g transform="translate(176 104)">
            <!-- ghế sau + bao quà -->
            <path d="M-26 -14 Q-40 -34 -22 -36 Q-8 -36 -8 -14Z" fill="#8a5a2e"/>
            <path d="M-38 -26 Q-30 -36 -22 -30" stroke="#6a4020" stroke-width="1.500" fill="none"/>
            <rect x="-34" y="-45" width="11" height="10" fill="#2f6fd6"/><rect x="-30" y="-45" width="3" height="10" fill="#ffd24a"/>
            <rect x="-22" y="-42" width="9" height="9" fill="#2aa857"/><rect x="-19" y="-42" width="3" height="9" fill="#fff"/>
            <path d="M-26 -14 Q-40 -34 -22 -36" fill="none" stroke="#c9a06a" stroke-width=".8" opacity=".6"/>

            <!-- ông già Noel -->
            <g class="sa">
              <path d="M-12 8 C-14 -6 -10 -16 -1 -19 C9 -17 13 -6 12 8Z" fill="url(#nl-red)"/>
              <path d="M-12 7 L12 7 L12 10 L-12 10Z" fill="url(#nl-bear)"/>
              <rect x="-12" y="-1" width="24" height="3.600" fill="#26211c"/><rect x="-2" y="-1.600" width="5.400" height="4.800" rx=".8" fill="url(#nl-gold)"/>
              <path d="M-2 -18 L-2 7" stroke="#fff" stroke-width="2.300"/>
              <g class="dau">
                <circle cx="0" cy="-27" r="8.800" fill="url(#nl-skin)"/>
                <ellipse cx="5.500" cy="-24.200" rx="2.600" ry="1.600" fill="#ff9a8a" opacity=".55"/>
                <path d="M-8.800 -27 C-11 -12 11 -12 9.200 -26 C6 -21 -4 -21 -8.800 -27Z" fill="url(#nl-bear)"/>
                <path d="M-1 -23 C3 -24 8 -24 11 -22.500 C8 -20.500 3 -20 -1 -23Z" fill="#fff"/>
                <circle cx="8.600" cy="-25" r="2.200" fill="#f6a58d"/>
                <circle cx="3.600" cy="-29.500" r="1.100" fill="#1d140d"/><path d="M1.800 -32.200 Q4 -33.400 6 -32.400" stroke="#cfd6de" stroke-width="1.300" fill="none" stroke-linecap="round"/>
                <path d="M-9.500 -29 Q0 -35 10 -29 L10.500 -26.200 Q0 -32 -9.500 -26.200Z" fill="url(#nl-bear)"/>
                <path d="M-9 -30 C-9 -44 1 -50 11 -44 C16 -41 17 -34 15 -30 C11 -34 5 -33 -1 -30Z" fill="url(#nl-red)"/>
                <path d="M-6 -41 C-3 -46 3 -48 8 -46" stroke="#ff9a90" stroke-width="1.200" fill="none" opacity=".7" stroke-linecap="round"/>
                <g class="pom"><path d="M15 -34 Q21 -30 22 -22" stroke="#d6302f" stroke-width="3.400" fill="none" stroke-linecap="round"/><circle cx="22" cy="-21" r="3.600" fill="#fff"/></g>
              </g>
              <path d="M6 -12 Q15 -9 22 -7" stroke="#d6302f" stroke-width="6" fill="none" stroke-linecap="round"/>
              <circle cx="23" cy="-6.500" r="3.300" fill="#fff"/>
            </g>

            <!-- thân xe -->
            <path d="M-36 -18 C-44 -22 -50 -14 -44 -9 C-42 -12 -40 -13 -37 -12 Q-38 14 -16 17 L30 17 C42 16 48 6 50 -8 C40 -2 34 -1 24 -1 L-14 -1 C-24 -1 -26 -8 -26 -18Z" fill="url(#nl-red)"/>
            <path d="M-36 -18 C-44 -22 -50 -14 -44 -9" fill="none" stroke="url(#nl-gold)" stroke-width="2.400" stroke-linecap="round"/>
            <path d="M-26 -18 C-26 -8 -24 -1 -14 -1 L24 -1 C34 -1 40 -2 50 -8" fill="none" stroke="url(#nl-gold)" stroke-width="2.200" stroke-linecap="round"/>
            <path d="M-34 5 Q-26 12 -12 12 L28 12" stroke="#ff9288" stroke-width="1.200" fill="none" opacity=".55"/>
            <!-- bàn trượt -->
            <path d="M-44 27 Q-14 29 36 27 Q54 25 57 12 Q58 5 52 5" fill="none" stroke="url(#nl-gold)" stroke-width="3.400" stroke-linecap="round"/>
            <path d="M-12 17 L-12 27 M28 17 L30 27" stroke="#c98d12" stroke-width="2.400" stroke-linecap="round"/>
          </g>
      </svg>
      </div></div></div>
    </div>

    <canvas #tuyet aria-hidden="true"></canvas>
  `,
})
export class NoelCanh {
  protected readonly ui = inject(Ui);
  protected readonly g = DAY;
  protected readonly cay = CAY;
  protected readonly chau = CHAU;
  protected readonly saoTop = SAO_TOP;
  protected readonly tuanLoc = TUAN_LOC;
  protected readonly hat = HAT;

  private readonly cv = viewChild.required<ElementRef<HTMLCanvasElement>>('tuyet');
  private readonly zone = inject(NgZone);
  private readonly host = inject(ElementRef<HTMLElement>);

  constructor() {
    const ds = inject(DestroyRef);
    // Tab ẩn → tạm dừng cả animation CSS lẫn canvas (tiết kiệm CPU/pin).
    const onVis = () => this.host.nativeElement.classList.toggle('an', document.hidden);
    document.addEventListener('visibilitychange', onVis);
    ds.onDestroy(() => document.removeEventListener('visibilitychange', onVis));
    afterNextRender(() => this.zone.runOutsideAngular(() => ds.onDestroy(this.chayTuyet(this.cv().nativeElement))));
  }

  /** Tuyết bằng canvas: ~40–80 hạt, có độ sâu (to/nhanh/rõ ở gần), lượn ngang, hoa tuyết lớn xoay nhẹ. Trả về hàm dọn dẹp. */
  private chayTuyet(canvas: HTMLCanvasElement): () => void {
    const ctx = canvas.getContext('2d');
    if (!ctx) return () => undefined;
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    const dpr = 1; // hạt mềm, không cần độ phân giải cao -> nhẹ GPU/CPU

    const taoSprite = (hoa: boolean): HTMLCanvasElement => {
      const s = document.createElement('canvas');
      const n = 64; s.width = s.height = n;
      const c = s.getContext('2d')!;
      c.translate(n / 2, n / 2);
      if (!hoa) {
        const gr = c.createRadialGradient(0, 0, 0, 0, 0, n / 2);
        gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,.92)');
        gr.addColorStop(0.62, 'rgba(176,202,232,.75)'); gr.addColorStop(1, 'rgba(150,182,218,0)');
        c.fillStyle = gr; c.beginPath(); c.arc(0, 0, n / 2, 0, 7); c.fill();
      } else {
        c.lineCap = 'round';
        for (const [w, col] of [[7, 'rgba(140,172,210,.7)'], [3.4, 'rgba(255,255,255,.98)']] as const) {
          c.strokeStyle = col; c.lineWidth = w;
          for (let i = 0; i < 6; i++) {
            c.save(); c.rotate((i * Math.PI) / 3);
            c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -26);
            c.moveTo(0, -15); c.lineTo(-7, -22); c.moveTo(0, -15); c.lineTo(7, -22);
            c.stroke(); c.restore();
          }
        }
      }
      return s;
    };
    const dot = taoSprite(false), hoa = taoSprite(true);

    interface Hat { x: number; y: number; z: number; r: number; vy: number; ph: number; fq: number; am: number; a: number; rot: number; vr: number }
    let W = 0, H = 0, hats: Hat[] = [];
    const moi = (full: boolean): Hat => {
      const z = Math.random();
      const r = 0.9 + z * z * 3.3;
      return {
        x: Math.random() * W, y: full ? Math.random() * H : -10 - Math.random() * 40, z, r,
        vy: (16 + z * 44) * (0.85 + Math.random() * 0.3), ph: Math.random() * 6.28, fq: 0.35 + Math.random() * 0.75,
        am: 8 + Math.random() * 20 * (0.5 + z), a: 0.4 + z * 0.55, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 1.1,
      };
    };
    const resize = () => {
      W = window.innerWidth; H = window.innerHeight;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.max(26, Math.min(70, Math.round((W * H) / 20000)));
      hats = Array.from({ length: n }, () => moi(true));
    };
    resize();

    let raf = 0, last = 0, t = 0, acc = 0;
    const khung = (now: number) => {
      raf = requestAnimationFrame(khung);
      const dt = Math.min(0.06, (now - last) / 1000); last = now;
      acc += dt;
      if (acc < 1 / 30) return; // ~30 khung/giây là đủ cho tuyết nhẹ
      const step = acc; acc = 0; t += step;
      ctx.clearRect(0, 0, W, H);
      const gio = Math.sin(t * 0.13) * 9;
      for (const h of hats) {
        h.y += h.vy * step;
        h.x += gio * (0.3 + h.z) * step;
        h.rot += h.vr * step;
        if (h.y > H + 12) Object.assign(h, moi(false), { x: Math.random() * W });
        if (h.x < -30) h.x += W + 60; else if (h.x > W + 30) h.x -= W + 60;
        const x = h.x + Math.sin(t * h.fq + h.ph) * h.am;
        ctx.globalAlpha = h.a;
        if (h.r > 2.3) {
          const s = h.r * 3.4;
          ctx.save(); ctx.translate(x, h.y); ctx.rotate(h.rot);
          ctx.drawImage(hoa, -s / 2, -s / 2, s, s); ctx.restore();
        } else {
          const s = h.r * 3;
          ctx.drawImage(dot, x - s / 2, h.y - s / 2, s, s);
        }
      }
      ctx.globalAlpha = 1;
    };
    const chay = () => { if (!raf && !mq.matches && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(khung); } };
    const dung = () => { if (raf) { cancelAnimationFrame(raf); raf = 0; } };
    const onVis = () => (document.hidden ? dung() : chay());
    const onMq = () => { if (mq.matches) { dung(); ctx.clearRect(0, 0, W, H); } else chay(); };
    let rt = 0;
    const onResize = () => { clearTimeout(rt); rt = window.setTimeout(resize, 150); };
    document.addEventListener('visibilitychange', onVis);
    mq.addEventListener('change', onMq);
    window.addEventListener('resize', onResize);
    chay();
    return () => {
      dung(); clearTimeout(rt);
      document.removeEventListener('visibilitychange', onVis);
      mq.removeEventListener('change', onMq);
      window.removeEventListener('resize', onResize);
      canvas.width = canvas.height = 0;
    };
  }
}

/* ───────────────────────── Vỏ: quyết định hiện / ẩn ───────────────────────── */

/**
 * Trang trí Giáng sinh. Chế độ lấy từ Cấu hình → Hoạt cảnh (Tắt / Bật / Tự động 19/12–26/12 giờ VN).
 * Khi không hiện, cảnh bị huỷ hẳn: không DOM, không canvas, không vòng lặp animation.
 */
@Component({
  selector: 'app-noel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NoelCanh],
  template: `@if (hien()) { <app-noel-canh /> }`,
})
export class Noel {
  protected readonly hien = noelHienThi;

  constructor() {
    // Chỉ ở chế độ Tự động mới cần canh ngày: mỗi phút + khi quay lại tab (qua nửa đêm vẫn tự bật/tắt).
    effect((onCleanup) => {
      if (noelCheDo() !== 'tu-dong') return;
      lamMoiMuaNoel();
      const id = setInterval(lamMoiMuaNoel, 60_000);
      const onVis = () => { if (!document.hidden) lamMoiMuaNoel(); };
      document.addEventListener('visibilitychange', onVis);
      onCleanup(() => { clearInterval(id); document.removeEventListener('visibilitychange', onVis); });
    });
  }
}
