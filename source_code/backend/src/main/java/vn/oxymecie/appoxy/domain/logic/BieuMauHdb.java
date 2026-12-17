package vn.oxymecie.appoxy.domain.logic;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import vn.oxymecie.appoxy.common.ApiException;
import vn.oxymecie.appoxy.common.Money;
import vn.oxymecie.appoxy.common.SoChu;
import vn.oxymecie.appoxy.common.Texts;
import vn.oxymecie.appoxy.domain.calc.Calc;
import vn.oxymecie.appoxy.domain.model.Db;
import vn.oxymecie.appoxy.domain.model.DongHangBan;
import vn.oxymecie.appoxy.domain.model.DotTTBan;
import vn.oxymecie.appoxy.domain.model.HopDongBan;
import vn.oxymecie.appoxy.domain.model.KhachHang;
import vn.oxymecie.appoxy.domain.model.LoaiHang;
import vn.oxymecie.appoxy.domain.model.TrangThai;
import vn.oxymecie.appoxy.domain.model.YeuCauXuatKho;

/** Dữ liệu điền biểu mẫu từ một HĐ bán: Hợp đồng, Đơn hàng, Đề nghị thanh toán, Biên bản giao hàng. */
public final class BieuMauHdb {
  private BieuMauHdb() {}

  /** Ngưỡng tổng giá trị (sau VAT) từ đây trở lên in Hợp đồng, dưới đây in Đơn hàng. */
  public static final long NGUONG_HOP_DONG = 20_000_000L;

  static final String TRONG = "……………………";

  public static boolean laHopDong(long sauVat) {
    return sauVat >= NGUONG_HOP_DONG;
  }

  public record Tep(byte[] data, String ten) {}

  /** loai: "auto" (theo ngưỡng 20 triệu sau VAT), "hop-dong" hoặc "don-hang". */
  public static Tep hopDongHoacDonHang(HopDongBan h, Db db, LocalDate ngay, String loai) throws Exception {
    Calc.HdbCalc c = Calc.hdbCalc(h, db);
    boolean hopDong = "hop-dong".equals(loai) || (!"don-hang".equals(loai) && laHopDong(c.sauVAT()));
    return hopDong ? hopDong(h, db, ngay) : donHang(h, db, ngay);
  }

  /** Khối dữ liệu dùng chung: a = khách (Bên mua), b = công ty bán (Bên bán), tiền và đợt thanh toán. */
  private static Map<String, String> chung(HopDongBan h, Db db, LocalDate ngay, Calc.HdbCalc c) {
    CongTyBan b = CongTyBan.theoMa(h.getCongTy());
    KhachHang kh = db.getKhachHang().stream().filter(x -> x.getId().equals(h.getMaKH())).findFirst().orElse(null);
    Map<String, String> m = new LinkedHashMap<>();
    b.vaoMap(m, "b");
    b.vaoMapCty(m);
    m.put("a.ten", Texts.nz(h.getTenKH()).toUpperCase());
    m.put("a.daidien", kh == null ? TRONG : or(kh.getNguoiLienHe()));
    m.put("a.chucvu", kh == null ? TRONG : or(kh.getChucVu()));
    m.put("a.diachi", or(h.getDiaChi()));
    m.put("a.mst", or(h.getMst()));
    m.put("a.dienthoai", kh == null ? TRONG : or(kh.getDienThoai()));
    m.put("so_hd", or(h.getSoHD()));
    m.put("ve_viec", or(h.getVeViec()));
    m.put("ngay_ky", ngayChu(h.getNgayKy() != null ? h.getNgayKy() : ngay.toString()));
    m.put("ngay_hd", ngayChu(h.getNgayKy() != null ? h.getNgayKy() : ngay.toString()).replace(" tháng ", "/").replace(" năm ", "/"));
    m.put("noi_lap", b.noiLap());
    long truoc = h.getTruocVAT();
    m.put("tong", Money.money(c.sauVAT()));
    m.put("tong_chu", SoChu.tien(c.sauVAT()) + "./.");
    m.put("truoc_vat", Money.money(truoc));
    m.put("vat", String.valueOf(h.getVat()));
    m.put("tien_vat", Money.money(c.sauVAT() - truoc));
    m.put("sau_vat", Money.money(c.sauVAT()));
    m.put("dia_diem_giao", or(h.getDiaDiemGiao()));
    m.put("nguoi_nhan", kh == null ? TRONG : or(kh.getNguoiLienHe()));
    m.put("so_dot", String.format("%02d", Math.max(1, h.getDotTT().size())));
    return m;
  }

