import { ChangeDetectionStrategy, Component, computed, inject, input, model, signal, viewChild } from '@angular/core';
import { Store } from '../core/store';
import { TT } from '../core/trang-thai';
import { DongHangBan, DotTTBan, HopDongBan, LCP_HOA_HONG, PhieuThuChi } from '../core/models';
import { Buoc, NGAY_DOI_CONG_THUC_THUE, TYLE_THUE_CU, apDungTuDongHdb, phieuHoaHong, congNgay, dotBanDaThu, dotQuaHan, hdbCalc, kiemTraDongBan, loiDotTT, loConHang, tongDongBan, tongDongBanTH } from '../core/calc';
import { inDeNghiThanhToan, xemThuToTrinhHdb } from '../shared/export';
import { money, pct, sum, todayIso, uid, viDate } from '../core/util';
import { BuocTable, Kpi, MoneyInput, Pick, TrangThai } from '../shared/ui-kit';
import { maHangOpts, moTaMa } from '../kho/kho-util';
import { Icon } from '../shared/icon';
import { PhieuForm } from '../ke-toan/phieu-form';
import { Confirm } from '../shared/confirm';
import { guiXoa } from '../shared/ho-so';
import { RouterLink } from '@angular/router';

interface ThuNhap {
  ngayThu: string;
  soTienThu: number;
  nguonTienNhan: string;
}

