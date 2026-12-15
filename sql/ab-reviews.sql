-- Đợt so sánh bản chấm cũ (A1) và bản chấm mới (A2) với học viên thật (12/2026) — trang /so-sanh.
-- Mỗi dòng: một bài học viên nộp, kết quả của hai bản (đã xáo thứ tự thành A/B) và đánh giá của học viên.
-- Bật RLS, không có policy → chỉ service role (API /api/ab-review) đọc/ghi. Chạy lại an toàn.
-- Xoá bảng khi xong đợt so sánh: drop table public.ab_reviews;
create table if not exists public.ab_reviews (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewer text,                       -- tên học viên tự điền (không bắt buộc)
  user_id uuid,                        -- nếu học viên đang đăng nhập WriteRight
  task_type smallint not null check (task_type in (1, 2)),
  task_prompt text not null,
  essay_text text not null,
  a_version text not null,             -- 'a1' hoặc 'a2': bản nào hiện ở vị trí A
  b_version text not null,
  a_result jsonb,
  b_result jsonb,
  a_band numeric(3,1),
  b_band numeric(3,1),
  a_ms integer,                        -- thời gian chấm (ms)
  b_ms integer,
  preferred text check (preferred in ('A', 'B', 'same')),          -- bản hữu ích hơn
  fairer_band text check (fairer_band in ('A', 'B', 'same')),      -- điểm sát với cảm nhận/điểm thật hơn
  clearer_errors text check (clearer_errors in ('A', 'B', 'same')),-- sửa lỗi dễ hiểu hơn
  expected_band numeric(3,1),          -- band học viên nghĩ mình đạt / điểm giáo viên chấm (nếu có)
  comment text
);
create index if not exists ab_reviews_created_idx on public.ab_reviews (created_at);
alter table public.ab_reviews enable row level security;
