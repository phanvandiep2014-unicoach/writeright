-- ════════════════════════════════════════════════════════════════════
-- Laureate: "Sửa và chấm lại một đoạn" (21/12/2026). Chạy một lần trong Supabase (project "Writeright").
-- Mỗi lần chấm lại một đoạn là 1 lượt của gói (Phan chốt 19/12): lib/grading.ts cộng bảng này vào
-- hạn mức hội viên 30 ngày. Chỉ máy chủ (service role) ghi; học viên chỉ đọc bản của mình.
-- ════════════════════════════════════════════════════════════════════
create table if not exists public.paragraph_regrades (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  evaluation_id uuid not null references public.evaluations(id) on delete cascade,
  paragraph_index integer not null,
  original text not null,
  revised text not null,
  result jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists paragraph_regrades_user_time on public.paragraph_regrades (user_id, created_at desc);
create index if not exists paragraph_regrades_eval on public.paragraph_regrades (evaluation_id);
alter table public.paragraph_regrades enable row level security;
drop policy if exists "doc ban cua minh" on public.paragraph_regrades;
create policy "doc ban cua minh" on public.paragraph_regrades for select using (auth.uid() = user_id);
revoke insert, update, delete on public.paragraph_regrades from anon, authenticated;

select count(*) as so_dong from public.paragraph_regrades;   -- chạy xong phải ra 0 (bảng mới)
