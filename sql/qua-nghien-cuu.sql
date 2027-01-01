-- Quà tham gia nghiên cứu (lib/qua-nghien-cuu.ts). CHỈ THÊM một cột, không sửa dữ liệu.
-- Chạy một lần trong Supabase TRƯỚC khi deploy. Chạy lại an toàn. Cần có sẵn sql/goi-luot-va-laureate-hv.sql.
-- Trình duyệt không ghi được cột này: sql/khoa-cot-va-han-dung.sql chỉ cho authenticated sửa full_name, avatar_url, updated_at.
alter table public.profiles add column if not exists research_gift_at timestamptz;
comment on column public.profiles.research_gift_at is
  'Thời điểm nhận quà tham gia nghiên cứu GẦN NHẤT. NULL = chưa nhận. Người nhận lượt chấm được cấp tiếp mỗi 30 ngày.';
