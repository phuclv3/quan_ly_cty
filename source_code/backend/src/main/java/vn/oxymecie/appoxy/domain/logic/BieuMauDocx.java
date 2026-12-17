package vn.oxymecie.appoxy.domain.logic;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.apache.poi.xwpf.usermodel.IBodyElement;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.apache.poi.xwpf.usermodel.XWPFParagraph;
import org.apache.poi.xwpf.usermodel.XWPFRun;
import org.apache.poi.xwpf.usermodel.XWPFTable;
import org.apache.poi.xwpf.usermodel.XWPFTableCell;
import org.apache.poi.xwpf.usermodel.XWPFTableRow;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.CTRow;
import org.springframework.core.io.ClassPathResource;

/**
 * Điền biểu mẫu .docx: mẫu chứa {{khoa}} (giá trị đơn) và {{ds.khoa}} (đoạn / dòng bảng lặp theo danh sách ds).
 * Giữ nguyên định dạng của mẫu; placeholder bị Word tách ra nhiều run vẫn thay được. Giá trị có "\n" thành xuống dòng.
 */
public final class BieuMauDocx {
  private BieuMauDocx() {}

  private static final Pattern PH = Pattern.compile("\\{\\{\\s*([a-zA-Z0-9_.]+)\\s*}}");

  public static byte[] tao(String mau, Map<String, String> truong, Map<String, List<Map<String, String>>> ds) throws Exception {
    try (InputStream in = new ClassPathResource("mau/" + mau).getInputStream(); XWPFDocument doc = new XWPFDocument(in)) {
      lapDoan(doc, ds);
      lapBang(doc.getTables(), ds);
      thayTatCa(doc, truong);
      ByteArrayOutputStream out = new ByteArrayOutputStream();
      doc.write(out);
      return out.toByteArray();
    }
  }

  // ── Lặp đoạn văn (ngoài bảng) ───────────────────────────────────────────

  private static String lapCua(String text, Map<String, List<Map<String, String>>> ds) {
    Matcher m = PH.matcher(text);
    while (m.find()) {
      String k = m.group(1);
      int dot = k.indexOf('.');
      if (dot > 0 && ds.containsKey(k.substring(0, dot))) return k.substring(0, dot);
    }
    return null;
  }

  private static void lapDoan(XWPFDocument doc, Map<String, List<Map<String, String>>> ds) {
    List<XWPFParagraph> cacDoan = new ArrayList<>(doc.getParagraphs());
    for (XWPFParagraph p : cacDoan) {
      String ten = lapCua(text(p), ds);
      if (ten == null) continue;
      List<Map<String, String>> dong = ds.get(ten);
      for (Map<String, String> item : dong) {
        XWPFParagraph np = doc.insertNewParagraph(p.getCTP().newCursor());
        np.getCTP().set(p.getCTP().copy());
        thayDoan(np, k -> item.get(k.substring(ten.length() + 1)));
      }
      doc.removeBodyElement(doc.getPosOfParagraph(p));
    }
  }

  // ── Lặp dòng bảng ───────────────────────────────────────────────────────

  private static void lapBang(List<XWPFTable> bangs, Map<String, List<Map<String, String>>> ds) {
    for (XWPFTable t : bangs) {
      for (int i = 0; i < t.getRows().size(); i++) {
        XWPFTableRow r = t.getRow(i);
        String ten = lapCua(textDong(r), ds);
        if (ten == null) continue;
        List<Map<String, String>> dong = ds.get(ten);
        int vt = i;
        for (Map<String, String> item : dong) {
          CTRow copy = (CTRow) r.getCtRow().copy();
          XWPFTableRow nr = new XWPFTableRow(copy, t);
          // điền trước rồi mới thêm: addRow sao chép nội dung XML của dòng vào bảng
          thayDong(nr, k -> item.get(k.substring(ten.length() + 1)));
          t.addRow(nr, vt++);
        }
        t.removeRow(vt); // dòng mẫu gốc đã bị đẩy xuống sau các dòng mới
        i = vt - 1;
      }
    }
  }

  // ── Thay giá trị đơn ────────────────────────────────────────────────────

  private static void thayTatCa(XWPFDocument doc, Map<String, String> truong) {
    java.util.function.Function<String, String> f = k -> truong.get(k);
    for (IBodyElement e : doc.getBodyElements()) {
      if (e instanceof XWPFParagraph p) thayDoan(p, f);
      else if (e instanceof XWPFTable t) thayBang(t, f);
    }
    for (var h : doc.getHeaderList()) {
      for (XWPFParagraph p : h.getParagraphs()) thayDoan(p, f);
      for (XWPFTable t : h.getTables()) thayBang(t, f);
    }
    for (var ft : doc.getFooterList()) {
      for (XWPFParagraph p : ft.getParagraphs()) thayDoan(p, f);
      for (XWPFTable t : ft.getTables()) thayBang(t, f);
    }
  }

