/**
 * Phiếu thông tin và đồng ý tham gia nghiên cứu bài viết WriteRight (LLCE 2027 + LARC 2027).
 * Cùng nội dung với phiếu trên LMS (Unicoach-bms: server/phieu-nghien-cuu.js); đổi câu chữ thì đổi cả hai nơi và đổi TEXT_VERSION.
 *  - Không ô nào tích sẵn. Không trả lời = không đồng ý. Rút lại bất cứ lúc nào ngay trên trang.
 *  - Dưới 18 tuổi: WriteRight không có tài khoản phụ huynh nên phiếu KHÔNG có hiệu lực ở đây (duoi_18).
 *  - Tài khoản đã gắn mã học viên LMS trả lời trên LMS, để mỗi người chỉ có một phiếu.
 * File này chỉ có logic thuần, không gọi mạng → scripts/check-phieu-nghien-cuu.ts kiểm tra trực tiếp.
 */
export const TEXT_VERSION = 'phieu-wr-web@2027-01-01b';
export const LMS_FORM_URL = 'https://unicoach.vn/phieu-nghien-cuu.html';
export const CONTACT = { email: 'mentorphan7777@gmail.com' };

export const FORM = {
  title: 'Phiếu thông tin và đồng ý tham gia nghiên cứu',
  study: 'Bài viết IELTS của người học Việt Nam và bản viết lại bằng AI: lập trường, giọng tác giả và nhu cầu đào tạo',
  sections: [
    ['Người thực hiện', `ThS. Phan Văn Đức, Khoa Ngoại ngữ - Tiếng Việt, Trường Đại học Trần Quốc Tuấn. Liên hệ: ${CONTACT.email}`],
    ['Vì sao bạn nhận được phiếu này', 'Bạn đã hoặc sẽ nộp bài IELTS Writing trên WriteRight. Chúng tôi muốn tìm hiểu khi AI viết lại bài cho "lên band", cách người viết thể hiện quan điểm thay đổi ra sao. Chúng tôi cũng muốn biết người học Việt Nam thường gặp khó ở tiêu chí nào.'],
    ['Chúng tôi dùng gì', 'Các bài bạn nộp trên WriteRight từ 07/2026 đến 31/03/2027, điểm band từng tiêu chí, nhận xét và bản viết lại do AI tạo. Bạn không phải làm thêm gì.'],
    ['Bảo mật', 'Tên, email và mọi chi tiết nhận dạng được xóa trước khi phân tích. Bài được gán mã. Kết quả công bố chủ yếu là số liệu tổng hợp. Nếu trích một câu ngắn, chúng tôi chỉ trích khi bạn đồng ý ở ô 3 và sẽ bỏ chi tiết có thể nhận ra bạn. Dữ liệu chỉ nhóm nghiên cứu được xem và được xóa sau 5 năm.'],
    ['Tự nguyện', `Đồng ý hay không là quyền của bạn. Nếu không tham gia, bạn chỉ không nhận quà cảm ơn. Việc học, điểm, nhận xét và quyền dùng WriteRight hiện có của bạn vẫn giữ nguyên. Bạn có thể rút lại bất cứ lúc nào ngay trên trang này hoặc bằng cách nhắn ${CONTACT.email}. Bài của bạn được gỡ khỏi nghiên cứu trong vòng 7 ngày. Sau khi kết quả đã in, phần số liệu tổng hợp không thể gỡ, nhưng bài của bạn sẽ không được dùng tiếp.`],
    ['Quà cảm ơn', 'Khi phiếu có hiệu lực, bạn nhận 3 lượt chấm đầy đủ miễn phí mỗi 30 ngày, đến hết 31/03/2027. Lượt của kỳ nào dùng trong kỳ đó. Học viên đang học tại UNICOACH đã có sẵn WriteRight nên được nâng lên Laureate 30 ngày, và trả lời phiếu trên LMS để nhận thêm XP (nhận một lần). Quà như nhau dù bạn có tích ô 3, ô 4 hay không và dù điểm bài viết cao hay thấp. Nếu rút lại sau này, bạn vẫn giữ quà đã nhận nhưng không được cấp thêm lượt mới.'],
    ['Lợi ích và rủi ro', 'Ngoài quà cảm ơn ở trên, không có thù lao bằng tiền. Rủi ro rất thấp vì dữ liệu đã ẩn danh. Kết quả sẽ giúp cải thiện cách dạy viết và cách dùng AI trong luyện thi.'],
    ['Nơi công bố', 'Hội thảo LLCE 2027 (Trường ĐHSP Hà Nội 2), Hội thảo LARC 2027 và tạp chí khoa học quốc tế.'],
  ] as [string, string][],
  choices: [
    { key: 'read', required: true, text: 'Tôi đã đọc thông tin trên và được giải đáp thắc mắc.' },
    { key: 'essays', required: true, text: 'Tôi đồng ý cho dùng các bài viết đã ẩn danh của tôi trên WriteRight trong nghiên cứu này.' },
    { key: 'quote', required: false, text: 'Tôi đồng ý cho trích nguyên văn câu ngắn từ bài của tôi, đã bỏ chi tiết nhận dạng.' },
    { key: 'interview', required: false, text: 'Tôi đồng ý được liên hệ để phỏng vấn 20–30 phút về cách tôi dùng bài viết lại của AI.' },
  ] as { key: ChoiceKey; required: boolean; text: string }[],
};

