package vn.oxymecie.appoxy.domain.logic;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.ByteArrayInputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.List;
import org.apache.poi.xwpf.extractor.XWPFWordExtractor;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.junit.jupiter.api.Test;
import vn.oxymecie.appoxy.common.ApiException;
import vn.oxymecie.appoxy.domain.model.Db;
import vn.oxymecie.appoxy.domain.model.DongHangBan;
import vn.oxymecie.appoxy.domain.model.DotTTBan;
import vn.oxymecie.appoxy.domain.model.HopDongBan;
import vn.oxymecie.appoxy.domain.model.KhachHang;
import vn.oxymecie.appoxy.domain.model.LoaiHang;
import vn.oxymecie.appoxy.domain.model.ThamSoThue;

class BieuMauHdbTest {
  private static HopDongBan hd(String congTy) {
    HopDongBan h = new HopDongBan();
    h.setId("HDB1");
    h.setSoHD("250916/HĐKT/OMV-TĐX");
    h.setMaKH("KH1");
    h.setTenKH("Công ty CP Công nghệ Môi trường Trái Đất Xanh");
    h.setMst("1101404258");
    h.setDiaChi("Lô 04HG-01, KCN Xuyên Á, Tây Ninh");
    h.setNgayKy("2025-09-16");
    h.setTruocVAT(30_000_000);
    h.setVat(8);
    h.setCoTamUng(true);
    h.setThamSoThue(new ThamSoThue());
    h.setCongTy(congTy);
    h.setVeViec("Cung cấp bình khí chuẩn");
    h.setThoiGianGiao("Từ 60-90 ngày kể từ ngày Hợp đồng có hiệu lực.");
    h.setDiaDiemGiao("Lô 04HG-01, KCN Xuyên Á, Tây Ninh");
    h.setDotTT(List.of(dot(1, 70, 22_680_000), dot(2, 30, 9_720_000)));
    h.setDongHang(List.of(new DongHangBan("1", "KC-O2", "Khí chuẩn O2\nNồng độ 5%", 1, 13_200_000, 0, null),
        new DongHangBan("2", "KC-MIX", "Khí chuẩn hỗn hợp SO2/NO/CO", 1, 16_800_000, 0, "Chai nhôm 8L")));
    return h;
  }

  private static DotTTBan dot(int n, double ty, long tien) {
    DotTTBan d = new DotTTBan();
    d.setDot(n);
    d.setTyLe(ty);
    d.setSoTien(tien);
    d.setHanNgay(5);
    return d;
  }

  private static Db db() {
    Db db = new Db();
    KhachHang kh = new KhachHang();
    kh.setId("KH1");
    kh.setNguoiLienHe("Ông ĐỖ HUY LỰC");
    kh.setChucVu("Giám Đốc");
    kh.setDienThoai("0903941187");
    db.getKhachHang().add(kh);
    for (String id : new String[] {"KC-O2", "KC-MIX"}) {
      LoaiHang l = new LoaiHang();
      l.setId(id);
      l.setDvt("Bình");
      db.getLoaiHang().add(l);
    }
    return db;
  }

  private static String text(byte[] b) throws Exception {
    try (XWPFDocument d = new XWPFDocument(new ByteArrayInputStream(b)); XWPFWordExtractor x = new XWPFWordExtractor(d)) {
      // mẫu Word lẫn chữ tổ hợp / dựng sẵn → chuẩn hoá NFC trước khi so sánh
      return java.text.Normalizer.normalize(x.getText(), java.text.Normalizer.Form.NFC);
    }
  }