  private static void thayBang(XWPFTable t, java.util.function.Function<String, String> f) {
    for (XWPFTableRow r : t.getRows()) thayDong(r, f);
  }

  private static void thayDong(XWPFTableRow r, java.util.function.Function<String, String> f) {
    for (XWPFTableCell c : r.getTableCells()) {
      for (XWPFParagraph p : c.getParagraphs()) thayDoan(p, f);
      for (XWPFTable n : c.getTables()) thayBang(n, f);
    }
  }

  private static String textDong(XWPFTableRow r) {
    StringBuilder sb = new StringBuilder();
    for (XWPFTableCell c : r.getTableCells()) for (XWPFParagraph p : c.getParagraphs()) sb.append(text(p)).append('\n');
    return sb.toString();
  }

  /** Chỉ lấy chữ trong các thẻ w:t của các run (đúng với cách thay chữ bên dưới). */
  private static String text(XWPFParagraph p) {
    StringBuilder sb = new StringBuilder();
    for (XWPFRun r : cacRun(p)) sb.append(chuRun(r));
    return sb.toString();
  }

  /** Run lấy thẳng từ XML của đoạn (đoạn nhân bản không có danh sách run đã cache). */
  private static List<XWPFRun> cacRun(XWPFParagraph p) {
    List<XWPFRun> out = new ArrayList<>();
    for (var r : p.getCTP().getRList()) out.add(new XWPFRun(r, p));
    return out;
  }

  private static String chuRun(XWPFRun r) {
    StringBuilder sb = new StringBuilder();
    r.getCTR().getTList().forEach(t -> sb.append(t.getStringValue()));
    return sb.toString();
  }

  /** Thay mọi {{khoa}} trong đoạn, kể cả khi placeholder nằm trên nhiều run. */
  static void thayDoan(XWPFParagraph p, java.util.function.Function<String, String> f) {
    List<XWPFRun> runs = cacRun(p);
    if (runs.isEmpty()) return;
    String[] txt = new String[runs.size()];
    for (int i = 0; i < txt.length; i++) txt[i] = chuRun(runs.get(i));
    boolean[] doi = new boolean[txt.length];
    int tim = 0;
    while (true) {
      String all = String.join("", txt);
      Matcher m = PH.matcher(all);
      if (!m.find(tim)) break;
      String v = f.apply(m.group(1));
      if (v == null) v = "";
      int s = m.start(), e = m.end();
      int off = 0, rs = -1, re = -1;
      for (int i = 0; i < txt.length; i++) {
        int len = txt[i].length();
        if (rs < 0 && s < off + len) rs = i;
        if (e <= off + len) { re = i; break; }
        off += len;
      }
      if (rs < 0 || re < 0) break;
      int offRs = 0;
      for (int i = 0; i < rs; i++) offRs += txt[i].length();
      int offRe = 0;
      for (int i = 0; i < re; i++) offRe += txt[i].length();
      String truoc = txt[rs].substring(0, s - offRs);
      String sau = txt[re].substring(e - offRe);
      for (int i = rs + 1; i < re; i++) { txt[i] = ""; doi[i] = true; }
      if (rs == re) txt[rs] = truoc + v + sau;
      else { txt[rs] = truoc + v; txt[re] = sau; doi[re] = true; }
      doi[rs] = true;
      tim = truoc.length() + offRs + v.length();
    }
    for (int i = 0; i < txt.length; i++) if (doi[i]) ghi(runs.get(i), txt[i]);
  }

  private static void ghi(XWPFRun r, String s) {
    var ts = r.getCTR().getTList();
    while (ts.size() > 1) r.getCTR().removeT(ts.size() - 1);
    String[] dong = s.split("\n", -1);
    if (ts.isEmpty()) r.setText(dong[0], 0);
    else {
      ts.get(0).setStringValue(dong[0]);
      ts.get(0).setSpace(org.apache.xmlbeans.impl.xb.xmlschema.SpaceAttribute.Space.PRESERVE);
    }
    for (int i = 1; i < dong.length; i++) {
      r.addBreak();
      r.setText(dong[i], r.getCTR().sizeOfTArray());
    }
  }
}