  /** Hợp đồng (Bên A = khách mua, Bên B = công ty bán). */
  public static Tep hopDong(HopDongBan h, Db db, LocalDate ngay) throws Exception {
    Calc.HdbCalc c = Calc.hdbCalc(h, db);
    Map<String, String> m = chung(h, db, ngay, c);
    String giao = or(h.getThoiGianGiao());
    if (Boolean.TRUE.equals(h.getCoTamUng()))
      giao += " Hiệu lực của Hợp đồng được xác định kể từ thời điểm Bên Bán nhận được tạm ứng của Bên Mua.";
    m.put("thoi_gian_giao", giao);
    Map<String, List<Map<String, String>>> ds = new LinkedHashMap<>();
    ds.put("dot", dongDot(h, c.sauVAT()));
    ds.put("hang", dongHang(h, db));
    return new Tep(BieuMauDocx.tao("hop-dong.docx", m, ds), "Hop-dong_" + an(h.getSoHD()) + ".docx");
  }

  /** Đơn hàng bán (dưới 20 triệu): công ty gửi khách; thông tin chuyển khoản là của công ty bán. */
  public static Tep donHang(HopDongBan h, Db db, LocalDate ngay) throws Exception {
    Calc.HdbCalc c = Calc.hdbCalc(h, db);
    Map<String, String> m = chung(h, db, ngay, c);
    m.put("tieu_de", "ĐƠN ĐẶT HÀNG");
    m.put("nd", "đặt hàng");
    m.put("kinh_gui", m.get("a.ten"));
    m.put("cau_dan", m.get("b.ten") + " xin gửi tới quý công ty đơn hàng cung cấp hàng hóa theo thông tin cụ thể dưới đây:");
    m.put("thoi_gian_giao", or(h.getThoiGianGiao()));
    Map<String, List<Map<String, String>>> ds = new LinkedHashMap<>();
    ds.put("dot", dongDot(h, c.sauVAT()));
    ds.put("hang", dongHang(h, db));
    return new Tep(BieuMauDocx.tao("don-hang.docx", m, ds), "Don-hang_" + an(h.getSoHD()) + ".docx");
  }

  /** Công văn đề nghị thanh toán một đợt của HĐ bán. */
  public static Tep deNghiThanhToan(HopDongBan h, Db db, LocalDate ngay, int dot) throws Exception {
    DotTTBan d = h.getDotTT().stream().filter(x -> x.getDot() == dot).findFirst()
        .orElseThrow(() -> ApiException.invalid("HĐ không có đợt thanh toán " + dot));
    Calc.HdbCalc c = Calc.hdbCalc(h, db);
    Map<String, String> m = chung(h, db, ngay, c);
    CongTyBan b = CongTyBan.theoMa(h.getCongTy());
    boolean tamUng = dot == 1 && Boolean.TRUE.equals(h.getCoTamUng());
    String ten = (tamUng ? "tạm ứng đợt " : "đợt ") + dot;
    m.put("so_cv", "        /" + ngay.getYear() + "/CV-" + b.kyHieu());
    m.put("vv", "Đề nghị thanh toán " + ten + " theo Hợp đồng số " + m.get("so_hd"));
    m.put("ngay_in", ngayChu(ngay.toString()));
    m.put("tinh_hinh", tamUng ? "Hợp đồng đã được ký kết." : "Công ty đã thực hiện hợp đồng theo tiến độ.");
    String muc = d.getTyLe() != null
        ? "thanh toán " + ten + " với giá trị " + Money.num(d.getTyLe()) + "% tổng giá trị hợp đồng (đã bao gồm thuế GTGT), tương ứng với số tiền: "
        : "thanh toán " + ten + " với số tiền: ";
    m.put("de_nghi", muc + Money.money(d.getSoTien()) + " VNĐ (Bằng chữ: " + SoChu.tien(d.getSoTien()) + ").");
    return new Tep(BieuMauDocx.tao("de-nghi-thanh-toan.docx", m, Map.of()), "De-nghi-thanh-toan-dot-" + dot + "_" + an(h.getSoHD()) + ".docx");
  }