/** HDB-07…HDB-10 — Tab 3 Giá trị & Thanh toán. */
@Component({
  selector: 'app-hdb-tab3',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MoneyInput, BuocTable, Kpi, TrangThai, Icon, RouterLink, Pick, PhieuForm],
  template: `
    <div class="kpis">
      <app-kpi label="Giá trị sau VAT" [value]="money(c().sauVAT)" />
      <app-kpi label="Đã thu (phiếu đã duyệt)" [value]="money(c().daThu)" [sub]="pct(c().pctThu) + (c().daThuCho ? ' · chờ duyệt ' + money(c().daThuCho) : '')" tone="ok" />
      <app-kpi label="Công nợ phải thu" [value]="money(c().conPhaiThu)" [sub]="c().phat ? 'Giá trị quyết toán − Σ thực thu đã duyệt' : 'Sau VAT − Σ thực thu đã duyệt'" [tone]="c().quaHan ? 'bad' : c().conPhaiThu > 0 ? 'warn' : 'ok'" />
    </div>

    <section class="card blk xanh">
      <div class="section-title">
        <h2>Sản phẩm & giá (chọn từ kho)</h2>
        <div class="btn-row">
          @if (thieuMua().length && saved() && edit()) {
            <button type="button" class="btn sm danger" (click)="deNghi()"><app-icon name="truck" [size]="15" /> Gửi đề nghị cấp vật tư ({{ thieuMua().length }} dòng thiếu)</button>
          }
          <button type="button" class="btn sm quiet" (click)="inToTrinh()"><app-icon name="print" [size]="15" /> Xuất tờ trình (Word)</button>
          @if (edit()) { <button type="button" class="btn sm quiet" (click)="themSP()"><app-icon name="plus" [size]="15" /> Thêm sản phẩm</button> }
        </div>
      </div>
      <div class="tbl-wrap">
        <table class="tbl compact">
          <thead>
            <tr>
              <th style="min-width:280px">Mã hàng</th><th style="min-width:220px">Tên hàng trên HĐ (nồng độ)</th><th class="num w-sm">SL</th>
              <th class="num">Đơn giá HĐ trước VAT</th><th class="num">Thành tiền</th>
              <th class="num" title="Giá vốn dự kiến — dùng cho Bảng tính giá / Tờ trình">Đơn giá thực hiện</th><th class="num">Thành tiền TH</th>
              <th>Kho</th><th></th>
            </tr>
          </thead>
          <tbody>
            @for (k of kho(); track k.d.id; let i = $index) {
              <tr>
                <td>
                  <app-pick [options]="maOpts()" [value]="k.d.loaiHang" [disabled]="!edit()" (valueChange)="chonMa(i, $event)" />
                </td>
                <td><textarea class="keo-gian" rows="1" [value]="k.d.tenHang" [disabled]="!edit()" autocomplete="off" placeholder="Nhập tay, VD Bình khí chuẩn NO 500ppm" (keydown.enter)="$event.preventDefault()" (input)="setSP(i, { tenHang: $any($event.target).value })" aria-label="Tên hàng trên HĐ"></textarea></td>
                <td><input class="num" type="number" min="0" [value]="k.d.soLuong" [disabled]="!edit()" (input)="setSP(i, { soLuong: +$any($event.target).value || 0 })" aria-label="Số lượng" /></td>
                <td><app-money [value]="k.d.donGia" [disabled]="!edit()" (valueChange)="setSP(i, { donGia: $event })" /></td>
                <td class="num">{{ money(k.d.soLuong * k.d.donGia) }}</td>
                <td><app-money [value]="k.d.donGiaTH" [disabled]="!edit()" (valueChange)="setSP(i, { donGiaTH: $event })" /></td>
                <td class="num">{{ money(k.d.soLuong * k.d.donGiaTH) }}</td>
                <td>
                  @if (!k.d.loaiHang) { <span class="muted">—</span> }
                  @else if (k.trangThai === 'Đủ hàng') { <span class="tag ok" [title]="'Tồn kho mã ' + k.tonThuc + ' · đúng nồng độ / tên trên HĐ và dành cho HĐ này: ' + k.ton">✓ Có trong kho ({{ k.ton }})</span> }
                  @else if (k.trangThai === 'Đã đề nghị mua') { <span class="tag warn">Đã đề nghị mua {{ k.daDeNghi }}</span> }
                  @else { <span class="tag bad" [title]="k.khongKhopNongDo ? 'Mã ' + k.d.loaiHang + ' còn ' + k.tonMa + ' nhưng không có lô đúng nồng độ / tên hàng trên HĐ' : 'Tồn ' + k.ton + ', cần ' + k.con">✗ Cần mua {{ k.thieu - k.daDeNghi }}</span> }
                  @if (k.khongKhopNongDo) { <span class="sub" title="Có hàng cùng mã nhưng khác nồng độ so với tên hàng trên HĐ">Mã còn {{ k.tonMa }} nhưng khác nồng độ</span> }
                  @if (k.daGiuKhac) { <span class="sub" title="HĐ hiệu lực trước được giữ hàng trước">HĐ khác giữ {{ k.daGiuKhac }}/{{ k.tonThuc }}</span> }
                  @if (k.daGiao) { <span class="sub">Đã giao {{ k.daGiao }}</span> }
                </td>
                <td>@if (edit() && !k.daGiao) { <button type="button" class="icon-btn sm" aria-label="Xoá dòng" (click)="xoaSP(i)"><app-icon name="trash" [size]="16" /></button> }</td>
              </tr>
            } @empty {
              <tr><td colspan="9" class="muted">Chưa có sản phẩm — bấm "Thêm sản phẩm" để chọn mã hàng từ kho (VD KC-NO-8L), nhập đơn giá và số lượng. Có dòng thì Giá trị HĐ tự cộng.</td></tr>
            }
          </tbody>
          @if (f().dongHang?.length) {
            <tfoot>
              <tr><th colspan="4">Thành tiền trước thuế</th><td class="num"><b>{{ money(tongSP()) }}</b></td><td></td><td class="num">{{ money(tongTH()) }}</td><td colspan="2"></td></tr>
              <tr><th colspan="4">Thuế VAT {{ f().vat }}%</th><td class="num">{{ money(c().sauVAT - tongSP()) }}</td><td colspan="4"></td></tr>
              <tr><th colspan="4">Giá sau thuế</th><td class="num"><b>{{ money(c().sauVAT) }}</b></td><td colspan="4"></td></tr>
            </tfoot>
          }
        </table>
      </div>
      @if (thieuMua().length) {
        <p class="note bad">Thiếu hàng trong kho: {{ thieuMuaText() }} — cần mua NCC.
          @if (!saved()) { Lưu HĐ rồi bấm "Gửi đề nghị cấp vật tư". } @else if (!edit()) { Người phụ trách HĐ gửi đề nghị cấp vật tư. }
        </p>
      } @else if (f().dongHang?.length) {
        <p class="note ok">Mọi sản phẩm đã có trong kho hoặc đã đề nghị mua.</p>
      }
      <p class="sub">Đơn giá thực hiện tự gợi ý theo đơn giá lô nhập trước còn hàng (sửa được). Giữ hàng: HĐ từ Hiệu lực được giữ phần còn phải giao, HĐ hiệu lực trước giữ trước; Báo giá chỉ thấy phần tồn chưa HĐ nào giữ.</p>
    </section>

    <div class="grid c2">
      <section class="card blk duong">
        <h2 class="section-title">Giá trị HĐ & Chênh lệch</h2>
        <div class="form-grid">
          <div class="field">
            <label for="t3-truoc">Tổng GTHĐ trước VAT</label>
            <app-money inputId="t3-truoc" [value]="f().truocVAT" [disabled]="!edit() || khoaGiaTri() || coSP()" (valueChange)="set('truocVAT', $event)" />
            @if (khoaGiaTri()) { <span class="hint">Khoá vì HĐ đã có phiếu Thu.</span> } @else if (coSP()) { <span class="hint">= Σ thành tiền sản phẩm</span> }
          </div>
          <div class="field">
            <label for="t3-vat">VAT</label>
            <select id="t3-vat" [disabled]="!edit() || khoaGiaTri()" (change)="setVat($any($event.target).value)">
              @for (v of vats; track v) { <option [value]="v" [selected]="v === f().vat">{{ v }}%</option> }
            </select>
          </div>
          <div class="field">
            <span class="lbl">Tổng GTHĐ sau VAT</span>
            <div class="ro num" title="Sau VAT = Trước VAT × (1 + VAT%)">{{ money(c().sauVAT) }}</div>
          </div>
          <div class="field">
            <label for="t3-tt">GTHĐ thực tế trước VAT</label>
            <app-money inputId="t3-tt" [value]="f().thucTeTruocVAT" [disabled]="!edit() || coSP()" (valueChange)="set('thucTeTruocVAT', $event)" />
            @if (coSP()) { <span class="hint">= Σ thành tiền thực hiện</span> }
          </div>
          <div class="field">
            <span class="lbl">Chênh lệch</span>
            <div class="ro num" [class.neg]="c().chenhLech < 0" title="Chênh lệch = Tổng GTHĐ trước VAT − GTHĐ thực tế trước VAT">{{ money(c().chenhLech) }}</div>
          </div>
          <div class="field">
            <span class="lbl">Tỷ lệ chênh lệch</span>
            <div class="ro num" title="Tỷ lệ = Chênh lệch ÷ GTHĐ thực tế trước VAT">{{ pct(c().tyLeCL) }}</div>
          </div>
          <div class="field">
            <label for="t3-phat">Phạt HĐ khi quyết toán</label>
            <app-money inputId="t3-phat" [value]="f().phatHD ?? 0" [disabled]="!edit()" (valueChange)="set('phatHD', $event || undefined)" />
          </div>
          <div class="field">
            <span class="lbl">Giá trị quyết toán</span>
            <div class="ro num" title="Giá trị quyết toán = Sau VAT − Phạt HĐ">{{ money(c().giaTriQT) }}</div>
          </div>
          @if (f().phatHD) {
            <div class="field full">
              <label for="t3-lyphat">Lý do phạt</label>
              <input id="t3-lyphat" [value]="f().lyDoPhat ?? ''" [disabled]="!edit()" placeholder="VD giao chậm 10 ngày — phạt 2%" (input)="set('lyDoPhat', $any($event.target).value || undefined)" />
            </div>
          }
        </div>
        @if (f().phatHD) { <p class="sub">HĐ ký 100% giá trị nhưng quyết toán phát sinh phạt → công nợ phải thu tính theo Giá trị quyết toán.</p> }
      </section>

      <section class="card blk vang">
        <h2 class="section-title" [title]="tipCongThuc()">Thuế TNDN trên chênh lệch <span class="sub" [title]="tipCongThuc()">(công thức theo ngày ký HĐ ⓘ)</span></h2>
        <div class="form-grid cols-3">
          <div class="field">
            <label for="t3-cachthue">Cách tính thuế TNDN</label>
            <select id="t3-cachthue" [disabled]="!edit()" (change)="setCachThue($any($event.target).value)">
              <option value="ct" [selected]="f().tyLeThueTay == null">Theo công thức (tự động)</option>
              <option value="tay" [selected]="f().tyLeThueTay != null">Nhập tay % thuế TNDN</option>
            </select>
          </div>
          @if (f().tyLeThueTay != null) {
            <div class="field">
              <label for="t3-tyle-thue">Thuế TNDN (%) <span class="req">*</span></label>
              <input id="t3-tyle-thue" type="number" min="0" max="100" step="0.1" [disabled]="!edit()" [value]="tyLeThueTayPct()" (input)="setTyLeThueTay($any($event.target).value)" />
              <span class="hint">Thuế = % × chênh lệch; phần còn lại trả khách.</span>
            </div>
          }
        </div>
        <app-buoc [rows]="buocThue()" />
        @if (c().thue.tay) {
          <p class="sub">Thuế TNDN nhập tay: {{ pct(c().thue.tyLe) }} × chênh lệch. Chênh lệch ≤ 0 → thuế = 0. Chọn "Theo công thức" để quay về cách tính tự động.</p>
        } @else if (c().thue.cu) {
          <p class="sub">HĐ ký trước 01/03/2026: {{ pct(tyLeThueCu) }} × chênh lệch, phần còn lại trả khách. Chênh lệch ≤ 0 → thuế = 0.</p>
        } @else {
          <p class="sub">Tham số lưu theo HĐ lúc tạo: mốc {{ pct(f().thamSoThue.nguong) }} × GTHĐ thực tế, mức {{ pct(f().thamSoThue.muc1) }} / {{ pct(f().thamSoThue.muc2) }}. Chênh lệch ≤ 0 → thuế = 0.</p>
        }
      </section>
    </div>

    <section class="card blk tim">
      <div class="section-title">
        <h2>Tiền trả khách (hoa hồng)</h2>
        <span class="sub">Mỗi khoản là một Phiếu chi loại "Hoa hồng kinh doanh" gắn HĐ bán này (Sales hoặc Kế toán lập)</span>
      </div>
      <div class="tbl-wrap">
        <table class="tbl compact">
          <thead><tr><th>Người nhận</th><th class="num">Số tiền</th><th>Ngày chi</th><th>Nguồn tiền</th><th>Phiếu</th><th>Trạng thái</th></tr></thead>
          <tbody>
            @for (x of hoaHong(); track x.id) {
              <tr>
                <td>{{ x.nguoiNhan || '—' }}</td><td class="num">{{ money(x.soTien) }}</td><td>{{ viDate(x.ngay) }}</td><td>{{ store.nguonTen(x.nguonTien) }}</td>
                <td>
                  @if (x.phieuId && xemPhieu()) { <a class="linkish" routerLink="/ke-toan" [queryParams]="{ tab: 'so-quy', id: x.phieuId }">{{ x.soPhieu }}</a> }
                  @else if (x.phieuId) { {{ x.soPhieu }} }
                  @else { <span class="muted" title="Khoản cũ ghi ở Chi phí thực hiện HĐ, chưa có Phiếu chi">Chưa có phiếu</span> }
                </td>
                <td><app-tt [v]="x.trangThai" /></td>
              </tr>
            } @empty {
              <tr><td colspan="6" class="muted">Chưa có khoản trả khách</td></tr>
            }
          </tbody>
          <tfoot>
            <tr><th>Tổng (trừ Từ chối)</th><td class="num">{{ money(c().tienTraKhach) }}</td><td colspan="4" class="sub">Đã duyệt: {{ money(c().tienTraKhachDuyet) }}</td></tr>
            <tr><th>Gợi ý tối đa</th><td class="num" title="Chênh lệch − Thuế TNDN">{{ money(c().traKhachToiDa) }}</td><td colspan="4" class="sub">= Chênh lệch − Thuế TNDN</td></tr>
            <tr><th>Hoa hồng quyết toán theo phiếu</th><td class="num" title="Σ phiếu chi hoa hồng đã duyệt"><b>{{ money(c().tienTraKhachDuyet) }}</b></td><td colspan="4" class="sub">= Σ phiếu chi hoa hồng đã duyệt</td></tr>
            <tr>
              <th>Thuế TNDN thực giữ (quyết toán)</th>
              <td class="num" [class.neg]="c().thueThucGiu < 0" title="Chênh lệch − Hoa hồng quyết toán">{{ money(c().thueThucGiu) }}</td>
              <td colspan="4" class="sub">= Chênh lệch − HH quyết toán · tỷ lệ thực {{ pct(c().tyLeThueThuc) }} (công thức: {{ money(c().thue.thue) }}, lệch {{ money(c().thueThucGiu - c().thue.thue) }})</td>
            </tr>
          </tfoot>
        </table>
      </div>
      @if (c().tienTraKhach > c().traKhachToiDa) {
        <p class="note warn">Tổng tiền trả khách vượt mức gợi ý tối đa {{ money(c().tienTraKhach - c().traKhachToiDa) }} đ.</p>
      }
      @if (c().tienTraKhachDuyet > 0 && c().thueThucGiu !== c().thue.thue) {
        <p class="note">Quyết toán theo phiếu: thuế TNDN thực giữ {{ pct(c().tyLeThueThuc) }} chênh lệch ({{ money(c().thueThucGiu) }} đ), khác công thức {{ money(c().thueThucGiu - c().thue.thue) }} đ.</p>
      }
      @if (themHH()) {
        <div class="btn-row" style="margin-top:8px">
          <button type="button" class="btn sm" (click)="moPhieuHH()"><app-icon name="plus" [size]="16" /> Lập phiếu chi hoa hồng</button>
        </div>
        <p class="sub">Khoản hoa hồng chỉ được tính và chi tiền sau khi Phiếu chi được duyệt ở Kế toán.</p>
        <app-phieu-form [phieu]="phieuHH()" nhom="chi" (closed)="phieuHH.set(null)" />
      } @else if (saved() && saved()!.trangThai === TT.BAO_GIA) {
        <p class="sub">HĐ ở Báo giá — chỉ thêm tiền trả khách từ Hiệu lực trở đi.</p>
      }
    </section>

    <section class="card blk xanh">
      <div class="section-title">
        <h2>Đợt thanh toán</h2>
        <span class="sub">Không giới hạn số đợt · Σ tỷ lệ {{ tongTyLe() }}% / 100% · Σ đợt {{ money(tongDot()) }} / {{ money(c().sauVAT) }}</span>
      </div>
      @if (loiDot(); as e) { <p class="note bad" role="alert">{{ e }}</p> }
      @if (f().dotTT.length && !loiDot() && tongDot() !== c().sauVAT) {
        <p class="note warn">Tổng số tiền các đợt ({{ money(tongDot()) }}) lệch Tổng GTHĐ sau VAT ({{ money(c().sauVAT) }}) {{ money(tongDot() - c().sauVAT) }} đ.</p>
      }
      <div class="tbl-wrap">
        <table class="tbl compact">
          <thead>
            <tr>
              <th>Đợt</th><th class="num">Tỷ lệ %</th><th class="num">Số tiền</th><th>Hạn TT</th><th>Ghi chú</th>
              <th>Ngày thực thu</th><th class="num">Số tiền thực thu</th><th>Nguồn tiền nhận</th><th>Phiếu thu</th><th></th>
            </tr>
          </thead>
          <tbody>
            @for (d of f().dotTT; track d.dot; let i = $index, last = $last) {
              <tr [class.overdue]="quaHan(d)">
                <td><b>{{ d.dot }}</b> @if (quaHan(d)) { <app-tt v="Quá hạn" /> }</td>
                <td><input class="num" type="number" min="0" max="100" step="0.1" [value]="d.tyLe ?? ''" [disabled]="!edit()" (input)="setTyLe(i, $any($event.target))" /></td>
                <td><app-money [value]="d.soTien" [disabled]="!edit()" (valueChange)="setSoTien(i, $event)" /></td>
                <td>
                  <select [disabled]="!edit()" (change)="setHan(i, $any($event.target).value)" aria-label="Hạn thanh toán">
                    @for (n of hanOpts; track n) { <option [value]="n" [selected]="d.hanNgay === n">{{ nhanHan(n) }}</option> }
                    <option value="" [selected]="d.hanNgay == null">Chọn ngày cụ thể…</option>
                  </select>
                  @if (d.hanNgay == null) {
                    <input type="date" [value]="d.han ?? ''" [disabled]="!edit()" (input)="setDot(i, { han: $any($event.target).value || undefined })" aria-label="Hạn TT" />
                  }
                </td>
                <td><textarea rows="1" [value]="d.ghiChu ?? ''" [disabled]="!edit()" (input)="setDot(i, { ghiChu: $any($event.target).value })" aria-label="Ghi chú đợt"></textarea></td>
                @if (thuSua(d)) {
                  <td><input type="date" [value]="thu(d).ngayThu" (input)="setThu(d.dot, { ngayThu: $any($event.target).value })" /></td>
                  <td><app-money [value]="thu(d).soTienThu" (valueChange)="setThu(d.dot, { soTienThu: $event })" /></td>
                  <td>
                    @if (saved()?.thuocPhuTai) { <span class="sub">Quỹ Phú Tài</span> }
                    @else {
                      <select (change)="setThu(d.dot, { nguonTienNhan: $any($event.target).value })">
                        @for (n of store.nguonDangDung(); track n.id) { <option [value]="n.id" [selected]="n.id === thu(d).nguonTienNhan">{{ n.ten }}</option> }
                      </select>
                    }
                  </td>
                } @else {
                  <td>{{ viDate(d.ngayThu) }}</td>
                  <td class="num">{{ d.soTienThu ? money(d.soTienThu) : '—' }}</td>
                  <td>{{ d.nguonTienNhan ? store.nguonTen(d.nguonTienNhan) : saved()?.thuocPhuTai && d.soTienThu ? 'Quỹ Phú Tài' : '—' }}</td>
                }
                <td>
                  @let p = store.phieuById(d.phieuThuId);
                  @if (p) {
                    @if (xemPhieu()) { <a class="sub linkish" routerLink="/ke-toan" [queryParams]="{ tab: 'so-quy', id: p.id }">{{ p.soPhieu }}</a> }
                    @else { <span class="sub">{{ p.soPhieu }}</span> }
                    @if (store.dangChoXoa('PhieuThuChi', p.id)) { <app-tt v="Chờ xoá" /> } @else { <app-tt [v]="p.trangThai" /> }
                    @if (p.trangThai === TT.DA_DUYET && !khoa() && store.canEdit('hdbThucThu') && store.level('duyetXoa') !== 'none' && !store.dangChoXoa('PhieuThuChi', p.id)) {
                      <button type="button" class="linkish sub" title="Phiếu đã duyệt mà ghi sai: gửi yêu cầu xoá, duyệt xong ghi nhận lại" (click)="xoaPhieu(p.id, p.soPhieu, d.dot)">Yêu cầu xoá phiếu</button>
                    }
                  } @else { <span class="muted">—</span> }
                </td>
                <td>
                  <div class="btn-row">
                    @if (saved()) {
                      <button type="button" class="btn sm quiet" [disabled]="!!lyDoKhongIn()" [attr.title]="lyDoKhongIn() || 'In Đề nghị thanh toán đợt ' + d.dot" (click)="inDeNghi(d.dot)"><app-icon name="print" [size]="16" /> In đề nghị TT</button>
                    }
                    @if (store.canEdit('hdbThucThu')) { <button type="button" class="btn sm" [disabled]="!thuSua(d)" [attr.title]="lyDoKhongThu(d)" (click)="ghiThu(d.dot)">Ghi thực thu</button> }
                    @if (edit() && last && !d.soTienThu && !d.phieuThuId) {
                      <button type="button" class="icon-btn sm" aria-label="Xoá đợt" (click)="xoaDot(i)"><app-icon name="trash" [size]="16" /></button>
                    }
                  </div>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="10" class="muted">Chưa có đợt thanh toán</td></tr>
            }
          </tbody>
        </table>
      </div>
      @if (edit()) {
        <button type="button" class="btn sm quiet" [disabled]="!themDotDuoc()" [attr.title]="lyDoKhongThemDot()" (click)="themDot()"><app-icon name="plus" [size]="16" /> Thêm đợt {{ f().dotTT.length + 1 }}</button>
      }
      @if (store.canEdit('hdbThucThu') && chuaLuuDot()) {
        <p class="sub">Lưu HĐ trước khi ghi thực thu cho đợt mới / đợt vừa sửa.</p>
      }
      @if (store.canEdit('hdbThucThu') && saved()?.trangThai === TT.BAO_GIA) {
        <p class="sub">
          @if (saved()!.coTamUng) { HĐ có tạm ứng: ghi thực thu đợt 1 ngay ở Báo giá — ngày thu đợt 1 thành Ngày hiệu lực. }
          @else { HĐ ở Báo giá — chỉ ghi thực thu từ Hiệu lực trở đi. Có tạm ứng thì tích "HĐ có tạm ứng" ở Tab 1. }
        </p>
      }
      @if (!store.canEdit('hdbThucThu')) { <p class="sub">Ngày / số tiền thực thu do Kế toán (hoặc Giám đốc) ghi nhận.</p> }
      <p class="sub">Ghi thực thu sinh 1 phiếu Thu "Chờ duyệt" ở Sổ quỹ. Đợt chỉ tính "Đã thu" (công nợ, tất toán) và số dư nguồn tiền chỉ tăng khi phiếu được duyệt.</p>
    </section>
  `,
})
export class HdbTab3 {
  protected readonly store = inject(Store);
  protected readonly TT = TT;
  private readonly confirm = inject(Confirm);
  readonly f = model.required<HopDongBan>({ alias: 'draft' });
  readonly saved = input<HopDongBan | null>(null);
  readonly edit = input(false);
  readonly khoa = input(false);

