-- HĐ bán: đề nghị đưa HĐ từ Hoàn thành về Hiệu lực, chờ phê duyệt (NULL = không có đề nghị)
ALTER TABLE kd_hop_dong_ban
  ADD COLUMN yc_hieu_luc_nguoi  VARCHAR(64)  NULL COMMENT 'Người gửi đề nghị về Hiệu lực',
  ADD COLUMN yc_hieu_luc_luc    DATETIME(3) NULL COMMENT 'Thời điểm gửi đề nghị',
  ADD COLUMN yc_hieu_luc_ly_do  VARCHAR(1000) NULL COMMENT 'Lý do đề nghị';
