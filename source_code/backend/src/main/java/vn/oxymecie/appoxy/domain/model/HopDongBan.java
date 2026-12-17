package vn.oxymecie.appoxy.domain.model;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.ArrayList;
import java.util.List;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** Hợp đồng bán (HDB-01…13). */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class HopDongBan {
  private String id;
  private String soHD;
  private String maKH;
  private String tenKH;
  private String mst;
  private String diaChi;
  private String ngayKy;
  private String ngayHieuLuc;
  private String trangThai;
  private String sale;
  private String ghiChu;
  private long truocVAT;
  private int vat;
  private long thucTeTruocVAT;
  private ThamSoThue thamSoThue = new ThamSoThue();
  private List<DotTTBan> dotTT = new ArrayList<>();
  private List<DongHangBan> dongHang;
  private Boolean coTamUng;
  private Long phatHD;
  private String lyDoPhat;
  private String lyDoHuy;
  private String ghiChuHoSoThieu;
  private String taoLuc;
  @JsonProperty("import")
  private Boolean laImport;
  /** Phân loại: HĐ bán thuộc Phú Tài. */
  private Boolean thuocPhuTai;
  /** HĐ Phú Tài: tỷ lệ % LN trước thuế OXY được hưởng (null = mặc định 70). */
  private Double ptTyLeOxy;
  /** Thuế TNDN nhập tay: thuế suất phẳng 0..1 × chênh lệch. null = tính theo công thức. */
  private Double tyLeThueTay;
  /** Công ty bán (in biểu mẫu): PT = Phú Tài, OXY = OXYMECIE, KOXY = KHÍ OXYMECIE; null = chưa chọn. */
  private String congTy;
  /** Thông tin in Hợp đồng / Đơn hàng. */
  private String veViec;
  private String thoiGianGiao;
  private String diaDiemGiao;
  /** Đề nghị đưa HĐ từ Hoàn thành về Hiệu lực, chờ phê duyệt (cả 3 null = không có đề nghị). */
  private String ycHieuLucNguoi;
  private String ycHieuLucLuc;
  private String ycHieuLucLyDo;
}