  protected readonly money = money;
  protected readonly pct = pct;
  protected readonly viDate = viDate;
  protected readonly vats = [0, 8, 10] as const;

  protected readonly c = computed(() => hdbCalc(this.f(), this.store.db()));
  protected readonly hanOpts = [5, 10, 15, 20, 30, 45, 60];

  // ── Sản phẩm (chọn từ kho) ──
  protected readonly maOpts = computed(() => maHangOpts(this.store.loaiHang().filter((l) => l.dangDung)));
  protected readonly coSP = computed(() => !!this.f().dongHang?.length);
  protected readonly kho = computed(() => kiemTraDongBan(this.store.db(), this.f()));
  protected readonly tongSP = computed(() => tongDongBan(this.f().dongHang));
  protected readonly tongTH = computed(() => tongDongBanTH(this.f().dongHang));
  /** Dòng thiếu chưa đề nghị đủ — tách riêng từng dòng (không gộp theo mã) để mỗi dòng mua NCC riêng. */
  protected readonly thieuMua = computed(() =>
    this.kho()
      .filter((k) => k.d.loaiHang && k.thieu - k.daDeNghi > 0)
      .map((k) => ({ loaiHang: k.d.loaiHang, tenHang: k.d.tenHang, soLuong: k.thieu - k.daDeNghi, dongBanId: k.d.id })),
  );
  protected readonly thieuMuaText = computed(() =>
    this.thieuMua().map((x) => `${x.loaiHang}${x.tenHang ? ' (' + x.tenHang + ')' : ''} × ${x.soLuong}`).join('; '),
  );
  protected moTa(lh: string): string {
    return moTaMa(this.store.loaiHangById(lh));
  }
  private capNhatSP(fn: (ds: DongHangBan[]) => DongHangBan[]): void {
    this.f.update((h) => apDungTuDongHdb({ ...h, dongHang: fn(h.dongHang ?? []) }));
  }
  protected themSP(): void {
    this.capNhatSP((ds) => [...ds, { id: uid('DB'), loaiHang: '', tenHang: '', soLuong: 1, donGia: 0, donGiaTH: 0 }]);
  }
  protected setSP(i: number, p: Partial<DongHangBan>): void {
    this.capNhatSP((ds) => ds.map((d, j) => (j === i ? { ...d, ...p } : d)));
  }
  protected xoaSP(i: number): void {
    this.capNhatSP((ds) => ds.filter((_, j) => j !== i));
  }
  /** Chọn mã: tên trên HĐ nhập tay — chỉ gợi ý tên mã khi ô còn trống; đơn giá thực hiện theo lô nhập trước còn hàng (hoặc lô gần nhất). */
  protected chonMa(i: number, id: string): void {
    const d = this.f().dongHang![i];
    const lo = loConHang(this.store.db(), id)[0] ?? [...this.store.loKho()].reverse().find((l) => l.loaiHang === id);
    const ten = d.tenHang.trim() ? d.tenHang : (this.store.loaiHangById(id)?.ten ?? '');
    this.setSP(i, { loaiHang: id, tenHang: ten, donGiaTH: d.donGiaTH || lo?.donGia || 0 });
  }
  protected async deNghi(): Promise<void> {
    const s = this.saved();
    const ds = this.thieuMua();
    if (!s || !ds.length) return;
    const ghiChu = await this.confirm.prompt({
      title: `Gửi đề nghị cấp vật tư cho HĐ ${s.soHD || '(báo giá)'}?`,
      message: `Hàng thiếu trong kho: ${this.thieuMuaText()}. Mỗi dòng thành 1 đề nghị riêng (mua NCC riêng) — HĐ mua lấy dòng từ đề nghị.`,
      label: 'Ghi chú cho bộ phận mua (tuỳ chọn)',
      minLength: 0,
      ok: 'Gửi đề nghị',
    });
    if (ghiChu === null) return;
    const r = this.store.taoDeNghiVatTu(s.id, ds, ghiChu);
    if (!r || typeof r === 'string') return this.store.say(r ?? 'Không gửi được đề nghị');
    this.store.say(`Đã gửi ${r.ids.length} đề nghị cấp vật tư — xem ở Kho › Đề nghị vật tư hoặc tạo HĐ mua từ đề nghị`);
  }

