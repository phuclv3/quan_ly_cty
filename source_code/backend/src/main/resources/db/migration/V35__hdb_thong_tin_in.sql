-- Thông tin phục vụ in Hợp đồng / Đơn hàng của HĐ bán
ALTER TABLE kd_hop_dong_ban
  ADD COLUMN ve_viec         VARCHAR(255) NULL COMMENT 'Hợp đồng "Về việc" (VD: Cung cấp bình khí chuẩn)',
  ADD COLUMN thoi_gian_giao  VARCHAR(500) NULL COMMENT 'Thời gian giao hàng ghi trên Hợp đồng / Đơn hàng',
  ADD COLUMN dia_diem_giao   VARCHAR(500) NULL COMMENT 'Địa điểm giao hàng ghi trên Hợp đồng / Đơn hàng';
