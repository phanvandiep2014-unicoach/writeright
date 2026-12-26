-- Phiếu đồng ý tham gia nghiên cứu bài viết (LLCE 2027 + LARC 2027). Trang: /phieu-nghien-cuu.
--
-- CHỈ THÊM, KHÔNG SỬA GÌ ĐANG CÓ. Chạy một lần trong Supabase → SQL Editor, staging trước rồi production.
-- Mỗi lần trả lời hoặc rút lại là MỘT DÒNG MỚI. Dòng mới nhất (id lớn nhất) là lựa chọn hiện tại,
-- các dòng cũ là bằng chứng. Vì vậy service role chỉ được đọc và thêm, không được sửa hay xóa.
-- Xóa tài khoản thì các dòng của người đó tự xóa theo (on delete cascade).

create table if not exists public.research_consents (
  id            bigint generated always as identity primary key,
  user_id       uuid not null references auth.users on delete cascade,
  status        text not null check (status in ('dong_y','duoi_18','tu_choi','rut_lai')),
  quote_ok      boolean not null default false,
  interview_ok  boolean not null default false,
  text_version  text not null,
  created_at    timestamptz not null default now(),
  constraint research_consents_o_phu check (status in ('dong_y','duoi_18') or not (quote_ok or interview_ok))
);

create index if not exists idx_research_consents_user on public.research_consents (user_id, id desc);

-- Không có policy nào: trình duyệt không đọc/ghi thẳng được, mọi thứ đi qua /api/phieu-nghien-cuu.
alter table public.research_consents enable row level security;
revoke all on public.research_consents from anon, authenticated, service_role;
grant select, insert on public.research_consents to service_role;
