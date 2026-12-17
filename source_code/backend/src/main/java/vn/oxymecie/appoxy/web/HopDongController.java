package vn.oxymecie.appoxy.web;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import vn.oxymecie.appoxy.common.Dates;
import vn.oxymecie.appoxy.domain.logic.ToTrinhDocx;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import vn.oxymecie.appoxy.common.ApiException;
import vn.oxymecie.appoxy.domain.calc.Calc;
import vn.oxymecie.appoxy.domain.logic.HdbService;
import vn.oxymecie.appoxy.domain.logic.HdmService;
import vn.oxymecie.appoxy.domain.model.ChiPhiHD;
import vn.oxymecie.appoxy.domain.model.HopDongBan;
import vn.oxymecie.appoxy.domain.model.HopDongMua;
import vn.oxymecie.appoxy.domain.model.PhieuKho;
import vn.oxymecie.appoxy.domain.model.YeuCauXuatKho;
import vn.oxymecie.appoxy.domain.model.PhieuThuChi;
import vn.oxymecie.appoxy.web.dto.Req;

@Tag(name = "Hợp đồng", description = "Hợp đồng bán (HDB-01…13), đề nghị cấp vật tư, hợp đồng mua (HDM-01…10)")
@RestController
@RequestMapping("/api")
public class HopDongController {
  private final Cmd cmd;
  private final HdbService hdb;
  private final HdmService hdm;
  private final vn.oxymecie.appoxy.domain.logic.BaoCaoHdbService baoCao;

  public HopDongController(Cmd cmd, HdbService hdb, HdmService hdm, vn.oxymecie.appoxy.domain.logic.BaoCaoHdbService baoCao) {
    this.cmd = cmd;
    this.hdb = hdb;
    this.hdm = hdm;
    this.baoCao = baoCao;
  }

  // ═══════════════════════════ HĐ BÁN ════════════════════════════════