  /** Tờ trình chi phí kinh doanh của HĐ: backend điền số liệu đang nhập (kể cả chưa lưu) vào mẫu Word rồi trả file .docx. */
  protected async inToTrinh(): Promise<void> {
    await xemThuToTrinhHdb(this.f());
  }
  /** F-08: đã có phiếu Thu (chưa bị từ chối) → khoá Giá trị trước VAT / VAT. */
  protected readonly khoaGiaTri = computed(() => !!this.saved() && this.store.hdbCoPhieuThu(this.saved()!));
  protected readonly tongDot = computed(() => sum(this.f().dotTT, (d) => d.soTien));
  protected readonly tongTyLe = computed(() => Math.round(sum(this.f().dotTT, (d) => d.tyLe ?? 0) * 10) / 10);
  /** Ràng buộc các đợt (tỷ lệ ≤ 100%, Σ tiền ≤ giá trị HĐ, hạn tăng dần) — cùng quy tắc Store / backend chặn khi lưu. */
  protected readonly loiDot = computed(() => loiDotTT(this.f().dotTT, this.c().sauVAT));

  protected readonly tyLeThueCu = TYLE_THUE_CU;

  /** Tooltip cho người dùng biết HĐ đang tính theo công thức nào (theo Ngày ký so với 01/03/2026). */
  protected readonly tipCongThuc = computed(() => {
    const ts = this.f().thamSoThue;
    const ky = this.f().ngayKy;
    const moc = `mốc ${viDate(NGAY_DOI_CONG_THUC_THUE)}`;
    return this.c().thue.cu
      ? `Công thức theo ngày ký HĐ: ký ${viDate(ky)} (trước ${moc}). Phí = ${pct(TYLE_THUE_CU)} × chênh lệch, còn lại trả khách.`
      : `Công thức theo ngày ký HĐ: ${ky ? `ký ${viDate(ky)} (từ ${moc})` : 'chưa có Ngày ký (tạm tính theo công thức từ 01/03/2026)'}. Chênh lệch ≤ ${pct(ts.nguong)} GTHĐ thực tế tính ${pct(ts.muc1)}, phần vượt tính ${pct(ts.muc2)}.`;
  });