export type ChoiceKey = 'read' | 'essays' | 'quote' | 'interview';
export type Status = 'dong_y' | 'duoi_18' | 'tu_choi' | 'rut_lai';
export type Answer = { status: Status; quote_ok: boolean; interview_ok: boolean; text_version: string; created_at: string };
export type Row = Answer & { id: number; user_id: string };
export type NewRow = Omit<Answer, 'created_at'>;
/** Phần GET /api/phieu-nghien-cuu trả cho trang phiếu và khung mời. */
export type FormState = { answer: Answer | null; linked: boolean; invite: boolean; gifted: boolean };

const STAFF = ['admin', 'teacher', 'assistant'];
export const isStaff = (role?: string | null) => !!role && STAFF.includes(role);

/** Lựa chọn người dùng gửi lên → dòng cần ghi, hoặc lỗi để hiện trên trang. */
export function readSubmission(body: any, current: Answer | null): { row: NewRow } | { error: string; status: number } {
  const b = body && typeof body === 'object' ? body : {};
  if (b.join === false) {
    // Từ chối hoặc rút lại: không đòi lý do, không hỏi thêm gì.
    const had = !!current && current.status !== 'tu_choi';
    return { row: { status: had ? 'rut_lai' : 'tu_choi', quote_ok: false, interview_ok: false, text_version: TEXT_VERSION } };
  }
  if (b.join !== true) return { error: 'Chưa rõ lựa chọn của bạn. Bạn tải lại trang rồi thử lại.', status: 400 };
  if (b.version !== TEXT_VERSION) return { error: 'Phiếu vừa được cập nhật. Bạn tải lại trang và đọc bản mới trước khi gửi.', status: 409 };
  if (b.read !== true || b.essays !== true) return { error: 'Cần tích ô 1 và ô 2 để tham gia.', status: 400 };
  if (typeof b.adult !== 'boolean') return { error: 'Bạn chọn đã đủ 18 tuổi hay chưa.', status: 400 };
  return { row: { status: b.adult ? 'dong_y' : 'duoi_18', quote_ok: b.quote === true, interview_ok: b.interview === true, text_version: TEXT_VERSION } };
}

/** Mời mọi người dùng, kể cả khách mới chưa có bài: chưa trả lời, không phải nhân sự và chưa gắn mã LMS (LMS mời riêng). */
export const shouldInvite = (p: { answer: Answer | null; linked: boolean; role?: string | null }) =>
  !p.answer && !p.linked && !isStaff(p.role);

/** Dòng mới nhất của mỗi người là lựa chọn hiện tại. */
export function latestPerUser(rows: Row[]): Row[] {
  const m = new Map<string, Row>();
  for (const r of rows) { const old = m.get(r.user_id); if (!old || r.id > old.id) m.set(r.user_id, r); }
  return Array.from(m.values());
}

export type Person = { id: string; email: string | null; role: string | null; lms_student_code: string | null };

/** Người từ chối chỉ được đếm. Người rút lại phải nêu email để gỡ bài khỏi ngữ liệu. */
export function overview(rows: Row[], people: Map<string, Person>) {
  const now = latestPerUser(rows).filter(r => !isStaff(people.get(r.user_id)?.role));
  const count: Record<Status, number> = { dong_y: 0, duoi_18: 0, tu_choi: 0, rut_lai: 0 };
  now.forEach(r => { count[r.status]++; });
  const withdrawn = now.filter(r => r.status === 'rut_lai').sort((a, b) => b.id - a.id)
    .map(r => ({ user_id: r.user_id, email: people.get(r.user_id)?.email ?? null, at: r.created_at }));
  return { count, withdrawn };
}

// Ô bắt đầu bằng = + - @ có thể bị Excel chạy như công thức.
function cell(v: unknown): string {
  let x = v == null ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(x)) x = "'" + x;
  return /[",\n\r]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x;
}

/** Danh sách người ĐANG đồng ý và đủ 18 tuổi. `pid` là mã dùng khi phân tích, thay cho user_id và email. */
export function consentedCsv(rows: Row[], people: Map<string, Person>, pid: (userId: string) => string): string {
  const cols = ['pid', 'wr_user_id', 'lms_student_code', 'email', 'quote_ok', 'interview_ok', 'answered_at', 'text_version'];
  const list = latestPerUser(rows).filter(r => r.status === 'dong_y' && !isStaff(people.get(r.user_id)?.role)).sort((a, b) => a.id - b.id);
  const lines = list.map(r => {
    const p = people.get(r.user_id);
    return [pid(r.user_id), r.user_id, p?.lms_student_code, p?.email, r.quote_ok ? 1 : 0, r.interview_ok ? 1 : 0, r.created_at, r.text_version].map(cell).join(',');
  });
  return '\uFEFF' + [cols.join(','), ...lines].join('\n') + '\n';
}
