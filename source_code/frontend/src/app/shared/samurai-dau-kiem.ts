import { ChangeDetectionStrategy, Component, ElementRef, NgZone, OnDestroy, afterNextRender, inject, viewChild } from '@angular/core';
import { samuraiHien } from '../core/theme';

/**
 * Hai samurai đấu kiếm trên thanh trên (canvas phủ cố định, không bắt chuột).
 * - Đuổi nhau dọc thanh; ô tìm kiếm, đồng hồ, thư, chuông, tài khoản là bệ để nhảy lên / chạy trên đầu / nhảy xuống.
 * - Chiêu: chạy đuổi, nhảy, lộn nhào, chém, chém từ trên không, ném phi tiêu (cắm vào các ô), đỡ đòn (toé lửa),
 *   lộn né, biến mất trong khói rồi hiện ở bệ khác.
 * Tắt ở Cấu hình → Giao diện, khi bật "giảm chuyển động" hoặc màn hình hẹp (< 760px).
 */
@Component({
  selector: 'app-samurai-dau-kiem',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    canvas { position: fixed; left: 0; top: 0; z-index: 65; pointer-events: none; display: none; }
  `,
  template: `<canvas #cv aria-hidden="true"></canvas>`,
})
export class SamuraiDauKiem implements OnDestroy {
  private readonly cv = viewChild.required<ElementRef<HTMLCanvasElement>>('cv');
  private readonly zone = inject(NgZone);
  private raf = 0;

