-- HĐ mua: công ty mua (Bên A trên biểu mẫu) + thông tin in Hợp đồng / Đơn hàng
ALTER TABLE kd_hop_dong_mua
  ADD COLUMN cong_ty         VARCHAR(10)  NULL COMMENT 'Công ty mua: PT=Phú Tài, OXY=OXYMECIE, KOXY=KHÍ OXYMECIE; NULL = chưa chọn',
  ADD COLUMN ve_viec         VARCHAR(255) NULL COMMENT 'Hợp đồng "Về việc"',
  ADD COLUMN thoi_gian_giao  VARCHAR(500) NULL COMMENT 'Thời gian giao hàng ghi trên Hợp đồng / Đơn hàng',
  ADD COLUMN dia_diem_giao   VARCHAR(500) NULL COMMENT 'Địa điểm giao hàng ghi trên Hợp đồng / Đơn hàng';

UPDATE kd_hop_dong_mua SET cong_ty = 'PT' WHERE thuoc_phu_tai = TRUE;