  @Operation(summary = "Danh sách HĐ bán", description = "Sale (quyền \"của mình\") chỉ thấy HĐ mình phụ trách.")
  @GetMapping("/hop-dong-ban")
  public PageResult<HopDongBan> dsHdb(@RequestParam(required = false) String q, @RequestParam(required = false) String trangThai,
      @RequestParam(required = false) String sale, @RequestParam(required = false) String maKH,
      @RequestParam(required = false) String tuNgay, @RequestParam(required = false) String denNgay,
      @RequestParam(defaultValue = "ngayKy,desc") String sort, @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "50") int size) {
    return PageResult.of(cmd.snapshot().getHopDongBan(), h -> PageResult.khop(q, h.getSoHD(), h.getTenKH(), h.getMst(), h.getGhiChu())
            && (trangThai == null || trangThai.equals(h.getTrangThai())) && (sale == null || sale.equals(h.getSale()))
            && (maKH == null || maKH.equals(h.getMaKH())) && PageResult.trongKhoang(h.getNgayKy(), tuNgay, denNgay),
        sort, Map.of("ngayKy", HopDongBan::getNgayKy, "soHD", HopDongBan::getSoHD, "tenKH", HopDongBan::getTenKH,
            "truocVAT", HopDongBan::getTruocVAT, "taoLuc", HopDongBan::getTaoLuc), page, size);
  }

  @Operation(summary = "Báo cáo kinh doanh HĐ bán",
      description = "KPI kèm so sánh cùng kỳ, giá trị ký theo tháng (OXY / Phú Tài), trạng thái, người phụ trách, tiến độ giao hàng / thu tiền, nhóm hàng, top HĐ. "
          + "Chỉ tính HĐ người dùng được xem; cần quyền xem giá trị HĐ (HDB-07). phapNhan: TAT_CA / OXY / PHU_TAI; soSanh: khong / cungKy.")
  @GetMapping("/bao-cao/hop-dong-ban")
  public vn.oxymecie.appoxy.domain.logic.BaoCaoHdbService.Dto baoCaoHdb(@RequestParam(defaultValue = "0") int nam,
      @RequestParam(required = false) Integer quy, @RequestParam(required = false) Integer thang,
      @RequestParam(defaultValue = "TAT_CA") String phapNhan, @RequestParam(defaultValue = "khong") String soSanh) {
    var raw = cmd.raw();
    var ctx = new vn.oxymecie.appoxy.domain.logic.Ctx(raw, Cmd.user().id(), java.time.Clock.systemUTC(), null, null);
    if (!ctx.canView(vn.oxymecie.appoxy.domain.perm.Perm.hdbTab3)) throw ApiException.forbidden("Bạn không có quyền xem giá trị HĐ bán");
    return baoCao.tao(cmd.snapshot(), raw, new vn.oxymecie.appoxy.domain.logic.BaoCaoHdbService.Loc(nam, quy, thang, phapNhan, soSanh),
        LocalDate.now(Dates.VN));
  }

  public record LocHdb(List<String> ids) {}

  public record TongThu(int soHD, long sauVAT, long daThu, long conPhaiThu) {}

  public record TongThuTheoPhapNhan(TongThu oxy, TongThu phuTai) {}

  @Operation(summary = "Tổng đã thu / còn phải thu của HĐ bán theo pháp nhân (OXY / Phú Tài)",
      description = "Pháp nhân theo cờ thuocPhuTai của HĐ. Không tính Báo giá và HĐ huỷ. Chỉ tính HĐ người dùng được xem; body.ids (tuỳ chọn) giới hạn trong các HĐ đang lọc. Cần quyền xem giá trị HĐ (HDB-07).")
  @PostMapping("/hop-dong-ban/tong-thu")
  public TongThuTheoPhapNhan tongThuHdb(@RequestBody(required = false) LocHdb loc) {
    var raw = cmd.raw();
    var ctx = new vn.oxymecie.appoxy.domain.logic.Ctx(raw, Cmd.user().id(), java.time.Clock.systemUTC(), null, null);
    if (!ctx.canView(vn.oxymecie.appoxy.domain.perm.Perm.hdbTab3)) throw ApiException.forbidden("Bạn không có quyền xem giá trị HĐ bán");
    var ids = loc == null || loc.ids() == null ? null : new java.util.HashSet<>(loc.ids());
    long[] oxy = new long[4], pt = new long[4]; // số HĐ, sau VAT, đã thu, còn phải thu
    for (HopDongBan h : cmd.snapshot().getHopDongBan()) {
      if (vn.oxymecie.appoxy.domain.model.TrangThai.BAO_GIA.equals(h.getTrangThai()) || vn.oxymecie.appoxy.domain.model.TrangThai.HUY.equals(h.getTrangThai())) continue;
      if (ids != null && !ids.contains(h.getId())) continue;
      Calc.HdbCalc c = Calc.hdbCalc(h, raw);
      long[] t = Boolean.TRUE.equals(h.getThuocPhuTai()) ? pt : oxy;
      t[0]++;
      t[1] += c.sauVAT();
      t[2] += c.daThu();
      t[3] += c.conPhaiThu();
    }
    return new TongThuTheoPhapNhan(new TongThu((int) oxy[0], oxy[1], oxy[2], oxy[3]), new TongThu((int) pt[0], pt[1], pt[2], pt[3]));
  }

  public record HdbChiTiet(HopDongBan hopDong, Calc.HdbCalc tinhToan, String trangThaiKeTiep) {}

  @Operation(summary = "Chi tiết HĐ bán + số liệu tự tính (giá trị sau VAT, thuế TNDN, đã thu, còn phải thu, giá vốn, hồ sơ thiếu)")
  @GetMapping("/hop-dong-ban/{id}")
  public HdbChiTiet chiTietHdb(@PathVariable String id) {
    HopDongBan h = cmd.snapshot().getHopDongBan().stream().filter(x -> x.getId().equals(id)).findFirst()
        .orElseThrow(() -> ApiException.notFound("Không tìm thấy HĐ"));
    var raw = cmd.raw();
    var ctx = new vn.oxymecie.appoxy.domain.logic.Ctx(raw, Cmd.user().id(), java.time.Clock.systemUTC(), null, null);
    return new HdbChiTiet(h, Calc.hdbCalc(h, raw), hdb.hdbKeTiep(ctx, h));
  }

  @Operation(summary = "Xuất Tờ trình chi phí kinh doanh (.docx) theo mẫu", description = "Điền số liệu HĐ đã lưu vào mẫu resources/mau/to-trinh.docx.")
  @GetMapping("/hop-dong-ban/{id}/to-trinh")
  public ResponseEntity<byte[]> toTrinhHdb(@PathVariable String id) throws Exception {
    HopDongBan h = cmd.snapshot().getHopDongBan().stream().filter(x -> x.getId().equals(id)).findFirst()
        .orElseThrow(() -> ApiException.notFound("Không tìm thấy HĐ"));
    return tepToTrinh(h);
  }

  @Operation(summary = "Xem thử Tờ trình (.docx) từ dữ liệu HĐ đang nhập — không lưu, không kiểm tra gì",
      description = "Dùng khi tạo HĐ mới hoặc đang sửa chưa lưu: gửi nguyên HĐ nháp, trả tờ trình theo số liệu đó.")
  @PostMapping("/hop-dong-ban/to-trinh")
  public ResponseEntity<byte[]> xemThuToTrinh(@RequestBody HopDongBan h) throws Exception {
    Cmd.user();
    if (h.getDotTT() == null) h.setDotTT(new java.util.ArrayList<>());
    if (h.getThamSoThue() == null) h.setThamSoThue(new vn.oxymecie.appoxy.domain.model.ThamSoThue());
    return tepToTrinh(h);
  }

  private ResponseEntity<byte[]> tepToTrinh(HopDongBan h) throws Exception {
    byte[] b = ToTrinhDocx.tao(h, Calc.hdbCalc(h, cmd.raw()), LocalDate.now(Dates.VN));
    String so = h.getSoHD() == null || h.getSoHD().isBlank() ? "bao-gia" : h.getSoHD().replaceAll("[\\\\/:*?\"<>|]", "-");
    return ResponseEntity.ok()
        .contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.wordprocessingml.document"))
        .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename("To-trinh_" + so + ".docx", StandardCharsets.UTF_8).build().toString())
        .body(b);
  }

  /** Lấy HĐ bán + db gốc cho các endpoint in; cần quyền xem giá trị HĐ (HDB-07). */
  private HopDongBan hdbDeIn(String id) {
    var ctx = new vn.oxymecie.appoxy.domain.logic.Ctx(cmd.raw(), Cmd.user().id(), java.time.Clock.systemUTC(), null, null);
    if (!ctx.canView(vn.oxymecie.appoxy.domain.perm.Perm.hdbTab3)) throw ApiException.forbidden("Không có quyền xem giá trị HĐ bán nên không in được biểu mẫu");
    return cmd.snapshot().getHopDongBan().stream().filter(x -> x.getId().equals(id)).findFirst()
        .orElseThrow(() -> ApiException.notFound("Không tìm thấy HĐ"));
  }

  /** Bản nháp đang nhập (chưa lưu): bổ sung phần thiếu để dùng như HĐ đã lưu. */
  private HopDongBan hdbNhapDeIn(HopDongBan h) {
    var ctx = new vn.oxymecie.appoxy.domain.logic.Ctx(cmd.raw(), Cmd.user().id(), java.time.Clock.systemUTC(), null, null);
    if (!ctx.canView(vn.oxymecie.appoxy.domain.perm.Perm.hdbTab3)) throw ApiException.forbidden("Không có quyền xem giá trị HĐ bán nên không in được biểu mẫu");
    if (h.getDotTT() == null) h.setDotTT(new java.util.ArrayList<>());
    if (h.getThamSoThue() == null) h.setThamSoThue(new vn.oxymecie.appoxy.domain.model.ThamSoThue());
    return h;
  }

  @Operation(summary = "In Hợp đồng / Đơn hàng bán từ dữ liệu HĐ đang nhập — không cần lưu trước")
  @PostMapping("/hop-dong-ban/in/hop-dong")
  public ResponseEntity<byte[]> inHopDongBanNhap(@RequestBody HopDongBan h, @RequestParam(defaultValue = "auto") String loai) throws Exception {
    var t = vn.oxymecie.appoxy.domain.logic.BieuMauHdb.hopDongHoacDonHang(hdbNhapDeIn(h), cmd.raw(), LocalDate.now(Dates.VN), loai);
    return tepDocx(t.data(), t.ten());
  }

  @Operation(summary = "In Đề nghị thanh toán một đợt từ dữ liệu HĐ đang nhập — không cần lưu trước")
  @PostMapping("/hop-dong-ban/in/de-nghi-thanh-toan")
  public ResponseEntity<byte[]> inDeNghiThanhToanNhap(@RequestBody HopDongBan h, @RequestParam int dot) throws Exception {
    var t = vn.oxymecie.appoxy.domain.logic.BieuMauHdb.deNghiThanhToan(hdbNhapDeIn(h), cmd.raw(), LocalDate.now(Dates.VN), dot);
    return tepDocx(t.data(), t.ten());
  }

  @Operation(summary = "In Hợp đồng / Đơn hàng bán (.docx) theo công ty đã chọn",
      description = "loai=auto (mặc định): tổng sau VAT ≥ 20 triệu in Hợp đồng, dưới đó in Đơn hàng; ép bằng loai=hop-dong | don-hang.")
  @GetMapping("/hop-dong-ban/{id}/in/hop-dong")
  public ResponseEntity<byte[]> inHopDongBan(@PathVariable String id, @RequestParam(defaultValue = "auto") String loai) throws Exception {
    var t = vn.oxymecie.appoxy.domain.logic.BieuMauHdb.hopDongHoacDonHang(hdbDeIn(id), cmd.raw(), LocalDate.now(Dates.VN), loai);
    return tepDocx(t.data(), t.ten());
  }

  @Operation(summary = "In Đề nghị thanh toán một đợt của HĐ bán (.docx)")
  @GetMapping("/hop-dong-ban/{id}/in/de-nghi-thanh-toan")
  public ResponseEntity<byte[]> inDeNghiThanhToan(@PathVariable String id, @RequestParam int dot) throws Exception {
    var t = vn.oxymecie.appoxy.domain.logic.BieuMauHdb.deNghiThanhToan(hdbDeIn(id), cmd.raw(), LocalDate.now(Dates.VN), dot);
    return tepDocx(t.data(), t.ten());
  }

  @Operation(summary = "In Biên bản giao hàng theo một yêu cầu xuất kho đã được kho chấp nhận (.docx)")
  @GetMapping("/hop-dong-ban/{id}/in/bien-ban-giao-hang")
  public ResponseEntity<byte[]> inBienBanGiaoHang(@PathVariable String id, @RequestParam String yc) throws Exception {
    var t = vn.oxymecie.appoxy.domain.logic.BieuMauHdb.bienBanGiaoHang(hdbDeIn(id), cmd.raw(), LocalDate.now(Dates.VN), yc);
    return tepDocx(t.data(), t.ten());
  }

  private ResponseEntity<byte[]> tepDocx(byte[] b, String ten) {
    return ResponseEntity.ok()
        .contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.wordprocessingml.document"))
        .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename(ten, StandardCharsets.UTF_8).build().toString())
        .body(b);
  }

  @Operation(summary = "Tạo HĐ bán / báo giá", description = "Trạng thái khởi đầu Báo giá; tham số thuế lấy theo cấu hình hiện hành.")
  @PostMapping("/hop-dong-ban")
  public CommandResponse<HopDongBan> taoHdb(@RequestBody HopDongBan h) {
    return cmd.run("HDB.tao", c -> {
      HopDongBan out = hdb.saveHdb(c, h, true);
      c.nhatKy("HopDongBan", out.getId(), out.getSoHD());
      return out;
    });
  }

  @Operation(summary = "Lưu HĐ bán (Tab 1 + Tab 3)", description = "Không đổi trạng thái; thực thu chỉ đổi qua ghi nhận thực thu.")
  @PutMapping("/hop-dong-ban/{id}")
  public CommandResponse<HopDongBan> suaHdb(@PathVariable String id, @RequestBody HopDongBan h) {
    DanhMucController.idPath(id, h, HopDongBan::getId, HopDongBan::setId);
    return cmd.run("HDB.sua", c -> {
      HopDongBan out = hdb.saveHdb(c, h, false);
      c.nhatKy("HopDongBan", id, out.getSoHD());
      return out;
    });
  }

  @Operation(summary = "Chuyển trạng thái kế tiếp (HDB-03)", description = "Báo giá → Hiệu lực → (Đang giao hàng tự chuyển) → Hoàn thành → Đã tất toán.")
  @PostMapping("/hop-dong-ban/{id}/chuyen-trang-thai")
  public CommandResponse<Void> chuyenHdb(@PathVariable String id, @Valid @RequestBody Req.ChuyenTrangThai r) {
    return cmd.run("HDB.chuyenTrangThai", c -> {
      hdb.chuyenTrangThaiHdb(c, id, r.toi());
      c.nhatKy("HopDongBan", id, "→ " + r.toi());
      return null;
    });
  }

  @Operation(summary = "Huỷ HĐ bán", description = "Chỉ khi chưa thu tiền, chưa xuất kho, không còn chi phí / đề nghị vật tư hiệu lực.")
  @PostMapping("/hop-dong-ban/{id}/huy")
  public CommandResponse<Void> huyHdb(@PathVariable String id, @Valid @RequestBody Req.LyDo r) {
    return cmd.run("HDB.huy", c -> {
      hdb.huyHdb(c, id, r.lyDo());
      c.nhatKy("HopDongBan", id, "Huỷ: " + r.lyDo());
      return null;
    });
  }

  @Operation(summary = "Mở lại HĐ đã tất toán (HDB-03-ML)")
  @PostMapping("/hop-dong-ban/{id}/mo-lai")
  public CommandResponse<Void> moLaiHdb(@PathVariable String id) {
    return cmd.run("HDB.moLai", c -> {
      hdb.moLaiHdb(c, id);
      c.nhatKy("HopDongBan", id, "Mở lại");
      return null;
    });
  }

  @Operation(summary = "Gửi đề nghị đưa HĐ Hoàn thành về Hiệu lực (chờ phê duyệt)")
  @PostMapping("/hop-dong-ban/{id}/yeu-cau-hieu-luc")
  public CommandResponse<Void> guiYcHieuLuc(@PathVariable String id, @Valid @RequestBody Req.LyDo r) {
    return cmd.run("HDB.ycHieuLuc", c -> {
      hdb.guiYeuCauVeHieuLuc(c, id, r.lyDo());
      c.nhatKy("HopDongBan", id, "Đề nghị về Hiệu lực: " + r.lyDo());
      return null;
    });
  }

  @Operation(summary = "Duyệt đề nghị về Hiệu lực (HDB-03-ML)")
  @PostMapping("/hop-dong-ban/{id}/yeu-cau-hieu-luc/duyet")
  public CommandResponse<Void> duyetYcHieuLuc(@PathVariable String id) {
    return cmd.run("HDB.duyetHieuLuc", c -> {
      hdb.xuLyYeuCauVeHieuLuc(c, id, true);
      c.nhatKy("HopDongBan", id, "Duyệt đề nghị về Hiệu lực");
      return null;
    });
  }

  @Operation(summary = "Từ chối đề nghị về Hiệu lực (HDB-03-ML)")
  @PostMapping("/hop-dong-ban/{id}/yeu-cau-hieu-luc/tu-choi")
  public CommandResponse<Void> tuChoiYcHieuLuc(@PathVariable String id) {
    return cmd.run("HDB.tuChoiHieuLuc", c -> {
      hdb.xuLyYeuCauVeHieuLuc(c, id, false);
      c.nhatKy("HopDongBan", id, "Từ chối đề nghị về Hiệu lực");
      return null;
    });
  }

  @Operation(summary = "Ghi nhận giao hàng → phiếu Xuất kho (HDB-04)", description = "Trừ theo lô chỉ định hoặc FIFO; chặn xuất quá tồn.")
  @PostMapping("/hop-dong-ban/{id}/giao-hang")
  public CommandResponse<PhieuKho> giaoHang(@PathVariable String id, @Valid @RequestBody Req.GiaoHang r) {
    return cmd.run("HDB.giaoHang", c -> {
      PhieuKho p = hdb.ghiNhanGiaoHang(c, id, r.ngay(), r.kho(), r.dong(), r.ghiChu());
      c.nhatKy("HopDongBan", id, "Giao hàng " + p.getSoPhieu());
      return p;
    });
  }

  @Operation(summary = "Gửi yêu cầu xuất kho và giao hàng sang Kho", description = "HĐ Hiệu lực; SL không vượt số còn phải giao (đã trừ yêu cầu đang Chờ kho).")
  @PostMapping("/hop-dong-ban/{id}/yeu-cau-xuat-kho")
  public CommandResponse<YeuCauXuatKho> guiYeuCauXuat(@PathVariable String id, @Valid @RequestBody Req.YeuCauXuat r) {
    return cmd.run("HDB.guiYeuCauXuat", c -> {
      YeuCauXuatKho y = hdb.guiYeuCauXuatKho(c, id, r.dong(), r.ghiChu());
      c.nhatKy("HopDongBan", id, "Gửi yêu cầu xuất kho " + y.getSoYC());
      return y;
    });
  }

  @Operation(summary = "Rút yêu cầu xuất kho (khi còn Chờ kho)")
  @PostMapping("/yeu-cau-xuat-kho/{id}/rut")
  public CommandResponse<Void> rutYeuCauXuat(@PathVariable String id) {
    return cmd.run("HDB.rutYeuCauXuat", c -> {
      hdb.rutYeuCauXuatKho(c, id);
      c.nhatKy("YeuCauXuatKho", id, "Rút yêu cầu");
      return null;
    });
  }

  @Operation(summary = "Ghi nhận thực thu một đợt (HDB-10) → phiếu Thu Chờ duyệt")
  @PostMapping("/hop-dong-ban/{id}/dot/{dot}/thuc-thu")
  public CommandResponse<PhieuThuChi> thucThu(@PathVariable String id, @PathVariable int dot, @Valid @RequestBody Req.ThucThu r) {
    return cmd.run("HDB.thucThu", c -> {
      PhieuThuChi p = hdb.ghiThucThu(c, id, dot, r.ngayThu(), r.soTienThu(), r.nguonTienNhan());
      c.nhatKy("HopDongBan", id, "Thực thu đợt " + dot + (p == null ? " — về quỹ Phú Tài" : " — " + p.getSoPhieu()));
      return p;
    });
  }

  @Operation(summary = "Lập đề nghị cấp vật tư (mỗi dòng thiếu = 1 đề nghị)")
  @PostMapping("/hop-dong-ban/{id}/de-nghi-vat-tu")
  public CommandResponse<List<String>> deNghi(@PathVariable String id, @Valid @RequestBody Req.DeNghi r) {
    return cmd.run("DNVT.tao", c -> {
      List<String> ids = hdb.taoDeNghiVatTu(c, id, r.dong(), r.ghiChu());
      c.nhatKy("HopDongBan", id, "Đề nghị vật tư " + ids.size() + " phiếu");
      return ids;
    });
  }

  @PostMapping("/de-nghi-vat-tu/{id}/huy")
  public CommandResponse<Void> huyDeNghi(@PathVariable String id, @Valid @RequestBody Req.LyDo r) {
    return cmd.run("DNVT.huy", c -> {
      hdb.huyDeNghiVatTu(c, id, r.lyDo());
      c.nhatKy("DeNghiVatTu", id, "Huỷ: " + r.lyDo());
      return null;
    });
  }

  // ═══════════════════════════ HĐ MUA ════════════════════════════════

  @GetMapping("/hop-dong-mua")
  public PageResult<HopDongMua> dsHdm(@RequestParam(required = false) String q, @RequestParam(required = false) String trangThai,
      @RequestParam(required = false) String maNCC, @RequestParam(required = false) Boolean thuocPhuTai,
      @RequestParam(required = false) String tuNgay, @RequestParam(required = false) String denNgay,
      @RequestParam(defaultValue = "ngayKy,desc") String sort, @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "50") int size) {
    return PageResult.of(cmd.snapshot().getHopDongMua(), m -> PageResult.khop(q, m.getSoHD(), m.getTenNCC(), m.getGhiChu())
            && (trangThai == null || trangThai.equals(m.getTrangThai())) && (maNCC == null || maNCC.equals(m.getMaNCC()))
            && (thuocPhuTai == null || thuocPhuTai == m.isThuocPhuTai()) && PageResult.trongKhoang(m.getNgayKy(), tuNgay, denNgay),
        sort, Map.of("ngayKy", HopDongMua::getNgayKy, "soHD", HopDongMua::getSoHD, "tenNCC", HopDongMua::getTenNCC), page, size);
  }

  public record HdmChiTiet(HopDongMua hopDong, Calc.HdmCalc tinhToan) {}

  @GetMapping("/hop-dong-mua/{id}")
  public HdmChiTiet chiTietHdm(@PathVariable String id) {
    HopDongMua m = cmd.snapshot().getHopDongMua().stream().filter(x -> x.getId().equals(id)).findFirst()
        .orElseThrow(() -> ApiException.notFound("Không tìm thấy HĐ"));
    return new HdmChiTiet(m, Calc.hdmCalc(m, cmd.raw()));
  }

  @Operation(summary = "In Hợp đồng / Đơn đặt hàng mua (.docx): Bên A = công ty đã chọn, Bên B = nhà cung cấp",
      description = "loai=auto: tổng sau VAT ≥ 20 triệu in Hợp đồng, dưới đó in Đơn đặt hàng; ép bằng loai=hop-dong | don-hang. Cần quyền HDM-08 (xem giá trị).")
  @GetMapping("/hop-dong-mua/{id}/in/hop-dong")
  public ResponseEntity<byte[]> inHopDongMua(@PathVariable String id, @RequestParam(defaultValue = "auto") String loai) throws Exception {
    var ctx = new vn.oxymecie.appoxy.domain.logic.Ctx(cmd.raw(), Cmd.user().id(), java.time.Clock.systemUTC(), null, null);
    if (!ctx.canView(vn.oxymecie.appoxy.domain.perm.Perm.hdmTab4)) throw ApiException.forbidden("Không có quyền xem giá trị HĐ mua nên không in được biểu mẫu");
    HopDongMua m = cmd.snapshot().getHopDongMua().stream().filter(x -> x.getId().equals(id)).findFirst()
        .orElseThrow(() -> ApiException.notFound("Không tìm thấy HĐ"));
    var t = vn.oxymecie.appoxy.domain.logic.BieuMauHdm.hopDongHoacDonHang(m, cmd.raw(), LocalDate.now(Dates.VN), loai);
    return tepDocx(t.data(), t.ten());
  }

  @Operation(summary = "In Hợp đồng / Đơn đặt hàng mua từ dữ liệu HĐ đang nhập — không cần lưu trước")
  @PostMapping("/hop-dong-mua/in/hop-dong")
  public ResponseEntity<byte[]> inHopDongMuaNhap(@RequestBody HopDongMua m, @RequestParam(defaultValue = "auto") String loai) throws Exception {
    var ctx = new vn.oxymecie.appoxy.domain.logic.Ctx(cmd.raw(), Cmd.user().id(), java.time.Clock.systemUTC(), null, null);
    if (!ctx.canView(vn.oxymecie.appoxy.domain.perm.Perm.hdmTab4)) throw ApiException.forbidden("Không có quyền xem giá trị HĐ mua nên không in được biểu mẫu");
    if (m.getDotTT() == null) m.setDotTT(new java.util.ArrayList<>());
    if (m.getChiTiet() == null) m.setChiTiet(new java.util.ArrayList<>());
    var t = vn.oxymecie.appoxy.domain.logic.BieuMauHdm.hopDongHoacDonHang(m, cmd.raw(), LocalDate.now(Dates.VN), loai);
    return tepDocx(t.data(), t.ten());
  }

  @PostMapping("/hop-dong-mua")
  public CommandResponse<HopDongMua> taoHdm(@RequestBody HopDongMua m) {
    return cmd.run("HDM.tao", c -> {
      HopDongMua out = hdm.saveHdm(c, m, true);
      c.nhatKy("HopDongMua", out.getId(), out.getSoHD());
      return out;
    });
  }

  @Operation(summary = "Lưu HĐ mua", description = "Người chỉ có quyền Tab 4 (HDM-08) chỉ sửa đợt trả NCC, hoá đơn, checklist, nhập tay tổng.")
  @PutMapping("/hop-dong-mua/{id}")
  public CommandResponse<HopDongMua> suaHdm(@PathVariable String id, @RequestBody HopDongMua m) {
    DanhMucController.idPath(id, m, HopDongMua::getId, HopDongMua::setId);
    return cmd.run("HDM.sua", c -> {
      HopDongMua out = hdm.saveHdm(c, m, false);
      c.nhatKy("HopDongMua", id, out.getSoHD());
      return out;
    });
  }

  @Operation(summary = "Chuyển trạng thái HĐ mua", description = "Nháp → Hiệu lực; Hiệu lực / đã nhận hàng / đã giao hàng → Đã tất toán; Huỷ.")
  @PostMapping("/hop-dong-mua/{id}/chuyen-trang-thai")
  public CommandResponse<Void> chuyenHdm(@PathVariable String id, @Valid @RequestBody Req.ChuyenTrangThai r) {
    return cmd.run("HDM.chuyenTrangThai", c -> {
      hdm.chuyenTrangThaiHdm(c, id, r.toi());
      c.nhatKy("HopDongMua", id, "→ " + r.toi());
      return null;
    });
  }

  @PostMapping("/hop-dong-mua/{id}/mo-lai")
  public CommandResponse<Void> moLaiHdm(@PathVariable String id) {
    return cmd.run("HDM.moLai", c -> {
      hdm.moLaiHdm(c, id);
      c.nhatKy("HopDongMua", id, "Mở lại");
      return null;
    });
  }

  @Operation(summary = "Nhập kho từ HĐ mua (HDM-06) → phiếu Nhập, mỗi dòng một lô")
  @PostMapping("/hop-dong-mua/{id}/nhap-kho")
  public CommandResponse<PhieuKho> nhapKho(@PathVariable String id, @Valid @RequestBody Req.NhapKho r) {
    return cmd.run("HDM.nhapKho", c -> {
      PhieuKho p = hdm.nhapKho(c, id, r.ngay(), r.kho(), r.dong(), r.ghiChu(), r.soHoaDon(), r.vat());
      c.nhatKy("HopDongMua", id, "Nhập kho " + p.getSoPhieu());
      return p;
    });
  }

  @Operation(summary = "Ghi nhận trả NCC một đợt (HDM-08) → phiếu Chi Chờ duyệt", description = "HĐ thuộc Phú Tài chỉ ghi số đã trả.")
  @PostMapping("/hop-dong-mua/{id}/dot/{dot}/tra-ncc")
  public CommandResponse<PhieuThuChi> traNcc(@PathVariable String id, @PathVariable int dot, @Valid @RequestBody Req.TraNCC r) {
    return cmd.run("HDM.traNCC", c -> {
      PhieuThuChi p = hdm.ghiTraNCC(c, id, dot, r.ngayTra(), r.soTienTra(), r.nguonTien());
      c.nhatKy("HopDongMua", id, "Trả NCC đợt " + dot);
      return p;
    });
  }
}