  /** Biên bản giao hàng theo một yêu cầu xuất kho đã được kho chấp nhận (Đã xuất kho / Đã giao hàng). */
  public static Tep bienBanGiaoHang(HopDongBan h, Db db, LocalDate ngay, String ycId) throws Exception {
    YeuCauXuatKho yc = db.getYeuCauXuatKho().stream().filter(x -> x.getId().equals(ycId) && h.getId().equals(x.getHdbId())).findFirst()
        .orElseThrow(() -> ApiException.notFound("Không tìm thấy yêu cầu xuất kho của HĐ này"));
    if (!TrangThai.DA_XUAT_KHO.equals(yc.getTrangThai()) && !TrangThai.DA_GIAO_HANG.equals(yc.getTrangThai()))
      throw ApiException.invalid("Yêu cầu xuất kho " + yc.getSoYC() + " chưa được kho chấp nhận xuất — chỉ in biên bản khi đã xuất kho");
    Map<String, String> m = chung(h, db, ngay, Calc.hdbCalc(h, db));
    CongTyBan b = CongTyBan.theoMa(h.getCongTy());
    m.put("so_bb", "        /" + ngay.getYear() + "/BGHH-" + b.kyHieu());
    m.put("loai_ct", "Hợp đồng kinh tế");
    String giao = !Texts.blank(yc.getNgayGiao()) ? yc.getNgayGiao() : yc.getNgayXuat();
    m.put("ngay_giao", giao == null ? "      tháng      năm " + ngay.getYear() : ngayChu(giao));
    List<Map<String, String>> hang = new ArrayList<>();
    int stt = 0;
    for (var d : yc.getDong()) {
      LoaiHang lh = db.getLoaiHang().stream().filter(x -> x.getId().equals(d.getLoaiHang())).findFirst().orElse(null);
      StringBuilder ten = new StringBuilder(Texts.blank(d.getTenTrenHD()) ? (lh == null ? Texts.nz(d.getLoaiHang()) : Texts.nz(lh.getTen())) : d.getTenTrenHD());
      if (lh != null && !Texts.blank(lh.getMoTa())) ten.append('\n').append(lh.getMoTa().trim());
      if (lh != null && (!Texts.blank(lh.getVatLieu()) || !Texts.blank(lh.getTheTich()))) {
        String vo = (Texts.blank(lh.getVatLieu()) ? "" : "Chai " + lh.getVatLieu().trim().toLowerCase() + " ") + Texts.nz(lh.getTheTich()).trim();
        ten.append('\n').append(vo.trim());
      }
      if (!Texts.blank(d.getGhiChu())) ten.append('\n').append(d.getGhiChu().trim());
      Map<String, String> r = new LinkedHashMap<>();
      r.put("stt", String.valueOf(++stt));
      r.put("ten", ten.toString());
      r.put("model", "");
      r.put("dvt", lh == null ? "" : Texts.nz(lh.getDvt()));
      r.put("sl", Money.num(d.getSoLuong()));
      r.put("xuatxu", ""); // hệ thống chưa lưu xuất xứ / nhãn hiệu
      hang.add(r);
    }
    return new Tep(BieuMauDocx.tao("bien-ban-giao-hang.docx", m, Map.of("hang", hang)), "Bien-ban-giao-hang_" + an(yc.getSoYC()) + ".docx");
  }

  private static List<Map<String, String>> dongDot(HopDongBan h, long sauVat) {
    List<Map<String, String>> out = new ArrayList<>();
    List<DotTTBan> dots = h.getDotTT();
    for (DotTTBan d : dots) {
      boolean tamUng = d.getDot() == 1 && Boolean.TRUE.equals(h.getCoTamUng());
      StringBuilder sb = new StringBuilder("Đợt ").append(d.getDot()).append(": ").append(tamUng ? "Tạm ứng " : "Thanh toán ");
      if (d.getTyLe() != null) sb.append(Money.num(d.getTyLe())).append("% tổng giá trị Hợp đồng (tương đương số tiền ");
      else sb.append("số tiền (");
      sb.append(Money.money(d.getSoTien())).append(" VNĐ)");
      if (d.getHanNgay() != null) sb.append(" trong vòng ").append(d.getHanNgay()).append(" ngày kể từ ngày Hợp đồng có hiệu lực");
      sb.append('.');
      out.add(Map.of("mota", sb.toString()));
    }
    if (out.isEmpty()) out.add(Map.of("mota", "Thanh toán 100% tổng giá trị Hợp đồng (tương đương số tiền " + Money.money(sauVat) + " VNĐ)."));
    return out;
  }

  private static List<Map<String, String>> dongHang(HopDongBan h, Db db) {
    List<Map<String, String>> out = new ArrayList<>();
    int stt = 0;
    for (DongHangBan d : h.getDongHang() == null ? List.<DongHangBan>of() : h.getDongHang()) {
      LoaiHang lh = db.getLoaiHang().stream().filter(x -> x.getId().equals(d.getLoaiHang())).findFirst().orElse(null);
      StringBuilder ten = new StringBuilder(Texts.nz(d.getTenHang()));
      if (!Texts.blank(d.getGhiChu())) ten.append('\n').append(d.getGhiChu().trim());
      Map<String, String> r = new LinkedHashMap<>();
      r.put("stt", String.valueOf(++stt));
      r.put("ten", ten.toString());
      r.put("dvt", lh == null ? "" : Texts.nz(lh.getDvt()));
      r.put("sl", Money.num(d.getSoLuong()));
      r.put("dongia", Money.money(d.getDonGia()));
      r.put("thanhtien", Money.money(d.getSoLuong() * d.getDonGia()));
      out.add(r);
    }
    return out;
  }

  /** "2025-09-16" → "16 tháng 09 năm 2025". */
  static String ngayChu(String iso) {
    if (iso == null || iso.length() < 10) return "…… tháng …… năm ……";
    return iso.substring(8, 10) + " tháng " + iso.substring(5, 7) + " năm " + iso.substring(0, 4);
  }

  static String or(String s) {
    return Texts.blank(s) ? TRONG : s.trim();
  }

  static String an(String s) {
    return Texts.blank(s) ? "bao-gia" : s.replaceAll("[\\\\/:*?\"<>|]", "-");
  }
}