  @Test
  void hopDongDienDuDuLieu() throws Exception {
    var t = BieuMauHdb.hopDong(hd("OXY"), db(), LocalDate.of(2026, 12, 17));
    String s = text(t.data());
    Files.write(Path.of(System.getProperty("java.io.tmpdir"), "kiem-tra-hop-dong.docx"), t.data());
    assertFalse(s.contains("{{"), "còn placeholder chưa thay: " + s.substring(Math.max(0, s.indexOf("{{") - 40), Math.min(s.length(), s.indexOf("{{") + 60)));
    assertTrue(s.contains("250916/HĐKT/OMV-TĐX"));
    try (XWPFDocument d = new XWPFDocument(new ByteArrayInputStream(t.data()))) {
      String foot = d.getFooterList().stream().map(f -> f.getText()).reduce("", String::concat);
      assertFalse(foot.contains("{{"), "footer còn placeholder: " + foot);
      assertTrue(java.text.Normalizer.normalize(foot, java.text.Normalizer.Form.NFC).contains("250916/HĐKT/OMV-TĐX"));
    }
    assertTrue(s.contains("CÔNG TY CỔ PHẦN OXYMECIE VIỆT NAM"));
    assertTrue(s.contains("03066014667788"));
    assertTrue(s.contains("ĐỖ HUY LỰC"));
    assertTrue(s.contains("32.400.000 VNĐ (Bằng chữ: Ba mươi hai triệu, bốn trăm nghìn đồng./.)"));
    assertTrue(s.contains("Đợt 1: Tạm ứng 70% tổng giá trị Hợp đồng (tương đương số tiền 22.680.000 VNĐ)"));
    assertTrue(s.contains("Đợt 2: Thanh toán 30%"));
    assertTrue(s.contains("Chia làm 02 đợt"));
    assertTrue(s.contains("Khí chuẩn hỗn hợp SO2/NO/CO"));
    assertTrue(s.contains("THUẾ VAT 8%"));
    assertTrue(s.contains("2.400.000"));
  }

  @Test
  void phuTaiDoiKhoiBenB() throws Exception {
    String s = text(BieuMauHdb.hopDong(hd("PT"), db(), LocalDate.of(2026, 12, 17)).data());
    assertTrue(s.contains("KHÍ PHÚ TÀI MIỀN NAM"));
    assertTrue(s.contains("1114444688888"));
    assertTrue(s.contains("Giấy ủy quyền số 01/2026/GUQ-PTGMN"));
    assertFalse(s.contains("03066014667788"));
  }

  @Test
  void chuaChonCongTyThiBaoLoi() {
    assertThrows(ApiException.class, () -> BieuMauHdb.hopDong(hd(null), db(), LocalDate.of(2026, 12, 17)));
  }

  @Test
  void nguongHaiMuoiTrieuSauVat() {
    assertTrue(BieuMauHdb.laHopDong(20_000_000));
    assertFalse(BieuMauHdb.laHopDong(19_999_999));
  }

  private static void ghi(String ten, byte[] b) throws Exception {
    Files.write(Path.of(System.getProperty("java.io.tmpdir"), ten), b);
  }

  private static void khongConPlaceholder(String s) {
    assertFalse(s.contains("{{"), "còn placeholder: " + s.substring(Math.max(0, s.indexOf("{{") - 40), Math.min(s.length(), s.indexOf("{{") + 60)));
  }

  @Test
  void donHangKoxy() throws Exception {
    HopDongBan h = hd("KOXY");
    h.setTruocVAT(5_700_000);
    var t = BieuMauHdb.hopDongHoacDonHang(h, db(), LocalDate.of(2026, 12, 17), "auto");
    ghi("kiem-tra-don-hang.docx", t.data());
    String s = text(t.data());
    khongConPlaceholder(s);
    assertTrue(t.ten().startsWith("Don-hang"));
    assertTrue(s.contains("CÔNG TY CỔ PHẦN KHÍ OXYMECIE"));
    assertTrue(s.contains("382888686"));
    assertTrue(s.contains("ĐƠN ĐẶT HÀNG"));
    assertTrue(s.contains("Tổng cộng: 6.156.000 VNĐ"));
  }

  @Test
  void tuChonHopDongTheoNguong() throws Exception {
    assertTrue(BieuMauHdb.hopDongHoacDonHang(hd("OXY"), db(), LocalDate.of(2026, 12, 17), "auto").ten().startsWith("Hop-dong"));
    assertTrue(BieuMauHdb.hopDongHoacDonHang(hd("OXY"), db(), LocalDate.of(2026, 12, 17), "don-hang").ten().startsWith("Don-hang"));
  }

  @Test
  void deNghiThanhToanDot2() throws Exception {
    var t = BieuMauHdb.deNghiThanhToan(hd("OXY"), db(), LocalDate.of(2026, 12, 17), 2);
    ghi("kiem-tra-de-nghi.docx", t.data());
    String s = text(t.data());
    khongConPlaceholder(s);
    assertTrue(s.contains("đợt 2 với giá trị 30% tổng giá trị hợp đồng"));
    assertTrue(s.contains("9.720.000 VNĐ (Bằng chữ: Chín triệu, bảy trăm hai mươi nghìn đồng)"));
    assertTrue(s.contains("03066014667788"));
    assertThrows(ApiException.class, () -> BieuMauHdb.deNghiThanhToan(hd("OXY"), db(), LocalDate.of(2026, 12, 17), 5));
  }

