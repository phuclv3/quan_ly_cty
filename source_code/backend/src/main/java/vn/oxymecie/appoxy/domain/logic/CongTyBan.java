package vn.oxymecie.appoxy.domain.logic;

import java.util.Map;
import vn.oxymecie.appoxy.common.ApiException;

/**
 * Thông tin pháp nhân bên ta để in biểu mẫu (nguồn: tai_lieu/note_update_4). Mã khớp HopDongBan.congTy:
 * PT = Phú Tài, OXY = OXYMECIE Việt Nam, KOXY = Khí OXYMECIE.
 */
public record CongTyBan(String ma, String ten, String daiDien, String chucVu, String diaChi, String mst, String taiKhoan, String nganHang,
                        String dienThoai, String vpMb, String vpMn, String website, String email) {

  public static final CongTyBan PT = new CongTyBan("PT", "CÔNG TY TNHH KỸ THUẬT CÔNG NGHIỆP KHÍ PHÚ TÀI MIỀN NAM",
      "Ông Trần Quý Vương", "Giám Đốc Điều Hành (Theo Giấy ủy quyền số 01/2026/GUQ-PTGMN ngày 25/07/2026)",
      "40/1C Dương Công Khi, Ấp 1, Xã Bà Điểm, TP Hồ Chí Minh, Việt Nam", "0316930876", "1114444688888",
      "Ngân hàng Quân Đội (MB Bank) – Chi nhánh Tây Sài Gòn", "", "", "", "", "");

  public static final CongTyBan OXY = new CongTyBan("OXY", "CÔNG TY CỔ PHẦN OXYMECIE VIỆT NAM", "Bà NGUYỄN LINH CHI", "Giám Đốc",
      "Số 56 đường Louis XII, KĐT mới Hoàng Văn Thụ, Phường Hoàng Mai, TP Hà Nội, Việt Nam", "0110414980", "03066014667788",
      "Ngân hàng TMCP Hàng Hải Việt Nam (MSB) – Chi nhánh Hà Nội.", "0705.171.788", "", "", "", "");

  public static final CongTyBan KOXY = new CongTyBan("KOXY", "CÔNG TY CỔ PHẦN KHÍ OXYMECIE", "Bà NGUYỄN LINH CHI", "Giám Đốc",
      "28 Phùng Khắc Khoan, Phường Tân Định, TP Hồ Chí Minh", "0319602961", "382888686",
      "Ngân hàng TMCP Quân Đội MBBank – Chi nhánh Điện Biên Phủ.", "0705.171.788",
      "Số 56, Đường Louis XII, KĐT Louis City, P. Hoàng Mai, Tp Hà Nội", "Số 28 Phùng Khắc Khoan, P. Tân Định, TPHCM",
      "www.oxymecie.vn", "oxymecie@gmail.com");

  /** Chưa chọn công ty → báo lỗi để người dùng chọn rồi mới in. */
  public static CongTyBan theoMa(String ma) {
    if (ma == null || ma.isBlank()) throw ApiException.invalid("HĐ chưa chọn công ty (Phú Tài / OXYMECIE / KHÍ OXYMECIE) — chọn ở tab Thông tin chung rồi lưu trước khi in");
    return switch (ma) {
      case "PT" -> PT;
      case "OXY" -> OXY;
      case "KOXY" -> KOXY;
      default -> throw ApiException.invalid("Mã công ty không hợp lệ: " + ma);
    };
  }

  /** Khối thông tin "b.*" hoặc "a.*" của biểu mẫu. */
  public void vaoMap(Map<String, String> m, String tienTo) {
    m.put(tienTo + ".ten", ten);
    m.put(tienTo + ".daidien", daiDien);
    m.put(tienTo + ".chucvu", chucVu);
    m.put(tienTo + ".diachi", diaChi);
    m.put(tienTo + ".mst", mst);
    m.put(tienTo + ".taikhoan", taiKhoan);
    m.put(tienTo + ".nganhang", nganHang);
    m.put(tienTo + ".dienthoai", dienThoai);
    m.put(tienTo + ".nganhang_ten", nganHang.replaceFirst("^Ngân hàng\\s+", "").replaceFirst("\\.$", ""));
  }

  /** Khối đầu trang "cty.*" của Đơn hàng / Đề nghị thanh toán / Biên bản giao hàng. */
  public void vaoMapCty(Map<String, String> m) {
    m.put("cty.ten", ten);
    m.put("cty.vpmb", vpMb.isBlank() ? diaChi : vpMb);
    m.put("cty.vpmn", vpMn);
    m.put("cty.tel", dienThoai);
    m.put("cty.web", website.isBlank() ? "www.oxymecie.vn" : website);
    m.put("cty.email", email.isBlank() ? "oxymecie@gmail.com" : email);
  }

  /** Ký hiệu công ty trong số văn bản: OMV, KOXY, PTGMN. */
  public String kyHieu() {
    return switch (ma) {
      case "PT" -> "PTGMN";
      case "KOXY" -> "KOXY";
      default -> "OMV";
    };
  }

  /** Nơi lập văn bản (suy theo địa chỉ công ty). */
  public String noiLap() {
    return "PT".equals(ma) ? "TP. Hồ Chí Minh" : "Hà Nội";
  }
}
