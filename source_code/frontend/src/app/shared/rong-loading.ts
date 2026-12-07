import { ChangeDetectionStrategy, Component, ElementRef, NgZone, OnDestroy, afterNextRender, inject, viewChild } from '@angular/core';

/**
 * Loading giao diện tối: hai con rồng (trắng / đen) uốn lượn bay quanh biểu tượng âm dương, giữa làn mây khói.
 * Vẽ bằng canvas 2D, thân rồng là chuỗi đốt tròn thu nhỏ dần chạy theo đường cong xoắn có sóng.
 */
@Component({
  selector: 'app-rong-loading',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { position: absolute; inset: 0; display: block; pointer-events: none; }
    canvas { display: block; width: 100%; height: 100%; }
  `,
  template: `<canvas #cv aria-hidden="true"></canvas>`,
})
export class RongLoading implements OnDestroy {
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
    const C = 360; // toạ độ vẽ: tâm (360,360), đơn vị cố định; canvas phủ kín màn hình nên không bị cắt thành hình vuông
    let sc = 1;
    const dungKhung = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth, h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      sc = dpr * Math.min(0.46, Math.min(w, h) / 1100);
      ctx.setTransform(sc, 0, 0, sc, canvas.width / 2 - C * sc, canvas.height / 2 - C * sc);
    };
    dungKhung();
    window.addEventListener('resize', dungKhung);
    this.huy = () => window.removeEventListener('resize', dungKhung);
    const cham = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.25 : 1;
    const N = 110; // số đốt thân
        const t0 = performance.now();

    /** Điểm thứ s (0 = đầu, 1 = đuôi) của rồng thứ i tại thời điểm t. */
    const diem = (i: number, s: number, t: number) => {
      // sóng chạy dọc thân từ đầu về đuôi (uốn lượn), đuôi vung mạnh nhất
      // đầu bò vòng quanh đĩa âm dương (đuổi nhau cách nửa vòng), vừa bò vừa lắc
      const dau = (i === 0 ? -1.15 : -1.15 + Math.PI) + t * 1.3 * cham + 0.18 * Math.sin(t * 1.7 * cham + i * 1.7);
      const a = dau - s * 4.2 + 0.2 * s * Math.sin(5 * s - t * 2.4 * cham + i);
      const r = 152 + 105 * Math.pow(s, 1.4)
        + 30 * (0.35 + s) * Math.sin(7 * s - t * 4.2 * cham + i * 2)
        + 10 * Math.sin(14 * s - t * 6 * cham + i)
        + 12 * Math.sin(t * 1.3 * cham + i);
      return { x: C + r * Math.cos(a), y: C + r * Math.sin(a) * 0.96 };
    };

    // ── Mây cát tường (xiangyun) nhỏ: viền nét, ba bầu xoắn ốc và đuôi lượn, trôi chậm ngang màn hình ──
    const xoan = (cx: number, cy: number, r: number, quay: number, vong: number) => {
      ctx.beginPath();
      const T = vong * Math.PI * 2;
      for (let th = 0; th <= T; th += 0.18) {
        const rr = r * (1 - (th / T) * 0.82), a = th * quay + 0.6;
        const x = cx + rr * Math.cos(a), y = cy + rr * Math.sin(a);
        th ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
    };
    const veMotDam = (x: number, y: number, k: number, lat: boolean, mau: string, al: number, nen: string) => {
      ctx.save();
      ctx.translate(x, y); ctx.scale(k * (lat ? -1 : 1), k);
      ctx.globalAlpha = al; ctx.strokeStyle = mau; ctx.lineWidth = 1.7 / k; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.fillStyle = nen;
      // thân: đáy phẳng, ba bầu tròn, đuôi lượn về bên trái
      ctx.beginPath();
      ctx.moveTo(-88, 22);
      ctx.bezierCurveTo(-70, 10, -52, 24, -34, 14);          // đuôi lượn
      ctx.bezierCurveTo(-48, 2, -34, -16, -14, -10);          // bầu nhỏ trái
      ctx.bezierCurveTo(-14, -34, 14, -48, 32, -34);          // bầu to giữa
      ctx.bezierCurveTo(46, -50, 78, -40, 74, -14);           // bầu phải
      ctx.bezierCurveTo(92, -6, 90, 18, 70, 22);
      ctx.bezierCurveTo(40, 28, 0, 26, -34, 24);
      ctx.bezierCurveTo(-52, 30, -72, 28, -88, 22);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // xoắn ốc trong các bầu
      ctx.lineWidth = 1.3 / k;
      xoan(-18, 2, 13, 1, 1.6); xoan(34, -16, 19, -1, 1.8); xoan(64, 0, 14, 1, 1.5);
      // nét lượn song song ở đáy + đuôi
      ctx.beginPath(); ctx.moveTo(-70, 20); ctx.bezierCurveTo(-52, 14, -40, 22, -22, 18); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-6, 20); ctx.bezierCurveTo(20, 14, 44, 20, 66, 15); ctx.stroke();
      ctx.restore();
    };
    // Bốn đám mây quanh đĩa âm dương, đối xứng tâm 180° như thế âm dương:
    //  - cặp trên-trái: mây to (sau) và mây nhỏ (trước) đè lên nhau
    //  - cặp dưới-phải: cùng cỡ, lật chiều, đặt tách rời nhau
    const may = [
      { dx: -190, dy: -125, k: 1.15, lat: false, truoc: false, nen: 'rgba(255,248,225,0.07)', p: 0 },
      { dx: -118, dy: -168, k: 0.72, lat: true, truoc: true, nen: 'rgba(8,8,12,0.9)', p: 1.6 },
      { dx: 205, dy: 118, k: 1.15, lat: true, truoc: false, nen: 'rgba(255,248,225,0.07)', p: 3.1 },
      { dx: 95, dy: 232, k: 0.72, lat: false, truoc: true, nen: 'rgba(255,248,225,0.07)', p: 4.7 },
    ];
    const veMay = (t: number, truoc: boolean, sang: number) => {
      for (const m of may) {
        if (m.truoc !== truoc) continue;
        const x = C + m.dx + 5 * Math.sin(t * 0.5 * cham + m.p), y = C + m.dy + 6 * Math.sin(t * 0.8 * cham + m.p);
        veMotDam(x, y, m.k, m.lat, `rgb(${236 + sang * 19},${228 + sang * 27},${200 + sang * 55})`, 0.85 + sang * 0.15, m.nen);
      }
    };

    // ── Sấm sét: tia gấp khúc chia nhánh, nháy vài lần rồi tắt; mây sáng lên theo ──
    type Diem = { x: number; y: number };
    let tia: { nhanh: Diem[][]; t0: number } | null = null;
    let tiepTheo = 0.1;
    const gap = (a: Diem, b: Diem, do_: number, out: Diem[]) => {
      if (do_ < 5) { out.push(b); return; }
      const m = { x: (a.x + b.x) / 2 + (Math.random() - 0.5) * do_, y: (a.y + b.y) / 2 + (Math.random() - 0.5) * do_ * 0.5 };
      gap(a, m, do_ / 2, out); gap(m, b, do_ / 2, out);
    };
    const taoTia = (): Diem[][] => {
      const x0 = C + (Math.random() - 0.5) * (canvas.width / sc) * 0.7, y0 = C - canvas.height / 2 / sc;
      const a = Math.random() * Math.PI * 2, rr = 120 + Math.random() * 110;
      const dich = { x: C + rr * Math.cos(a), y: C + rr * Math.sin(a) * 0.9 };
      const chinh: Diem[] = [{ x: x0, y: y0 }];
      gap({ x: x0, y: y0 }, dich, 90, chinh);
      const ds = [chinh];
      for (let k = 0; k < 2; k++) {
        const i = 3 + Math.floor(Math.random() * (chinh.length - 6));
        const goc = chinh[i], nh: Diem[] = [goc];
        gap(goc, { x: goc.x + (Math.random() - 0.5) * 160, y: goc.y + 50 + Math.random() * 70 }, 45, nh);
        ds.push(nh);
      }
      return ds;
    };
    const veSet = (t: number): number => {
      if (t > tiepTheo && !tia) { tia = { nhanh: taoTia(), t0: t }; tiepTheo = t + 0.5 + Math.random() * 0.9; }
      if (!tia) return 0;
      const u = (t - tia.t0) / 0.6;
      if (u >= 1) { tia = null; return 0; }
      const nhay = u < 0.12 ? 1 : u < 0.2 ? 0.25 : u < 0.32 ? 0.9 : Math.max(0, 0.5 * (1 - u));
      ctx.save();
      ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.globalCompositeOperation = 'lighter';
      tia.nhanh.forEach((nh, k) => {
        const he = k === 0 ? 1 : 0.55;
        ctx.beginPath(); nh.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        ctx.strokeStyle = `rgba(120,160,255,${0.4 * nhay})`; ctx.lineWidth = 22 * he; ctx.stroke();
        ctx.strokeStyle = `rgba(200,220,255,${0.6 * nhay})`; ctx.lineWidth = 8 * he; ctx.stroke();
        ctx.strokeStyle = `rgba(255,255,255,${nhay})`; ctx.lineWidth = 3.5 * he; ctx.stroke();
      });
      ctx.restore();
      return nhay;
    };

    const veAmDuong = (t: number) => {
      const R = 112;
      ctx.save();
      ctx.translate(C, C);
      const halo = ctx.createRadialGradient(0, 0, R * 0.9, 0, 0, R * 1.6);
      halo.addColorStop(0, 'rgba(255,240,215,0.28)'); halo.addColorStop(1, 'rgba(255,240,215,0)');
      ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(0, 0, R * 1.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e9f5ff'; ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
      const den = ctx.createLinearGradient(-R, -R, R, R); den.addColorStop(0, '#05050a'); den.addColorStop(1, '#2a0c08');
      ctx.fillStyle = den;
      ctx.beginPath(); ctx.arc(0, 0, R, -Math.PI / 2, Math.PI / 2, false);
      ctx.arc(0, R / 2, R / 2, Math.PI / 2, -Math.PI / 2, true);
      ctx.arc(0, -R / 2, R / 2, Math.PI / 2, -Math.PI / 2, false);
      ctx.fill();
      // trăng sáng trong vùng đen
      const nh = 1 + 0.06 * Math.sin(t * 2 * cham);
      const mg = ctx.createRadialGradient(0, -R / 2, 0, 0, -R / 2, R * 0.42 * nh);
      mg.addColorStop(0, '#ffffff'); mg.addColorStop(0.35, 'rgba(235,245,255,0.95)'); mg.addColorStop(1, 'rgba(160,200,255,0)');
      ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(0, -R / 2, R * 0.42 * nh, 0, Math.PI * 2); ctx.fill();
      // quả cầu lửa trong vùng trắng
      ctx.fillStyle = '#1a0a06'; ctx.beginPath(); ctx.arc(0, R / 2, R * 0.17, 0, Math.PI * 2); ctx.fill();
      const fg = ctx.createRadialGradient(0, R / 2, 0, 0, R / 2, R * 0.4 * nh);
      fg.addColorStop(0, '#fff2b0'); fg.addColorStop(0.3, '#ff9a2e'); fg.addColorStop(0.7, 'rgba(220,60,10,0.5)'); fg.addColorStop(1, 'rgba(220,60,10,0)');
      ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(0, R / 2, R * 0.4 * nh, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,235,200,0.6)';
      ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    };

    /** Lửa bốc từ thân rồng đen, băng giá lấp lánh từ thân rồng trắng. */
    const veHieuUng = (t: number) => {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 130; k++) {
        const sS = 0.04 + ((k * 37) % 100) / 100 * 0.9, u = (t * 0.8 * cham + k * 0.137) % 1;
        const b = diem(1, sS, t);
        const x = b.x + Math.sin(t * 3 + k) * 10 * u + (k % 3 - 1) * 8, y = b.y - u * (34 + 46 * (1 - sS));
        const r = (13 + 12 * (1 - sS)) * (1 - u * 0.75);
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(255,${230 - u * 120},${120 - u * 100},${0.55 * (1 - u)})`);
        g.addColorStop(0.5, `rgba(255,${120 - u * 70},20,${0.35 * (1 - u)})`);
        g.addColorStop(1, 'rgba(200,30,0,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      }
      for (let k = 0; k < 80; k++) {
        const sS = 0.03 + ((k * 29) % 100) / 100 * 0.92, u = (t * 0.5 * cham + k * 0.173) % 1;
        const b = diem(0, sS, t);
        const x = b.x + Math.sin(t * 2 + k) * 14 * u, y = b.y + (u - 0.3) * 40 + Math.cos(t * 2 + k) * 6;
        const r = (1.5 + (k % 3)) * (1 - u * 0.5) * 1.6;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3);
        g.addColorStop(0, `rgba(235,250,255,${0.85 * (1 - u)})`); g.addColorStop(1, 'rgba(120,190,255,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 3, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    };

    const veRong = (i: number, t: number) => {
      const trang = i === 0;
      const sw = (a: number, b: number) => Math.sin(t * a * cham + b);
      const mauThan = (l: number) => (trang ? `hsl(205 38% ${96 - l * 30}%)` : `hsl(8 24% ${22 - l * 9}%)`);
      const mauBung = trang ? '#f4fbff' : '#5a2a1c';
      const sang = trang ? '#e6f4ff' : '#ff8a3d';
      const vang = trang ? '#f1dfa0' : '#ffb347';
      const net = trang ? 'rgba(80,120,170,0.5)' : 'rgba(255,130,50,0.6)';

      type P = { x: number; y: number; w: number; fx: number; fy: number; nx: number; ny: number };
      const pts: P[] = [];
      for (let j = 0; j <= N; j++) {
        const s = j / N, p = diem(i, s, t);
        const w = 1.45 * (3 + 15 * Math.pow(1 - s, 0.8) * (0.55 + 0.45 * Math.min(1, s / 0.1)));
        pts.push({ x: p.x, y: p.y, w, fx: 0, fy: 0, nx: 0, ny: 0 });
      }
      for (let j = 0; j <= N; j++) {
        const q = pts[Math.max(0, j - 1)], n = pts[Math.min(N, j + 1)];
        const dx = q.x - n.x, dy = q.y - n.y, l = Math.hypot(dx, dy) || 1;
        pts[j].fx = dx / l; pts[j].fy = dy / l; pts[j].nx = -dy / l; pts[j].ny = dx / l;
      }

      // chân: 2 trước, 2 sau, vung theo nhịp bay
      const chan = (j: number, sg: number, ph: number, dai: number) => {
        const p = pts[j], sw1 = Math.sin(t * 5 * cham + ph) * 6;
        const bx = p.x + p.nx * p.w * 0.6 * sg, by = p.y + p.ny * p.w * 0.6 * sg;
        const kx = bx + p.nx * sg * dai * 0.7 - p.fx * (8 + sw1), ky = by + p.ny * sg * dai * 0.7 - p.fy * (8 + sw1);
        const cx = kx + p.nx * sg * dai * 0.5 + p.fx * (10 - sw1), cy = ky + p.ny * sg * dai * 0.5 + p.fy * (10 - sw1);
        ctx.strokeStyle = mauThan(0.3); ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(kx, ky, cx, cy); ctx.stroke();
        ctx.strokeStyle = vang; ctx.lineWidth = 2;
        for (let c = -1; c <= 1; c++) {
          ctx.beginPath(); ctx.moveTo(cx, cy);
          ctx.quadraticCurveTo(cx + p.nx * sg * 7 + p.fx * (c * 7 + 4), cy + p.ny * sg * 7 + p.fy * (c * 7 + 4), cx + p.nx * sg * 15 + p.fx * c * 11 + p.fx * 5, cy + p.ny * sg * 15 + p.fy * c * 11 + p.fy * 5);
          ctx.stroke();
        }
      };
      const chanSau = [Math.round(0.58 * N), Math.round(0.66 * N)], chanTruoc = [Math.round(0.2 * N), Math.round(0.3 * N)];
      chan(chanSau[0], -1, 0, 22); chan(chanSau[1], 1, 2, 20);

      // đuôi: chùm lông như ngọn lửa
      const dt = pts[N];
      ctx.lineCap = 'round';
      for (let k = -2; k <= 2; k++) {
        ctx.strokeStyle = k % 2 ? sang : vang; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(dt.x, dt.y);
        ctx.bezierCurveTo(dt.x - dt.fx * 14 + dt.nx * k * 7, dt.y - dt.fy * 14 + dt.ny * k * 7,
          dt.x - dt.fx * 26 + dt.nx * (k * 12 + 8 * sw(5, k)), dt.y - dt.fy * 26 + dt.ny * (k * 12 + 8 * sw(5, k)),
          dt.x - dt.fx * 42 + dt.nx * (k * 16 + 12 * sw(4, k + 1)), dt.y - dt.fy * 42 + dt.ny * (k * 16 + 12 * sw(4, k + 1)));
        ctx.stroke();
      }

      // thân + bờm sống lưng, vẽ từ đuôi về đầu
      for (let j = N; j >= 1; j--) {
        const p = pts[j], l = j / N;
        if (j % 3 === 0) { // vây lưng: gai cong ra sau, phấp phới
          const h = (7 + 12 * (1 - l)) * (1 + 0.15 * sw(6, j));
          ctx.fillStyle = trang ? 'rgba(255,255,255,0.92)' : 'rgba(165,170,195,0.9)';
          ctx.beginPath();
          ctx.moveTo(p.x - p.nx * p.w * 0.7, p.y - p.ny * p.w * 0.7);
          ctx.quadraticCurveTo(p.x - p.nx * (p.w + h) + p.fx * h * 0.2, p.y - p.ny * (p.w + h) + p.fy * h * 0.2, p.x - p.nx * (p.w + h * 0.9) - p.fx * h * 1.1, p.y - p.ny * (p.w + h * 0.9) - p.fy * h * 1.1);
          ctx.quadraticCurveTo(p.x - p.nx * p.w * 0.9 - p.fx * 4, p.y - p.ny * p.w * 0.9 - p.fy * 4, p.x - p.nx * p.w * 0.3 - p.fx * 5, p.y - p.ny * p.w * 0.3 - p.fy * 5);
          ctx.fill();
        }
        const g = ctx.createRadialGradient(p.x - p.nx * p.w * 0.25, p.y - p.ny * p.w * 0.25, 1, p.x, p.y, p.w * 1.05);
        g.addColorStop(0, trang ? '#ffffff' : '#6b3322'); g.addColorStop(1, mauThan(l));
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.w + 0.6, 0, Math.PI * 2); ctx.fill();
        if (!trang) { ctx.strokeStyle = 'rgba(255,120,40,0.4)'; ctx.lineWidth = 1.2; ctx.stroke(); }
        // bụng sáng + vảy
        ctx.fillStyle = mauBung; ctx.globalAlpha = 0.55;
        ctx.beginPath(); ctx.ellipse(p.x + p.nx * p.w * 0.55, p.y + p.ny * p.w * 0.55, p.w * 0.35, p.w * 0.6, Math.atan2(p.fy, p.fx), 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        if (j % 3 === 1) {
          ctx.strokeStyle = net; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(p.x - p.fx * p.w * 0.2, p.y - p.fy * p.w * 0.2, p.w * 0.7, Math.atan2(p.fy, p.fx) - 1.2, Math.atan2(p.fy, p.fx) + 1.2); ctx.stroke();
        }
      }
      chan(chanTruoc[0], -1, 1, 20); chan(chanTruoc[1], 1, 3, 22);

      // bờm tóc bay phía sau đầu
      const h0 = pts[0], h2 = pts[4];
      for (let k = 0; k < 6; k++) {
        const o = (k - 2.5) * 5, ph = k * 0.9;
        ctx.strokeStyle = k % 2 ? sang : vang; ctx.lineWidth = 3.4 - k * 0.25;
        ctx.beginPath(); ctx.moveTo(h2.x + h2.nx * o * 0.6, h2.y + h2.ny * o * 0.6);
        ctx.bezierCurveTo(h2.x - h2.fx * 22 + h2.nx * (o * 2 + 10 * sw(5, ph)), h2.y - h2.fy * 22 + h2.ny * (o * 2 + 10 * sw(5, ph)),
          h2.x - h2.fx * 44 + h2.nx * (o * 3 - 12 * sw(4, ph)), h2.y - h2.fy * 44 + h2.ny * (o * 3 - 12 * sw(4, ph)),
          h2.x - h2.fx * (62 + k * 3) + h2.nx * (o * 4 + 14 * sw(3.5, ph + 1)), h2.y - h2.fy * (62 + k * 3) + h2.ny * (o * 4 + 14 * sw(3.5, ph + 1)));
        ctx.stroke();
      }

      // đầu rồng nhìn nghiêng (hướng +x)
      const phi = Math.atan2(h0.fy, h0.fx);
      ctx.save();
      ctx.translate(h0.x, h0.y); ctx.rotate(phi); ctx.scale(1.7, Math.cos(phi) < 0 ? -1.7 : 1.7); // lật dọc khi quay đầu sang trái để hàm dưới luôn ở dưới
      const mo = 0.32 + 0.18 * sw(3, i);
      const mauDau = trang ? '#fbfdff' : '#1e100d';
      const mauHam = trang ? '#d9e6f3' : '#150a08';
      const rang = trang ? '#ffffff' : '#ffe2c0';
      const dc = (fn: () => void) => { ctx.beginPath(); fn(); };

      // râu dài từ mõm, uốn sóng
      ctx.lineCap = 'round'; ctx.lineWidth = 1.6; ctx.strokeStyle = vang;
      for (const sg of [-1, 1]) {
        dc(() => {
          ctx.moveTo(40, -2 + sg * 3);
          ctx.bezierCurveTo(54, sg * (10 + 5 * sw(5, sg)), 30, sg * (26 + 7 * sw(4, sg + 1)), -8, sg * (22 + 10 * sw(3, sg)));
          ctx.bezierCurveTo(-24, sg * (18 + 8 * sw(3, sg + 2)), -36, sg * (30 + 6 * sw(2.6, sg)), -52, sg * (24 + 10 * sw(3.2, sg)));
        });
        ctx.stroke();
      }

      // sừng thon dần, chia ba nhánh, cong ra sau
      const sung = (sg: number) => {
        ctx.fillStyle = vang; ctx.strokeStyle = net; ctx.lineWidth = 0.8;
        dc(() => {
          ctx.moveTo(2, sg * 9);
          ctx.bezierCurveTo(-8, sg * 22, -24, sg * 26, -44, sg * 14);
          ctx.bezierCurveTo(-26, sg * 20, -12, sg * 17, -4, sg * 7);
          ctx.closePath();
        });
        ctx.fill(); ctx.stroke();
        for (const [x, y, ex, ey] of [[-14, 22, -22, 36], [-26, 21, -36, 32], [-36, 17, -50, 24]]) {
          dc(() => { ctx.moveTo(x, sg * y); ctx.quadraticCurveTo(x - 3, sg * (y + 8), ex, sg * ey); ctx.quadraticCurveTo(x - 6, sg * (y + 3), x - 6, sg * (y - 1)); ctx.closePath(); });
          ctx.fill();
        }
      };
      sung(-1);

      // vây tai + gai má sau hàm
      ctx.fillStyle = sang; ctx.globalAlpha = 0.85;
      for (const sg of [-1, 1]) {
        dc(() => { ctx.moveTo(-2, sg * 8); ctx.quadraticCurveTo(-14, sg * 22, -26, sg * 14 + 2 * sw(6, sg)); ctx.quadraticCurveTo(-14, sg * 12, -6, sg * 5); ctx.closePath(); });
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      for (let k = 0; k < 4; k++) {
        dc(() => { ctx.moveTo(-6 - k * 5, 9 + k); ctx.lineTo(-16 - k * 6, 15 + k * 2 + sw(6, k) * 2); ctx.lineTo(-10 - k * 5, 6); ctx.closePath(); });
        ctx.fill();
      }

      // hàm dưới (mở theo nhịp), râu cằm
      ctx.save(); ctx.translate(0, 4); ctx.rotate(mo * 0.55);
      ctx.fillStyle = mauHam; ctx.strokeStyle = net; ctx.lineWidth = 1;
      dc(() => {
        ctx.moveTo(-8, -1); ctx.lineTo(34, 2);
        ctx.quadraticCurveTo(44, 5, 40, 11);
        ctx.quadraticCurveTo(26, 14, 8, 15);
        ctx.quadraticCurveTo(-4, 15, -10, 8); ctx.closePath();
      });
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#c0392b'; dc(() => ctx.ellipse(16, 4, 14, 2.6, 0, 0, Math.PI * 2)); ctx.fill();
      ctx.fillStyle = rang;
      dc(() => { ctx.moveTo(30, 2); ctx.lineTo(32, -9); ctx.lineTo(35, 2); ctx.closePath(); }); ctx.fill();
      for (let k = 0; k < 3; k++) { dc(() => { ctx.moveTo(10 + k * 6, 2); ctx.lineTo(12 + k * 6, -3); ctx.lineTo(14 + k * 6, 2); ctx.closePath(); }); ctx.fill(); }
      ctx.strokeStyle = vang; ctx.lineWidth = 1.8;
      dc(() => { ctx.moveTo(30, 12); ctx.bezierCurveTo(24, 24 + 4 * sw(5, i), 12, 26 + 5 * sw(4, i), 0, 32 + 4 * sw(3, i)); }); ctx.stroke();
      ctx.restore();

      // hàm trên + mõm dài, mũi nở
      ctx.fillStyle = mauDau; ctx.strokeStyle = net; ctx.lineWidth = 1;
      dc(() => {
        ctx.moveTo(-14, -9);
        ctx.bezierCurveTo(-8, -20, 8, -20, 14, -13);          // trán + gờ mày
        ctx.bezierCurveTo(22, -9, 30, -13, 38, -12);          // sống mũi
        ctx.bezierCurveTo(46, -12, 50, -6, 47, -1);           // đầu mõm
        ctx.quadraticCurveTo(44, 3, 38, 2);                   // môi
        ctx.lineTo(-8, 4); ctx.closePath();
      });
      ctx.fill(); ctx.stroke();
      // nanh trên
      ctx.fillStyle = rang;
      dc(() => { ctx.moveTo(40, 2); ctx.quadraticCurveTo(43, 9, 40, 15); ctx.quadraticCurveTo(37, 8, 35, 2); ctx.closePath(); }); ctx.fill();
      dc(() => { ctx.moveTo(24, 3); ctx.lineTo(26, 9); ctx.lineTo(29, 3); ctx.closePath(); }); ctx.fill();
      // vảy trán, gờ mày dày
      ctx.strokeStyle = net; ctx.lineWidth = 1;
      for (let k = 0; k < 3; k++) { dc(() => { ctx.arc(-4 + k * 7, -8, 4, Math.PI, Math.PI * 1.9); }); ctx.stroke(); }
      ctx.lineWidth = 2.6; ctx.strokeStyle = vang;
      dc(() => { ctx.moveTo(-2, -12); ctx.quadraticCurveTo(8, -19, 20, -10); }); ctx.stroke();
      // mũi: cánh mũi + lỗ mũi
      ctx.fillStyle = sang; dc(() => { ctx.moveTo(36, -9); ctx.quadraticCurveTo(42, -15, 46, -9); ctx.quadraticCurveTo(41, -8, 36, -9); }); ctx.fill();
      ctx.fillStyle = '#000'; dc(() => ctx.ellipse(42, -6, 1.8, 1.1, -0.3, 0, Math.PI * 2)); ctx.fill();
      // mắt: hình hạnh nhân, phát sáng, đồng tử dọc
      const mat = ctx.createRadialGradient(10, -7, 0, 10, -7, 9);
      mat.addColorStop(0, 'rgba(255,255,255,0.95)'); mat.addColorStop(0.5, trang ? 'rgba(40,170,255,0.5)' : 'rgba(255,170,30,0.55)'); mat.addColorStop(1, 'rgba(255,120,0,0)');
      ctx.fillStyle = mat; dc(() => ctx.arc(10, -7, 9, 0, Math.PI * 2)); ctx.fill();
      ctx.fillStyle = trang ? '#2aa8ff' : '#ffb020'; ctx.strokeStyle = '#000'; ctx.lineWidth = 0.8;
      dc(() => { ctx.moveTo(3, -5); ctx.quadraticCurveTo(10, -13, 18, -8); ctx.quadraticCurveTo(10, -3, 3, -5); ctx.closePath(); }); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#000'; dc(() => ctx.ellipse(11, -7.5, 1.1, 3.2, 0.3, 0, Math.PI * 2)); ctx.fill();
      sung(1);
      ctx.restore();
    };

    let lastSang = 0;
    const khung = (now: number) => {
      const t = (now - t0) / 1000;
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.restore();
      const sang = Math.max(0, lastSang);
      veMay(t, false, sang);
      veAmDuong(t);
      veRong(1, t);
      veRong(0, t);
      veHieuUng(t);
      veMay(t, true, sang);
      lastSang = veSet(t);
      if (lastSang > 0) { // loé sáng nền
        const g = ctx.createRadialGradient(C, C * 0.3, 10, C, C, C * 1.2);
        g.addColorStop(0, `rgba(190,210,255,${0.22 * lastSang})`); g.addColorStop(1, 'rgba(190,210,255,0)');
        ctx.fillStyle = g; ctx.fillRect(-3000, -3000, 6000, 6000);
      }
      this.raf = requestAnimationFrame(khung);
    };
    this.raf = requestAnimationFrame(khung);
  }
}
