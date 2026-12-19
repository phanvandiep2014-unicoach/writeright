-- ════════════════════════════════════════════════════════════════════
-- Gói lượt (Thử sức 49k, Writing 10 lượt 99k) + Laureate cho học viên trung tâm (99k/tháng)
-- 19/12/2026 · chạy một lần trong Supabase (project "Writeright") TRƯỚC khi deploy. Chạy lại an toàn.
-- Chỉ THÊM cột và nới ràng buộc: không xoá, không đổi dữ liệu cũ.
-- ════════════════════════════════════════════════════════════════════

-- 1. Sổ lượt mua một lần: số lượt còn lại + hạn dùng. Hết hạn thì lượt còn lại coi như 0.
alter table public.profiles add column if not exists paid_credits integer not null default 0;
alter table public.profiles add column if not exists paid_credits_expires_at timestamptz;

-- 2. Laureate cho học viên đang học: hạn riêng, không đụng tier/speak_plan mà /sso và cron
--    đồng bộ học viên ghi đè. Còn hạn = có quyền lợi Laureate (lib/membership.ts: hasLaureate).
alter table public.profiles add column if not exists laureate_upgrade_expires_at timestamptz;

-- 3. Gói Thử sức có 15 phút nói 14 ngày: thêm speak_plan 'trial' (Precisely: quota-rules.js).
alter table public.profiles drop constraint if exists profiles_speak_plan_check;
alter table public.profiles add constraint profiles_speak_plan_check
  check (speak_plan in ('free', 'trial', 'speak', 'speak_plus', 'scholar', 'laureate'));
alter table public.orders drop constraint if exists orders_speak_plan_check;
alter table public.orders add constraint orders_speak_plan_check
  check (speak_plan is null or speak_plan in ('trial', 'speak', 'speak_plus', 'scholar', 'laureate'));

-- 4. Các cột quyền lợi chỉ service role ghi (giống tier/speak_plan/member_plan):
--    sql/khoa-cot-va-han-dung.sql đã thu quyền update của authenticated, chỉ còn full_name, avatar_url, updated_at.
--    Không cấp thêm quyền nào ở đây.

-- Kiểm tra: phải ra 3 dòng.
select column_name from information_schema.columns
 where table_schema = 'public' and table_name = 'profiles'
   and column_name in ('paid_credits', 'paid_credits_expires_at', 'laureate_upgrade_expires_at');
