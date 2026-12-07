import { ChangeDetectionStrategy, Component, ElementRef, NgZone, OnDestroy, afterNextRender, inject, viewChild } from '@angular/core';

/**
 * Loading giao diện sáng: bầu trời buổi sáng — mặt trời toả tia nắng, mây trắng trôi (hai lớp, xa chậm / gần nhanh),
 * đàn chim vỗ cánh bay ngang, bụi sáng lấp lánh. Vẽ bằng canvas 2D, phủ kín màn hình.
 */
@Component({
  selector: 'app-bau-troi-loading',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { position: absolute; inset: 0; display: block; pointer-events: none; }
    canvas { display: block; width: 100%; height: 100%; }
  `,
  template: `<canvas #cv aria-hidden="true"></canvas>`,
})
export class BauTroiLoading implements OnDestroy {
  private readonly cv = viewChild.required<ElementRef<HTMLCanvasElement>>('cv');
  private readonly zone = inject(NgZone);
  private raf = 0;
  private huy: () => void = () => undefined;

  constructor() {
    afterNextRender(() => this.zone.runOutsideAngular(() => this.chay()));
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.raf);
    this.huy();
  }

  private chay(): void {
    const canvas = this.cv().nativeElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const cham = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.3 : 1;
    let W = 0, H = 0, u = 1;
    const dung = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.clientWidth; H = canvas.clientHeight;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      u = Math.max(0.6, Math.min(1.4, Math.min(W, H) / 700)); // đơn vị tỷ lệ theo cỡ màn hình
    };
    dung();
    window.addEventListener('resize', dung);
    this.huy = () => window.removeEventListener('resize', dung);

    const rnd = (k: number) => { const x = Math.sin(k * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

    // mây: lớp xa (nhỏ, nhạt, chậm) và lớp gần (to, rõ, nhanh)
    const may = Array.from({ length: 11 }, (_, i) => {
      const gan = i % 3 === 0;
      return {
        x0: rnd(i + 3), y: gan ? 0.58 + rnd(i + 5) * 0.3 : 0.12 + rnd(i + 7) * 0.5,
        w: (gan ? 230 : 120) + rnd(i + 9) * (gan ? 120 : 70), v: gan ? 26 + rnd(i + 13) * 10 : 9 + rnd(i + 17) * 8,
        al: gan ? 0.97 : 0.7, gan, s: rnd(i + 19) * 10,
        pu: Array.from({ length: 7 }, (_, k) => ({ dx: (k - 3) / 3.4 + (rnd(i * 9 + k) - 0.5) * 0.14, h: Math.sin((k / 6) * Math.PI) * (0.34 + rnd(i * 5 + k) * 0.22), r: 0.2 + rnd(i * 7 + k) * 0.12 })),
      };
    });
    const chim = Array.from({ length: 6 }, (_, i) => ({
      x0: rnd(i + 31), y: 0.14 + rnd(i + 37) * 0.28, v: 38 + rnd(i + 41) * 22, s: 8 + rnd(i + 43) * 6, ph: rnd(i + 47) * 6.283, f: 5 + rnd(i + 53) * 2.5, bay: rnd(i + 59) * 6.283,
    }));
    const bui = Array.from({ length: 26 }, (_, i) => ({ x: rnd(i + 61), y: rnd(i + 67), r: 1 + rnd(i + 71) * 2.2, v: 6 + rnd(i + 73) * 12, ph: rnd(i + 79) * 6.283 }));

    const veMay = (m: (typeof may)[number], t: number) => {
      const span = W + m.w * 2;
      const x = ((m.x0 * span + t * m.v * u) % span) - m.w;
      const y = m.y * H + 4 * Math.sin(t * 0.4 + m.s), w = m.w * u;
      ctx.save();
      ctx.globalAlpha = m.al;
      // bóng đáy xanh nhạt cho mây có khối
      const sh = ctx.createLinearGradient(0, y - w * 0.1, 0, y + w * 0.14);
      sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(150,188,230,0.5)');
      ctx.fillStyle = sh;
      ctx.beginPath(); ctx.ellipse(x, y + w * 0.02, w * 0.56, w * 0.12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(252,254,255,0.96)';
      ctx.beginPath(); ctx.ellipse(x, y - w * 0.07, w * 0.5, w * 0.1, 0, 0, Math.PI * 2); ctx.fill();
      for (const p of m.pu) {
        const px = x + p.dx * w * 0.5, py = y - p.h * w * 0.38, r = p.r * w * 0.5;
        const g = ctx.createRadialGradient(px - r * 0.3, py - r * 0.4, r * 0.1, px, py, r);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.7, 'rgba(250,252,255,0.97)'); g.addColorStop(1, 'rgba(238,245,254,0.92)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    };

    const veChim = (b: (typeof chim)[number], t: number) => {
      const span = W + 160;
      const x = W + 80 - (((b.x0 * span + t * b.v * u) % span));      // bay từ phải sang trái
      const y = b.y * H + 22 * Math.sin(t * 0.7 + b.bay) + 0.04 * (x - W / 2) * Math.sin(b.bay);
      const f = Math.sin(t * b.f + b.ph), s = b.s * u;
      ctx.save();
      ctx.translate(x, y);
      ctx.strokeStyle = 'rgba(52,72,96,0.78)'; ctx.lineWidth = Math.max(1.2, s * 0.17); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-s * 1.7, -f * s * 0.9 + s * 0.15);
      ctx.quadraticCurveTo(-s * 0.9, -f * s * 0.6 - s * 0.55, 0, 0);
      ctx.quadraticCurveTo(s * 0.9, -f * s * 0.6 - s * 0.55, s * 1.7, -f * s * 0.9 + s * 0.15);
      ctx.stroke();
      ctx.restore();
    };

    const t0 = performance.now();
    const khung = (now: number) => {
      const t = ((now - t0) / 1000) * cham;
      // trời: xanh nhạt phía trên → kem hồng ấm sát chân trời
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#86c5f2'); sky.addColorStop(0.5, '#cfe8fb'); sky.addColorStop(0.85, '#fff0d4'); sky.addColorStop(1, '#ffe2bd');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);

      // mặt trời + quầng sáng + tia nắng quay chậm
      const sx = W * 0.2, sy = H * 0.26, R = 40 * u;
      const halo = ctx.createRadialGradient(sx, sy, R * 0.5, sx, sy, R * 6.5);
      halo.addColorStop(0, 'rgba(255,244,200,0.95)'); halo.addColorStop(0.25, 'rgba(255,236,170,0.5)'); halo.addColorStop(1, 'rgba(255,236,170,0)');
      ctx.fillStyle = halo; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(t * 0.08);
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * Math.PI * 2, wd = 0.1 + 0.04 * Math.sin(t * 1.2 + k * 2);
        const g = ctx.createRadialGradient(0, 0, R, 0, 0, Math.max(W, H) * 0.9);
        g.addColorStop(0, `rgba(255,248,215,${0.34 + 0.1 * Math.sin(t * 1.5 + k)})`); g.addColorStop(1, 'rgba(255,248,215,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, 0);
        ctx.arc(0, 0, Math.max(W, H) * 0.9, a - wd, a + wd); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      const mt = ctx.createRadialGradient(sx - R * 0.2, sy - R * 0.2, R * 0.1, sx, sy, R);
      mt.addColorStop(0, '#fffbe6'); mt.addColorStop(0.6, '#ffe58a'); mt.addColorStop(1, '#ffc94a');
      ctx.fillStyle = mt; ctx.beginPath(); ctx.arc(sx, sy, R * (1 + 0.025 * Math.sin(t * 2)), 0, Math.PI * 2); ctx.fill();

      for (const m of may) if (!m.gan) veMay(m, t);
      for (const b of chim) veChim(b, t);
      for (const m of may) if (m.gan) veMay(m, t);

      // bụi sáng lấp lánh bay lên
      for (const d of bui) {
        const y = (((d.y * H - t * d.v * u) % H) + H) % H;
        const x = d.x * W + 14 * Math.sin(t * 0.8 + d.ph), a = 0.25 + 0.5 * Math.abs(Math.sin(t * 1.6 + d.ph));
        const g = ctx.createRadialGradient(x, y, 0, x, y, d.r * 4 * u);
        g.addColorStop(0, `rgba(255,250,215,${a})`); g.addColorStop(1, 'rgba(255,250,215,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, d.r * 4 * u, 0, Math.PI * 2); ctx.fill();
      }
      this.raf = requestAnimationFrame(khung);
    };
    this.raf = requestAnimationFrame(khung);
  }
}