  constructor() {
    afterNextRender(() => this.zone.runOutsideAngular(() => this.chay()));
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.raf);
  }

  private chay(): void {
    const canvas = this.cv().nativeElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    type Bay = { l: number; r: number; t: number; b: number };
    type Tt = 'idle' | 'run' | 'air' | 'slash' | 'throw' | 'hurt' | 'smoke' | 'block' | 'airslash' | 'luot' | 'da' | 'quyen' | 'dien' | 'chieu' | 'trinh' | 'phikiem' | 'phicon' | 'nhulai' | 'voanh' | 'tho' | 'hatgio' | 'longcon';
    interface Vo {
      x: number; y: number; vx: number; vy: number; face: 1 | -1; dir: number; ground: boolean;
      st: Tt; t: number; rot: number; flip: number; ph: number; role: 'duoi' | 'chay';
      think: number; cdThrow: number; cdSlash: number; cdSp: number; flash: number; hit: boolean; blocked: boolean;
      gi: string; hakama: string; obi: string; band: string; skin: string; tuoc: boolean;
      /** slash: 0 xéo xuống · 1 ngang · 2 hất lên · 3 xoáy 360° · 5 đâm; da: 0 đá thẳng · 1 toàn phong cước · 2 phi thân đá · 3 quét chân · 4 đá lộn ngược */ kieu: number; quay: number; xoay: number; combo: number; cdBd: number; hits: number; con: boolean; stun: number; met: number;
    }

    const G = 1500, SC = 1.15;
    const rd = (a: number, b: number) => a + Math.random() * (b - a);
    const chon = <T,>(xs: T[]): T => xs[Math.floor(Math.random() * xs.length)];
    const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

    // ── bố cục: lấy hình chữ nhật các phần tử trên thanh để làm bệ ──
    let bay: Bay[] = [];
    let nenY = 70, tL = 40, tR = 800, tuoiBay = 0, aL = 40, aR = 800, barT = 0, barB = 70, barL = 0, barR = 800;
    const SEL = '.topbar .burger, .topbar .brand, .topbar .search, .topbar .clock, .topbar .bell, .topbar .user-chip';
    const doBay = () => {
      const bar = document.querySelector('.topbar');
      if (!bar) return false;
      const rb = bar.getBoundingClientRect();
      nenY = rb.bottom - 9; tL = rb.left + 22; tR = rb.right - 22; barT = rb.top; barB = rb.bottom; barL = rb.left; barR = rb.right;
      bay = Array.from(document.querySelectorAll(SEL))
        .map((el) => el.getBoundingClientRect())
        .filter((r) => r.width > 8 && r.height > 8)
        .map((r) => ({ l: r.left, r: r.right, t: r.top + 14, b: r.bottom })); // đứng lún vào mép trên 14px để đầu không bị cắt ở mép màn hình
      { // sàn đấu chính = khoảng trống rộng nhất (nơi vẽ võ đường): hai người chủ yếu giao đấu ở đây
        const ds = [...bay].sort((p, q) => p.l - q.l); let gl = tL, gr = tR, best = 0, cur = tL;
        for (const p of ds) { if (p.l - cur > best) { best = p.l - cur; gl = cur; gr = p.l; } cur = Math.max(cur, p.r); }
        if (tR - cur > best) { best = tR - cur; gl = cur; gr = tR; }
        if (best >= 150) { aL = gl + 8; aR = gr - 8; } else { aL = tL; aR = tR; }
      }
      const W = window.innerWidth, H = Math.ceil(rb.bottom + 24), dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
        canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
        canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return true;
    };

    const moi = (gi: string, hakama: string, obi: string, band: string): Vo => ({
      x: 0, y: 0, vx: 0, vy: 0, face: 1, dir: 0, ground: true, st: 'idle', t: 0, rot: 0, flip: 0, ph: 0, role: 'duoi',
      think: 0.3, cdThrow: 6, cdSlash: 0.6, cdSp: 2, flash: 0, hit: false, blocked: false, gi, hakama, obi, band, skin: '#f1c9a0', tuoc: false, kieu: 0, quay: 0, xoay: 0, combo: 0, cdBd: 4, hits: 0, con: false, stun: 0, met: 0,
    });
    const A = moi('#2b2f3a', '#c01a30', '#f2c14e', '#ef2b4d');
    const B = moi('#f3f6fa', '#0f8f84', '#1e293b', '#19c3b2');
    A.con = true; // người đỏ cầm côn dài
    const vo = [A, B];
    let khoiTao = false;
    const datDau = () => {
      // xuất phát ở khoảng trống rộng nhất giữa các ô (thường là giữa ô tìm kiếm và đồng hồ)
      const ds = [...bay].sort((p, q) => p.l - q.l);
      let gl = tL, gr = tR, best = 0, cur = tL;
      for (const p of ds) { if (p.l - cur > best) { best = p.l - cur; gl = cur; gr = p.l; } cur = Math.max(cur, p.r); }
      if (tR - cur > best) { gl = cur; gr = tR; }
      A.x = gl + Math.min(40, (gr - gl) * 0.2); B.x = gr - Math.min(40, (gr - gl) * 0.2);
      A.y = B.y = nenY; A.face = 1; B.face = -1; A.role = 'duoi'; B.role = 'chay';
      for (const v of vo) { v.vx = v.vy = 0; v.ground = true; v.st = 'idle'; v.rot = 0; v.flip = 0; v.blocked = false; }
      mo.p = 0; mo.t = 0; mo.init = false; mo.done = false; A.dir = 1; B.dir = 1; duelT = 0; duelCd = 1.5; bong.length = 0; nl.on = false; kim.length = 0; tor.length = 0; song.length = 0; rung = 0; cdNL = 12; cdVA = 8; cdHG = 5; cdLC = 10;
    };

    // ── hiệu ứng ──
    interface Phitieu { x: number; y: number; vx: number; vy: number; rot: number; ch: Vo; kep: number; song: number; vet: { x: number; y: number }[]; mui?: boolean }
    interface Vet { x: number; y: number; face: number; t: number; mau: string; nghieng: number; kieu: number }
    interface Tia { x: number; y: number; t: number; lon?: boolean }
    interface Bong { v: Vo; t: number }
    interface Khoi { x: number; y: number; t: number; r: number }
    interface Lua { x: number; y: number; t: number; vx: number; vy: number; r: number; loai: 0 | 1; a: number }
    interface Chu { x: number; y: number; t: number; s: string; mau: string }
    const lua: Lua[] = [];
    // phi kiếm: kiếm của người lam rời tay, bay đuổi theo người cầm côn; bị côn đỡ rồi quay về tay
    interface KB { x: number; y: number; vx: number; vy: number; ang: number; pha: 0 | 1 | 2; t: number; u: number; ch: Vo; dich: Vo; lech: number; loai: 0 | 1; sp: number; vet: { x: number; y: number }[] }
    const bays: KB[] = []; // vũ khí đang bay: kiếm (loai 0) hoặc hai nửa côn đỏ (loai 1)
    let cdPhi = 6, cdPhiCon = 8, cdNL = 12, cdVA = 8, rung = 0;
    const VA_T = [0.3, 0.5, 0.7, 0.9, 1.1, 1.35]; // Vô Ảnh Cước: thời điểm từng cú đá
    // Như Lai Thần Chưởng: người cầm kiếm chắp tay vận công → bàn tay Phật khổng lồ giáng từ trời xuống
    interface Kim { x: number; y: number; vx: number; vy: number; g: number; t: number; life: number; r: number; loai: 0 | 1 | 2 | 3 | 4 | 5; h?: boolean }
    const kim: Kim[] = [];
    const nl = { on: false, t: 0, x: 0, ch: null as unknown as Vo, hit: false, nut: [] as { x: number; y: number }[][] };
    const NL_R = 125, NL_HIT = 1.72;
    // Hất Gió: lốc xoáy hình trụ bay ngang, xuyên qua nhiều đối thủ, hất tung ai trúng
    interface Loc { x: number; y: number; dir: 1 | -1; t: number; u: number; ch: Vo; da: Vo[]; ne: boolean; nhay: boolean }
    const tor: Loc[] = [];
    let cdHG = 5, cdLC = 10, lcNe = false;
    const KC_MIN = 130; // các chiêu lớn chỉ tung khi hai bên cách nhau từ ngần này, không tung khi đứng sát nhau
    // Long Côn Phá Thiên: xoay côn → lao tới quét 3 lần → bật cao → giáng xuống, sóng xung kích hình tròn
    interface Song { x: number; y: number; t: number; ch: Vo; da: Vo[]; nut: { x: number; y: number }[][] }
    const song: Song[] = [];
    const LC_R = 115, LC_T = 0.6, LC_SW = [0.8, 1.05, 1.3];
    const LOC_V = 330, LOC_TAM = 380, LOC_H = 54;
    let chuyenT = 0, cdChuyen = 40; // thỉnh thoảng (5 giây mỗi 35–60 giây) mới cho nhảy ra các ô trên thanh; còn lại giao đấu trên sàn võ đường
    const dangBay = (v: Vo) => bays.some((k) => k.ch === v);
    const pt: Phitieu[] = [], vet: Vet[] = [], tia: Tia[] = [], khoi: Khoi[] = [], chu: Chu[] = [], bong: Bong[] = [];
    const mo = { p: 0, t: 0, init: false, done: false }; // mở màn: 0 chào · 1 người đỏ múa côn · 2 người lam múa kiếm · 3 bay vào nhau · 4 xong
    let duelT = 0, duelCd = 2; // giao tranh: đang còn bao lâu / chờ bao lâu mới được bắt đầu đợt mới
    const lenBong = (v: Vo) => { bong.push({ v: { ...v }, t: 0 }); if (bong.length > 14) bong.shift(); };
    const TU_CON: Record<string, string> = { 'Chém!': 'Đập!', 'Hat!': 'Hạ!', 'Thăng long!': 'Quét lên!', 'Lướt kiếm!': 'Lướt côn!', 'Xoáy!': 'Xoáy côn!', 'Liên hoàn!': 'Liên côn!', 'Đâm!': 'Thọc côn!', 'Phi tiêu!': 'Phi tiêu!' };
    const noi = (v: Vo, s: string) => chu.push({ x: v.x, y: v.y - 40, t: 0, s: v.con ? (TU_CON[s] ?? s) : s, mau: v.con ? '#d81f40' : '#0b8f83' });
    const toe = (x: number, y: number, lon = false) => tia.push({ x, y, t: 0, lon });
    const bui = (x: number, y: number, n: number) => { for (let k = 0; k < n; k++) khoi.push({ x: x + rd(-6, 6), y: y + rd(-2, 2), t: -k * 0.02, r: rd(2, 5) }); };

    const doiThu = (v: Vo) => (v === A ? B : A);
    const bi = (n: Vo, tu: Vo, huong: number, hat = false) => {
      if (n.st === 'nhulai') return; // đang thi triển Như Lai Thần Chưởng: không thể bị phá
      n.st = 'hurt'; n.t = 0; n.vx = huong * (hat ? 120 : 175); n.ground = false; n.flash = 0.3; n.rot = 0; n.flip = 0; n.dir = 0;
      n.vy = -Math.min(hat ? 430 : 210, Math.sqrt(2 * G * Math.max(30, n.y - 22))); n.quay = hat ? huong : 0; // bị hất lên thì xoay vòng trên không
      toe(n.x, n.y - 18); noi(n, chon(['Hự!', 'Á!', 'Ối!', 'Hức!']));
      n.xoay = 0; n.combo = 0; n.role = 'duoi'; tu.role = 'chay'; // đổi vai: kẻ bị chém quay lại đuổi
    };

    const nhay = (v: Vo, vy: number, vx: number, lon: number) => {
      // giới hạn độ cao để không bay khuất khỏi mép trên màn hình (đỉnh nhảy ≥ y = 22)
      v.vy = -Math.min(Math.abs(vy), Math.sqrt(2 * G * Math.max(30, v.y - 22)));
      v.vx = vx; v.ground = false; v.flip = lon; v.rot = 0;
      if (v.st === 'idle' || v.st === 'run') v.st = 'air';
    };
    const deNhay = (v: Vo): Bay | null => {
      // bệ cao hơn chân, nằm trong tầm nhảy
      let tot: Bay | null = null, kc = 1e9;
      for (const p of bay) {
        if (p.t >= v.y - 14 || v.y - p.t > 74) continue;
        const d = v.x < p.l ? p.l - v.x : v.x > p.r ? v.x - p.r : 0;
        if (d < 110 && d < kc) { kc = d; tot = p; }
      }
      return tot;
    };
    const bat = (v: Vo, st: Tt) => { v.st = st; v.t = 0; v.hit = false; v.vx *= 0.3; v.xoay = 0; v.hits = 0; };
    const batDa = (v: Vo, k: number, dir: number, loi: string) => {
      v.face = dir as 1 | -1; v.kieu = k; bat(v, 'da'); noi(v, loi); if (v.ground) bui(v.x - dir * 4, v.y - 2, k === 3 ? 5 : 3);
      const cao = (m: number) => -Math.min(m, Math.sqrt(2 * G * Math.max(30, v.y - 22)));
      if (k === 9) { v.vx = dir * 270; v.vy = cao(400); v.ground = false; v.flip = 0; }
      if (k === 2) { v.vx = dir * 300; v.vy = cao(380); v.ground = false; v.flip = 0; }
      if (k === 4) { v.vx = -dir * 110; v.vy = cao(520); v.ground = false; v.flip = -1; }
    };
    const batQuyen = (v: Vo, k: number, dir: number, loi: string) => { v.face = dir as 1 | -1; v.kieu = k; bat(v, 'quyen'); noi(v, loi); };
    const batDien = (v: Vo, k: number, loi: string) => {
      v.kieu = k; bat(v, 'dien'); v.dir = 0; v.cdBd = rd(6, 10); noi(v, loi);
      if (k === 3) { v.vx = v.face * 150; v.vy = -Math.min(430, Math.sqrt(2 * G * Math.max(30, v.y - 22))); v.ground = false; v.flip = 1; }
    };
    /** nối đòn: các đòn liên hoàn — chém, chém/đâm, rồi chốt bằng cú đá */
    const tiepCombo = (v: Vo, e: Vo): boolean => {
      if (v.combo <= 0 || Math.abs(e.x - v.x) > 64 || e.st === 'smoke' || !e.ground) { v.combo = 0; return false; }
      v.combo--; const dir = Math.sign(e.x - v.x) || v.face; v.face = dir as 1 | -1; v.cdSlash = rd(0.5, 0.8);
      if (v.combo === 0) batDa(v, 0, dir, 'Cước!');
      else { v.kieu = Math.random() < 0.5 ? 5 : 1; bat(v, 'slash'); noi(v, 'Liên hoàn!'); }
      return true;
    };
    /** kết quả một cú đá: trúng / bị đỡ / hụt */
    /** đòn tay: đấm / chưởng */
    const trungQ = (v: Vo, e: Vo, tam: number, hat: boolean) => {
      const ad2 = Math.abs(e.x - v.x), dh = Math.sign(e.x - v.x) || v.face;
      if (!(dh === v.face || ad2 < 10) || ad2 > tam || Math.abs(e.y - v.y) > 32 || e.st === 'smoke') return;
      const fx = v.x + v.face * 24, fy = v.y - 24;
      if (e.flip !== 0 && !e.ground) { noi(e, 'Hụt!'); return; }
      toe(fx, fy, true);
      if (Math.random() < 0.3) { e.st = 'block'; e.t = 0; e.face = -dh as 1 | -1; noi(e, 'Đỡ!'); v.vx = -dh * 90; e.vx = dh * 70; v.combo = 0; }
      else { bi(e, v, dh, hat); if (!hat) e.vx = dh * 230; }
    };
    const trungDa = (v: Vo, e: Vo, k: number) => {
      const ad2 = Math.abs(e.x - v.x), dh = Math.sign(e.x - v.x) || v.face, tam = k === 1 ? 46 : k === 3 ? 44 : k === 4 ? 40 : k === 5 ? 42 : k === 8 ? 44 : k === 10 ? 34 : 38;
      if (!(k === 1 || dh === v.face || ad2 < 10) || ad2 > tam || Math.abs(e.y - v.y) > 32 || e.st === 'smoke') return false;
      const fx = k === 1 ? v.x : v.x + v.face * 22, fy = v.y - (k === 3 ? 4 : k === 1 ? 14 : 18);
      vet.push({ x: fx, y: fy, face: v.face, t: 0, mau: v.band, nghieng: 0, kieu: k === 3 ? 7 : k === 1 ? 3 : 6 });
      if (e.flip !== 0 && !e.ground) { noi(e, 'Hụt!'); return true; }
      if (k !== 3 && Math.random() < (duelT > 0 ? 0.4 : 0.3)) {
        e.st = 'block'; e.t = 0; e.face = -dh as 1 | -1; toe(fx, fy, true); noi(e, 'Đỡ!'); v.vx = -dh * 110; e.vx = dh * 80; v.combo = 0;
      } else {
        toe(fx, fy, true); bi(e, v, dh, k === 3 || k === 4 || k === 6 || k === 10); if (k === 0 || k === 2 || k === 8 || k === 9) e.vx = dh * 290;
      }
      return true;
    };

    /** Giao tranh sát nách: áp sát rồi đổi đòn — chém xéo/ngang, hất lên, xoáy 360°, lướt qua, lộn qua đầu, lùi bước. */
    const giaoTranh = (v: Vo, e: Vo, dir: number, ad: number) => {
      v.think = rd(0.14, 0.3); v.face = dir as 1 | -1; v.blocked = false;
      if (ad > 48) { v.dir = dir; v.st = 'run'; return; }
      v.dir = 0; v.st = 'idle';
      if (v.cdSlash > 0) { // chờ nhịp: đôi khi lùi nhẹ để giữ khoảng cách
        if (Math.random() < 0.3) { v.dir = -dir; v.st = 'run'; }
        return;
      }
      v.cdSlash = rd(0.4, 0.75);
      const sp = v.cdSp <= 0;
      if (Math.random() < 0.4) { batChieu(v, chonChieu(v), dir); return; } // chiêu võ công (có chiêu riêng mỗi người)
      if (Math.random() < 0.5) { // võ tay – chân: nhiều quyền cước
        chon<() => void>([
          () => batQuyen(v, 0, dir, 'Quyền!'), () => batQuyen(v, 1, dir, 'Chưởng!'), () => batQuyen(v, 2, dir, 'Liên hoàn quyền!'),
          () => batQuyen(v, 3, dir, 'Thăng quyền!'), () => batQuyen(v, 4, dir, 'Hồi quyền!'), () => batQuyen(v, 5, dir, 'Song chưởng!'), () => batQuyen(v, 6, dir, 'Chỏ!'),
          () => batDa(v, 5, dir, 'Tạt cước!'), () => batDa(v, 6, dir, 'Búa rìu!'), () => batDa(v, 7, dir, 'Liên hoàn cước!'),
          () => batDa(v, 8, dir, 'Đạp ngang!'), () => batDa(v, 9, dir, 'Phi tất!'), () => batDa(v, 10, dir, 'Hạc cước!'),
        ])();
        return;
      }
      const r = Math.random();
      v.cdSlash = rd(0.4, 0.75);
      if (r < 0.15) { v.kieu = Math.random() < 0.5 ? 0 : 1; bat(v, 'slash'); noi(v, chon(['Chém!', 'Ya!', 'Hat!'])); }
      else if (r < 0.22) { v.kieu = 2; bat(v, 'slash'); noi(v, 'Thăng long!'); }
      else if (r < 0.29 && sp) { v.kieu = 3; v.cdSp = rd(3, 5); bat(v, 'slash'); noi(v, 'Xoáy!'); }
      else if (r < 0.36) { bat(v, 'luot'); noi(v, 'Lướt kiếm!'); bui(v.x, v.y - 2, 4); }
      else if (r < 0.41) { nhay(v, -480, dir * 235, dir); noi(v, 'Hự!'); } // lộn qua đầu
      else if (r < 0.49) { v.combo = 2; v.kieu = 0; bat(v, 'slash'); noi(v, 'Liên hoàn!'); }
      else if (r < 0.57) batDa(v, 0, dir, 'Cước!');
      else if (r < 0.64 && sp) { v.cdSp = rd(3, 5); batDa(v, 1, dir, 'Toàn phong cước!'); }
      else if (r < 0.71) batDa(v, 2, dir, 'Phi thân cước!');
      else if (r < 0.78) batDa(v, 3, dir, 'Quét chân!');
      else if (r < 0.85) { v.kieu = 5; bat(v, 'slash'); noi(v, 'Đâm!'); }
      else if (r < 0.91) batDa(v, 4, dir, 'Yến phản!');
      else { v.dir = -dir; v.st = 'run'; }
    };

    const nghi = (v: Vo, e: Vo) => {
      const dx = e.x - v.x, ad = Math.abs(dx), dir = Math.sign(dx) || 1, cung = Math.abs(e.y - v.y) < 30;
      v.think = rd(0.22, 0.5);
      if (chuyenT <= 0 && (v.x < aL - 2 || v.x > aR + 2) && v.ground) { // hết giờ đi chơi trên các ô: quay về sàn võ đường
        v.dir = v.x < aL ? 1 : -1; v.face = v.dir as 1 | -1; v.st = 'run'; v.think = 0.15; return;
      }
      // bắt đầu một đợt giao tranh khi hai bên đã áp sát
      if (duelT <= 0 && duelCd <= 0 && v.ground && e.ground && ad < 90 && Math.random() < 0.7) { duelT = rd(9, 14); duelCd = rd(1.2, 2.5); noi(v, 'Đấu!'); }
      if (v === A && !bays.length && cdPhiCon <= 0 && mo.p >= 4 && v.ground && ad > 90 && ad < 300 && Math.random() < 0.35) { v.face = dir as 1 | -1; cdPhiCon = rd(9, 15); bat(v, 'phicon'); noi(v, 'Tách côn!'); return; }
      if (v === B && !bays.length && cdPhi <= 0 && mo.p >= 4 && v.ground && ad > 80 && ad < 300 && Math.random() < 0.35) { v.face = dir as 1 | -1; cdPhi = rd(8, 14); bat(v, 'phikiem'); noi(v, 'Ngự kiếm!'); return; }
      if (v === A && !nl.on && !tor.length && !song.length && cdLC <= 0 && !bays.length && mo.p >= 4 && v.ground && e.ground && (e.st === 'idle' || e.st === 'run') && ad > KC_MIN && ad < 260 && Math.random() < 0.3) {
        v.face = dir as 1 | -1; cdLC = rd(24, 34); lcNe = Math.random() < 0.55; bat(v, 'longcon'); noi(v, 'Long Côn Phá Thiên!'); return;
      }
      if (v === B && !nl.on && !tor.length && A.st !== 'voanh' && A.st !== 'longcon' && !bays.length && cdHG <= 0 && mo.p >= 4 && v.ground && e.ground && ad > 110 && ad < 330 && Math.random() < 0.3) {
        v.face = dir as 1 | -1; cdHG = rd(14, 22); bat(v, 'hatgio'); noi(v, 'Hất Gió!'); return;
      }
      if (v === B && !nl.on && !tor.length && A.st !== 'voanh' && A.st !== 'longcon' && !bays.length && cdNL <= 0 && mo.p >= 4 && v.ground && e.st !== 'smoke' && ad > KC_MIN && ad < 330 && Math.random() < 0.3) {
        v.face = dir as 1 | -1; cdNL = rd(22, 34); bat(v, 'nhulai'); noi(v, 'Như Lai Thần Chưởng!');
        nl.on = true; nl.t = 0; nl.x = e.x; nl.ch = v; nl.hit = false; nl.nut = []; return;
      }
      if (v === A && cdVA <= 0 && !nl.on && !bays.length && mo.p >= 4 && v.ground && e.ground && (e.st === 'idle' || e.st === 'run') && ad > KC_MIN && ad < 320 && Math.random() < 0.3) {
        v.face = dir as 1 | -1; cdVA = rd(20, 30); bat(v, 'voanh'); noi(v, 'Vô Ảnh Cước!'); return;
      }
      if (duelT > 0 && v.ground && e.ground && ad < 170) { giaoTranh(v, e, dir, ad); return; }
      // chạy xa / dồn vào góc → lộn qua đầu đối thủ
      if (v.role === 'chay' && ad < 70 && ((v.x < aL + 30 && dir < 0) || (v.x > aR - 30 && dir > 0)) && v.ground) {
        nhay(v, -500, dir * 230, dir); noi(v, 'Hừm!'); return;
      }
      if (v.ground && v.cdSp <= 0 && v.role === 'duoi' && ad > 60 && ad < 170 && Math.random() < 0.45) {
        if (Math.random() < 0.45) { v.cdSp = rd(3, 5); batDa(v, 2, dir, 'Phi thân cước!'); return; }
        v.face = dir as 1 | -1; v.cdSp = rd(3, 5); const vy0 = -Math.min(470, Math.sqrt(2 * G * Math.max(30, v.y - 22))); bat(v, 'airslash'); v.vx = dir * 250; v.vy = vy0; v.ground = false; noi(v, 'Haiya!'); return;
      }
      if (v.ground && v.role === 'duoi' && ad < 50 && cung && v.cdSlash <= 0) {
        v.face = dir as 1 | -1; v.cdSlash = rd(0.7, 1.3);
        const m = Math.random();
        if (m < 0.3) { bat(v, 'slash'); noi(v, chon(['Chém!', 'Ya!', 'Hat!'])); }
        else if (m < 0.75) batChieu(v, chonChieu(v), dir);
        else if (m < 0.85) batQuyen(v, chon([0, 3, 4, 5, 6]), dir, chon(['Quyền!', 'Thăng quyền!', 'Hồi quyền!', 'Song chưởng!', 'Chỏ!']));
        else batDa(v, chon([0, 5, 7, 8, 10]), dir, chon(['Cước!', 'Tạt cước!', 'Liên hoàn cước!', 'Đạp ngang!', 'Hạc cước!']));
        return;
      }
      if (v.ground && v.role === 'chay' && ad < 85 && Math.random() < 0.5) { // lộn né về sau
        nhay(v, -430, -dir * 215, -dir); return;
      }
      if (v.ground && v.cdThrow <= 0 && ad > 100 && Math.random() < 0.55) {
        v.face = dir as 1 | -1; v.cdThrow = rd(7, 12); bat(v, 'throw'); return;
      }
      if (v.ground && v.cdBd <= 0 && ad > 70 && Math.random() < 0.3) { // biểu diễn võ thuật
        v.face = dir as 1 | -1;
        const m = chon([0, 1, 2, 3, 4]);
        batDien(v, m, ['Phong xa kiếm!', 'Bát quái kiếm!', 'Hạc lập!', 'Phiên vân!', 'Xoạc!'][m]); return;
      }
      if (v.ground && Math.random() < 0.07) { bat(v, 'smoke'); bui(v.x, v.y - 14, 7); return; }
      v.dir = v.role === 'duoi' ? dir : (Math.abs(v.x - e.x) < 260 ? -dir : dir);
      if (v.x < aL + 20) v.dir = 1; else if (v.x > aR - 20) v.dir = -1;
      v.face = (v.dir || dir) as 1 | -1;
      const p = deNhay(v);
      if (v.ground && p && (v.blocked || (chuyenT > 0 && Math.random() < 0.35))) {
        const huong = Math.sign((p.l + p.r) / 2 - v.x) || 1;
        nhay(v, -485, huong * 170, Math.random() < 0.5 ? huong : 0); v.face = huong as 1 | -1;
      } else if (v.ground && Math.random() < 0.12) {
        nhay(v, -440, v.dir * 150, Math.random() < 0.6 ? v.dir : 0);
      }
      v.blocked = false;
      if (v.st === 'idle' || v.st === 'run') v.st = v.dir ? 'run' : 'idle';
    };

    const capNhat = (v: Vo, e: Vo, dt: number) => {
      v.t += dt; v.cdBd -= dt; v.cdThrow -= dt; v.cdSlash -= dt; v.cdSp -= dt; v.flash -= dt; v.ph += dt * 13; v.stun -= dt; v.met -= dt;
      const huong = Math.sign(e.x - v.x) || 1;
      if (v.st !== 'slash' && v.st !== 'da' && v.st !== 'quyen' && v.st !== 'chieu' && v.st !== 'trinh' && v.st !== 'hatgio' && v.st !== 'longcon') v.xoay = 0;
      switch (v.st) {
        case 'slash': {
          const k = v.kieu, tHit = k === 2 ? 0.1 : k === 3 ? 0.2 : k === 5 ? 0.14 : 0.12, tEnd = k === 3 ? 0.5 : k === 5 ? 0.4 : 0.36;
          if (k === 3) { v.xoay = mem(v.t / 0.48) * Math.PI * 2; if (v.t % 0.06 < dt) lenBong(v); } // xoáy cả người quanh trục dọc
          if (v.t >= tHit && !v.hit) {
            v.hit = true;
            vet.push({ x: v.x + (k === 3 ? 0 : v.face * 14), y: v.y - (k === 2 ? 14 : 22), face: v.face, t: 0, mau: v.band, nghieng: 0, kieu: k });
            const tam = k === 3 ? 50 : 40, ad2 = Math.abs(e.x - v.x), huongDanh = k === 3 ? Math.sign(e.x - v.x) || v.face : v.face;
            if ((k === 3 || Math.sign(e.x - v.x) === v.face || ad2 < 10) && ad2 < tam && Math.abs(e.y - v.y) < 30 && e.st !== 'smoke') {
              if ((e.st === 'slash' || e.st === 'luot') && e.t > 0.03 && e.t < 0.28) { // hai kiếm chạm nhau giữa chừng
                toe((v.x + e.x) / 2, v.y - 22, true); toe((v.x + e.x) / 2, v.y - 26); noi(e, 'Keng!!');
                v.vx = -v.face * 130; e.vx = v.face * 130; v.st = 'block'; v.t = 0; e.st = 'block'; e.t = 0; e.face = -v.face as 1 | -1;
                break;
              }
              if (e.flip !== 0 && !e.ground) noi(e, 'Hụt!');
              else if (Math.random() < (duelT > 0 ? 0.5 : 0.38)) { // đỡ đòn, có khi phản đòn ngay
                e.st = 'block'; e.t = 0; e.face = -huongDanh as 1 | -1; toe((v.x + e.x) / 2, v.y - 22, true); toe((v.x + e.x) / 2 + 3, v.y - 26); noi(e, 'Keng!');
                v.vx = -huongDanh * 90; e.vx = huongDanh * 60;
                if (Math.random() < 0.55) { e.cdSlash = 0; e.think = 0.02; e.dir = 0; }
              } else bi(e, v, huongDanh, k === 2);
            }
          }
          if (k === 5) v.vx = v.face * (v.t > 0.06 && v.t < 0.2 ? 340 : 0);
          else if (k !== 3) v.vx = v.face * (v.t < 0.2 ? (k === 1 ? 130 : 90) : 0);
          else v.vx = Math.sign(e.x - v.x) * 40;
          if (v.t > tEnd && !tiepCombo(v, e)) { v.st = 'idle'; v.dir = 0; v.xoay = 0; v.think = duelT > 0 ? 0.03 : 0.1; }
          break;
        }
        case 'luot': { // lướt qua đối thủ rút kiếm chém (iaido), rồi tra kiếm đứng yên một nhịp
          if (v.t < 0.22) {
            v.vx = v.face * 580; if (v.t % 0.03 < dt) lenBong(v);
            if (!v.hit && Math.abs(e.x - v.x) < 22 && Math.abs(e.y - v.y) < 30 && e.st !== 'smoke') {
              v.hit = true; vet.push({ x: v.x, y: v.y - 20, face: v.face, t: 0, mau: v.band, nghieng: 0, kieu: 4 });
              if (e.flip !== 0 && !e.ground) noi(e, 'Hụt!');
              else if (e.st === 'block' || Math.random() < 0.3) { toe(v.x, v.y - 22, true); noi(e, 'Keng!'); e.face = -v.face as 1 | -1; }
              else bi(e, v, v.face);
            }
          } else {
            v.vx *= 0.8;
            if (v.t > 0.62) { v.st = 'idle'; v.think = 0.05; v.face = (Math.sign(e.x - v.x) || v.face) as 1 | -1; }
          }
          break;
        }
        case 'da': {
          const k = v.kieu;
          if (k === 2 || k === 4 || k === 9) { // đá trên không: phi thân / lộn ngược / gối bay
            if (v.t % 0.04 < dt) lenBong(v);
            if (k === 2 || k === 9) v.rot = k === 2 ? 0.55 : 0.35;
            if (!v.hit && v.t > (k === 4 ? 0.08 : 0.05) && trungDa(v, e, k)) {
              v.hit = true;
              if (k === 2 || k === 9) { v.vx = -v.face * 140; v.vy = -230; v.rot = 0; v.st = 'air'; }
            }
            if (v.t > 1.3) { v.st = 'air'; v.rot = 0; }
            break;
          }
          if (k === 1) { v.xoay = mem(v.t / 0.46) * Math.PI * 2; if (v.t % 0.06 < dt) lenBong(v); }
          if (k === 7) { for (const th of [0.12, 0.3]) if (v.t >= th && v.t < th + dt) toe(v.x + v.face * 24, v.y - 14); }
          if (!v.hit && v.t >= (k === 0 ? 0.12 : k === 1 ? 0.22 : k === 6 ? 0.24 : k === 7 ? 0.48 : 0.14)) { v.hit = true; trungDa(v, e, k === 7 ? 0 : k); }
          v.vx = k === 0 || k === 5 || k === 7 ? v.face * (v.t < 0.5 ? 60 : 0) : k === 3 ? v.face * (v.t < 0.2 ? 150 : 0) : 0;
          if (v.t > (k === 0 ? 0.4 : k === 1 ? 0.5 : k === 6 ? 0.55 : k === 7 ? 0.74 : k === 8 ? 0.45 : k === 10 ? 0.5 : 0.46) && !(k === 0 && tiepCombo(v, e))) { v.st = 'idle'; v.dir = 0; v.xoay = 0; v.think = duelT > 0 ? 0.03 : 0.1; }
          break;
        }
        case 'quyen': {
          const k = v.kieu;
          const TH = [0.1, 0.16, 0.4, 0.14, 0.2, 0.18, 0.1], TE = [0.34, 0.5, 0.62, 0.42, 0.5, 0.5, 0.34];
          if (k === 2) { for (const th of [0.1, 0.24]) if (v.t >= th && v.t < th + dt) toe(v.x + v.face * 24, v.y - 24 + (th > 0.2 ? 3 : -3)); }
          if (k === 4) { v.xoay = mem(v.t / 0.34) * Math.PI * 2; if (v.t % 0.06 < dt) lenBong(v); }
          if (!v.hit && v.t >= TH[k]) {
            v.hit = true;
            if (k === 1 || k === 5) { vet.push({ x: v.x + v.face * 26, y: v.y - 24, face: v.face, t: 0, mau: v.band, nghieng: 0, kieu: 9 }); trungQ(v, e, k === 5 ? 76 : 70, true); }
            else if (k === 3) trungQ(v, e, 40, true);
            else trungQ(v, e, k === 6 ? 34 : 42, false);
          }
          v.vx = v.face * (v.t < 0.2 && k !== 1 && k !== 5 ? (k === 6 ? 150 : 110) : 0);
          if (v.t > TE[k]) { v.st = 'idle'; v.dir = 0; v.xoay = 0; v.think = duelT > 0 ? 0.03 : 0.1; }
          break;
        }
        case 'phikiem': {
          v.vx = 0; v.face = huong as 1 | -1;
          if (v.t >= 0.35 && !v.hit) {
            v.hit = true;
            const sx = v.x + v.face * 14, sy = v.y - 26, ang = Math.atan2(e.y - 20 - sy, e.x - sx);
            bays.push({ x: sx, y: sy, vx: Math.cos(ang) * 380, vy: Math.sin(ang) * 380, ang, pha: 0, t: 0, u: 0, ch: v, dich: e, lech: 0, loai: 0, sp: 380, vet: [] });
            noi(v, 'Phi kiếm!');
          }
          if (v.hit && !dangBay(v)) { v.st = 'idle'; v.think = 0.1; }
          if (v.t > 5) { for (let i = bays.length - 1; i >= 0; i--) if (bays[i].ch === v) bays.splice(i, 1); v.st = 'idle'; v.think = 0.1; }
          break;
        }
        case 'voanh': { // lao như chớp, đá liên hoàn từ nhiều hướng — đối phương đỡ được hết
          v.vx = 0; v.face = huong as 1 | -1;
          if (v.hits === 0 && v.t % 0.04 < dt) lua.push({ x: v.x + rd(-14, 14), y: v.y - rd(4, 30), t: 0, vx: rd(-60, 60), vy: rd(-40, 10), r: rd(3.5, 6), loai: 1, a: rd(0, 6) });
          if (v.hits < 6 && v.t >= VA_T[v.hits]) {
            if (!e.ground || e.st === 'smoke' || e.st === 'hurt') { v.st = 'idle'; v.think = 0.1; break; }
            const last = v.hits === 5, side = v.hits % 2 ? 1 : -1, ox = v.x;
            let nx = e.x + side * 30; if (nx < aL || nx > aR) nx = e.x - side * 30; nx = clamp(nx, tL, tR);
            for (let j = 1; j <= 5; j++) bong.push({ v: { ...v, x: lerp(ox, nx, j / 5) }, t: 0 }); // tàn ảnh dọc đường lao
            v.x = nx; v.face = (Math.sign(e.x - nx) || 1) as 1 | -1; const fx = v.face; v.hits++;
            const px = v.x + fx * 24, py = v.y - 20;
            vet.push({ x: v.x + fx * 14, y: py, face: fx, t: 0, mau: v.band, nghieng: 0, kieu: 6 }); vet.push({ x: v.x, y: py, face: fx, t: 0, mau: v.band, nghieng: 0, kieu: 4 });
            toe(px + fx * 8, py, last); if (last) toe(px + fx * 8, py + 4, true);
            for (let j = 0; j < 5; j++) lua.push({ x: px - fx * rd(0, 20), y: py + rd(-10, 10), t: 0, vx: -fx * rd(40, 120), vy: rd(-30, 30), r: rd(3.5, 6.5), loai: 1, a: rd(-0.5, 0.5) });
            bui(v.x - fx * 4, v.y - 2, 3); rung = Math.max(rung, last ? 0.9 : 0.35);
            e.face = -fx as 1 | -1; e.st = 'block'; e.t = 0; e.dir = 0; e.vx = fx * 50;
            if (v.hits % 2 === 1) noi(e, 'Keng!');
            if (last) { e.met = 2.6; e.vx = fx * 340; }
          }
          if (v.t > 1.9) { v.st = 'idle'; v.think = 0.3; }
          break;
        }
        case 'longcon': {
          const fx = v.face, B1 = 1, B2 = 2, B4 = 4, B8 = 8;
          if (!(v.hits & B4)) v.face = huong as 1 | -1;
          if (v.t < 0.7) { // xoay côn trước mặt, vòng xoáy năng lượng vàng
            v.vx = 0; if (v.t % 0.045 < dt) lenBong(v);
            if (v.t % 0.03 < dt) { const a = rd(0, 6.28); kim.push({ x: v.x + v.face * 14 + Math.cos(a) * 22, y: v.y - 26 + Math.sin(a) * 18, vx: -Math.sin(a) * 120, vy: Math.cos(a) * 90, g: 0, t: 0, life: 0.35, r: rd(1.3, 2.2), loai: 0 }); }
            if (v.t % 0.12 < dt) vet.push({ x: v.x + v.face * 10, y: v.y - 26, face: v.face, t: 0, mau: '#ffc83a', nghieng: 0, kieu: 3 });
          } else if (v.t < 1.55 && !(v.hits & B1)) { // lao tới + 3 lần quét
            const near = Math.abs(e.x - v.x) < 38; v.vx = near || v.t > 1.5 ? 0 : v.face * 320;
            if (v.t % 0.04 < dt) lenBong(v);
            LC_SW.forEach((tm, i) => {
              if (v.t >= tm && !(v.hits & (16 << i))) {
                v.hits |= 16 << i; const f = v.face;
                vet.push({ x: v.x + f * 18, y: v.y - 22, face: f, t: 0, mau: '#ffc83a', nghieng: i % 2 ? -0.5 : 0.4, kieu: 1 }); vet.push({ x: v.x + f * 6, y: v.y - 22, face: f, t: 0, mau: '#ffc83a', nghieng: 0, kieu: 4 });
                for (let j = 0; j < 8; j++) kim.push({ x: v.x + f * rd(10, 48), y: v.y - rd(10, 34), vx: f * rd(40, 160), vy: rd(-60, 30), g: 0, t: 0, life: 0.35, r: rd(1.3, 2.4), loai: 0 });
                bui(v.x - f * 4, v.y - 2, 3); rung = Math.max(rung, 0.3);
                if (Math.abs(e.x - v.x) < 52 && Math.abs(e.y - v.y) < 30 && e.ground && e.st !== 'smoke' && e.st !== 'hurt') { // đòn quét trúng tầm: bị đỡ và lùi
                  e.st = 'block'; e.t = 0; e.face = -f as 1 | -1; e.vx = f * 110; e.dir = 0; toe(v.x + f * 40, v.y - 22, true); if (i !== 1) noi(e, 'Keng!');
                }
              }
            });
          } else if (!(v.hits & B1)) { // bật cao, giơ côn qua đầu
            v.hits |= B1; v.vx = 0; nhay(v, -520, 0, 0); noi(v, 'Phá Thiên!');
          } else if (!(v.hits & B4)) {
            if (v.t % 0.03 < dt) { const a = rd(0, 6.28); kim.push({ x: v.x + Math.cos(a) * 36, y: v.y - 40 + Math.sin(a) * 28, vx: -Math.cos(a) * 36 / 0.3, vy: -Math.sin(a) * 28 / 0.3, g: 0, t: 0, life: 0.3, r: rd(1.4, 2.4), loai: 0 }); }
            if (lcNe && !(v.hits & B8) && v.t >= 1.68 && e.ground && e.st !== 'hurt' && e.st !== 'smoke') { // đối thủ thấy trước, nhảy né
              v.hits |= B8; e.st = 'idle'; nhay(e, -480, 0, 0); e.face = huong as 1 | -1; noi(e, 'Né!');
            }
            if (v.vy > -40 || v.ground) { v.hits |= B4; v.vy = 720; v.vx = 0; lenBong(v); } // giáng xuống
          }
          if (v.hits & B4) {
            v.vx = 0; if (v.t % 0.02 < dt) lenBong(v);
            if (v.ground && !(v.hits & 0x400)) { // chạm đất: sóng xung kích hình tròn
              v.hits |= 0x400; v.quay = v.t; rung = 1; const gx = v.x + v.face * 22, gy = v.y, nut: { x: number; y: number }[][] = [];
              for (const hg of [-1, 1]) for (let j = 0; j < 3; j++) { let x = gx, y = gy + 1 + j * 2.5; const pl = [{ x, y }]; for (let k = 0; k < 9; k++) { x += hg * rd(7, 14); y = gy + 1 + j * 2.5 + rd(-1.5, 3.5); pl.push({ x, y }); } nut.push(pl); }
              song.push({ x: gx, y: gy, t: 0, ch: v, da: [], nut });
              toe(gx, gy - 8, true); toe(gx, gy - 4, true); noi(v, 'Chấn thiên!');
              for (let k = 0; k < 24; k++) kim.push({ x: gx + rd(-40, 40), y: gy - 2, vx: rd(-170, 170), vy: -rd(120, 330), g: 900, t: 0, life: 0.9, r: rd(1.2, 2.8), loai: 1 });
              for (let k = 0; k < 18; k++) kim.push({ x: gx + rd(-14, 14), y: gy - 2, vx: (k % 2 ? 1 : -1) * rd(50, 190), vy: -rd(4, 26), g: 0, t: 0, life: 0.8, r: rd(4, 8), loai: 2 });
              for (let k = 0; k < 28; k++) { const a = -rd(0.1, Math.PI - 0.1), sp = rd(80, 250); kim.push({ x: gx, y: gy - 6, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 260, t: 0, life: 0.7, r: rd(1.4, 2.6), loai: 0 }); }
            }
            if ((v.hits & 0x400) && v.t > v.quay + 0.55) { v.st = 'idle'; v.think = 0.2; }
          }
          void fx;
          if (v.t > 4) { v.st = 'idle'; v.think = 0.2; }
          break;
        }
        case 'hatgio': { // xoay người vung kiếm, tung lốc gió
          v.vx = 0; if (!v.hit) v.face = huong as 1 | -1;
          v.xoay = v.t < 0.35 ? mem(v.t / 0.35) * Math.PI * 2 : 0;
          if (v.t < 0.35 && v.t % 0.05 < dt) lenBong(v);
          if (v.t >= 0.35 && !v.hit) {
            v.hit = true; const fx = v.face;
            tor.push({ x: v.x + fx * 24, y: v.y, dir: fx, t: 0, u: 0, ch: v, da: [], ne: Math.random() < 0.6, nhay: false });
            vet.push({ x: v.x + fx * 14, y: v.y - 22, face: fx, t: 0, mau: v.band, nghieng: 0, kieu: 5 }); vet.push({ x: v.x, y: v.y - 20, face: fx, t: 0, mau: v.band, nghieng: 0, kieu: 3 });
            toe(v.x + fx * 24, v.y - 22, true); rung = Math.max(rung, 0.3);
          }
          if (v.t > 0.75) { v.st = 'idle'; v.think = 0.1; }
          break;
        }
        case 'tho': { // thở hổn hển sau khi đỡ liên hoàn cước
          v.vx *= 0.86;
          if (v.t % 0.22 < dt) kim.push({ x: v.x + v.face * 4, y: v.y - 40, vx: rd(-30, 30), vy: -rd(60, 110), g: 500, t: 0, life: 0.6, r: rd(1.2, 1.9), loai: 3 });
          if (v.t % 0.4 < dt) kim.push({ x: v.x + v.face * 9, y: v.y - 30, vx: v.face * rd(20, 40), vy: -rd(5, 15), g: 0, t: 0, life: 0.6, r: 3, loai: 4 });
          if (!(v.hits & 1) && v.t > 0.1) { v.hits |= 1; noi(v, 'Hộc... hộc...'); }
          if (!(v.hits & 2) && v.t > 1.3) { v.hits |= 2; noi(v, 'Phù... phù...'); }
          if (v.met <= 0) { v.st = 'idle'; v.think = 0.3; }
          break;
        }
        case 'nhulai': {
          v.vx = 0; v.face = huong as 1 | -1;
          for (const [i, tm, tx] of [[0, 1.95, 'Ha ha ha!'], [1, 2.5, 'Ha ha ha ha!'], [2, 3.05, 'Haha!']] as [number, number, string][]) if (v.t >= tm && !(v.hits & (1 << i))) { v.hits |= 1 << i; noi(v, tx); }
          if (v.t > 3.6) { v.st = 'idle'; v.think = 0.1; }
          break;
        }
        case 'phicon': { // phóng côn đỏ, tách đôi thành hai nửa bay vào đối thủ
          v.vx = 0; v.face = huong as 1 | -1;
          if (v.t >= 0.4 && !v.hit) {
            v.hit = true;
            const sx = v.x + v.face * 14, sy = v.y - 28, ang = Math.atan2(e.y - 20 - sy, e.x - sx);
            for (const [da, lech] of [[-0.4, -14], [0.4, 10]] as [number, number][]) {
              bays.push({ x: sx, y: sy, vx: Math.cos(ang + da) * 420, vy: Math.sin(ang + da) * 420, ang: 0, pha: 0, t: 0, u: 0, ch: v, dich: e, lech, loai: 1, sp: 420, vet: [] });
            }
            toe(sx, sy, true); noi(v, 'Song côn xuất kích!');
          }
          if (v.hit && !dangBay(v)) { v.st = 'idle'; v.think = 0.1; }
          if (v.t > 5) { for (let i = bays.length - 1; i >= 0; i--) if (bays[i].ch === v) bays.splice(i, 1); v.st = 'idle'; v.think = 0.1; }
          break;
        }
        case 'trinh': { // biểu diễn mở màn
          const k = v.kieu, T = k === 0 ? 1.5 : 5.0;
          const moc = (b: number, i: number, f: () => void) => { if (v.t >= i && !(v.hits & (2 << b))) { v.hits |= 2 << b; f(); } };
          v.vx = 0;
          if (k === 0) moc(0, 0.05, () => noi(v, 'Xin chỉ giáo!'));
          if (k === 1) {
            moc(0, 0.01, () => noi(v, 'Đại náo thiên cung!')); moc(1, 0.8, () => noi(v, 'Kim cô bổng!')); moc(2, 4.2, () => noi(v, 'Thần thông quảng đại!'));
            if (v.t >= 2.9 && !(v.hits & 1)) { v.hits |= 1; nhay(v, -440, 0, 1); }
            if ((v.t > 0.8 && v.t < 2.9) || (v.t > 3.4 && v.t < 4.2)) {
              if (v.t % 0.12 < dt) vet.push({ x: v.x + v.face * 6, y: v.y - 36, face: v.face, t: 0, mau: v.band, nghieng: 0, kieu: 8 });
              if (v.t % 0.035 < dt) lua.push({ x: v.x + v.face * rd(-26, 30), y: v.y - rd(6, 50), t: 0, vx: rd(-20, 20), vy: rd(-70, -20), r: rd(5, 9), loai: 0, a: 0 });
              if (v.t % 0.07 < dt) lenBong(v);
            }
          }
          if (k === 2) {
            moc(0, 0.01, () => noi(v, 'Kiếm pháp!')); moc(1, 1.7, () => noi(v, 'Phi hoa kiếm!')); moc(2, 4.2, () => noi(v, 'Nhất kiếm định càn khôn!'));
            v.xoay = v.t > 1.7 && v.t < 2.6 ? mem((v.t - 1.7) / 0.9) * Math.PI * 4 : 0;
            if (v.t >= 2.6 && !(v.hits & 1)) { v.hits |= 1; nhay(v, -470, 0, -1); }
            if (v.t > 0.7 && v.t < 1.7 && v.t % 0.2 < dt) vet.push({ x: v.x + v.face * 14, y: v.y - 22, face: v.face, t: 0, mau: v.band, nghieng: Math.sin(v.t * 9) * 0.8, kieu: Math.floor(v.t / 0.2) % 2 });
            if (v.t > 1.7 && v.t < 2.6 && v.t % 0.15 < dt) vet.push({ x: v.x, y: v.y - 20, face: v.face, t: 0, mau: v.band, nghieng: 0, kieu: 3 });
            if (v.t > 3.3 && v.t < 4.2 && v.t % 0.3 < dt) vet.push({ x: v.x + v.face * 14, y: v.y - 22, face: v.face, t: 0, mau: v.band, nghieng: 0, kieu: 5 });
            if (v.t > 0.7 && v.t < 4.4 && v.t % 0.04 < dt) lua.push({ x: v.x + v.face * rd(-10, 30), y: v.y - rd(6, 44), t: 0, vx: -v.face * rd(30, 90), vy: rd(-50, -10), r: rd(3.5, 6.5), loai: 1, a: rd(-0.5, 0.5) });
            if ((v.t > 0.8 && v.t < 1.7) || (v.t > 3.3 && v.t < 4.2) || (v.t > 2.6 && v.t < 3.2)) { if (v.t % 0.07 < dt) lenBong(v); }
          }
          if (v.t > T && v.ground) { v.st = 'idle'; v.xoay = 0; v.dir = 0; v.think = 0.1; }
          break;
        }
        case 'chieu': {
          const c = CH[v.kieu];
          if (c.xoay) v.xoay = mem(v.t / (c.xt ?? 0.46)) * Math.PI * 2 * c.xoay;
          if (c.bong && v.t % 0.05 < dt) lenBong(v);
          if (c.vong) { if (v.t % 0.09 < dt) vet.push({ x: v.x, y: v.y - 26, face: v.face, t: 0, mau: v.band, nghieng: 0, kieu: 3 }); if (v.t % 0.05 < dt) lenBong(v); }
          if (c.rieng !== undefined && v.t % 0.035 < dt) { // hiệu ứng riêng: lửa (đỏ) / gió (lam)
            const lo = c.rieng, bx = v.x + v.face * rd(2, 26), by = v.y - rd(6, 32);
            lua.push({ x: bx, y: by, t: 0, vx: lo ? -v.face * rd(40, 110) : rd(-12, 12), vy: lo ? rd(-14, 14) : rd(-60, -25), r: lo ? rd(5, 9) : rd(3.5, 6.5), loai: lo, a: rd(-0.5, 0.5) });
          }
          if (c.air) {
            if (c.air.rot !== undefined) v.rot = c.air.rot;
            if (!v.hit && v.t > c.tH[0] && trungC(v, e, c)) { v.hit = true; v.vx = -v.face * 130; v.vy = -220; v.rot = 0; v.xoay = 0; v.flip = 0; v.st = 'air'; }
            if (v.t > 1.3) { v.st = 'air'; v.rot = 0; v.xoay = 0; }
            break;
          }
          c.tH.forEach((th, i) => {
            if (v.t >= th && !(v.hits & (1 << i))) { v.hits |= 1 << i; if (i === c.tH.length - 1) trungC(v, e, c); else toe(v.x + v.face * 22, v.y - (c.cao ?? 20)); }
          });
          v.vx = c.dash && v.t < (c.dashT ?? 0.2) ? v.face * c.dash : 0;
          if (v.t > c.tE) { v.st = 'idle'; v.dir = 0; v.xoay = 0; v.think = duelT > 0 ? 0.03 : 0.1; }
          break;
        }
        case 'dien': {
          const k = v.kieu;
          if (k === 0 && v.t % 0.1 < dt) vet.push({ x: v.x + v.face * 6, y: v.y - 36, face: v.face, t: 0, mau: v.band, nghieng: 0, kieu: 8 });
          if (k === 1 && v.t % 0.07 < dt) lenBong(v);
          if (k === 3) { if (v.t % 0.05 < dt) lenBong(v); if (v.t > 1.2) v.st = 'air'; break; }
          v.vx = k === 0 || k === 1 ? v.face * 40 : 0;
          if (v.t > 1.0) { v.st = 'idle'; v.think = 0.1; }
          break;
        }
        case 'throw':
          if (v.t >= 0.1 && !v.hit) {
            v.hit = true;
            const sx = v.x + v.face * 10, sy = v.y - 24, tx = e.x, ty = e.y - 17, L = Math.hypot(tx - sx, ty - sy) || 1;
            if (v.con) { // người cầm côn: ba mũi tên bay thẳng, hơi tỏa quạt
              const a0 = Math.atan2(ty - sy, tx - sx);
              for (const d of [-0.07, 0, 0.07]) pt.push({ x: sx, y: sy, vx: Math.cos(a0 + d) * 520, vy: Math.sin(a0 + d) * 520, rot: a0 + d, ch: v, kep: 0, song: 3, vet: [], mui: true });
              noi(v, 'Tam tiễn!');
            } else {
              pt.push({ x: sx, y: sy, vx: ((tx - sx) / L) * 440, vy: ((ty - sy) / L) * 440, rot: 0, ch: v, kep: 0, song: 3, vet: [] });
              noi(v, 'Phi tiêu!');
            }
          }
          v.vx = 0;
          if (v.t > 0.28) { v.st = 'idle'; v.think = 0.1; }
          break;
        case 'block':
          if (v.t > 0.24) { if (v.met > 0.3) { v.st = 'tho'; v.t = 0; v.hits = 0; } else { v.st = 'idle'; v.think = 0.1; } }
          v.vx *= 0.9;
          break;
        case 'hurt':
          if (v.quay && !v.ground) v.rot += v.quay * (Math.PI * 2 / 0.7) * dt;
          if (v.t > 0.44 && v.ground && v.stun <= 0) { v.quay = 0; if (v.met > 0.3) { v.st = 'tho'; v.t = 0; v.hits = 0; } else { v.st = 'idle'; v.think = 0.15; } }
          break;
        case 'smoke':
          if (v.t >= 0.15 && !v.hit) {
            v.hit = true;
            const ds = chuyenT <= 0 || Math.random() < 0.7 ? [] : bay.filter((p) => p.r - p.l > 30); // hiện lại chủ yếu trên sàn đấu
            const p = chon(ds.length ? ds : [{ l: aL, r: aR, t: nenY, b: nenY }]);
            v.x = rd(p.l + 12, p.r - 12); v.y = p.t === nenY ? nenY : p.t; v.vx = v.vy = 0; v.ground = true; v.x = clamp(v.x, tL, tR);
            bui(v.x, v.y - 14, 7);
          }
          if (v.t > 0.34) { v.st = 'idle'; v.think = 0.1; }
          break;
        case 'airslash':
          if (v.t % 0.045 < dt) lenBong(v);
          if (v.t > 0.16 && !v.hit && v.vy > -80) {
            v.hit = true; vet.push({ x: v.x + v.face * 12, y: v.y - 18, face: v.face, t: 0, mau: v.band, nghieng: 0.8, kieu: 0 });
            if (mo.p >= 4 && Math.abs(e.x - v.x) < 42 && Math.abs(e.y - v.y) < 34 && e.st !== 'smoke' && !(e.flip !== 0 && !e.ground)) {
              if (Math.random() < 0.3) { e.st = 'block'; e.t = 0; toe((v.x + e.x) / 2, v.y - 20); noi(e, 'Keng!'); } else bi(e, v, v.face);
            }
          }
          break;
        default:
          if (mo.p < 4) { v.vx = 0; v.dir = 0; if (v.ground) v.st = 'idle'; v.face = huong as 1 | -1; break; } // đang xem đối phương biểu diễn
          v.think -= dt;
          if (v.think <= 0 && (v.ground || v.st === 'air')) { if (v.ground) nghi(v, e); else v.think = 0.2; }
          if (v.ground && v.blocked && (v.st === 'idle' || v.st === 'run')) { // chạm hông ô → bật lên mặt ô
            const p = deNhay(v);
            v.blocked = false;
            if (p) { const hg = Math.sign((p.l + p.r) / 2 - v.x) || 1; v.face = hg as 1 | -1; nhay(v, -490, hg * 175, Math.random() < 0.5 ? hg : 0); }
            else v.dir = -v.dir;
          }
          if (v.ground && (v.st === 'idle' || v.st === 'run')) {
            v.vx = v.dir * (v.role === 'duoi' ? 165 : 150);
            v.st = v.dir ? 'run' : 'idle';
          }
      }
      if (v.st === 'air' || v.st === 'airslash') v.face = v.flip === 0 && Math.abs(v.vx) > 20 ? (Math.sign(v.vx) as 1 | -1) : v.face;
      if (v.st === 'throw' || (v.st === 'slash' && v.t < 0.05)) v.face = huong as 1 | -1;

      // lộn nhào khi đang bay
      if (!v.ground && v.flip !== 0) v.rot += v.flip * (Math.PI * 2 / 0.64) * dt;

      // vật lý
      const truocY = v.y;
      if (v.st !== 'smoke') {
        if (!v.ground) v.vy += G * dt;
        v.x += v.vx * dt; v.y += v.vy * dt;
        if (v.ground) v.vx *= v.st === 'hurt' ? 0.9 : 1;
      }
      const ra = chuyenT > 0 || v.x < aL - 2 || v.x > aR + 2; // đang ngoài sàn đấu (hoặc đang cho phép ra ngoài) thì giới hạn rộng
      const lo = ra ? tL : aL, hi = ra ? tR : aR;
      if (v.x < lo) { v.x = lo; v.dir = Math.abs(v.dir); if (v.st === 'run') v.face = 1; }
      if (v.x > hi) { v.x = hi; v.dir = -Math.abs(v.dir); if (v.st === 'run') v.face = -1; }
      // tường: các ô là vật cản khi ở dưới mặt trên
      if (v.ground) for (const p of bay) { // chỉ chặn khi đang chạy dưới đất; đang bay thì xuyên bên hông để nhảy lên mặt ô
        if (v.y > p.t + 4 && v.y - 30 < p.b) {
          const c = (p.l + p.r) / 2, hw = (p.r - p.l) / 2 + 6;
          if (Math.abs(v.x - c) < hw) { v.x = v.x < c ? p.l - 6 : p.r + 6; v.vx = 0; v.blocked = true; }
        }
      }
      // tiếp đất
      let dat = false;
      if (v.vy >= 0 || v.ground) {
        for (const p of bay) {
          if (v.x > p.l - 6 && v.x < p.r + 6 && truocY <= p.t + 2 && v.y >= p.t) { v.y = p.t; dat = true; break; }
        }
        if (!dat && v.y >= nenY) { v.y = nenY; dat = true; }
      }
      if (dat) {
        if (!v.ground) { bui(v.x, v.y - 2, 3); if (v.st === 'air' || v.st === 'airslash' || (v.st === 'da' && (v.kieu === 2 || v.kieu === 4 || v.kieu === 9)) || (v.st === 'dien' && v.kieu === 3) || (v.st === 'chieu' && CH[v.kieu].air)) { v.st = 'idle'; v.think = 0.05; } v.rot = 0; v.flip = 0; }
        v.ground = true; v.vy = 0;
      } else if (v.ground) {
        // đứng trên bệ nhưng bước ra mép → rơi
        v.ground = false; if (v.st === 'idle' || v.st === 'run') v.st = 'air';
      }
    };

    const capNhatKiemBay = (dt: number) => {
      for (let i = bays.length - 1; i >= 0; i--) {
        const k = bays[i], dich = k.dich, chu = k.ch;
        k.t += dt; k.u += dt; k.vet.push({ x: k.x, y: k.y }); if (k.vet.length > 10) k.vet.shift();
        const lai = (tx: number, ty: number, rate: number) => {
          const want = Math.atan2(ty - k.y, tx - k.x); const cur = Math.atan2(k.vy, k.vx); let d = want - cur;
          while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
          return cur + clamp(d, -rate * dt, rate * dt);
        };
        if (k.pha === 0) { // bay đuổi đối thủ
          const cur = lai(dich.x, dich.y - 20 + k.lech, 4.8); k.vx = Math.cos(cur) * k.sp; k.vy = Math.sin(cur) * k.sp;
          k.ang = k.loai ? k.ang + 17 * dt : cur;
          if (Math.hypot(k.x - dich.x, k.y - (dich.y - 20)) < 15 && dich.st !== 'smoke') { // đối thủ đỡ được
            if (dich.ground) { dich.st = 'block'; dich.t = 0; dich.vx = -(Math.sign(k.x - dich.x) || 1) * 60; }
            dich.face = (Math.sign(k.x - dich.x) || dich.face) as 1 | -1;
            const daDo = bays.some((o) => o !== k && o.ch === chu && o.pha >= 1);
            toe(k.x, k.y, true); toe(k.x, k.y + 3, true); noi(dich, daDo ? 'Keng!' : 'Đỡ được!');
            k.pha = 1; k.u = 0; k.vx = -Math.cos(cur) * 230; k.vy = -170 + k.lech * 4;
          } else if (k.t > 2.4 || k.x < -30 || k.x > window.innerWidth + 30 || k.y < barT - 30 || k.y > nenY + 14) { k.pha = 2; k.u = 0; }
        } else if (k.pha === 1) { // bật ngược, xoay tít
          k.ang += 26 * dt; k.vx *= 0.94; k.vy += 300 * dt;
          if (k.u > 0.35) { k.pha = 2; k.u = 0; }
        } else { // quay về tay chủ
          const tx = chu.x + chu.face * 10, ty = chu.y - 24, cur = lai(tx, ty, 9);
          k.vx = Math.cos(cur) * 520; k.vy = Math.sin(cur) * 520; k.ang += 20 * dt;
          if (Math.hypot(k.x - tx, k.y - ty) < 13 || k.u > 2.5) {
            toe(tx, ty); bays.splice(i, 1);
            if (!dangBay(chu)) noi(chu, chu.con ? 'Hợp côn!' : 'Thu kiếm!');
            continue;
          }
        }
        k.x += k.vx * dt; k.y += k.vy * dt;
        if (k.t % 0.03 < dt) lua.push({ x: k.x, y: k.y, t: 0, vx: rd(-20, 20), vy: rd(-20, 20), r: rd(3, 5.5), loai: k.loai ? 0 : 1, a: rd(0, 6) });
      }
    };
    const capNhatSong = (dt: number) => {
      for (let i = song.length - 1; i >= 0; i--) {
        const w = song[i]; w.t += dt; const rx = LC_R * (1 - Math.pow(1 - clamp(w.t / LC_T, 0, 1), 3));
        for (const f of vo) {
          if (f === w.ch || f.st === 'smoke' || w.da.includes(f) || Math.abs(f.x - w.x) > rx) continue;
          w.da.push(f);
          if (f.y < w.y - 24) { noi(f, 'Né!'); continue; } // đang ở trên cao: sóng đi qua bên dưới
          const hg = Math.sign(f.x - w.x) || w.ch.face; bi(f, w.ch, hg, true);
          f.vy = -Math.min(560, Math.sqrt(2 * G * Math.max(30, f.y - 22))); f.vx = hg * 90; f.quay = hg; f.stun = 0.7; f.t = 0;
          toe(f.x, f.y - 18, true); rung = Math.max(rung, 0.7);
        }
        if (w.t > 1.8) song.splice(i, 1);
      }
    };
    const capNhatLoc = (dt: number) => {
      for (let i = tor.length - 1; i >= 0; i--) {
        const w = tor[i]; w.t += dt; w.x += w.dir * LOC_V * dt; w.u += LOC_V * dt;
        if (Math.random() < dt * 45) kim.push({ x: w.x + rd(-14, 14), y: w.y - rd(2, LOC_H), vx: w.dir * rd(200, 320) + rd(-60, 60), vy: -rd(20, 90), g: 60, t: 0, life: 0.5, r: rd(2, 3.2), loai: 5, h: Math.random() < 0.4 }); // lá bị cuốn theo
        if (Math.random() < dt * 30) kim.push({ x: w.x + rd(-10, 10), y: w.y - 2, vx: w.dir * rd(150, 280), vy: -rd(5, 30), g: 0, t: 0, life: 0.6, r: rd(3, 6), loai: 2 }); // bụi cuốn theo
        if (Math.random() < dt * 25) lua.push({ x: w.x - w.dir * rd(8, 26), y: w.y - rd(4, LOC_H), t: 0, vx: -w.dir * rd(20, 60), vy: rd(-20, 20), r: rd(4, 8), loai: 1, a: rd(0, 6) });
        for (const f of vo) {
          if (f === w.ch || f.st === 'smoke' || w.da.includes(f)) continue;
          const truoc = (f.x - w.x) * w.dir; // dương = đối thủ đang ở phía trước lốc
          if (w.ne && !w.nhay && f.ground && (f.st === 'idle' || f.st === 'run') && truoc > 0 && truoc < 120) { // kịp thấy → nhảy né
            w.nhay = true; nhay(f, -480, 0, Math.random() < 0.5 ? w.dir : 0); f.face = (-w.dir) as 1 | -1; noi(f, 'Né!'); continue;
          }
          if (Math.abs(f.x - w.x) < 17) {
            w.da.push(f);
            if (f.y < w.y - 26 || f.st === 'nhulai') { noi(f, 'Né!'); continue; } // đã nhảy cao khỏi thân lốc / đang thi triển
            const hg = w.dir; bi(f, w.ch, hg, true);
            f.vy = -Math.min(560, Math.sqrt(2 * G * Math.max(30, f.y - 22))); f.vx = hg * 50; f.quay = 1; f.stun = 0.9; f.t = 0;
            toe(f.x, f.y - 20, true); toe(f.x, f.y - 12); rung = Math.max(rung, 0.6);
            for (let j = 0; j < 14; j++) kim.push({ x: f.x + rd(-8, 8), y: f.y - rd(0, 40), vx: rd(-90, 90), vy: -rd(40, 160), g: 200, t: 0, life: 0.6, r: rd(1.3, 2.4), loai: 0 });
          }
        }
        if (w.u > LOC_TAM || w.x < tL - 10 || w.x > tR + 10) tor.splice(i, 1);
      }
    };
    const capNhatNL = (dt: number) => {
      for (let i = kim.length - 1; i >= 0; i--) { const k = kim[i]; k.t += dt; k.vy += k.g * dt; k.x += k.vx * dt; k.y += k.vy * dt; if (k.t > k.life || (k.loai === 1 && k.y > nenY + 6)) kim.splice(i, 1); }
      if (!nl.on) return;
      const c = nl.ch; nl.t += dt;
      if (c.st !== 'nhulai' && nl.t < 3.55) { c.st = 'nhulai'; c.t = nl.t; c.vx = 0; } // không thể bị phá: bị chạm sang trạng thái khác cũng trở lại thế thi triển
      if (!nl.hit) {
        if (nl.t < 1.2) nl.x += (doiThu(c).x - nl.x) * Math.min(1, dt * 6); // bàn tay dò theo mục tiêu, rồi khóa vị trí
        if (nl.t < 1.4) {
          const n = nl.t < 0.9 ? 3 : 1;
          for (let i = 0; i < n; i++) { // tụ khí vàng hút vào người
            const a = rd(0, Math.PI * 2), r = rd(36, 70), cx = c.x, cy = c.y - 22, life = 0.4;
            kim.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r * 0.7, vx: -Math.cos(a) * r / life, vy: -Math.sin(a) * r * 0.7 / life, g: 0, t: 0, life, r: rd(1.2, 2.2), loai: 0 });
          }
        }
        if (nl.t >= NL_HIT) { // bàn tay giáng xuống
          nl.hit = true; rung = 1; const gy = nenY;
          for (const f of vo) {
            if (f === c || f.st === 'smoke' || Math.abs(f.x - nl.x) > NL_R) continue;
            const hg = Math.sign(f.x - nl.x) || -c.face;
            bi(f, c, hg, true); f.vx = hg * (170 + (1 - Math.abs(f.x - nl.x) / NL_R) * 160); f.stun = 1.7; f.met = 4.2; f.t = 0; // choáng rồi thở hổn hển
          }
          for (const hg of [-1, 1]) for (let j = 0; j < 3; j++) { // vết nứt lan ra hai bên mặt đất
            let x = nl.x, y = gy + 1 + j * 2.5; const pl = [{ x, y }];
            for (let i = 0; i < 9; i++) { x += hg * rd(7, 14); y = gy + 1 + j * 2.5 + rd(-1.5, 3.5); pl.push({ x, y }); }
            nl.nut.push(pl);
          }
          for (let i = 0; i < 26; i++) kim.push({ x: nl.x + rd(-NL_R * 0.5, NL_R * 0.5), y: gy - 2, vx: rd(-170, 170), vy: -rd(120, 340), g: 900, t: 0, life: 0.9, r: rd(1.2, 2.8), loai: 1 });
          for (let i = 0; i < 18; i++) { const hg = i % 2 ? 1 : -1; kim.push({ x: nl.x + rd(-14, 14), y: gy - 2, vx: hg * rd(50, 190), vy: -rd(4, 26), g: 0, t: 0, life: 0.8, r: rd(4, 8), loai: 2 }); }
          for (let i = 0; i < 34; i++) { const a = -rd(0.1, Math.PI - 0.1), sp = rd(80, 260); kim.push({ x: nl.x, y: gy - 6, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 260, t: 0, life: 0.7, r: rd(1.4, 2.6), loai: 0 }); }
          noi(c, 'Chấn!');
        }
      } else if (nl.t > 3.6) nl.on = false;
    };
    const capNhatPhuTro = (dt: number) => {
      capNhatKiemBay(dt); capNhatNL(dt); capNhatLoc(dt); capNhatSong(dt); cdHG -= dt; cdLC -= dt;
      for (let i = pt.length - 1; i >= 0; i--) {
        const s = pt[i];
        s.song -= dt;
        if (s.kep > 0) { s.kep -= dt; if (s.kep <= 0 || s.song <= 0) pt.splice(i, 1); continue; }
        s.vet.push({ x: s.x, y: s.y }); if (s.vet.length > 6) s.vet.shift();
        s.x += s.vx * dt; s.y += s.vy * dt; if (!s.mui) s.rot += 26 * dt;
        const dich = doiThu(s.ch);
        if (dich.st !== 'smoke' && !(s.mui && dich.st === 'hurt') && Math.hypot(s.x - dich.x, s.y - (dich.y - 17)) < 11) {
          if (dich.flip !== 0 && !dich.ground) { noi(dich, 'Né!'); } else if (dich.st === 'block') { toe(s.x, s.y); noi(dich, 'Keng!'); s.vx *= -0.4; s.vy = -80; s.song = 0.4; continue; }
          else bi(dich, s.ch, Math.sign(s.vx) || 1);
          if (dich.st === 'hurt') { pt.splice(i, 1); continue; }
        }
        let cam = false;
        for (const p of bay) if (s.x > p.l && s.x < p.r && s.y > p.t && s.y < p.b) { cam = true; break; }
        if (cam) { s.kep = 1.4; s.song = 1.4; toe(s.x, s.y); continue; }
        if (s.x < -20 || s.x > window.innerWidth + 20 || s.y < -30 || s.y > nenY + 20 || s.song <= 0) pt.splice(i, 1);
      }
      for (let i = bong.length - 1; i >= 0; i--) { bong[i].t += dt; if (bong[i].t > 0.3) bong.splice(i, 1); }
      for (let i = lua.length - 1; i >= 0; i--) { const l = lua[i]; l.t += dt; l.x += l.vx * dt; l.y += l.vy * dt; if (l.t > 0.5) lua.splice(i, 1); }
      for (const a of [vet, tia, khoi, chu] as { t: number }[][]) {
        for (let i = a.length - 1; i >= 0; i--) { a[i].t += dt; if (a[i].t > 0.55) a.splice(i, 1); }
      }
    };

    // ── vẽ ──
    let vienSang = false, sangDir = 1;
    const mauVien = () => (vienSang ? 'rgba(255,255,255,0.92)' : 'rgba(14,16,28,0.92)');
    const chi = (ax: number, ay: number, bx: number, by: number, w: number, mau: string) => {
      ctx.lineCap = 'round';
      ctx.strokeStyle = mauVien(); ctx.lineWidth = w + 1.6; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      ctx.strokeStyle = mau; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      if (w >= 2.3) { // đổ khối: mặt khuất sáng ở phía dưới-phải, vệt sáng ở phía trên-trái (nguồn sáng cố định theo màn hình)
        const ox = -0.2 * w * sangDir, oy = -0.24 * w;
        ctx.strokeStyle = 'rgba(0,0,0,0.24)'; ctx.lineWidth = w * 0.42; ctx.beginPath(); ctx.moveTo(ax - ox, ay - oy); ctx.lineTo(bx - ox, by - oy); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = w * 0.36; ctx.beginPath(); ctx.moveTo(ax + ox, ay + oy); ctx.lineTo(bx + ox, by + oy); ctx.stroke();
      }
    };
    const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
    const mem = (k: number) => 1 - Math.pow(1 - clamp(k, 0, 1), 3);

    // ── 20 chiêu võ công dạng bảng: 10 dùng chung, mỗi người thêm 5 chiêu riêng (rieng: 0 = đỏ, 1 = lam) ──
    interface Q { t1?: number; k1?: number; t2?: number; k2?: number; lean?: number; a1?: number; a2?: number; sau?: number; sau2?: number; drop?: number; kiem?: number }
    interface Ch {
      ten: string; rieng?: 0 | 1; tH: number[]; tE: number; tam: number; both?: boolean; hat?: boolean; push?: number; dash?: number; dashT?: number;
      air?: { vx: number; vy: number; flip?: number; rot?: number }; xoay?: number; xt?: number; cao?: number; vet?: number; bong?: boolean; vong?: boolean; pose: (t: number) => Q;
    }
    const LAY = (a: number, b: number, t: number, d: number) => lerp(a, b, mem(t / d));
    const CH: Ch[] = [
      // — dùng chung —
      { ten: 'Hổ trảo!', tH: [0.14], tE: 0.38, tam: 40, dash: 90, cao: 22, vet: 6, pose: (t) => ({ t1: 0.85, t2: -0.8, k1: 0.2, k2: 0.3, lean: 0.28, a1: LAY(-1.7, 0.9, t, 0.14), a2: LAY(-1.5, 1.1, t, 0.14), sau: LAY(-1.2, 0.6, t, 0.16) }) },
      { ten: 'Hạ đài cước!', tH: [0.12], tE: 0.4, tam: 40, dash: 60, cao: 6, push: 280, vet: 6, pose: (t) => ({ t1: t < 0.08 ? 0.8 : 1.2, k1: t < 0.08 ? 1.2 : 0.05, t2: -0.2, k2: 0.2, lean: -0.15, a1: -0.7, a2: -1.3, sau: -1.1 }) },
      { ten: 'Song phi cước!', air: { vx: 320, vy: 380, rot: 0.9 }, tH: [0.05], tE: 1.2, tam: 40, push: 300, bong: true, vet: 6, pose: () => ({ t1: 1.45, k1: 0.05, t2: 1.2, k2: 0.1, lean: 0.1, a1: -2.0, sau: -2.2 }) },
      { ten: 'Xà quyền!', tH: [0.1, 0.24], tE: 0.5, tam: 42, dash: 200, dashT: 0.3, cao: 24, pose: (t) => { const al = Math.floor(t / 0.14) % 2; return { t1: 0.9, t2: -0.8, k1: 0.3, k2: 0.3, lean: 0.3, a1: al ? 0.1 : -0.1, sau: al ? 0.05 : -1.2 }; } },
      { ten: 'Bài sơn chưởng!', tH: [0.2], tE: 0.55, tam: 74, hat: true, vet: 9, cao: 24, pose: (t) => ({ t1: 0.95, t2: -0.95, k1: 0.5, k2: 0.5, lean: 0.1, a1: LAY(-1.3, 0, t, 0.18), sau: LAY(-1.3, 0.05, t, 0.18) }) },
      { ten: 'Cầm nã!', tH: [0.18], tE: 0.5, tam: 32, hat: true, dash: 80, cao: 22, pose: (t) => ({ t1: 0.8, t2: -0.7, k1: 0.3, k2: 0.3, lean: 0.2, a1: t < 0.18 ? 0.05 : LAY(0.05, -1.2, t - 0.18, 0.2), sau: t < 0.18 ? 0.05 : LAY(0.05, -1.2, t - 0.18, 0.2) }) },
      { ten: 'Xoay trụ cước!', air: { vx: 130, vy: 360 }, xoay: 1, xt: 0.5, tH: [0.12], tE: 1.1, tam: 46, both: true, bong: true, vet: 3, pose: () => ({ t1: 1.5, k1: 0.05, t2: -0.2, k2: 1.0, lean: -0.1, a1: -1.0, sau: -1.1 }) },
      { ten: 'Đầu gối!', tH: [0.12], tE: 0.42, tam: 34, dash: 130, cao: 14, push: 260, pose: () => ({ t1: 1.35, k1: 1.9, t2: -0.1, k2: 0.1, lean: 0.3, a1: 0.5, sau: 0.6 }) },
      { ten: 'Lăn quét!', tH: [0.15], tE: 0.55, tam: 42, hat: true, dash: 280, dashT: 0.25, cao: 4, vet: 7, pose: () => ({ drop: 10, t1: 1.5, k1: 0.05, t2: -1.2, k2: 1.8, lean: 0.55, a1: 0.4, a2: 0.2, sau: 0.5 }) },
      { ten: 'Song long xuất hải!', air: { vx: 60, vy: 360 }, tH: [0.1], tE: 1.2, tam: 38, hat: true, pose: () => ({ t1: 0.7, k1: 1.2, t2: 0.4, k2: 1.0, lean: 0, a1: -1.55, sau: -1.6 }) },
      // — riêng người đỏ (hỏa, mạnh bạo) —
      { ten: 'Hỏa long quyền!', rieng: 0, tH: [0.2], tE: 0.6, tam: 82, hat: true, vet: 9, dash: 160, cao: 24, pose: (t) => ({ t1: 0.95, t2: -0.9, k1: 0.3, k2: 0.4, lean: 0.4, a1: LAY(-1.6, 0, t, 0.2), sau: LAY(-1.4, -0.8, t, 0.2) }) },
      { ten: 'Liệt hỏa cước!', rieng: 0, tH: [0.16], tE: 0.5, tam: 46, push: 300, vet: 6, cao: 30, pose: (t) => ({ t1: t < 0.1 ? 1.2 : 2.3, k1: t < 0.1 ? 1.3 : 0.05, t2: -0.2, k2: 0.1, lean: -0.4, a1: -1.2, sau: -1.3 }) },
      { ten: 'Phá thiên chùy!', rieng: 0, tH: [0.2], tE: 0.5, tam: 38, hat: true, cao: 30, pose: (t) => ({ drop: t < 0.18 ? 0 : 6, t1: 0.8, t2: -0.9, k1: 0.4, k2: 0.5, lean: t < 0.2 ? -0.1 : 0.5, a1: t < 0.2 ? LAY(-2.3, -2.2, t, 0.2) : 0.95, sau: -1.5 }) },
      { ten: 'Bôn lôi cước!', rieng: 0, tH: [0.1], tE: 0.5, tam: 40, push: 300, dash: 440, dashT: 0.22, bong: true, vet: 6, cao: 18, pose: () => ({ t1: 1.45, k1: 0.05, t2: -0.8, k2: 0.3, lean: 0.3, a1: -0.9, sau: -1.4 }) },
      { ten: 'Thiết sơn kháo!', rieng: 0, tH: [0.16], tE: 0.5, tam: 36, hat: true, dash: 400, dashT: 0.2, cao: 22, pose: () => ({ t1: 0.9, t2: -0.9, k1: 0.3, k2: 0.3, lean: 0.75, a1: 1.2, a2: 1.4, sau: 1.5 }) },

      // — côn dài: riêng người đỏ —
      { ten: 'Phong xa côn!', rieng: 0, tH: [0.2, 0.4], tE: 0.7, tam: 56, both: true, hat: true, vet: 3, cao: 34, pose: (t) => ({ t1: 0.55, t2: -0.55, k1: 0.2, k2: 0.2, lean: 0.05, a1: -1.4, a2: -1.3, sau: -1.45, sau2: -1.4, kiem: t * 24 }) },
      { ten: 'Quét côn!', rieng: 0, tH: [0.15], tE: 0.5, tam: 60, hat: true, dash: 120, cao: 6, vet: 7, pose: (t) => ({ drop: 8, t1: 1.0, t2: -1.0, k1: 0.9, k2: 1.0, lean: 0.4, a1: 0.9, a2: 0.6, sau: 0.9, sau2: 0.6, kiem: LAY(-0.7, 0.12, t, 0.18) }) },
      { ten: 'Đâm côn!', rieng: 0, tH: [0.14], tE: 0.45, tam: 64, push: 300, dash: 260, dashT: 0.2, cao: 22, vet: 5, pose: () => ({ t1: 0.95, t2: -0.9, k1: 0.2, k2: 0.3, lean: 0.38, a1: 0, a2: 0, sau: 0, sau2: 0, kiem: 0 }) },
      { ten: 'Bổ côn!', rieng: 0, tH: [0.2], tE: 0.5, tam: 56, hat: true, dash: 80, cao: 30, vet: 6, pose: (t) => ({ t1: 0.8, t2: -0.9, k1: 0.4, k2: 0.5, lean: t < 0.2 ? -0.1 : 0.45, a1: LAY(-2.3, 0.7, t, 0.2), a2: LAY(-2.3, 0.7, t, 0.2), sau: LAY(-2.3, 0.7, t, 0.2), sau2: LAY(-2.3, 0.7, t, 0.2), kiem: LAY(-2.5, 1.0, t, 0.2) }) },
      { ten: 'Chống côn cước!', rieng: 0, air: { vx: 200, vy: 460, rot: 0.3 }, tH: [0.08], tE: 1.2, tam: 46, push: 300, bong: true, vet: 6, pose: () => ({ t1: 1.45, k1: 0.05, t2: 1.1, k2: 0.1, lean: 0.1, a1: 0.9, a2: 0.9, sau: 0.9, sau2: 0.9, kiem: 1.5 }) },
      { ten: 'Hồi côn!', rieng: 0, xoay: 1, xt: 0.5, tH: [0.2], tE: 0.55, tam: 62, both: true, hat: true, vet: 3, cao: 22, pose: () => ({ t1: 0.6, t2: -0.6, k1: 0.2, k2: 0.2, lean: 0.05, a1: 0, a2: 0, sau: 0, sau2: 0, kiem: 0.05 }) },
      { ten: 'Điểm côn liên hoàn!', rieng: 0, tH: [0.1, 0.2, 0.3, 0.4, 0.46], tE: 0.72, tam: 60, dash: 120, dashT: 0.5, cao: 24, pose: (t) => { const al = Math.floor(t / 0.1) % 2; return { t1: 0.85, t2: -0.8, k1: 0.25, k2: 0.3, lean: 0.3, a1: al ? 0.1 : -0.15, a2: al ? 0.1 : -0.15, sau: al ? 0.1 : -0.15, sau2: al ? 0.1 : -0.15, kiem: al ? 0.05 : -0.1 }; } },
      { ten: 'Thăng thiên côn!', rieng: 0, tH: [0.16], tE: 0.5, tam: 54, hat: true, cao: 18, vet: 6, pose: (t) => ({ t1: 0.7, t2: -0.7, k1: 0.5, k2: 0.5, lean: -0.1, a1: LAY(0.9, -1.6, t, 0.18), a2: LAY(0.9, -1.6, t, 0.18), sau: LAY(0.9, -1.6, t, 0.18), sau2: LAY(0.9, -1.6, t, 0.18), kiem: LAY(1.0, -2.2, t, 0.18) }) },
      { ten: 'Khóa côn!', rieng: 0, tH: [0.15], tE: 0.45, tam: 50, push: 320, dash: 150, cao: 26, pose: () => ({ t1: 0.9, t2: -0.8, k1: 0.3, k2: 0.3, lean: 0.25, a1: -0.4, a2: -0.2, sau: -0.4, sau2: -0.2, kiem: 0 }) },
      { ten: 'Trường côn chấn địa!', rieng: 0, tH: [0.2], tE: 0.6, tam: 68, both: true, hat: true, vet: 9, cao: 6, pose: (t) => ({ drop: t < 0.2 ? 0 : 6, t1: 0.8, t2: -0.8, k1: 0.5, k2: 0.5, lean: t < 0.2 ? -0.05 : 0.3, a1: t < 0.2 ? -1.5 : 0.9, a2: t < 0.2 ? -1.5 : 0.9, sau: t < 0.2 ? -1.5 : 0.9, sau2: t < 0.2 ? -1.5 : 0.9, kiem: t < 0.2 ? -1.55 : 1.5 }) },
      { ten: 'Long quyển phong côn!', rieng: 0, tH: [0.15, 0.3, 0.45, 0.6, 0.75, 0.9], tE: 1.15, tam: 66, both: true, hat: true, vet: 3, vong: true, xoay: 4, xt: 1.0, dash: 150, dashT: 0.9, cao: 26,
        pose: (t) => ({ t1: 0.6 + Math.sin(t * 18) * 0.12, t2: -0.6 - Math.sin(t * 18) * 0.12, k1: 0.25, k2: 0.25, lean: 0.08, a1: -1.45, a2: -1.35, sau: -1.5, sau2: -1.4, kiem: t * 44 }) },
      { ten: 'Thiên toàn địa chuyển!', rieng: 0, air: { vx: 120, vy: 470 }, xoay: 3, xt: 0.9, tH: [0.12], tE: 1.3, tam: 66, both: true, hat: true, vet: 3, vong: true, bong: true,
        pose: (t) => ({ t1: 0.8, k1: 1.2, t2: 0.4, k2: 1.0, lean: 0, a1: -1.45, a2: -1.4, sau: -1.5, sau2: -1.45, kiem: t * 46 }) },
      // — riêng người lam (phong – thủy, nhanh nhẹn) —
      { ten: 'Phong xa cước!', rieng: 1, air: { vx: 200, vy: 420 }, xoay: 2, xt: 0.7, tH: [0.1], tE: 1.2, tam: 48, both: true, bong: true, vet: 3, pose: () => ({ t1: 1.5, k1: 0.05, t2: 0.9, k2: 1.0, lean: 0, a1: -1.0, sau: -1.1 }) },
      { ten: 'Lưu thủy quyền!', rieng: 1, tH: [0.1, 0.2, 0.3, 0.4, 0.46], tE: 0.72, tam: 42, dash: 110, dashT: 0.5, cao: 24, pose: (t) => { const al = Math.floor(t / 0.1) % 2; return { t1: 0.8, t2: -0.75, k1: 0.25, k2: 0.3, lean: 0.3, a1: al ? 0.05 : -0.15, sau: al ? -0.4 : 0.05 }; } },
      { ten: 'Yến tử xuyên vân!', rieng: 1, air: { vx: 340, vy: 300, rot: 1.2 }, tH: [0.05], tE: 1.2, tam: 40, push: 300, bong: true, vet: 6, pose: () => ({ t1: 1.5, k1: 0.05, t2: 0.5, k2: 1.2, lean: 0.2, a1: -2.0, sau: -2.2 }) },
      { ten: 'Bạch hạc lượng sí!', rieng: 1, tH: [0.2], tE: 0.6, tam: 46, both: true, hat: true, vet: 3, cao: 24, pose: (t) => ({ t1: 1.4, k1: 1.8, t2: 0, k2: 0, lean: -0.05, a1: LAY(-2.0, -0.1, t, 0.2), a2: LAY(-2.0, -0.1, t, 0.2), sau: LAY(-1.0, -3.0, t, 0.2) }) },
      { ten: 'Phiêu phong cước!', rieng: 1, air: { vx: 260, vy: 400, flip: 1 }, tH: [0.12], tE: 1.2, tam: 40, push: 290, bong: true, vet: 6, pose: () => ({ t1: 1.5, k1: 0.05, t2: 0.2, k2: 1.2, lean: 0, a1: -1.0, sau: -1.1 }) },
    ];
    const trinhQ = (v: Vo): Q => {
      const t = v.t, k = v.kieu, rong = { t1: 0.55, t2: -0.55, k1: 0.2, k2: 0.2 };
      const tay = (a1: number, a2: number, kiem?: number): Partial<Q> => ({ a1, a2, sau: a1, sau2: a2, kiem });
      if (k === 0) { const b = Math.sin(Math.PI * clamp(t / 1.5, 0, 1)); return { t1: 0.08, t2: -0.08, k1: 0.05, k2: 0.05, lean: 0.95 * b, a1: 0.9, a2: -0.6, sau: 0.9, sau2: -0.6 }; }
      if (k === 1) { // múa côn kiểu Tôn Ngộ Không
        if (t < 0.8) return { ...rong, lean: 0.05, ...tay(0.6, 0.4, 1.57) };
        if (t < 2.0) return { ...rong, t1: 0.55 + Math.sin(t * 8) * 0.1, lean: 0.05, ...tay(-1.4, -1.3, (t - 0.8) * 26) };
        if (t < 2.9) { const u = t - 2, s = Math.sin(u * 12); return { ...rong, lean: Math.sin(u * 6) * 0.15, ...tay(-0.5 + s, -0.3 + s, -0.4 + s * 2.4) }; }
        if (t < 3.4) return { t1: 0.8, k1: 1.2, t2: 0.4, k2: 1.0, lean: 0, ...tay(-1.4, -1.3, t * 34) };
        if (t < 4.2) return { drop: 8, t1: 1.0, t2: -1.0, k1: 0.9, k2: 1.0, lean: 0.3, ...tay(0.2, 0.1, t * 28) };
        return { t1: 1.4, k1: 1.8, t2: 0, k2: 0, lean: -0.05, ...tay(-1.2, -1.5, -1.57) };
      }
      // múa kiếm
      if (t < 0.7) return { ...rong, t1: 0.6, t2: -0.6, k1: 0.3, k2: 0.3, lean: 0.1, a1: -0.5, a2: -0.2, sau: -0.9, sau2: -1.2, kiem: -0.6 };
      if (t < 1.7) { const s = Math.sin((t - 0.7) * 9); return { t1: 0.8, t2: -0.8, k1: 0.25, k2: 0.3, lean: 0.12 + s * 0.12, a1: -0.3 + s * 0.9, a2: -0.3 + s * 0.9, sau: -1.0, sau2: -1.3, kiem: -0.5 + s * 2.3 }; }
      if (t < 2.6) return { ...rong, t1: 0.5, t2: -0.5, lean: 0, a1: 0, a2: 0, sau: 0.1, sau2: 0, kiem: 0.05 };
      if (t < 3.3) return { t1: 0.8, k1: 1.2, t2: 0.4, k2: 1.0, lean: 0, a1: -0.6, a2: -0.5, sau: -0.8, sau2: -0.9, kiem: -0.9 };
      if (t < 4.2) { const al = Math.floor((t - 3.3) / 0.3) % 2; return { t1: 0.95, t2: -0.9, k1: 0.2, k2: 0.3, lean: 0.35, a1: al ? -0.4 : 0, a2: al ? -0.4 : 0, sau: -0.6, sau2: -0.6, kiem: al ? -0.4 : 0 }; }
      return { t1: 1.4, k1: 1.8, t2: 0, k2: 0, lean: -0.05, a1: -1.2, a2: -1.5, sau: -1.4, sau2: -1.6, kiem: -1.57 };
    };
    const chonChieu = (v: Vo) => {
      const r = v === A ? 0 : 1;
      const rieng = CH.map((c, i) => (c.rieng === r ? i : -1)).filter((i) => i >= 0);
      const chung = CH.map((c, i) => (c.rieng === undefined ? i : -1)).filter((i) => i >= 0);
      return chon(Math.random() < 0.55 ? rieng : chung);
    };
    const batChieu = (v: Vo, i: number, dir: number) => {
      const c = CH[i]; v.face = dir as 1 | -1; v.kieu = i; bat(v, 'chieu'); noi(v, c.ten);
      if (c.air) { v.vx = dir * c.air.vx; v.vy = -Math.min(c.air.vy, Math.sqrt(2 * G * Math.max(30, v.y - 22))); v.ground = false; v.flip = c.air.flip ?? 0; }
      else if (v.ground) bui(v.x - dir * 4, v.y - 2, 3);
    };
    const trungC = (v: Vo, e: Vo, c: Ch): boolean => {
      const ad2 = Math.abs(e.x - v.x), dh = Math.sign(e.x - v.x) || v.face;
      if (!(c.both || dh === v.face || ad2 < 10) || ad2 > c.tam || Math.abs(e.y - v.y) > 32 || e.st === 'smoke') return false;
      const fx = v.x + v.face * Math.min(c.tam, 26), fy = v.y - (c.cao ?? 20);
      if (c.rieng !== undefined) vet.push({ x: fx, y: fy, face: v.face, t: 0, mau: v.band, nghieng: 0, kieu: 10 + c.rieng });
      if (c.vet !== undefined) vet.push({ x: c.vet === 3 ? v.x : fx, y: fy, face: v.face, t: 0, mau: v.band, nghieng: 0, kieu: c.vet });
      if (e.flip !== 0 && !e.ground) { noi(e, 'Hụt!'); return true; }
      toe(fx, fy, true);
      if (Math.random() < (duelT > 0 ? 0.4 : 0.3)) { e.st = 'block'; e.t = 0; e.face = -dh as 1 | -1; noi(e, 'Đỡ!'); v.vx = -dh * 100; e.vx = dh * 80; }
      else { bi(e, v, dh, !!c.hat); if (!c.hat) e.vx = dh * (c.push ?? 230); }
      return true;
    };

    const veVo = (v: Vo) => {
      if (v.st === 'smoke' && v.t > 0.02 && v.t < 0.3) return;
      const chay = v.st === 'run' && v.ground ? 1 : 0, tren = !v.ground;
      const Q: Q | null = v.st === 'chieu' ? CH[v.kieu].pose(v.t) : v.st === 'trinh' ? trinhQ(v) : null;
      ctx.save();
      if (v.flash > 0) ctx.globalAlpha = 0.45 + 0.4 * Math.sin(v.t * 70);
      // bóng dưới chân
      { // bóng đổ xuống bề mặt bên dưới: nhỏ và nhạt dần khi nhảy càng cao
        let sy = nenY; for (const p of bay) if (v.x > p.l && v.x < p.r && p.t >= v.y - 4 && p.t < sy) sy = p.t;
        const h = Math.max(0, sy - v.y), k = clamp(1 - h / 150, 0, 1);
        if (k > 0.02) {
          ctx.fillStyle = `rgba(0,0,0,${0.2 * k})`; ctx.beginPath(); ctx.ellipse(v.x - h * 0.08, sy + 1, 11 * (0.5 + 0.5 * k), 2.6 * (0.5 + 0.5 * k), 0, 0, Math.PI * 2); ctx.fill();
          if (v.ground) { ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(v.x, sy + 1, 5.5, 1.4, 0, 0, Math.PI * 2); ctx.fill(); } // bóng tiếp xúc ngay dưới chân
        }
      }
      sangDir = v.face;
      ctx.translate(v.x, v.y); ctx.scale(v.face * SC, SC);
      if (v.xoay) ctx.scale(Math.cos(v.xoay), 1); // xoay quanh trục dọc
      if (v.st === 'da' && v.kieu === 3) ctx.translate(0, 6);
      if (v.st === 'dien' && v.kieu === 4) ctx.translate(0, 12);
      if (Q?.drop) ctx.translate(0, Q.drop); // hạ thấp người khi quét chân
      ctx.translate(0, -17); ctx.rotate(v.rot); ctx.translate(0, 17);

      const ph = v.ph;
      let t1 = Math.sin(ph) * 0.95 * chay + (tren ? 0.75 : 0.08), t2 = -Math.sin(ph) * 0.95 * chay + (tren ? -0.35 : -0.08);
      let k1 = chay ? 0.9 * Math.max(0, -Math.cos(ph)) : tren ? 0.95 : 0.1, k2 = chay ? 0.9 * Math.max(0, Math.cos(ph)) : tren ? 0.7 : 0.1;
      let lean = chay * 0.16;
      if (v.st === 'slash' || v.st === 'airslash') { t1 = 0.55; t2 = -0.55; k1 = 0.2; k2 = 0.5; lean = 0.22; }
      if (v.st === 'slash' && v.kieu === 1) { t1 = 0.9; t2 = -0.8; k1 = 0.15; k2 = 0.2; lean = 0.32; }
      if (v.st === 'slash' && v.kieu === 2) { t1 = 0.35; t2 = -0.7; k1 = 0.55; k2 = 0.1; lean = -0.12; }
      if (v.st === 'slash' && v.kieu === 3) { t1 = 0.5; t2 = -0.5; k1 = 0.6; k2 = 0.6; lean = 0.05; }
      if (v.st === 'slash' && v.kieu === 5) { t1 = 0.95; t2 = -0.85; k1 = 0.2; k2 = 0.25; lean = 0.38; }
      if (v.st === 'da') {
        const k = v.kieu;
        if (k === 0) { if (v.t < 0.1) { t1 = 0.9; k1 = 1.4; } else if (v.t < 0.28) { t1 = 1.5; k1 = 0.05; } else { t1 = 0.9; k1 = 1.2; } t2 = -0.15; k2 = 0.05; lean = -0.18; }
        else if (k === 1) { t1 = 1.5; k1 = 0.05; t2 = -0.3; k2 = 0.8; lean = -0.1; }
        else if (k === 2) { t1 = 1.45; k1 = 0.05; t2 = 0.2; k2 = 1.3; lean = 0.2; }
        else if (k === 3) { t1 = v.t < 0.1 ? 0.5 : 1.35; k1 = 0.05; t2 = -1.0; k2 = 1.7; lean = 0.45; }
        else if (k === 4) { t1 = v.t < 0.45 ? 1.6 : 0.8; k1 = 0.05; t2 = 0.6; k2 = 1.0; lean = 0; }
        else if (k === 5) { t1 = v.t < 0.1 ? 1.2 : 2.25; k1 = v.t < 0.1 ? 1.2 : 0.05; t2 = -0.2; k2 = 0.1; lean = -0.35; }
        else if (k === 6) { t1 = v.t < 0.24 ? lerp(1.0, 2.9, v.t / 0.24) : 0.4; k1 = 0.05; t2 = -0.2; k2 = 0.1; lean = v.t < 0.24 ? -0.3 : 0.25; }
        else if (k === 7) { const al = Math.floor(v.t / 0.18) % 2; t1 = al ? 0.2 : 1.5; t2 = al ? 1.5 : -0.2; k1 = 0.05; k2 = 0.05; lean = -0.15; }
        else if (k === 8) { t1 = v.t < 0.1 ? 1.0 : 1.55; k1 = v.t < 0.1 ? 1.3 : 0.05; t2 = -0.15; k2 = 0.1; lean = -0.5; }
        else if (k === 9) { t1 = 1.3; k1 = 2.0; t2 = 0.1; k2 = 0.8; lean = 0.15; }
        else { t1 = v.t < 0.12 ? lerp(0.8, 2.9, v.t / 0.12) : v.t < 0.34 ? 2.9 : 1.0; k1 = 0.05; t2 = -0.1; k2 = 0.1; lean = -0.4; }
      }
      if (v.st === 'phikiem' || v.st === 'phicon') { t1 = 0.9; t2 = -0.8; k1 = 0.25; k2 = 0.3; lean = 0.3; }
      let nlTay: [number, number] | null = null; // Như Lai Thần Chưởng: hai tay luôn khép lại với nhau
      if (v.st === 'nhulai') {
        const u = v.t; t1 = 0.65; t2 = -0.65; k1 = 0.35; k2 = 0.35;
        lean = u < 0.9 ? -0.04 : u < 1.5 ? -0.2 : u < 1.9 ? 0.28 : -0.22 + Math.sin(u * 20) * 0.06; // sau chiêu: ngửa người cười
        nlTay = u < 0.35 ? [lerp(0.5, 0.95, mem(u / 0.35)), lerp(0, -0.6, mem(u / 0.35))]
          : u < 0.9 ? [0.95 + Math.sin(u * 45) * 0.03, -0.6]
          : u < 1.3 ? [lerp(0.95, -1.45, mem((u - 0.9) / 0.4)), lerp(-0.6, -1.57, mem((u - 0.9) / 0.4))]
          : u < 1.5 ? [-1.45, -1.57]
          : u < 1.9 ? [lerp(-1.45, 0.15, mem((u - 1.5) / 0.2)), lerp(-1.57, 0.05, mem((u - 1.5) / 0.2))]
          : [lerp(0.15, 0.6, mem((u - 1.9) / 0.2)), lerp(0.05, 2.3, mem((u - 1.9) / 0.2))]; // chống nạnh
      }
      if (v.st === 'voanh') {
        const dK = v.t - (v.hits > 0 ? VA_T[v.hits - 1] : 0), k = v.hits === 0 ? -1 : v.hits === 6 ? 1 : (v.hits - 1) % 3 === 2 ? 2 : (v.hits - 1) % 3;
        if (k < 0) { t1 = 0.9; t2 = -0.9; k1 = 0.5; k2 = 0.5; lean = 0.4; }
        else if (dK > 0.17) { t1 = 0.5; k1 = 0.9; t2 = -0.1; k2 = 0.1; lean = 0; }
        else if (k === 0) { t1 = 1.5; k1 = 0.05; t2 = -0.2; k2 = 0.1; lean = -0.18; }
        else if (k === 1) { t1 = 2.3; k1 = 0.05; t2 = -0.1; k2 = 0.1; lean = -0.4; }
        else { t1 = 1.9; k1 = 0.9; t2 = -0.2; k2 = 0.1; lean = -0.25; }
      }
      if (v.st === 'longcon') {
        const u = v.t;
        if (v.hits & 0x400) { t1 = 0.6; t2 = -0.6; k1 = 0.4; k2 = 0.4; lean = 0.3; }
        else if (v.hits & 4) { t1 = 0.4; t2 = -0.4; k1 = 0.2; k2 = 0.2; lean = 0.35; }
        else if (v.hits & 1) { lean = -0.12; }
        else if (u < 0.7) { t1 = 0.7; t2 = -0.7; k1 = 0.3; k2 = 0.3; lean = 0.1; }
        else { t1 = 0.9; t2 = -0.8; k1 = 0.15; k2 = 0.2; lean = 0.32; }
      }
      if (v.st === 'hatgio') { t1 = 0.9; t2 = -0.8; k1 = 0.15; k2 = 0.2; lean = v.t < 0.35 ? 0.1 : 0.32; }
      if (v.st === 'tho') { t1 = 0.55; t2 = -0.45; k1 = 0.7; k2 = 0.6; lean = 0.5 + Math.sin(v.t * 13) * 0.05; nlTay = [1.15, 1.3]; } // chống tay lên gối, vai nhấp nhô
      if (v.st === 'quyen') { t1 = 0.8; t2 = -0.75; k1 = 0.2; k2 = 0.3; lean = v.kieu === 1 || v.kieu === 5 ? 0.15 : v.kieu === 3 ? -0.05 : 0.32; if (v.kieu === 3) { t1 = 0.65; t2 = -0.6; k1 = 0.6; k2 = 0.6; } }
      if (v.st === 'dien') {
        const k = v.kieu;
        if (k === 0 || k === 1) { t1 = 0.55; t2 = -0.55; k1 = 0.2; k2 = 0.2; lean = 0.05; }
        else if (k === 2) { t1 = 1.4; k1 = 1.8; t2 = 0; k2 = 0; lean = -0.05; }
        else if (k === 3) { t1 = 0.9; k1 = 1.5; t2 = 0.5; k2 = 1.4; lean = 0.1; }
        else { t1 = 1.5; t2 = -1.5; k1 = 0.05; k2 = 0.05; lean = 0.05; }
      }
      if (Q) { t1 = Q.t1 ?? 0.4; k1 = Q.k1 ?? 0.1; t2 = Q.t2 ?? -0.4; k2 = Q.k2 ?? 0.1; lean = Q.lean ?? 0; }
      if (v.st === 'luot') { if (v.t < 0.22) { t1 = 1.05; t2 = -0.95; k1 = 0.2; k2 = 0.25; lean = 0.55; } else { t1 = 0.25; t2 = -0.25; k1 = 0.5; k2 = 0.5; lean = 0.05; } }
      if (v.st === 'throw') { t1 = 0.4; t2 = -0.5; k1 = 0.15; k2 = 0.3; lean = 0.1; }
      if (v.st === 'hurt') { t1 = -0.3; t2 = 0.4; k1 = 0.4; k2 = 0.2; lean = -0.3; }
      if (v.st === 'block') { t1 = 0.35; t2 = -0.35; k1 = 0.4; k2 = 0.4; lean = -0.05; }

      const hx = 0, hy = -14, sn = Math.sin(lean), cs = Math.cos(lean);
      const vai = { x: hx + 10 * sn, y: hy - 10 * cs };
      const co = { x: hx + 12 * sn, y: hy - 12 * cs };
      const dau = { x: hx + 16.5 * sn, y: hy - 16.5 * cs };

      // tay (cánh tay sau)
      const tayCh = (ax: number, ay: number, a1: number, a2: number) => {
        const m = { x: ax + 5.4 * Math.cos(a1), y: ay + 5.4 * Math.sin(a1) };
        const h = { x: m.x + 5.4 * Math.cos(a2), y: m.y + 5.4 * Math.sin(a2) };
        chi(ax, ay, m.x, m.y, 3.2, v.gi); chi(m.x, m.y, h.x, h.y, 2.8, v.gi);
        ctx.fillStyle = v.skin; ctx.beginPath(); ctx.arc(h.x, h.y, 1.7, 0, Math.PI * 2); ctx.fill();
        return h;
      };
      const chan = (ang: number, bend: number) => {
        const kx = hx + 7.2 * Math.sin(ang), ky = hy + 7.2 * Math.cos(ang);
        const fa = ang - bend, fx = kx + 7.2 * Math.sin(fa), fy = ky + 7.2 * Math.cos(fa);
        chi(hx, hy, kx, ky, 5.4, v.hakama); chi(kx, ky, fx, fy, 4.6, v.hakama);
        ctx.fillStyle = '#1b1b22'; ctx.beginPath(); ctx.ellipse(fx + 1, fy + 0.8, 2.6, 1.4, 0, 0, Math.PI * 2); ctx.fill();
      };
      const sau = v.st === 'run' ? 1.45 - Math.sin(ph) * 0.9 : v.st === 'hurt' ? 0.4 : v.st === 'throw' ? 2.2 : 1.45;
      const q5 = v.st === 'quyen' && v.kieu === 5 ? lerp(-1.3, 0.05, mem(v.t / 0.15)) : undefined;
      const s1 = Q?.sau ?? q5 ?? sau;
      if (nlTay) tayCh(vai.x, vai.y, nlTay[0], nlTay[1]);
      else tayCh(vai.x, vai.y, s1, Q?.sau !== undefined ? (Q.sau2 ?? Q.sau - 0.5) : q5 ?? sau - 0.5);
      chan(t2, k2);
      // thân + đai
      chi(hx, hy, co.x, co.y, 6.6, v.gi);
      ctx.save(); ctx.translate(hx, hy); ctx.rotate(lean);
      ctx.fillStyle = v.obi; ctx.strokeStyle = mauVien(); ctx.lineWidth = 0.8; ctx.beginPath(); ctx.rect(-3.8, -3.6, 7.6, 3.4); ctx.fill(); ctx.stroke();
      ctx.restore();
      chan(t1, k1);
      // đầu: mặt, tóc búi, khăn thắt đầu bay phấp phới
      const gd = ctx.createRadialGradient(dau.x - 1.7 * v.face, dau.y - 1.8, 0.4, dau.x, dau.y, 5.2);
      gd.addColorStop(0, '#ffe8cc'); gd.addColorStop(0.55, v.skin); gd.addColorStop(1, '#c4956b');
      ctx.fillStyle = gd; ctx.strokeStyle = mauVien(); ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.arc(dau.x, dau.y, 4.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#16161c';
      ctx.beginPath(); ctx.arc(dau.x, dau.y, 4.5, Math.PI * 1.02, Math.PI * 2.0); ctx.lineTo(dau.x - 2, dau.y - 0.5); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.arc(dau.x - 3.4, dau.y - 4.6, 1.7, 0, Math.PI * 2); ctx.fill();
      chi(dau.x - 4.2, dau.y - 1.7, dau.x + 4.3, dau.y - 1.7, 1.9, v.band);
      const vay = Math.sin(v.t * 14 + ph) * 1.6;
      chi(dau.x - 4.2, dau.y - 1.7, dau.x - 10 - chay * 2, dau.y - 0.5 + vay, 1.5, v.band);
      chi(dau.x - 4.2, dau.y - 1.7, dau.x - 9 - chay * 2, dau.y + 2 - vay, 1.4, v.band);
      ctx.strokeStyle = '#111'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(dau.x + 1.4, dau.y + 0.6); ctx.lineTo(dau.x + 3.3, dau.y + 0.2); ctx.stroke();

      // tay cầm kiếm + thanh kiếm
      let kA = -0.45 + 0.12 * Math.sin(ph) * chay, a1 = 0.5, a2 = 0.0, vaoVo = false;
      if (v.st === 'slash') {
        const k = v.kieu, s = mem(v.t / (k === 3 ? 0.4 : 0.3));
        if (k === 1) { kA = lerp(-1.25, 0.3, s); a1 = kA - 0.1; a2 = kA; }
        else if (k === 2) { kA = lerp(1.45, -2.5, s); a1 = kA + 0.2; a2 = kA; }
        else if (k === 3) { kA = -0.15; a1 = -0.1; a2 = -0.15; }
        else if (k === 5) { const q = mem(v.t / 0.2); kA = lerp(-0.7, 0.02, q); a1 = kA - 0.05; a2 = kA; }
        else { kA = lerp(-2.5, 1.05, s); a1 = kA - 0.25; a2 = kA; }
      }
      else if (v.st === 'phicon') { if (v.t < 0.4) { a1 = lerp(-2.3, 0.05, mem(v.t / 0.4)); a2 = a1; kA = a1; } else { a1 = 0.05; a2 = 0.05; kA = 0; } }
      else if (v.st === 'voanh') { kA = -1; a1 = -0.6; a2 = -1; vaoVo = true; }
      else if (nlTay) { a1 = nlTay[0]; a2 = nlTay[1]; vaoVo = true; }
      else if (v.st === 'longcon') {
        const u = v.t;
        if (v.hits & 0x400) { kA = 1.5; a1 = 0.6; a2 = 0.9; }
        else if (v.hits & 4) { kA = 1.45; a1 = -0.2; a2 = 0.6; }
        else if (v.hits & 1) { kA = -1.57; a1 = -1.4; a2 = -1.57; }
        else if (u < 0.7) { kA = u * 30; a1 = -0.5; a2 = -0.3; }
        else { const i = u >= LC_SW[2] ? 2 : u >= LC_SW[1] ? 1 : u >= LC_SW[0] ? 0 : -1, q = i < 0 ? 0 : mem((u - LC_SW[i]) / 0.2); kA = i < 0 ? -1.25 : i % 2 ? lerp(1.0, -1.1, q) : lerp(-1.25, 0.5, q); a1 = kA - 0.1; a2 = kA; }
      }
      else if (v.st === 'hatgio') { if (v.t < 0.35) { kA = -1.9; a1 = -1.4; a2 = -1.9; } else { kA = lerp(-1.9, 0.05, mem((v.t - 0.35) / 0.12)); a1 = kA - 0.1; a2 = kA; } }
      else if (v.st === 'phikiem') { if (v.t < 0.35) { a1 = lerp(-1.7, 0.05, mem(v.t / 0.35)); a2 = a1; kA = a1; } else { a1 = 0.05; a2 = 0.05; kA = 0; } }
      else if (Q) { a1 = Q.a1 ?? 0; a2 = Q.a2 ?? a1; if (Q.kiem !== undefined) kA = Q.kiem; else vaoVo = true; }
      else if (v.st === 'quyen') {
        const k = v.kieu;
        if (k === 3) { a1 = lerp(1.0, -1.55, mem(v.t / 0.14)); a2 = a1 - 0.15; }
        else if (k === 6) { const q = mem(v.t / 0.1); a1 = lerp(-1.2, 0.05, q); a2 = lerp(-1.4, -2.75, q); } // khuỷu chĩa ra trước, nắm đấm gập về cằm
        else { const f = k === 2 ? (Math.floor(v.t / 0.14) % 2 ? -0.2 : 0) : 0; a1 = lerp(-1.3, f, mem(v.t / (k === 1 || k === 5 ? 0.15 : k === 4 ? 0.18 : 0.1))); a2 = a1; }
        vaoVo = true;
      }
      else if (v.st === 'dien') {
        const k = v.kieu;
        if (k === 0) { kA = v.t * 20; a1 = -1.35; a2 = -1.25; }
        else if (k === 1) { kA = -0.5 + Math.sin(v.t * 10) * 2.2; a1 = -0.3 + Math.sin(v.t * 10) * 0.9; a2 = kA; }
        else if (k === 2) { kA = -1.57; a1 = -1.2; a2 = -1.5; }
        else if (k === 3) { kA = -0.3; a1 = 0.1; a2 = -0.2; }
        else { kA = v.t < 0.5 ? -0.2 : -1.0; a1 = -0.2; a2 = kA; }
      }
      else if (v.st === 'da') { kA = v.kieu === 2 ? -2.3 : -1.0; a1 = kA + 0.4; a2 = kA + 0.1; }
      else if (v.st === 'luot') { if (v.t < 0.22) { kA = -0.04; a1 = -0.05; a2 = -0.04; } else { kA = 1.75; a1 = 0.9; a2 = 1.3; } }
      else if (v.st === 'airslash') { const s = mem((v.t - 0.1) / 0.22); kA = lerp(-2.7, 1.25, s); a1 = kA - 0.25; a2 = kA; }
      else if (v.st === 'block') { kA = v.con ? -0.85 : -1.4; a1 = -0.8; a2 = -1.3; }
      else if (v.st === 'hurt') { kA = 1.25; a1 = 1.0; a2 = 1.2; }
      else if (v.st === 'throw') { a1 = -0.55; a2 = -0.35; vaoVo = true; }
      else if (tren) { kA = -0.9; a1 = 0.2; a2 = -0.6; }
      const hand = tayCh(vai.x, vai.y, a1, a2);
      if (dangBay(v)) { // vũ khí đang bay xa tay: không vẽ
      } else if (vaoVo && v.con) { // côn dài đeo chéo sau lưng
        chi(hx - 7, hy + 9, hx + 8, hy - 31, 2.6, '#8a5a2b'); chi(hx + 7.4, hy - 29, hx + 8.2, hy - 31.5, 3, '#aeb4bf');
      } else if (vaoVo) { // kiếm đeo hông khi ném phi tiêu
        chi(hx - 1, hy + 1, hx - 12, hy + 5, 2.2, '#2a1d14'); chi(hx - 1, hy + 1, hx + 3, hy - 0.5, 2.6, '#111');
      } else if (v.con) { // côn dài: thân gỗ, hai đầu bịt sắt, đai quấn ở chỗ cầm
        const ca = Math.cos(kA), sa = Math.sin(kA), L1 = 25, L2 = 25;
        const ax = hand.x - ca * L1, ay = hand.y - sa * L1, bx = hand.x + ca * L2, by = hand.y + sa * L2;
        if (v.st === 'longcon') chi(ax, ay, bx, by, 6.5, 'rgba(255,205,70,0.5)');
        chi(ax, ay, bx, by, 2.7, '#8a5a2b');
        ctx.strokeStyle = 'rgba(255,214,150,0.65)'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(ax + ca * 2, ay + sa * 2); ctx.lineTo(bx - ca * 2, by - sa * 2); ctx.stroke();
        chi(ax, ay, ax + ca * 3.4, ay + sa * 3.4, 3.1, '#aeb4bf'); chi(bx - ca * 3.4, by - sa * 3.4, bx, by, 3.1, '#aeb4bf');
        chi(hand.x - ca * 2.5, hand.y - sa * 2.5, hand.x + ca * 2.5, hand.y + sa * 2.5, 3, '#c01a30');
        if (v.st === 'slash' || v.st === 'luot' || v.st === 'airslash' || v.st === 'chieu' || v.st === 'longcon' || (v.st === 'dien' && v.kieu < 2)) { // ánh sáng ở đầu côn
          const gl = 0.55 + 0.45 * Math.sin(v.t * 40), g = ctx.createRadialGradient(bx, by, 0, bx, by, 6);
          g.addColorStop(0, `rgba(255,255,255,${0.9 * gl})`); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(bx, by, 6, 0, Math.PI * 2); ctx.fill();
        }
      } else {
        const ca = Math.cos(kA), sa = Math.sin(kA);
        chi(hand.x - ca * 5, hand.y - sa * 5, hand.x, hand.y, 2.4, '#1a1a22');
        chi(hand.x + ca * 0.5, hand.y + sa * 0.5, hand.x + ca * 21, hand.y + sa * 21, 1.9, '#eef3f9');
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(hand.x + ca * 3, hand.y + sa * 3); ctx.lineTo(hand.x + ca * 20, hand.y + sa * 20); ctx.stroke();
        if (v.st === 'slash' || v.st === 'luot' || v.st === 'airslash' || (v.st === 'dien' && v.kieu < 2)) { // ánh kiếm lóe ở mũi
          const tx = hand.x + ca * 21, ty = hand.y + sa * 21, gl = 0.55 + 0.45 * Math.sin(v.t * 40);
          const g = ctx.createRadialGradient(tx, ty, 0, tx, ty, 6); g.addColorStop(0, `rgba(255,255,255,${0.95 * gl})`); g.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(tx, ty, 6, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = `rgba(255,255,255,${0.9 * gl})`; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(tx - 4.5, ty); ctx.lineTo(tx + 4.5, ty); ctx.moveTo(tx, ty - 4.5); ctx.lineTo(tx, ty + 4.5); ctx.stroke();
        }
        ctx.fillStyle = '#e0b43c'; ctx.beginPath(); ctx.ellipse(hand.x + ca * 1.5, hand.y + sa * 1.5, 1.2, 2.8, kA, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    };

    const veHieuUng = () => {
      for (const k of khoi) {
        if (k.t < 0) continue; const u = k.t / 0.55;
        ctx.fillStyle = `rgba(190,196,208,${0.55 * (1 - u)})`; ctx.beginPath(); ctx.arc(k.x, k.y - u * 12, k.r + u * 9, 0, Math.PI * 2); ctx.fill();
      }
      for (const s of vet) { // đường chém: mỗi kiểu một hình
        const u = s.t / (s.kieu === 3 ? 0.34 : 0.22); if (u > 1) continue;
        ctx.save(); ctx.translate(s.x, s.y); ctx.scale(s.face, 1); ctx.lineCap = 'round';
        const al = 1 - u;
        if (s.kieu === 3) { // xoáy 360°: hai vành sáng quay quanh người
          for (let k = 0; k < 2; k++) {
            const a0 = u * 7 + k * Math.PI;
            ctx.strokeStyle = k ? s.mau : `rgba(255,255,255,${0.85 * al})`; ctx.globalAlpha = al * 0.9; ctx.lineWidth = 3 - k * 1.2;
            ctx.beginPath(); ctx.arc(0, 0, 20 + k * 4 + u * 6, a0, a0 + 3.0); ctx.stroke();
          }
        } else if (s.kieu === 10) { // hỏa: quả cầu lửa nổ + lưỡi lửa
          const R = 8 + u * 30, g = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
          g.addColorStop(0, `rgba(255,240,170,${0.95 * al})`); g.addColorStop(0.45, `rgba(255,140,40,${0.8 * al})`); g.addColorStop(1, 'rgba(220,40,20,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = `rgba(255,120,30,${0.85 * al})`;
          for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2 + 0.4, r1 = R * 0.6, r2 = R * (1.0 + 0.35 * (k % 2)); ctx.beginPath(); ctx.moveTo(Math.cos(a - 0.2) * r1, Math.sin(a - 0.2) * r1); ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2); ctx.lineTo(Math.cos(a + 0.2) * r1, Math.sin(a + 0.2) * r1); ctx.fill(); }
        } else if (s.kieu === 11) { // phong thủy: ba vòng gió xoáy màu lam
          ctx.globalAlpha = al; ctx.strokeStyle = s.mau;
          for (let k = 0; k < 3; k++) { ctx.lineWidth = 2.6 - k * 0.6; ctx.beginPath(); ctx.arc(0, 0, 8 + k * 7 + u * 18, u * 8 + k * 2.1, u * 8 + k * 2.1 + 3.6); ctx.stroke(); }
          ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(0, 0, 12 + u * 18, u * 8 + 1, u * 8 + 3.2); ctx.stroke();
        } else if (s.kieu === 8) { // xoay kiếm: vòng sáng quanh tay
          ctx.globalAlpha = al; ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.arc(0, 0, 21 + u * 4, u * 6, u * 6 + 4.2); ctx.stroke();
          ctx.strokeStyle = s.mau; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(0, 0, 24 + u * 4, u * 6 + 2, u * 6 + 5); ctx.stroke();
        } else if (s.kieu === 9) { // chưởng: sóng khí lan ra
          const R = 6 + u * 34, g = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
          g.addColorStop(0, `rgba(255,255,255,${0.9 * al})`); g.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = s.mau; ctx.globalAlpha = al; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(0, 0, R * 0.9, -1.2, 1.2); ctx.stroke();
          ctx.beginPath(); ctx.arc(0, 0, R * 0.55, -1.0, 1.0); ctx.stroke();
        } else if (s.kieu === 5) { // đâm kiếm: tia thẳng
          ctx.globalAlpha = al;
          const g = ctx.createLinearGradient(-8, 0, 52, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,0.98)');
          ctx.strokeStyle = g; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(52, 0); ctx.stroke();
          ctx.strokeStyle = s.mau; ctx.lineWidth = 1.4; for (const dy of [-5, 5]) { ctx.beginPath(); ctx.moveTo(-8, dy); ctx.lineTo(34, dy * 0.4); ctx.stroke(); }
        } else if (s.kieu === 6 || s.kieu === 7) { // cú đá: lưỡi liềm nhỏ / vệt quét sát đất
          ctx.globalAlpha = al; if (s.kieu === 7) ctx.scale(1, 0.38);
          ctx.strokeStyle = `rgba(255,255,255,${0.95 * al})`; ctx.lineWidth = 4.6 * (1 - u * 0.5);
          ctx.beginPath(); ctx.arc(-12, 0, s.kieu === 7 ? 38 : 24, -0.7, 0.7); ctx.stroke();
          ctx.strokeStyle = s.mau; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(-12, 0, (s.kieu === 7 ? 38 : 24) + 4, -0.6, 0.6); ctx.stroke();
        } else if (s.kieu === 4) { // lướt kiếm: vệt ngang dài + vạch tốc độ
          ctx.globalAlpha = al;
          const g = ctx.createLinearGradient(-80, 0, 20, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,0.95)');
          ctx.strokeStyle = g; ctx.lineWidth = 4 * (1 - u * 0.5);
          ctx.beginPath(); ctx.moveTo(-86, 2); ctx.lineTo(24, -2); ctx.stroke();
          ctx.strokeStyle = s.mau; ctx.lineWidth = 1.6;
          for (const dy of [-12, 10]) { ctx.beginPath(); ctx.moveTo(-60, dy); ctx.lineTo(-18, dy); ctx.stroke(); }
        } else {
          if (s.kieu === 2) ctx.scale(1, -1);               // hất lên: lưỡi liềm quét từ dưới lên
          ctx.rotate(s.nghieng);
          const R = s.kieu === 1 ? 30 : 24, a0 = s.kieu === 1 ? -0.75 : -1.15, a1 = s.kieu === 1 ? 0.75 : 1.05;
          const g = ctx.createLinearGradient(-6, -22, 24, 18); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, `rgba(255,255,255,${0.95 * al})`);
          ctx.strokeStyle = g; ctx.lineWidth = 5 * (1 - u * 0.6);
          ctx.beginPath(); ctx.arc(-6, 0, R, a0, a1); ctx.stroke();
          ctx.strokeStyle = s.mau; ctx.globalAlpha = 0.5 * al; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(-6, 0, R + 3, a0 + 0.05, a1 - 0.05); ctx.stroke();
        }
        ctx.restore();
      }
      for (const k of bays) { // vũ khí đang bay: vệt sáng + vài bóng mờ phía sau
        const mauV = k.loai ? '255,110,70' : '120,235,225';
        k.vet.forEach((p, i) => { const f = (i + 1) / k.vet.length; ctx.fillStyle = `rgba(${mauV},${0.4 * f})`; ctx.beginPath(); ctx.arc(p.x, p.y, 1.5 + 2.8 * f, 0, Math.PI * 2); ctx.fill(); });
        const veVuKhi = (x: number, y: number, al: number) => {
          ctx.save(); ctx.translate(x, y); ctx.rotate(k.ang); ctx.globalAlpha = al; ctx.lineCap = 'round';
          if (k.loai) { // nửa cây côn đỏ rực
            ctx.strokeStyle = 'rgba(255,70,40,0.9)'; ctx.lineWidth = 5.4; ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(12, 0); ctx.stroke();
            ctx.strokeStyle = '#d6352a'; ctx.lineWidth = 3.2; ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(11, 0); ctx.stroke();
            ctx.strokeStyle = 'rgba(255,220,190,0.75)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(-9, -0.8); ctx.lineTo(9, -0.8); ctx.stroke();
            ctx.strokeStyle = '#aeb4bf'; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(-8.5, 0); ctx.moveTo(8.5, 0); ctx.lineTo(12, 0); ctx.stroke();
          } else {
            ctx.strokeStyle = 'rgba(25,195,178,0.9)'; ctx.lineWidth = 4.2; ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(15, 0); ctx.stroke();
            ctx.strokeStyle = '#f4f8fc'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(15, 0); ctx.stroke();
            ctx.strokeStyle = '#e0b43c'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(-10.5, -3); ctx.lineTo(-10.5, 3); ctx.stroke();
            ctx.strokeStyle = '#1a1a22'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(-11, 0); ctx.stroke();
          }
          ctx.restore();
        };
        const n = k.vet.length;
        if (k.pha !== 1) for (const j of [n - 3, n - 6]) if (j >= 0) { const sv = k.ang; if (!k.loai) k.ang = Math.atan2(k.vy, k.vx); veVuKhi(k.vet[j].x, k.vet[j].y, 0.22); k.ang = sv; }
        const gl = ctx.createRadialGradient(k.x, k.y, 0, k.x, k.y, 17); gl.addColorStop(0, `rgba(${k.loai ? '255,140,90' : '160,250,240'},0.55)`); gl.addColorStop(1, `rgba(${k.loai ? '255,140,90' : '160,250,240'},0)`);
        ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(k.x, k.y, 17, 0, Math.PI * 2); ctx.fill();
        veVuKhi(k.x, k.y, 1);
      }
      for (const l of lua) { // hạt lửa bay lên / vệt gió cuốn
        const u = l.t / 0.5, al = 1 - u;
        if (l.loai === 0) {
          const g = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r * (1 - u * 0.5)); g.addColorStop(0, `rgba(255,235,150,${0.9 * al})`); g.addColorStop(0.5, `rgba(255,120,30,${0.7 * al})`); g.addColorStop(1, 'rgba(200,30,20,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(l.x, l.y, l.r * (1 - u * 0.5), 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.strokeStyle = `rgba(120,235,225,${0.85 * al})`; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.arc(l.x, l.y, l.r, l.a, l.a + 2.4); ctx.stroke();
        }
      }
      for (const s of pt) {
        // vệt mờ phía sau
        s.vet.forEach((p, i) => { ctx.fillStyle = `rgba(120,128,142,${(i / 6) * 0.35})`; ctx.beginPath(); ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2); ctx.fill(); });
        const al = s.kep > 0 ? Math.min(1, s.kep / 0.5) : 1;
        if (s.mui) { // mũi tên: thân gỗ, đầu thép nhọn, lông vũ đỏ
          ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.rot); ctx.globalAlpha = al; ctx.lineCap = 'round';
          ctx.strokeStyle = 'rgba(14,16,28,0.9)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(9, 0); ctx.stroke();
          ctx.strokeStyle = '#b07a3c'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(9, 0); ctx.stroke();
          ctx.fillStyle = '#d9dee6'; ctx.strokeStyle = '#1a1d26'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(7, -3); ctx.lineTo(8.5, 0); ctx.lineTo(7, 3); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#e0364f'; for (const sg of [-1, 1]) { ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(-15, sg * 3.2); ctx.lineTo(-7, sg * 0.4); ctx.closePath(); ctx.fill(); }
          ctx.restore(); continue;
        }
        ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.kep > 0 ? 0.6 : s.rot); ctx.globalAlpha = al;
        ctx.beginPath();
        for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2, r = k % 2 ? 2.2 : 6.2; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        ctx.closePath(); ctx.fillStyle = '#c9d1db'; ctx.strokeStyle = '#1a1d26'; ctx.lineWidth = 1.1; ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#1a1d26'; ctx.beginPath(); ctx.arc(0, 0, 1.2, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      for (const s of tia) { // tia lửa khi hai kiếm chạm nhau (loại lớn có thêm vòng sóng xung kích)
        const u = s.t / (s.lon ? 0.32 : 0.22); if (u > 1) continue;
        ctx.strokeStyle = `rgba(255,${210 - u * 80},80,${1 - u})`; ctx.lineWidth = s.lon ? 2.4 : 1.8; ctx.lineCap = 'round';
        const n = s.lon ? 11 : 7;
        for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2 + 0.3, r1 = 3 + u * 6, r2 = (s.lon ? 10 : 7) + u * (s.lon ? 24 : 13); ctx.beginPath(); ctx.moveTo(s.x + Math.cos(a) * r1, s.y + Math.sin(a) * r1); ctx.lineTo(s.x + Math.cos(a) * r2, s.y + Math.sin(a) * r2); ctx.stroke(); }
        if (s.lon) {
          ctx.strokeStyle = `rgba(255,255,255,${0.8 * (1 - u)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(s.x, s.y, 6 + u * 34, 0, Math.PI * 2); ctx.stroke();
          const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, 16); g.addColorStop(0, `rgba(255,250,200,${0.9 * (1 - u)})`); g.addColorStop(1, 'rgba(255,250,200,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.x, s.y, 16, 0, Math.PI * 2); ctx.fill();
        }
      }
      veNL();
      ctx.font = '800 12px "Be Vietnam Pro", system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
      for (const c of chu) {
        const u = c.t / 0.55; ctx.globalAlpha = 1 - u * u;
        ctx.strokeStyle = vienSang ? 'rgba(10,10,18,0.95)' : 'rgba(255,255,255,0.95)'; ctx.lineWidth = 3.2; ctx.strokeText(c.s, c.x, c.y - u * 14);
        ctx.fillStyle = c.mau; ctx.fillText(c.s, c.x, c.y - u * 14);
      }
      ctx.globalAlpha = 1;
    };



    // ── Như Lai Thần Chưởng: hào quang, bàn tay Phật, sóng xung kích, nứt đất, bụi, sao choáng ──
    const veTayPhat = (x: number, tip: number, s: number, al: number, t: number) => {
      ctx.save(); ctx.translate(x, tip); ctx.scale(s, s); ctx.globalAlpha = al; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const gb = ctx.createLinearGradient(0, -300, 0, -78); gb.addColorStop(0, 'rgba(255,230,140,0)'); gb.addColorStop(1, 'rgba(255,214,100,0.85)');
      ctx.fillStyle = gb; ctx.fillRect(-17, -300, 34, 224); // cánh tay / tia sáng từ trời
      const ga = ctx.createRadialGradient(0, -40, 4, 0, -40, 78); ga.addColorStop(0, 'rgba(255,236,150,0.6)'); ga.addColorStop(1, 'rgba(255,200,60,0)');
      ctx.fillStyle = ga; ctx.beginPath(); ctx.arc(0, -40, 78, 0, Math.PI * 2); ctx.fill();
      const gv = ctx.createLinearGradient(-28, 0, 28, 0); gv.addColorStop(0, '#fff0b0'); gv.addColorStop(0.5, '#ffc93c'); gv.addColorStop(1, '#c9890f');
      const ngon = (x0: number, y0: number, y1: number, w: number) => {
        ctx.strokeStyle = 'rgba(122,72,8,0.95)'; ctx.lineWidth = w + 3; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0, y1); ctx.stroke();
        ctx.strokeStyle = gv; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0, y1); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,250,210,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0 - w * 0.22, y0 + 2); ctx.lineTo(x0 - w * 0.22, y1 - 2); ctx.stroke();
      };
      const dai = [-18, -6.5, 6.5, 18], len = [31, 40, 42, 34];
      dai.forEach((fx, i) => ngon(fx, -42, -42 + len[i] - 5.5, 11));
      ctx.strokeStyle = 'rgba(122,72,8,0.95)'; ctx.lineWidth = 14; ctx.beginPath(); ctx.moveTo(-26, -62); ctx.lineTo(-40, -40); ctx.stroke(); // ngón cái
      ctx.strokeStyle = gv; ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(-26, -62); ctx.lineTo(-40, -40); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-26, -82); ctx.lineTo(26, -82); ctx.quadraticCurveTo(32, -82, 32, -74); ctx.lineTo(30, -46); ctx.quadraticCurveTo(29, -40, 22, -40); ctx.lineTo(-22, -40); ctx.quadraticCurveTo(-29, -40, -30, -46); ctx.lineTo(-32, -74); ctx.quadraticCurveTo(-32, -82, -26, -82); ctx.closePath();
      ctx.fillStyle = gv; ctx.fill(); ctx.strokeStyle = 'rgba(122,72,8,0.95)'; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.save(); ctx.translate(0, -61); ctx.rotate(t * 0.9); // hoa sen trên lòng bàn tay
      ctx.strokeStyle = 'rgba(150,90,10,0.9)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(255,248,205,0.9)';
      for (let i = 0; i < 8; i++) { ctx.save(); ctx.rotate((i / 8) * Math.PI * 2); ctx.beginPath(); ctx.ellipse(0, -7.5, 2.6, 5.2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore(); }
      ctx.beginPath(); ctx.arc(0, 0, 2.4, 0, Math.PI * 2); ctx.fillStyle = '#c9890f'; ctx.fill();
      ctx.restore();
      ctx.restore();
    };
    const veNL = () => {
      for (const k of kim) {
        const u = k.t / k.life;
        if (k.loai === 0) { const a = Math.sin(Math.PI * Math.min(1, u)); ctx.fillStyle = `rgba(255,222,100,${0.9 * a})`; ctx.beginPath(); ctx.arc(k.x, k.y, k.r * 1.8, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = `rgba(255,255,225,${a})`; ctx.beginPath(); ctx.arc(k.x, k.y, k.r * 0.8, 0, Math.PI * 2); ctx.fill(); }
        else if (k.loai === 1) { ctx.fillStyle = `rgba(112,76,40,${1 - u * 0.6})`; ctx.fillRect(k.x - k.r, k.y - k.r, k.r * 2, k.r * 1.6); }
        else if (k.loai === 5) { ctx.save(); ctx.translate(k.x, k.y); ctx.rotate(k.t * 12); ctx.fillStyle = k.h ? `rgba(255,170,200,${1 - u * 0.5})` : `rgba(120,200,90,${1 - u * 0.5})`; ctx.beginPath(); ctx.ellipse(0, 0, k.r * 1.6, k.r * 0.8, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
        else if (k.loai === 3) { ctx.fillStyle = `rgba(120,200,255,${0.9 * (1 - u)})`; ctx.beginPath(); ctx.ellipse(k.x, k.y, k.r * 0.7, k.r * 1.2, 0, 0, Math.PI * 2); ctx.fill(); }
        else if (k.loai === 4) { ctx.fillStyle = `rgba(235,240,248,${0.7 * (1 - u)})`; ctx.strokeStyle = `rgba(150,160,180,${0.5 * (1 - u)})`; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.arc(k.x, k.y, k.r + u * 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
        else { ctx.fillStyle = `rgba(206,180,132,${0.55 * (1 - u)})`; ctx.beginPath(); ctx.arc(k.x, k.y - u * 8, k.r + u * 10, 0, Math.PI * 2); ctx.fill(); }
      }
      for (const f of vo) { // sao choáng quay quanh đầu
        if (f.stun <= 0 || !f.ground) continue;
        for (let i = 0; i < 3; i++) {
          const a = performance.now() / 120 + i * 2.094, sx = f.x + Math.cos(a) * 10, sy = f.y - 47 + Math.sin(a) * 3;
          ctx.fillStyle = '#ffd23c'; ctx.strokeStyle = 'rgba(150,90,10,0.9)'; ctx.lineWidth = 0.8; ctx.beginPath();
          for (let j = 0; j < 8; j++) { const b = (j / 8) * Math.PI * 2, r = j % 2 ? 1.5 : 3.6; ctx.lineTo(sx + Math.cos(b) * r, sy + Math.sin(b) * r); }
          ctx.closePath(); ctx.fill(); ctx.stroke();
        }
      }
      for (const w of song) { // Long Côn Phá Thiên: sóng xung kích tròn, vết nứt, ánh sáng vàng
        const u = w.t, gy = w.y, k = clamp(u / LC_T, 0, 1), rx = LC_R * (1 - Math.pow(1 - k, 3)), al = u > 0.35 ? clamp(1 - (u - 0.35) / 0.35, 0, 1) : 1;
        if (u < 0.35) { const a = 1 - u / 0.35, g = ctx.createRadialGradient(w.x, gy - 8, 0, w.x, gy - 8, 150); g.addColorStop(0, `rgba(255,240,170,${0.8 * a})`); g.addColorStop(1, 'rgba(255,200,70,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(w.x, gy - 8, 150, 0, Math.PI * 2); ctx.fill(); }
        for (let j = 0; j < 2; j++) {
          const rj = Math.max(0, rx - j * 14); if (rj <= 0) continue;
          ctx.strokeStyle = `rgba(255,205,70,${al * (1 - j * 0.4)})`; ctx.lineWidth = 4 - j * 1.4; ctx.beginPath(); ctx.ellipse(w.x, gy + 1, rj, rj * 0.2 + 2, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = `rgba(255,255,235,${al * 0.9})`; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(w.x, gy + 1, rj * 0.97, rj * 0.19 + 1.5, 0, 0, Math.PI * 2); ctx.stroke();
        }
        const p = clamp(u / 0.25, 0, 1), fa = u > 1 ? clamp(1 - (u - 1) / 0.8, 0, 1) : 1;
        if (fa > 0) for (const pl of w.nut) {
          const n = Math.max(1, Math.ceil((pl.length - 1) * p));
          ctx.beginPath(); pl.slice(0, n + 1).forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
          ctx.strokeStyle = `rgba(60,30,5,${0.9 * fa})`; ctx.lineWidth = 2.6; ctx.stroke();
          ctx.strokeStyle = `rgba(255,205,70,${0.35 * fa})`; ctx.lineWidth = 4.4; ctx.stroke();
          ctx.strokeStyle = `rgba(255,236,150,${fa})`; ctx.lineWidth = 1; ctx.stroke();
        }
      }
      for (const w of tor) { // lốc xoáy hình trụ trắng xanh
        const al = clamp(Math.min(w.t / 0.15, (LOC_TAM - w.u) / 90), 0, 1), H = LOC_H * clamp(w.t / 0.2, 0.3, 1);
        ctx.save(); ctx.globalAlpha = al; ctx.lineCap = 'round';
        const gc = ctx.createLinearGradient(w.x, w.y, w.x, w.y - H); gc.addColorStop(0, 'rgba(170,235,250,0.4)'); gc.addColorStop(1, 'rgba(230,250,255,0.12)');
        ctx.fillStyle = gc; ctx.beginPath(); ctx.moveTo(w.x - 5, w.y); ctx.lineTo(w.x + 5, w.y); ctx.lineTo(w.x + 17, w.y - H); ctx.lineTo(w.x - 17, w.y - H); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(w.x, w.y + 1, 14, 2.4, 0, 0, Math.PI * 2); ctx.fill();
        for (let i = 0; i < 10; i++) {
          const f = i / 9, y = w.y - f * H, r = 5 + f * 12, cx = w.x + Math.sin(w.t * 16 + i * 0.9) * 3.5 * f, a0 = w.t * 11 + i * 1.3;
          ctx.strokeStyle = i % 2 ? 'rgba(240,252,255,0.95)' : 'rgba(100,215,240,0.9)'; ctx.lineWidth = 2.3 - f * 0.8;
          ctx.beginPath(); ctx.ellipse(cx, y, r, r * 0.28, 0, a0, a0 + 4.2); ctx.stroke();
        }
        ctx.restore();
      }
      if (!nl.on) return;
      const t = nl.t, c = nl.ch;
      if (t < 2.6) { // hào quang vàng quanh người thi triển
        const k = t < 0.3 ? t / 0.3 : t > 2.1 ? (2.6 - t) / 0.5 : 1, R = (t < 0.9 ? 30 : 44) + Math.sin(t * 14) * 3, cx = c.x, cy = c.y - 22;
        const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, R * 1.5); g.addColorStop(0, `rgba(255,244,170,${0.28 * k})`); g.addColorStop(0.55, `rgba(255,200,60,${0.2 * k})`); g.addColorStop(1, 'rgba(255,190,40,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R * 1.5, 0, Math.PI * 2); ctx.fill();
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(t * 2.2); ctx.strokeStyle = `rgba(255,225,110,${0.6 * k})`; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
        for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, r2 = R * (1.25 + 0.35 * (i % 2)); ctx.beginPath(); ctx.moveTo(Math.cos(a) * R * 0.75, Math.sin(a) * R * 0.75); ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2); ctx.stroke(); }
        ctx.restore();
        ctx.strokeStyle = `rgba(255,238,160,${0.75 * k})`; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(cx, cy, R * 0.95, 0, Math.PI * 2); ctx.stroke();
      }
      if (t > 0.9 && t < 2.8) { // bàn tay Phật: hiện dần trên trời → giáng xuống → mờ dần
        const hien = clamp((t - 0.9) / 0.5, 0, 1), roi = clamp((t - 1.4) / 0.32, 0, 1), mo_ = clamp(1 - (t - 2.2) / 0.55, 0, 1);
        const s = clamp((nenY - 4) / 82, 0.6, 1.3), tip = lerp(24 + Math.sin(t * 10) * 1.5, nenY + 3, roi * roi);
        veTayPhat(nl.x, tip, s, hien * mo_, t);
      }
      if (nl.hit) {
        const u = t - NL_HIT, gy = nenY;
        if (u < 0.4) { const a = 1 - u / 0.4, g = ctx.createRadialGradient(nl.x, gy - 8, 0, nl.x, gy - 8, 170); g.addColorStop(0, `rgba(255,248,200,${0.85 * a})`); g.addColorStop(1, 'rgba(255,215,90,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(nl.x, gy - 8, 170, 0, Math.PI * 2); ctx.fill(); }
        if (u < 0.7) { const a = 1 - u / 0.7, w = 48 + u * 50, gp = ctx.createLinearGradient(nl.x - w, 0, nl.x + w, 0); gp.addColorStop(0, 'rgba(255,220,100,0)'); gp.addColorStop(0.5, `rgba(255,244,180,${0.6 * a})`); gp.addColorStop(1, 'rgba(255,220,100,0)'); ctx.fillStyle = gp; ctx.fillRect(nl.x - w, 0, w * 2, gy + 4); }
        for (let j = 0; j < 3; j++) { // sóng xung kích lan trên mặt sàn
          const uj = (u - j * 0.1) / 0.6; if (uj <= 0 || uj >= 1) continue;
          const rx = uj * NL_R * 1.2, al = 1 - uj;
          ctx.strokeStyle = `rgba(255,222,110,${al})`; ctx.lineWidth = 4 * (1 - uj * 0.6) + 0.6; ctx.beginPath(); ctx.ellipse(nl.x, gy + 1, rx, rx * 0.2 + 2, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = `rgba(255,255,235,${al * 0.9})`; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.ellipse(nl.x, gy + 1, rx * 0.97, rx * 0.19 + 1.5, 0, 0, Math.PI * 2); ctx.stroke();
        }
        const p = clamp(u / 0.25, 0, 1), fa = u > 1 ? clamp(1 - (u - 1) / 0.9, 0, 1) : 1; // vết nứt lan ra rồi tắt dần
        if (fa > 0) for (const pl of nl.nut) {
          const n = Math.max(1, Math.ceil((pl.length - 1) * p));
          ctx.beginPath(); pl.slice(0, n + 1).forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
          ctx.strokeStyle = `rgba(60,30,5,${0.9 * fa})`; ctx.lineWidth = 2.6; ctx.stroke();
          ctx.strokeStyle = `rgba(255,205,70,${0.35 * fa})`; ctx.lineWidth = 4.4; ctx.stroke();
          ctx.strokeStyle = `rgba(255,236,150,${fa})`; ctx.lineWidth = 1; ctx.stroke();
        }
      }
    };

    // ── bối cảnh võ đường: sàn gỗ, tán cây, trúc, đèn lồng, cờ hiệu — chỉ vẽ ở những chỗ trống trên thanh, cache vào canvas phụ ──
    let canhCache: HTMLCanvasElement | null = null, canhKey = '', khoang: { l: number; r: number }[] = [];
    const hatGiong = (a: number) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const dungCanh = (toi: boolean) => {
      const W = window.innerWidth, dpr = canvas.width / W;
      const oc = canhCache ?? (canhCache = document.createElement('canvas'));
      oc.width = canvas.width; oc.height = canvas.height;
      const o = oc.getContext('2d'); if (!o) return;
      o.setTransform(dpr, 0, 0, dpr, 0, 0); o.clearRect(0, 0, W, oc.height);
      const ds = [...bay].sort((p, q) => p.l - q.l), gaps: { l: number; r: number }[] = [];
      let cur = barL + 8;
      for (const p of ds) { if (p.l - cur >= 34) gaps.push({ l: cur + 2, r: p.l - 2 }); cur = Math.max(cur, p.r); }
      if (barR - 8 - cur >= 34) gaps.push({ l: cur + 2, r: barR - 10 });
      khoang = gaps;
      const sanY = nenY - 1, day = barB - 3;
      const tron = (x: number, y: number, r: number, c0: string, c1: string) => {
        const g = o.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r); g.addColorStop(0, c0); g.addColorStop(1, c1);
        o.fillStyle = g; o.beginPath(); o.arc(x, y, r, 0, Math.PI * 2); o.fill();
      };
      const cay = (x: number, rnd: () => number, hoa: boolean, cao: number) => {
        // thân cây cong
        o.strokeStyle = '#6b4423'; o.lineCap = 'round'; o.lineWidth = 4.2; o.beginPath(); o.moveTo(x, sanY + 1); o.quadraticCurveTo(x + (rnd() - 0.5) * 8, sanY - cao * 0.3, x + (rnd() - 0.5) * 6, sanY - cao * 0.55); o.stroke();
        o.strokeStyle = '#8a5a2b'; o.lineWidth = 1.4; o.beginPath(); o.moveTo(x - 1, sanY); o.lineTo(x - 0.5, sanY - cao * 0.5); o.stroke();
        const cy = sanY - cao * 0.72, n = 7;
        for (let i = 0; i < n; i++) { // tán lá: các cụm tròn chồng nhau, cụm trên-trái sáng hơn
          const a = (i / n) * Math.PI * 2 + rnd() * 0.5, d = i === 0 ? 0 : 9 + rnd() * 8, r = 9 + rnd() * 5;
          const px = x + Math.cos(a) * d * 1.25, py = cy + Math.sin(a) * d * 0.55;
          if (hoa) tron(px, py, r, '#ffd3e3', '#e8739f'); else tron(px, py, r, '#8fd16a', '#2f7d3c');
        }
        for (let i = 0; i < 9; i++) { // điểm sáng / hoa nhỏ
          o.fillStyle = hoa ? 'rgba(255,255,255,0.85)' : 'rgba(210,255,170,0.55)';
          o.beginPath(); o.arc(x + (rnd() - 0.5) * 36, cy + (rnd() - 0.6) * 14, 1 + rnd() * 1.3, 0, Math.PI * 2); o.fill();
        }
      };
      const truc = (x: number, rnd: () => number) => {
        const top = barT + 4 + rnd() * 14; o.lineCap = 'butt';
        for (let y = sanY; y > top; y -= 13) {
          const y2 = Math.max(top, y - 13), g = o.createLinearGradient(x - 2, 0, x + 2, 0); g.addColorStop(0, '#9be28a'); g.addColorStop(1, '#2f8a43');
          o.strokeStyle = g; o.lineWidth = 3.6; o.beginPath(); o.moveTo(x, y); o.lineTo(x, y2 + 1); o.stroke();
          o.fillStyle = '#1f6a31'; o.fillRect(x - 2.4, y2 - 0.5, 4.8, 1.3);
        }
        o.fillStyle = '#3d9a4f'; // lá trúc
        for (let k = 0; k < 4; k++) { const ly = top + 6 + k * 10 + rnd() * 4, d = k % 2 ? 1 : -1; o.beginPath(); o.ellipse(x + d * 7, ly, 7, 1.8, d * -0.35, 0, Math.PI * 2); o.fill(); }
      };
      const denLong = (x: number) => {
        o.strokeStyle = '#4a3320'; o.lineWidth = 1.2; o.beginPath(); o.moveTo(x, barT + 2); o.lineTo(x, barT + 14); o.stroke();
        const g = o.createRadialGradient(x, barT + 24, 2, x, barT + 24, 22); g.addColorStop(0, 'rgba(255,190,90,0.5)'); g.addColorStop(1, 'rgba(255,190,90,0)');
        o.fillStyle = g; o.beginPath(); o.arc(x, barT + 24, 22, 0, Math.PI * 2); o.fill();
        tron(x, barT + 24, 9, '#ff7a5c', '#b3141f'); o.save(); o.translate(x, barT + 24); o.scale(0.82, 1.1); o.restore();
        o.fillStyle = '#e0b43c'; o.fillRect(x - 4, barT + 14, 8, 2.2); o.fillRect(x - 4, barT + 31.5, 8, 2.2);
        o.strokeStyle = 'rgba(120,10,15,0.55)'; o.lineWidth = 0.8; for (const d of [-4, 0, 4]) { o.beginPath(); o.ellipse(x, barT + 24, Math.abs(d) + 0.5, 9, 0, 0, Math.PI * 2); o.stroke(); }
      };
      const co = (x: number) => {
        o.fillStyle = '#5a3a1d'; o.fillRect(x - 14, barT + 5, 28, 2.4);
        const g = o.createLinearGradient(x - 8, 0, x + 8, 0); g.addColorStop(0, '#e23a4d'); g.addColorStop(1, '#a3162a');
        o.fillStyle = g; o.beginPath(); o.moveTo(x - 8, barT + 7); o.lineTo(x + 8, barT + 7); o.lineTo(x + 8, barT + 40); o.lineTo(x, barT + 35); o.lineTo(x - 8, barT + 40); o.closePath(); o.fill();
        o.fillStyle = 'rgba(255,255,255,0.92)'; o.beginPath(); o.arc(x, barT + 19, 4.6, 0, Math.PI * 2); o.fill(); // biểu tượng âm dương
        o.fillStyle = '#1b1d2a'; o.beginPath(); o.arc(x, barT + 19, 4.6, -Math.PI / 2, Math.PI / 2); o.arc(x, barT + 21.3, 2.3, Math.PI / 2, -Math.PI / 2, true); o.arc(x, barT + 16.7, 2.3, Math.PI / 2, -Math.PI / 2); o.fill();
      };
      gaps.forEach((gp, gi) => {
        const rnd = hatGiong(gi * 977 + Math.round(gp.l)), w = gp.r - gp.l, cx = (gp.l + gp.r) / 2;
        o.save(); o.beginPath(); o.rect(gp.l, barT + 1, w, barB - barT - 2); o.clip();
        // sàn gỗ võ đường
        const gf = o.createLinearGradient(0, sanY, 0, day); gf.addColorStop(0, '#c58b52'); gf.addColorStop(1, '#8a5a2b');
        o.fillStyle = gf; o.fillRect(gp.l, sanY, w, day - sanY + 2);
        o.fillStyle = 'rgba(255,230,190,0.5)'; o.fillRect(gp.l, sanY, w, 1);
        o.strokeStyle = 'rgba(70,40,15,0.45)'; o.lineWidth = 0.8;
        for (let x = gp.l + 9 + (gi % 3) * 4; x < gp.r; x += 19) { o.beginPath(); o.moveTo(x, sanY + 1); o.lineTo(x, day + 2); o.stroke(); }
        // tán cây / trúc / đèn / cờ tuỳ độ rộng chỗ trống
        if (w >= 130) { cay(gp.l + w * 0.3, rnd, gi % 2 === 1, 38); co(gp.l + w * 0.62); truc(gp.r - 14, rnd); }
        else if (w >= 85) { cay(cx - 8, rnd, gi % 2 === 0, 36); denLong(gp.r - 16); }
        else if (w >= 55) { truc(gp.l + 12, rnd); truc(gp.l + 25, rnd); if (w >= 70) denLong(gp.r - 14); }
        else { truc(cx, rnd); }
        o.restore();
      });
      if (toi) { o.globalCompositeOperation = 'source-atop'; o.fillStyle = 'rgba(8,12,30,0.42)'; o.fillRect(0, 0, W, oc.height); o.globalCompositeOperation = 'source-over'; }
    };
    // mây trôi bồng bềnh phía sau cây, chỉ hiện ở chỗ trống
    interface May { x: number; y: number; k: number; v: number; ph: number }
    const may: May[] = [];
    let tMay = 0;
    const veMay = (dt: number) => {
      if (!khoang.length) return;
      tMay += dt;
      const span = barR - barL + 160;
      if (!may.length) for (let i = 0; i < 5; i++) may.push({ x: barL + (i / 5) * span, y: barT + 7 + (i % 3) * 7, k: rd(0.7, 1.15), v: rd(7, 15), ph: rd(0, 6.28) });
      ctx.save(); ctx.beginPath(); for (const g of khoang) ctx.rect(g.l, barT + 2, g.r - g.l, nenY - barT - 3); ctx.clip();
      for (const m of may) {
        m.x += m.v * dt; if (m.x > barR + 80) m.x = barL - 80;
        const y = m.y + Math.sin(tMay * 0.9 + m.ph) * 2.2, a = vienSang ? 0.4 : 0.95;
        ctx.save(); ctx.translate(m.x, y); ctx.scale(m.k, m.k);
        const puffs: [number, number, number][] = [[-16, 3, 8], [-6, -2, 11], [6, -4, 12], [17, 0, 9], [26, 4, 6.5]];
        for (const [px, py, r] of puffs) {
          const g = ctx.createRadialGradient(px - r * 0.3, py - r * 0.4, r * 0.1, px, py, r);
          g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, `rgba(${vienSang ? '150,165,200' : '196,214,238'},${a})`);
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = `rgba(${vienSang ? '150,165,200' : '200,218,240'},${a * 0.9})`; ctx.beginPath(); ctx.ellipse(5, 8, 30, 3.2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    };
    // lá rơi nhẹ trong các chỗ trống
    interface La { x: number; y: number; ph: number; v: number; r: number; hong: boolean }
    const la: La[] = [];
    const capNhatLa = (dt: number) => {
      if (la.length < 7 && Math.random() < dt * 1.6) { const g = bay.length ? chon([{ l: tL, r: tR }]) : { l: tL, r: tR }; la.push({ x: rd(g.l, g.r), y: barT + 4, ph: rd(0, 6.28), v: rd(14, 26), r: rd(1.6, 2.6), hong: Math.random() < 0.4 }); }
      for (let i = la.length - 1; i >= 0; i--) {
        const l = la[i]; l.y += l.v * dt; l.ph += dt * 3; l.x += Math.sin(l.ph) * 14 * dt;
        const trongBay = bay.some((p) => l.x > p.l - 1 && l.x < p.r + 1);
        if (l.y > nenY - 2 || trongBay) la.splice(i, 1);
      }
    };
    const veLa = () => {
      for (const l of la) {
        ctx.save(); ctx.translate(l.x, l.y); ctx.rotate(Math.sin(l.ph) * 0.9); ctx.fillStyle = l.hong ? 'rgba(255,170,200,0.9)' : 'rgba(120,200,90,0.9)';
        ctx.beginPath(); ctx.ellipse(0, 0, l.r * 1.7, l.r, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
    };

    // ── mở màn: chắp tay chào → người đỏ múa côn → người lam múa kiếm → bay vào nhau ──
    const dieuKhienMo = (dt: number) => {
      if (mo.p >= 4) return;
      mo.t += dt;
      const huongA = Math.sign(B.x - A.x) || 1;
      if (!mo.init) { mo.init = true; for (const v of vo) { bat(v, 'trinh'); v.kieu = 0; v.vx = 0; } A.face = huongA as 1 | -1; B.face = -huongA as 1 | -1; }
      const trinhDien = (v: Vo, k: number) => { v.kieu = k; bat(v, 'trinh'); mo.t = 0; };
      if (mo.p === 0 && A.st !== 'trinh' && B.st !== 'trinh') { mo.p = 1; trinhDien(A, 1); }
      else if (mo.p === 1 && A.st !== 'trinh') { mo.p = 2; trinhDien(B, 2); }
      else if (mo.p === 2 && B.st !== 'trinh') {
        mo.p = 3; mo.t = 0;
        const d = Math.abs(B.x - A.x);
        for (const v of vo) {
          const dir = Math.sign((v === A ? B : A).x - v.x) || 1, vx = clamp(d / 2 / 0.34, 200, 520);
          bat(v, 'airslash'); v.face = dir as 1 | -1; v.vx = dir * vx; v.vy = -Math.min(470, Math.sqrt(2 * G * Math.max(30, v.y - 22))); v.ground = false; noi(v, 'Xuất chiêu!');
        }
      } else if (mo.p === 3) {
        if (mo.t > 0.05 && A.st === 'airslash' && B.st === 'airslash' && Math.abs(A.x - B.x) < 48) { // hai bên va nhau giữa không trung
          const mx = (A.x + B.x) / 2, my = Math.min(A.y, B.y) - 20;
          toe(mx, my, true); toe(mx, my + 4, true); noi(A, 'Keng!!');
          for (const v of vo) { v.st = 'air'; v.t = 0; v.vx = -v.face * 170; v.vy = -210; v.flash = 0.2; v.cdSlash = 0.2; }
          mo.p = 4; duelT = rd(8, 12); duelCd = rd(4, 7);
        } else if (mo.t > 1.2) { mo.p = 4; duelT = rd(8, 12); duelCd = rd(4, 7); }
      }
      if (mo.p === 1 || mo.p === 2) { const w = mo.p === 1 ? B : A; if (w.st !== 'trinh') { w.vx = 0; } }
    };

    // ── vòng lặp ──
    let trUoc = performance.now();
    const khung = (now: number) => {
      this.raf = requestAnimationFrame(khung);
      const dt = Math.min(0.033, (now - trUoc) / 1000); trUoc = now;
      const bat_ = samuraiHien() && window.innerWidth >= 760 && !matchMedia('(prefers-reduced-motion: reduce)').matches && !document.hidden;
      if (!bat_) { canvas.style.display = 'none'; khoiTao = false; return; }
      canvas.style.display = 'block';
      tuoiBay -= dt;
      if (tuoiBay <= 0 || !khoiTao) {
        if (!doBay()) return;
        tuoiBay = 0.4;
        vienSang = document.documentElement.dataset['theme'] === 'dark';
        const key = `${canvas.width}|${nenY}|${barT}|${vienSang}|` + bay.map((p) => `${Math.round(p.l)},${Math.round(p.r)}`).join(';');
        if (key !== canhKey) { canhKey = key; dungCanh(vienSang); }
        if (!khoiTao) { datDau(); khoiTao = true; }
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      duelT -= dt; duelCd -= dt;
      dieuKhienMo(dt); cdPhi -= dt; cdPhiCon -= dt; cdNL -= dt; cdVA -= dt;
      if (mo.p >= 4) { cdChuyen -= dt; if (chuyenT > 0) chuyenT -= dt; else if (cdChuyen <= 0) { chuyenT = 5; cdChuyen = rd(35, 60); } }
      capNhat(A, B, dt); capNhat(B, A, dt); capNhatPhuTro(dt);
      // nếu hai bên đứng quá xa/kẹt lâu thì đổi vai để khỏi chạy mãi
      ctx.save();
      if (rung > 0) { rung = Math.max(0, rung - dt * 3.2); ctx.translate((Math.random() - 0.5) * rung * 5, (Math.random() - 0.5) * rung * 3.5); } // rung chấn động khi bàn tay giáng xuống
      veMay(dt);
      if (canhCache) ctx.drawImage(canhCache, 0, 0, canvas.width / (canvas.width / window.innerWidth), canvas.height / (canvas.width / window.innerWidth));
      capNhatLa(dt); veLa();
      for (const g of bong) { ctx.save(); ctx.globalAlpha = 0.24 * (1 - g.t / 0.3); veVo(g.v); ctx.restore(); }
      veVo(B); veVo(A); veHieuUng();
      ctx.restore();
    };
    this.raf = requestAnimationFrame(khung);
  }
}