  @Test
  void bienBanGiaoHangChiKhiKhoDaXuat() throws Exception {
    Db db = db();
    var yc = new vn.oxymecie.appoxy.domain.model.YeuCauXuatKho();
    yc.setId("YC1");
    yc.setSoYC("YC-001");
    yc.setHdbId("HDB1");
    yc.setTrangThai("CHO_KHO");
    var dong = new vn.oxymecie.appoxy.domain.model.DongYeuCauXuat();
    dong.setLoaiHang("KC-O2");
    dong.setTenTrenHD("Khí chuẩn O2 5%");
    dong.setSoLuong(2);
    yc.getDong().add(dong);
    db.getYeuCauXuatKho().add(yc);
    assertThrows(ApiException.class, () -> BieuMauHdb.bienBanGiaoHang(hd("OXY"), db, LocalDate.of(2026, 12, 17), "YC1"));
    yc.setTrangThai("DA_XUAT_KHO");
    yc.setNgayGiao("2026-12-10");
    var t = BieuMauHdb.bienBanGiaoHang(hd("OXY"), db, LocalDate.of(2026, 12, 17), "YC1");
    ghi("kiem-tra-bbgh.docx", t.data());
    String s = text(t.data());
    khongConPlaceholder(s);
    assertTrue(s.contains("Khí chuẩn O2 5%"));
    assertTrue(s.contains("10 tháng 12 năm 2026"));
    assertTrue(s.contains("CÔNG TY CỔ PHẦN OXYMECIE VIỆT NAM"));
  }

  @Test
  void hopDongMuaDaoVai() throws Exception {
    var m = new vn.oxymecie.appoxy.domain.model.HopDongMua();
    m.setId("HDM1");
    m.setSoHD("261001/HĐMB/OMV-NCC");
    m.setMaNCC("NCC1");
    m.setTenNCC("Công ty CP Khí Công Nghiệp Thăng Long");
    m.setDiaChi("Phúc Yên, Vĩnh Phúc");
    m.setMst("2500000001");
    m.setNgayKy("2026-10-01");
    m.setVat(8);
    m.setCongTy("OXY");
    m.setCoTamUng(false);
    var d = new vn.oxymecie.appoxy.domain.model.DongHangMua();
    d.setTenHang("Khí chuẩn O2");
    d.setThongSo("Nồng độ 5%");
    d.setDvt("Bình");
    d.setSoLuong(10);
    d.setDonGia(2_000_000);
    d.setLoaiTien("VNĐ");
    d.setTyGia(1);
    m.getChiTiet().add(d);
    var dot = new vn.oxymecie.appoxy.domain.model.DotTTMua();
    dot.setDot(1);
    dot.setTyLe(100.0);
    dot.setSoTien(21_600_000);
    m.getDotTT().add(dot);
    var t = BieuMauHdm.hopDongHoacDonHang(m, db(), LocalDate.of(2026, 12, 17), "auto");
    ghi("kiem-tra-hdm.docx", t.data());
    String s = text(t.data());
    khongConPlaceholder(s);
    assertTrue(t.ten().startsWith("Hop-dong-mua")); // 20.000.000 + 8% = 21.600.000 ≥ 20 triệu
    assertTrue(s.contains("Bên A (Bên mua): CÔNG TY CỔ PHẦN OXYMECIE VIỆT NAM"));
    assertTrue(s.contains("Bên B (Bên bán): CÔNG TY CP KHÍ CÔNG NGHIỆP THĂNG LONG"));
    assertTrue(s.contains("21.600.000 VNĐ"));
    m.getChiTiet().get(0).setSoLuong(1);
    var dh = BieuMauHdm.hopDongHoacDonHang(m, db(), LocalDate.of(2026, 12, 17), "auto");
    assertTrue(dh.ten().startsWith("Don-dat-hang"));
    String sd = text(dh.data());
    khongConPlaceholder(sd);
    assertTrue(sd.contains("ĐƠN ĐẶT HÀNG"));
    assertTrue(sd.contains("có nhu cầu đặt hàng tại quý công ty"));
    m.setCongTy(null);
    assertThrows(ApiException.class, () -> BieuMauHdm.hopDongHoacDonHang(m, db(), LocalDate.of(2026, 12, 17), "auto"));
  }
}
