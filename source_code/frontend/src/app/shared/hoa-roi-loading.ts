import { ChangeDetectionStrategy, Component, ElementRef, NgZone, OnDestroy, afterNextRender, inject, viewChild } from '@angular/core';

/**
 * Loading giao diện hồng: cánh hoa hồng rơi tự nhiên.
 * Mỗi cánh có: rơi theo vận tốc riêng, đung đưa ngang (sin), gió giật chung, lật 3D (co giãn ngang),
 * nghiêng theo hướng trôi, kích thước/độ mờ theo độ sâu (xa nhỏ - mờ, gần to - rõ).
 */
@Component({
  selector: 'app-hoa-roi-loading',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { position: absolute; inset: 0; display: block; pointer-events: none; }
    canvas { display: block; width: 100%; height: 100%; }
  `,
  template: `<canvas #cv aria-hidden="true"></canvas>`,
})
export class HoaRoiLoading implements OnDestroy {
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
    let W = 0, H = 0, dpr = 1;
    const dung = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.clientWidth; H = canvas.clientHeight;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    dung();
    window.addEventListener('resize', dung);
    this.huy = () => window.removeEventListener('resize', dung);

    // bảng màu cánh hồng: từ hồng phấn đến đỏ hồng đậm [màu gốc, màu ngọn]
    const mau: [string, string][] = [
      ['#c2185b', '#f48fb1'], ['#d81b60', '#f8bbd0'], ['#ad1457', '#f06292'],
      ['#e91e78', '#ffc1d9'], ['#c51162', '#f78fb3'], ['#f06292', '#ffe0ec'],
    ];
    // sinh số giả ngẫu nhiên cố định (không nhấp nháy khi dựng lại)
    const rnd = (k: number) => { const x = Math.sin(k * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
    const N = 46;
    const canh = Array.from({ length: N }, (_, i) => {
      const z = rnd(i + 1); // 0 = xa, 1 = gần
      return {
        x0: rnd(i + 11), y0: rnd(i + 23), z,
        size: 9 + z * 20 + rnd(i + 37) * 5,
        vy: 34 + z * 62 + rnd(i + 41) * 22,            // px/s
        a: 14 + rnd(i + 53) * 46, f: 0.5 + rnd(i + 59) * 0.9, ph: rnd(i + 61) * 6.283,   // đung đưa
        flip: 0.9 + rnd(i + 67) * 1.8, fph: rnd(i + 71) * 6.283,                        // lật 3D
        rot0: rnd(i + 73) * 6.283, rs: (rnd(i + 79) - 0.5) * 1.2,
        c: mau[i % mau.length],
      };
    });

    /** Hình cánh hồng hướng lên: đáy nhọn, hai vai tròn, đỉnh hơi lõm (kích thước đơn vị, tâm ở giữa). */
    const veCanh = (c: (typeof canh)[number], lat: number, sang: number) => {
      const g = ctx.createLinearGradient(0, 0.55, 0, -0.65);
      g.addColorStop(0, c.c[0]); g.addColorStop(1, c.c[1]);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, 0.55);
      ctx.bezierCurveTo(-0.38, 0.38, -0.66, -0.02, -0.52, -0.38);
      ctx.bezierCurveTo(-0.44, -0.62, -0.16, -0.7, 0, -0.52);
      ctx.bezierCurveTo(0.16, -0.7, 0.44, -0.62, 0.52, -0.38);
      ctx.bezierCurveTo(0.66, -0.02, 0.38, 0.38, 0, 0.55);
      ctx.closePath(); ctx.fill();
      // gân cánh + vệt sáng, đổi độ sáng theo mặt đang quay về phía người xem
      ctx.strokeStyle = `rgba(120,10,60,${0.22 * lat})`; ctx.lineWidth = 0.025;
      ctx.beginPath(); ctx.moveTo(0, 0.5); ctx.quadraticCurveTo(0, 0, 0, -0.42); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 0.3); ctx.quadraticCurveTo(-0.22, 0, -0.32, -0.3); ctx.moveTo(0, 0.3); ctx.quadraticCurveTo(0.22, 0, 0.32, -0.3); ctx.stroke();
      ctx.fillStyle = `rgba(255,255,255,${0.18 + 0.25 * sang})`;
      ctx.beginPath(); ctx.ellipse(-0.18, -0.22, 0.12, 0.26, 0.4, 0, Math.PI * 2); ctx.fill();
    };

    const t0 = performance.now();
    const khung = (now: number) => {
      const t = ((now - t0) / 1000) * cham;
      ctx.clearRect(0, 0, W, H);
      const gio = 26 * Math.sin(t * 0.32) + 12 * Math.sin(t * 0.9 + 1.3); // gió giật chung (px/s)
      // xa → gần để cánh gần vẽ đè lên
      for (const c of [...canh].sort((p, q) => p.z - q.z)) {
        const chay = H + 80;
        const y = (((c.y0 * chay + t * c.vy) % chay) + chay) % chay - 40;
        const tien = (y + 40) / chay; // tiến độ rơi 0..1: càng xuống càng bị gió thổi lệch
        const x = c.x0 * (W + 120) - 60 + c.a * Math.sin(c.f * t + c.ph) + gio * 3.2 * (0.3 + tien);
        // vận tốc ngang tức thời → độ nghiêng của cánh (đung đưa kiểu lá rụng)
        const vx = c.a * c.f * Math.cos(c.f * t + c.ph) + gio;
        const nghieng = Math.atan2(vx, c.vy) * 1.1;
        const lat = Math.cos(c.flip * t + c.fph);      // lật 3D
        const be = 0.14 + 0.86 * Math.abs(lat);
        const fade = Math.min(1, (y + 40) / 60, (H + 40 - y) / 60);
        ctx.save();
        ctx.globalAlpha = Math.max(0, (0.42 + c.z * 0.5) * fade);
        ctx.translate(x, y);
        ctx.rotate(c.rot0 + c.rs * t + nghieng);
        ctx.scale(c.size * be, c.size);
        // bóng mờ dưới cánh gần để có chiều sâu
        if (c.z > 0.6) { ctx.shadowColor = 'rgba(150,20,80,0.35)'; ctx.shadowBlur = 8; }
        veCanh(c, Math.abs(lat), lat > 0 ? 1 : 0);
        ctx.restore();
      }
      this.raf = requestAnimationFrame(khung);
    };
    this.raf = requestAnimationFrame(khung);
  }
}
