import { ChangeDetectionStrategy, Component, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Icon } from './shared/icon';
import { Auth } from './core/auth';
import { CONG_TY } from './core/cong-ty';
import { KiemTra } from './shared/kiem-tra';
import { RongLoading } from './shared/rong-loading';
import { HoaRoiLoading } from './shared/hoa-roi-loading';
import { THEMES, Theme, datTheme, themeHienTai } from './core/theme';

/** NT-01: đăng nhập email + mật khẩu (nút hiện/ẩn). Thông báo lỗi chung, không lộ email có tồn tại. */
@Component({
  selector: 'app-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon, KiemTra, RongLoading, HoaRoiLoading],
  styles: `
    .btn-login { display: inline-flex; align-items: center; justify-content: center; gap: 10px; }
    .btn-login:disabled { opacity: 1; cursor: progress; filter: saturate(0.85); }
    /* Vòng xoay gradient: conic-gradient + mask khoét giữa, đầu vòng mờ dần. */
    .spin {
      width: 18px; height: 18px; flex: none; border-radius: 50%;
      background: conic-gradient(from 0deg, rgb(255 255 255 / 0) 0%, currentColor 100%);
      -webkit-mask: radial-gradient(farthest-side, transparent calc(100% - 2.5px), #000 calc(100% - 2px));
      mask: radial-gradient(farthest-side, transparent calc(100% - 2.5px), #000 calc(100% - 2px));
      animation: lg-xoay 0.75s cubic-bezier(0.5, 0.15, 0.5, 0.85) infinite;
    }
    @keyframes lg-xoay { to { transform: rotate(360deg); } }
    @media (prefers-reduced-motion: reduce) { .spin { animation-duration: 2s; } }

    /* Lớp phủ loading: khối lập phương 3D xoay + lõi phát sáng. */
    .lg-overlay {
      --cb: 1 182 0; --cb2: 120 255 120; --cbg: 8 24 12; --cbg2: 4 10 6; --ctx: #e8fbe8;
      position: fixed; inset: 0; z-index: 1000;
      display: grid; place-content: center; justify-items: center; gap: 44px;
      background: radial-gradient(circle at 50% 40%, rgb(var(--cbg) / 0.78), rgb(var(--cbg2) / 0.92));
      backdrop-filter: blur(8px);
      animation: lg-hien 0.25s ease-out both;
    }
    .lg-overlay.toi { --cbg: 10 10 14; --cbg2: 3 3 6; --ctx: #ece8dc; overflow: hidden; }
    .lg-overlay.hong { --cbg: 255 240 246; --cbg2: 252 222 235; --ctx: #b0135a; overflow: hidden; }
    .lg-overlay.hong .lg-text { position: relative; z-index: 1; font-size: 18px; text-shadow: 0 0 14px #fff, 0 0 4px #fff; }
    .lg-overlay.toi .lg-text { position: absolute; left: 0; right: 0; bottom: 9%; justify-content: center; z-index: 1; text-shadow: 0 2px 10px #000; }
    @keyframes lg-hien { from { opacity: 0; } }
    .cube-scene { --s: 72px; width: var(--s); height: var(--s); perspective: 600px; position: relative; }
    .cube-scene::after { /* bóng đổ dưới sàn */
      content: ''; position: absolute; left: 50%; top: calc(var(--s) + 52px);
      width: var(--s); height: 14px; translate: -50% 0; border-radius: 50%;
      background: radial-gradient(closest-side, rgb(var(--cb) / 0.55), transparent);
      animation: lg-bong 2.4s ease-in-out infinite;
    }
    .cube, .cube-in { position: absolute; inset: 0; transform-style: preserve-3d; }
    .cube { animation: lg-cube 2.4s cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite; }
    .cube-in { scale: 0.45; animation: lg-cube 2.4s cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite reverse; }
    .cube i, .cube-in i {
      position: absolute; inset: 0; display: block;
      border: 1.5px solid rgb(var(--cb2) / 0.9);
      background: linear-gradient(135deg, rgb(var(--cb) / 0.28), rgb(var(--cb2) / 0.06));
      box-shadow: 0 0 18px rgb(var(--cb) / 0.55), inset 0 0 16px rgb(var(--cb) / 0.4);
      animation: lg-sang 2.4s ease-in-out infinite;
    }
    .cube-in i { background: linear-gradient(135deg, rgb(255 255 255 / 0.9), rgb(var(--cb2) / 0.6)); border-color: #fff; }
    .cube i:nth-child(1), .cube-in i:nth-child(1) { transform: translateZ(calc(var(--s) / 2)); }
    .cube i:nth-child(2), .cube-in i:nth-child(2) { transform: rotateY(180deg) translateZ(calc(var(--s) / 2)); }
    .cube i:nth-child(3), .cube-in i:nth-child(3) { transform: rotateY(90deg) translateZ(calc(var(--s) / 2)); }
    .cube i:nth-child(4), .cube-in i:nth-child(4) { transform: rotateY(-90deg) translateZ(calc(var(--s) / 2)); }
    .cube i:nth-child(5), .cube-in i:nth-child(5) { transform: rotateX(90deg) translateZ(calc(var(--s) / 2)); }
    .cube i:nth-child(6), .cube-in i:nth-child(6) { transform: rotateX(-90deg) translateZ(calc(var(--s) / 2)); }
    @keyframes lg-cube {
      0% { transform: rotateX(-25deg) rotateY(0deg) translateY(0); }
      50% { transform: rotateX(155deg) rotateY(180deg) translateY(-16px); }
      100% { transform: rotateX(335deg) rotateY(360deg) translateY(0); }
    }
    @keyframes lg-sang { 50% { box-shadow: 0 0 30px rgb(var(--cb) / 0.9), inset 0 0 22px rgb(var(--cb) / 0.6); } }
    @keyframes lg-bong { 50% { transform: scaleX(0.6); opacity: 0.5; } }
    .lg-text { color: var(--ctx); font-weight: 600; letter-spacing: 0.04em; display: flex; align-items: baseline; gap: 2px; }
    .lg-text .d { animation: lg-cham 1.2s infinite both; }
    .lg-text .d:nth-of-type(2) { animation-delay: 0.2s; }
    .lg-text .d:nth-of-type(3) { animation-delay: 0.4s; }
    @keyframes lg-cham { 0%, 80%, 100% { opacity: 0.15; } 40% { opacity: 1; } }
    @media (prefers-reduced-motion: reduce) {
      .cube, .cube-in { animation-duration: 8s; }
      .cube-scene::after, .cube i, .cube-in i { animation: none; }
    }
  `,
  template: `
    <div class="login-wrap">
      <form class="card login-card" appKiemTra #ktLg="kiemTra" (submit)="$event.preventDefault(); go()">
        <div class="brand-big">
          <span class="brand-logo wide"><img src="brand/logo-oxymecie.png" alt="Logo Oxy Mecie" width="399" height="160" /></span>
          <span class="sub">Phần mềm quản lý nội bộ</span>
        </div>
        <div class="login-head">
          <h1>Đăng nhập</h1>
          <p class="muted">Dùng email và mật khẩu được cấp để vào hệ thống.</p>
        </div>
        <div class="field">
          <label for="lg-email">Email <span class="req">*</span></label>
          <input id="lg-email" type="text" autocomplete="username" required [value]="email()" (input)="email.set($any($event.target).value)" />
        </div>
        <div class="field">
          <label for="lg-pw">Mật khẩu <span class="req">*</span></label>
          <div class="pw">
            <input id="lg-pw" [type]="show() ? 'text' : 'password'" autocomplete="current-password" required [value]="pw()" (input)="pw.set($any($event.target).value)" />
            <button type="button" class="icon-btn" [attr.aria-label]="show() ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'" (click)="show.set(!show())"><app-icon [name]="show() ? 'lock' : 'eye'" /></button>
          </div>
        </div>
        <div class="field">
          <label for="lg-theme">Giao diện</label>
          <select id="lg-theme" [value]="theme()" (change)="chonTheme($any($event.target).value)">
            @for (t of themes; track t.k) { <option [value]="t.k" [selected]="t.k === theme()">{{ t.nhan }}</option> }
          </select>
        </div>
        @if (err()) { <div class="note bad" role="alert">{{ err() }}</div> }
        <button class="btn btn-login" type="submit" [disabled]="busy()" [attr.aria-busy]="busy()">
          @if (busy()) { <span class="spin" aria-hidden="true"></span> }
          <span>{{ busy() ? 'Đang đăng nhập…' : 'Đăng nhập' }}</span>
        </button>
      </form>
      @if (busy()) {
        <div class="lg-overlay" [class.toi]="theme() === 'dark'" [class.hong]="theme() === 'pink'" role="status" aria-live="polite" aria-label="Đang đăng nhập">
          @if (theme() === 'dark') {
            <app-rong-loading />
          } @else if (theme() === 'pink') {
            <app-hoa-roi-loading />
          } @else {
            <div class="cube-scene" aria-hidden="true">
              <div class="cube"><i></i><i></i><i></i><i></i><i></i><i></i></div>
              <div class="cube-in"><i></i><i></i><i></i><i></i><i></i><i></i></div>
            </div>
          }
          <div class="lg-text">Đang đăng nhập<span class="d">.</span><span class="d">.</span><span class="d">.</span></div>
        </div>
      }
      <footer class="login-ct">
        <b>{{ congTy.ten }}</b>
        <span>MST: {{ congTy.mst }}</span>
        <span>{{ congTy.diaChi }}</span>
        <span>Hotline: <a [href]="'tel:' + congTy.hotline">{{ congTy.hotline }}</a> · Email: <a [href]="'mailto:' + congTy.email">{{ congTy.email }}</a></span>
      </footer>
    </div>
  `,
})
export class Login {
  private readonly ktLg = viewChild('ktLg', { read: KiemTra });
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly email = signal('');
  protected readonly pw = signal('');
  protected readonly show = signal(false);
  protected readonly themes = THEMES;
  protected readonly theme = signal<Theme>(themeHienTai());
  protected chonTheme(t: Theme): void {
    datTheme(t);
    this.theme.set(t);
  }
  protected readonly err = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly congTy = CONG_TY;

  protected async go(): Promise<void> {
    if (this.ktLg()?.hopLe() === false) return;
    this.busy.set(true);
    const err = await this.auth.login(this.email(), this.pw());
    this.err.set(err);
    if (err) this.busy.set(false);
    else {
      const next = this.route.snapshot.queryParamMap.get('next');
      await this.router.navigateByUrl(next && next.startsWith('/') ? next : '/');
    }
  }
}
