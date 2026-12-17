-- Phân loại 3 công ty cho HĐ bán: PT = Phú Tài, OXY = CTCP OXYMECIE Việt Nam, KOXY = CTCP Khí OXYMECIE.
ALTER TABLE kd_hop_dong_ban
  ADD COLUMN cong_ty VARCHAR(10) NULL COMMENT 'Công ty bán: PT=Phú Tài, OXY=OXYMECIE, KOXY=KHÍ OXYMECIE; NULL = chưa chọn';

UPDATE kd_hop_dong_ban SET cong_ty = 'PT' WHERE thuoc_phu_tai = TRUE;
UPDATE kd_hop_dong_ban SET cong_ty = 'OXY'  WHERE cong_ty IS NULL AND so_hd LIKE '%/OMV-%';
UPDATE kd_hop_dong_ban SET cong_ty = 'KOXY' WHERE cong_ty IS NULL AND so_hd LIKE '%/KOXY%';