  protected readonly buocThue = computed<Buoc[]>(() => {
    const h = this.f();
    const t = this.c().thue;
    const ts = h.thamSoThue;
    if (t.cu)
      return [
        { nhan: 'Chênh lệch (CL)', congThuc: 'Tổng GTHĐ trước VAT − GTHĐ thực tế', giaTri: this.c().chenhLech },
        { nhan: 'Thuế TNDN (Tổng phí quản lý)', congThuc: t.tay ? `CL × ${pct(t.tyLe)} (nhập tay)` : `CL × ${pct(TYLE_THUE_CU)} (HĐ ký trước 03/2026)`, giaTri: t.thue, chinh: true },
        { nhan: 'Hoàn trả', congThuc: 'CL − Thuế TNDN (theo tờ trình)', giaTri: Math.max(this.c().chenhLech - t.thue, 0) },
      ];
    return [
      { nhan: 'Chênh lệch (CL)', congThuc: 'Tổng GTHĐ trước VAT − GTHĐ thực tế', giaTri: this.c().chenhLech },
      { nhan: 'Mốc', congThuc: `${pct(ts.nguong)} × GTHĐ thực tế trước VAT`, giaTri: Math.round(t.moc) },
      { nhan: 'Phần ≤ mốc', congThuc: 'MIN(CL, Mốc)', giaTri: t.phan1 },
      { nhan: `Thuế phần ≤ mốc`, congThuc: `Phần ≤ mốc × ${pct(ts.muc1)}`, giaTri: t.thue1 },
      { nhan: 'Phần vượt mốc', congThuc: 'MAX(CL − Mốc, 0)', giaTri: t.phan2 },
      { nhan: 'Thuế phần vượt', congThuc: `Phần vượt × ${pct(ts.muc2)}`, giaTri: t.thue2 },
      { nhan: 'Thuế TNDN (Tổng phí quản lý)', congThuc: 'Tổng hai phần', giaTri: t.thue, chinh: true },
      { nhan: 'Hoàn trả', congThuc: 'CL − Thuế TNDN (theo tờ trình)', giaTri: Math.max(this.c().chenhLech - t.thue, 0) },
    ];
  });

