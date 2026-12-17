package vn.oxymecie.appoxy.common;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

class SoChuTest {
  @Test
  void docSoTien() {
    assertEquals("Ba mươi hai triệu, bốn trăm nghìn đồng", SoChu.tien(32_400_000));
    assertEquals("Sáu triệu, một trăm năm mươi sáu nghìn đồng", SoChu.tien(6_156_000));
    assertEquals("Mười lăm triệu, tám trăm bảy mươi sáu nghìn đồng", SoChu.tien(15_876_000));
    assertEquals("Một triệu, không trăm lẻ năm đồng", SoChu.tien(1_000_005));
    assertEquals("Hai mươi mốt nghìn đồng", SoChu.tien(21_000));
    assertEquals("Không đồng", SoChu.tien(0));
  }
}
