/**
 * Gửi sự kiện WriteRight về bảng events chung của UNICOACH LMS (POST {LMS}/api/v1/events).
 * Audit CEO 07/12/2026 (P1-7): trước đây "chấm xong" chỉ được ghi từ trình duyệt nên mất ~85%
 * (tháng 12: 40 bài chấm nhưng chỉ 6 sự kiện). Giờ ghi phía máy chủ ngay khi bài được lưu.
 *
 * KHÔNG bao giờ ném lỗi ra ngoài và tự hủy sau 4 giây: chấm bài không được chậm hay hỏng vì LMS.
 * LMS chống trùng theo (app, id) nên gửi lại cùng id không tạo bản ghi đôi.
 */
type LmsEvent = {
  id: string;                    // khóa chống trùng, vd "eval:<uuid>"
  name: string;                  // vd "evaluate_done"
  ts?: string;
  student_code?: string | null;  // mã học viên LMS (profiles.lms_student_code) nếu có
  anon_id?: string | null;
  props?: Record<string, unknown>;
};

export async function sendLmsEvents(events: LmsEvent[]): Promise<boolean> {
  const base = (process.env.UNICOACH_LMS_URL || 'https://unicoach-bms-production.up.railway.app').replace(/\/+$/, '');
  const apiKey = process.env.UNICOACH_API_KEY;
  if (!base || !apiKey || !events.length) return false;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4000);
    const res = await fetch(`${base}/api/v1/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-API-Key': apiKey },
      body: JSON.stringify({ app: 'writeright', events: events.map(e => ({ ...e, student_code: e.student_code || undefined })) }),
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    if (!res.ok) { console.error('[lms-events] LMS từ chối:', res.status, (await res.text()).slice(0, 200)); return false; }
    return true;
  } catch (e: any) {
    console.error('[lms-events] lỗi gửi:', e?.message);
    return false;
  }
}