  // ── Tiền trả khách (HDB-09) ──
  /** Phiếu chi hoa hồng gắn HĐ này + khoản cũ ghi ở Chi phí HĐ (chưa có phiếu). */
  protected readonly hoaHong = computed(() => {
    const id = this.f().id;
    const phieu = phieuHoaHong(this.store.db(), id).map((p) => ({
      id: p.id,
      nguoiNhan: p.nguoiNhan,
      soTien: p.soTienChi,
      ngay: p.ngayLap,
      nguonTien: p.nguonTien,
      trangThai: p.trangThai,
      phieuId: p.id as string | undefined,
      soPhieu: p.soPhieu,
    }));
    const cu = this.store
      .chiPhiHD()
      .filter((x) => x.hdbId === id && x.loaiChiPhi === LCP_HOA_HONG)
      .map((x) => ({ id: x.id, nguoiNhan: x.nguoiNhan, soTien: x.soTien, ngay: x.ngay, nguonTien: x.nguonTien, trangThai: x.trangThai, phieuId: undefined as string | undefined, soPhieu: '' }));
    return [...phieu, ...cu];
  });
  /** Phiếu chi hoa hồng đang lập (popup ngay tại HĐ, không chuyển màn hình). */
  protected readonly phieuHH = signal<PhieuThuChi | null>(null);
  protected moPhieuHH(): void {
    const h = this.saved();
    if (!h) return;
    this.phieuHH.set({
      ...this.store.newPhieu('Chi'),
      loaiChiPhi: LCP_HOA_HONG,
      hdbId: h.id,
      noiDung: `Hoa hồng kinh doanh — HĐ bán ${h.soHD} (${h.tenKH})`,
    });
  }
  protected readonly themHH = computed(() => {
    const s = this.saved();
    return !!s && !this.khoa() && s.trangThai !== TT.BAO_GIA && this.store.phieuSuaDuoc(this.store.newPhieu());
  });

