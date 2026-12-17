package vn.oxymecie.appoxy.common;

/** Đọc số tiền thành chữ tiếng Việt: 32400000 → "Ba mươi hai triệu, bốn trăm nghìn đồng". */
public final class SoChu {
  private SoChu() {}

  private static final String[] CHU = {"không", "một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín"};
  private static final String[] HANG = {"", "nghìn", "triệu", "tỷ", "nghìn tỷ", "triệu tỷ"};

  public static String tien(long so) {
    if (so == 0) return "Không đồng";
    String dau = so < 0 ? "Âm " : "";
    long n = Math.abs(so);
    int[] nhom = new int[HANG.length];
    int k = 0;
    for (; n > 0 && k < nhom.length; k++, n /= 1000) nhom[k] = (int) (n % 1000);
    StringBuilder sb = new StringBuilder();
    for (int i = k - 1; i >= 0; i--) {
      if (nhom[i] == 0) continue;
      // nhóm không phải nhóm đầu (cao nhất) mà < 100 thì đọc "không trăm"
      boolean daCoNhomTruoc = sb.length() > 0;
      String s = docNhom(nhom[i], daCoNhomTruoc);
      if (daCoNhomTruoc) sb.append(", ");
      sb.append(s);
      if (!HANG[i].isEmpty()) sb.append(' ').append(HANG[i]);
    }
    String out = sb + " đồng";
    return dau + Character.toUpperCase(out.charAt(0)) + out.substring(1);
  }

  private static String docNhom(int n, boolean daydu) {
    int tram = n / 100, chuc = (n / 10) % 10, don = n % 10;
    StringBuilder sb = new StringBuilder();
    if (tram > 0 || daydu) sb.append(CHU[tram]).append(" trăm");
    if (chuc > 1) {
      sb.append(sb.length() > 0 ? " " : "").append(CHU[chuc]).append(" mươi");
      if (don == 1) sb.append(" mốt");
      else if (don == 5) sb.append(" lăm");
      else if (don > 0) sb.append(' ').append(CHU[don]);
    } else if (chuc == 1) {
      sb.append(sb.length() > 0 ? " " : "").append("mười");
      if (don == 5) sb.append(" lăm");
      else if (don > 0) sb.append(' ').append(CHU[don]);
    } else if (don > 0) {
      if (tram > 0 || daydu) sb.append(" lẻ");
      sb.append(sb.length() > 0 ? " " : "").append(don == 5 && sb.length() > 0 ? "năm" : CHU[don]);
    }
    return sb.toString().trim();
  }
}
