-- Lượt chấm tặng khi kể chuyện học trên LMS (lib/qua-phong-van.ts). CHỈ THÊM một cột, không sửa dữ liệu.
-- Chạy một lần trong Supabase TRƯỚC khi deploy. Chạy lại an toàn.
-- Trình duyệt không ghi được cột này: sql/khoa-cot-va-han-dung.sql chỉ cho authenticated sửa full_name, avatar_url, updated_at.
alter table public.profiles add column if not exists interview_credits_granted integer not null default 0;
comment on column public.profiles.interview_credits_granted is
  'Tổng lượt chấm đã cấp từ phỏng vấn trên LMS (cờ interview_credits trong token SSO). /sso chỉ cộng phần chênh.';