  // ── Đợt thanh toán (HDB-10) ──
  protected set<K extends keyof HopDongBan>(k: K, v: HopDongBan[K]): void {
    this.f.update((h) => {
      const next = { ...h, [k]: v };
      // Đổi giá trị/VAT: đợt nhập theo % tự tính lại số tiền.
      if (k === 'truocVAT' || k === 'vat') {
        const sau = hdbCalc(next, this.store.db()).sauVAT;
        next.dotTT = next.dotTT.map((d) => (d.tyLe !== undefined ? { ...d, soTien: Math.round((d.tyLe / 100) * sau) } : d));
      }
      return next;
    });
  }
  protected readonly tyLeThueTayPct = computed(() => {
    const v = this.f().tyLeThueTay;
    return v == null ? '' : Math.round(v * 10000) / 100;
  });
  /** Chọn cách tính: công thức (xoá % tay) hoặc nhập tay (khởi tạo bằng 22% — mức công thức cũ — để sửa tiếp). */
  protected setCachThue(v: string): void {
    this.set('tyLeThueTay', v === 'tay' ? this.f().tyLeThueTay ?? TYLE_THUE_CU : undefined);
  }
  protected setTyLeThueTay(raw: string): void {
    const n = Number(raw);
    this.set('tyLeThueTay', raw.trim() === '' || !Number.isFinite(n) ? 0 : Math.min(Math.max(n, 0), 100) / 100);
  }
  protected setVat(raw: string): void {
    const v = Number(raw);
    this.set('vat', v === 0 || v === 8 || v === 10 ? v : 8);
  }
  /** Hạn TT = Ngày hiệu lực + N ngày; chọn "ngày cụ thể" thì nhập tay như cũ. */
  protected setHan(i: number, raw: string): void {
    const n = raw === '' ? undefined : Number(raw);
    this.f.update((h) => apDungTuDongHdb({ ...h, dotTT: h.dotTT.map((d, j) => (j === i ? { ...d, hanNgay: n, han: n == null ? d.han : undefined } : d)) }));
  }
  /** Nhãn hạn trong ô chọn: có ngày hiệu lực thì hiện luôn ngày hạn (ô không cao hơn các ô khác cùng hàng). */
  protected nhanHan(n: number): string {
    const hl = this.f().ngayHieuLuc;
    return hl ? `${n} ngày → ${viDate(congNgay(hl, n))}` : `${n} ngày từ ngày hiệu lực`;
  }
  protected hanTinh(d: DotTTBan): string | undefined {
    const hl = this.f().ngayHieuLuc;
    return d.hanNgay != null && hl ? congNgay(hl, d.hanNgay) : d.han;
  }
  protected setDot(i: number, p: Partial<DotTTBan>): void {
    this.f.update((h) => ({ ...h, dotTT: h.dotTT.map((d, j) => (j === i ? { ...d, ...p } : d)) }));
  }
  protected setTyLe(i: number, el: HTMLInputElement): void {
    if (el.value === '') {
      this.setDot(i, { tyLe: undefined });
      return;
    }
    // Tỷ lệ một đợt tối đa 100% — ô nhập trả về đúng giá trị đã chặn.
    const tyLe = Math.min(100, Math.max(0, Number(el.value) || 0));
    if (String(tyLe) !== el.value) el.value = String(tyLe);
    this.setDot(i, { tyLe, soTien: Math.round((tyLe / 100) * this.c().sauVAT) });
  }
  protected setSoTien(i: number, soTien: number): void {
    const sau = this.c().sauVAT;
    this.setDot(i, { soTien, tyLe: sau > 0 ? Math.round((soTien / sau) * 1000) / 10 : undefined });
  }
  protected themDot(): void {
    this.f.update((h) => {
      const con = Math.max(0, this.c().sauVAT - sum(h.dotTT, (d) => d.soTien));
      const sau = this.c().sauVAT;
      return apDungTuDongHdb({
        ...h,
        dotTT: [...h.dotTT, { dot: h.dotTT.length + 1, soTien: con, tyLe: sau > 0 ? Math.round((con / sau) * 1000) / 10 : undefined, hanNgay: 30 }],
      });
    });
  }
  protected xoaDot(i: number): void {
    this.f.update((h) => ({ ...h, dotTT: h.dotTT.filter((_, j) => j !== i) }));
  }
  protected quaHan(d: DotTTBan): boolean {
    return dotQuaHan(d, dotBanDaThu(d, this.store.db()));
  }

