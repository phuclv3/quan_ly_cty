package vn.oxymecie.appoxy.domain.logic;

import static vn.oxymecie.appoxy.domain.logic.BieuMauHdb.TRONG;
import static vn.oxymecie.appoxy.domain.logic.BieuMauHdb.an;
import static vn.oxymecie.appoxy.domain.logic.BieuMauHdb.ngayChu;
import static vn.oxymecie.appoxy.domain.logic.BieuMauHdb.or;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import vn.oxymecie.appoxy.common.Money;
import vn.oxymecie.appoxy.common.SoChu;
import vn.oxymecie.appoxy.common.Texts;
import vn.oxymecie.appoxy.domain.calc.Calc;
import vn.oxymecie.appoxy.domain.logic.BieuMauHdb.Tep;
import vn.oxymecie.appoxy.domain.model.Db;
import vn.oxymecie.appoxy.domain.model.DongHangMua;
import vn.oxymecie.appoxy.domain.model.DotTTMua;
import vn.oxymecie.appoxy.domain.model.HopDongMua;
import vn.oxymecie.appoxy.domain.model.NhaCungCap;

/**
 * Biểu mẫu của HĐ mua — dùng chung mẫu với HĐ bán nhưng đảo vai: Bên A (Bên mua) = công ty ta, Bên B (Bên bán) = nhà cung cấp.
 * Hệ thống chưa lưu tài khoản ngân hàng / người đại diện của NCC nên các dòng đó in chấm để điền tay.
 */
public final class BieuMauHdm {
  private BieuMauHdm() {}

  public static Tep hopDongHoacDonHang(HopDongMua m, Db db, LocalDate ngay, String loai) throws Exception {
    long sau = Math.round(Calc.hdmTongSauVAT(m));
    boolean hopDong = "hop-dong".equals(loai) || (!"don-hang".equals(loai) && BieuMauHdb.laHopDong(sau));
    CongTyBan a = CongTyBan.theoMa(m.getCongTy());
    Map<String, String> k = chung(m, db, ngay, a, sau);
    Map<String, List<Map<String, String>>> ds = new LinkedHashMap<>();
    ds.put("dot", dongDot(m, sau));
    ds.put("hang", dongHang(m));
    if (hopDong) {
      String giao = or(m.getThoiGianGiao());
      if (m.isCoTamUng()) giao += " Hiệu lực của Hợp đồng được xác định kể từ thời điểm Bên Bán nhận được tạm ứng của Bên Mua.";
      k.put("thoi_gian_giao", giao);
      return new Tep(BieuMauDocx.tao("hop-dong.docx", k, ds), "Hop-dong-mua_" + an(m.getSoHD()) + ".docx");
    }
    k.put("tieu_de", "ĐƠN ĐẶT HÀNG");
    k.put("nd", "đặt hàng");
    k.put("kinh_gui", k.get("b.ten"));
    k.put("cau_dan", a.ten() + " có nhu cầu đặt hàng tại quý công ty theo thông tin cụ thể dưới đây:");
    k.put("thoi_gian_giao", or(m.getThoiGianGiao()));
    return new Tep(BieuMauDocx.tao("don-hang.docx", k, ds), "Don-dat-hang_" + an(m.getSoHD()) + ".docx");
  }

  private static Map<String, String> chung(HopDongMua m, Db db, LocalDate ngay, CongTyBan a, long sau) {
    NhaCungCap n = db.getNcc().stream().filter(x -> x.getId().equals(m.getMaNCC())).findFirst().orElse(null);
    Map<String, String> k = new LinkedHashMap<>();
    a.vaoMap(k, "a");
    a.vaoMapCty(k);
    k.put("b.ten", Texts.nz(m.getTenNCC()).toUpperCase());
    k.put("b.daidien", n == null ? TRONG : or(n.getNguoiLienHe()));
    k.put("b.chucvu", TRONG);
    k.put("b.diachi", or(m.getDiaChi()));
    k.put("b.mst", or(m.getMst()));
    k.put("b.taikhoan", TRONG);
    k.put("b.nganhang", TRONG);
    k.put("b.nganhang_ten", TRONG);
    k.put("b.dienthoai", n == null ? TRONG : or(n.getDienThoai()));
    k.put("so_hd", or(m.getSoHD()));
    k.put("ve_viec", or(m.getVeViec()));
    String ky = m.getNgayKy() != null ? m.getNgayKy() : ngay.toString();
    k.put("ngay_ky", ngayChu(ky));
    k.put("noi_lap", a.noiLap());
    long truoc = Math.round(Calc.hdmTong(m));
    k.put("tong", Money.money(sau));
    k.put("tong_chu", SoChu.tien(sau) + "./.");
    k.put("truoc_vat", Money.money(truoc));
    k.put("vat", String.valueOf(m.getVat()));
    k.put("tien_vat", Money.money(sau - truoc));
    k.put("sau_vat", Money.money(sau));
    k.put("dia_diem_giao", Texts.blank(m.getDiaDiemGiao()) ? "Tại kho của " + a.ten() + ", " + a.diaChi() : m.getDiaDiemGiao().trim());
    k.put("nguoi_nhan", TRONG);
    k.put("so_dot", String.format("%02d", Math.max(1, m.getDotTT().size())));
    return k;
  }

  private static List<Map<String, String>> dongDot(HopDongMua m, long sau) {
    List<Map<String, String>> out = new ArrayList<>();
    for (DotTTMua d : m.getDotTT()) {
      boolean tamUng = d.getDot() == 1 && m.isCoTamUng();
      StringBuilder sb = new StringBuilder("Đợt ").append(d.getDot()).append(": ").append(tamUng ? "Tạm ứng " : "Thanh toán ");
      if (d.getTyLe() != null) sb.append(Money.num(d.getTyLe())).append("% tổng giá trị Hợp đồng (tương đương số tiền ");
      else sb.append("số tiền (");
      sb.append(Money.money(d.getSoTien())).append(" VNĐ)");
      if (d.getHanNgay() != null) sb.append(" trong vòng ").append(d.getHanNgay()).append(" ngày kể từ ngày Hợp đồng có hiệu lực");
      out.add(Map.of("mota", sb.append('.').toString()));
    }
    if (out.isEmpty()) out.add(Map.of("mota", "Thanh toán 100% tổng giá trị Hợp đồng (tương đương số tiền " + Money.money(sau) + " VNĐ)."));
    return out;
  }

  private static List<Map<String, String>> dongHang(HopDongMua m) {
    List<Map<String, String>> out = new ArrayList<>();
    int stt = 0;
    for (DongHangMua d : m.getChiTiet()) {
      StringBuilder ten = new StringBuilder(Texts.nz(d.getTenHang()));
      if (!Texts.blank(d.getThongSo())) ten.append('\n').append(d.getThongSo().trim());
      if (!Texts.blank(d.getGhiChu())) ten.append('\n').append(d.getGhiChu().trim());
      double thanhTien = Calc.thanhTienVND(d);
      Map<String, String> r = new LinkedHashMap<>();
      r.put("stt", String.valueOf(++stt));
      r.put("ten", ten.toString());
      r.put("dvt", Texts.nz(d.getDvt()));
      r.put("sl", Money.num(d.getSoLuong()));
      r.put("dongia", Money.money(d.getSoLuong() == 0 ? 0 : thanhTien / d.getSoLuong()));
      r.put("thanhtien", Money.money(thanhTien));
      out.add(r);
    }
    return out;
  }
}
