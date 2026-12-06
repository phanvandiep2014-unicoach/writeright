-- Audit CEO 07/12/2026 (P1-11) — làm cứng hàm trên Supabase. CHẠY TAY trong Supabase SQL Editor.
-- An toàn: chỉ đụng 5 hàm TRIGGER (không ai gọi qua API; trigger không cần quyền EXECUTE của người gọi)
-- và cố định search_path cho 3 hàm (thân hàm chỉ dùng bảng public / hàm pg_catalog).
--
-- CỐ Ý GIỮ NGUYÊN:
--   get_evaluation_by_share  — trang chia sẻ bài chấm công khai cần gọi khi chưa đăng nhập.
--   bms_is_staff / bms_role / bms_can_write_class — nằm trong RLS của profiles và bms_*; khách chưa đăng nhập
--   truy vấn các bảng đó vẫn phải đánh giá được policy (hàm trả false), thu quyền sẽ làm truy vấn LỖI.
--
-- Kiểm tra sau khi chạy: Supabase → Advisors → Security (cảnh báo "Public Can Execute SECURITY DEFINER"
-- còn 4 hàm giữ nguyên ở trên; "Function Search Path Mutable" hết).
-- Hoàn tác: GRANT EXECUTE ON FUNCTION ... TO anon, authenticated;  ALTER FUNCTION ... RESET search_path;

begin;
revoke execute on function public.advance_streak()            from public, anon, authenticated;
revoke execute on function public.bms_autolink_profile()      from public, anon, authenticated;
revoke execute on function public.handle_new_user()           from public, anon, authenticated;
revoke execute on function public.bms_check_booking_overlap() from public, anon, authenticated;
revoke execute on function public.bms_fee_status()            from public, anon, authenticated;

alter function public.handle_new_user()           set search_path = public, pg_temp;
alter function public.bms_check_booking_overlap() set search_path = public, pg_temp;
alter function public.bms_fee_status()            set search_path = public, pg_temp;
commit;

-- Thêm (không phải SQL): Supabase Dashboard → Authentication → Password security →
-- bật "Leaked password protection" (kiểm mật khẩu với HaveIBeenPwned; có thể cần gói Pro).