  // ── Thực thu (Kế toán) ──
  private readonly thuNhap = signal<Record<number, ThuNhap>>({});
  protected dotLuu(dot: number): DotTTBan | undefined {
    return this.saved()?.dotTT.find((x) => x.dot === dot);
  }
  /** Lý do nút In đề nghị TT đang mờ (rỗng = in được). Bản in lấy theo dữ liệu đã lưu. */
  protected readonly lyDoKhongIn = computed(() => {
    const s = this.saved();
    if (!s) return 'Lưu HĐ trước khi in';
    if (!this.f().congTy) return 'Chưa chọn công ty (Phú Tài / OXYMECIE / KHÍ OXYMECIE) ở tab Thông tin chung';
    return '';
  });
  protected async inDeNghi(dot: number): Promise<void> {
    const s = this.saved();
    if (s) await inDeNghiThanhToan(this.f(), dot);
  }
  protected readonly chuaLuuDot = computed(() => this.f().dotTT.some((d) => !this.dotLuu(d.dot)));
  /** Số phiếu Thu bấm được (mở popup ở Sổ quỹ) khi có quyền xem Sổ quỹ. */
  protected readonly xemPhieu = computed(() => this.store.canView('soQuy') && this.store.level('soQuy') !== 'draft');
  protected readonly themDotDuoc = computed(() => {
    const ds = this.f().dotTT;
    const sau = this.c().sauVAT;
    return (ds.length === 0 || ds[ds.length - 1].soTien > 0) && !(sau > 0 && this.tongDot() >= sau);
  });
  protected lyDoKhongThemDot(): string | null {
    if (this.themDotDuoc()) return null;
    if (this.c().sauVAT > 0 && this.tongDot() >= this.c().sauVAT) return 'Các đợt đã phân bổ đủ 100% giá trị hợp đồng — giảm số tiền một đợt trước khi thêm đợt mới';
    return 'Đợt cuối chưa có Số tiền — nhập số tiền đợt cuối trước khi thêm đợt mới';
  }
  /** Lý do nút Ghi thực thu đang mờ (null = bấm được). */
  protected lyDoKhongThu(d: DotTTBan): string | null {
    if (this.thuSua(d)) return null;
    if (this.khoa()) return 'HĐ đã khoá (Đã tất toán / đang chờ xoá)';
    const s = this.saved();
    if (!s) return 'Lưu HĐ trước khi ghi thực thu';
    if (s.trangThai === TT.BAO_GIA && !(s.coTamUng && d.dot === 1)) return 'Báo giá chưa thu tiền — chỉ ghi thực thu khi HĐ Hiệu lực (hoặc đợt 1 nếu HĐ có tạm ứng)';
    if (!this.dotLuu(d.dot)) return 'Lưu HĐ trước khi ghi thực thu cho đợt mới / đợt vừa sửa';
    return 'Đợt này đã có phiếu Thu được duyệt — muốn ghi lại phải gửi yêu cầu xoá phiếu';
  }
  protected thuSua(d: DotTTBan): boolean {
    if (this.khoa() || !this.store.canEdit('hdbThucThu')) return false;
    const s = this.saved();
    if (!s || (s.trangThai === TT.BAO_GIA && !(s.coTamUng && d.dot === 1))) return false;
    const luu = this.dotLuu(d.dot);
    if (!luu) return false;
    const p = this.store.phieuById(luu.phieuThuId);
    return !p || p.trangThai !== TT.DA_DUYET;
  }
  protected thu(d: DotTTBan): ThuNhap {
    return (
      this.thuNhap()[d.dot] ?? {
        ngayThu: d.ngayThu ?? todayIso(),
        soTienThu: d.soTienThu ?? d.soTien,
        nguonTienNhan: d.nguonTienNhan ?? this.store.nguonDangDung()[0]?.id ?? '',
      }
    );
  }
  protected setThu(dot: number, p: Partial<ThuNhap>): void {
    const d = this.f().dotTT.find((x) => x.dot === dot);
    if (!d) return;
    this.thuNhap.update((m) => ({ ...m, [dot]: { ...this.thu(d), ...p } }));
  }
  /** F-03: phiếu Thu đã duyệt nhưng sai → yêu cầu xoá; duyệt xong đợt trở về chưa thu để ghi lại. */
  protected async xoaPhieu(id: string, soPhieu: string, dot: number): Promise<void> {
    await guiXoa(this.confirm, this.store, 'PhieuThuChi', id, `Phiếu Thu ${soPhieu} — đợt ${dot} HĐ bán ${this.saved()?.soHD ?? ''}`);
  }

  protected async ghiThu(dot: number): Promise<void> {
    const d = this.f().dotTT.find((x) => x.dot === dot);
    const s = this.saved();
    if (!d || !s) return;
    const t = this.thu(d);
    const toiDa = this.store.hdbConThuDuoc(s, dot);
    if (t.soTienThu > toiDa) {
      this.store.say(`Số thu vượt phần còn phải thu của HĐ (tối đa ${money(toiDa)} đ)`);
      return;
    }
    const ok = await this.confirm.ask({
      title: `Ghi nhận thực thu đợt ${dot}: ${money(t.soTienThu)} đ?`,
      message: s.thuocPhuTai
        ? `Ngày thu ${viDate(t.ngayThu)} vào Quỹ Phú Tài. HĐ thuộc Phú Tài nên không tạo phiếu ở Sổ quỹ / Nguồn tiền Oxy.`
        : `Ngày thu ${viDate(t.ngayThu)} vào ${this.store.nguonTen(t.nguonTienNhan)}. Hệ thống tạo phiếu Thu Chờ duyệt ở Sổ quỹ; số dư quỹ chỉ tăng khi phiếu được duyệt.`,
      warn: t.soTienThu !== d.soTien ? `Số thu khác số tiền của đợt (${money(d.soTien)} đ), lệch ${money(t.soTienThu - d.soTien)} đ.` : undefined,
      ok: 'Ghi nhận',
    });
    if (!ok) return;
    const err = this.store.ghiThucThu(s.id, dot, this.thu(d));
    if (err) {
      this.store.say(err);
      return;
    }
    this.thuNhap.update((m) => {
      const n = { ...m };
      delete n[dot];
      return n;
    });
    this.store.say(s.thuocPhuTai ? `Đã ghi thực thu đợt ${dot} — về quỹ Phú Tài` : `Đã ghi thực thu đợt ${dot} — phiếu Thu chờ duyệt`);
  }
}
