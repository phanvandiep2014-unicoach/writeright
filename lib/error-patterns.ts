/**
 * Laureate — hồ sơ lỗi lặp lại qua nhiều bài (21/12/2026).
 * Bộ chấm chỉ gán 7 nhóm thô (grammar, vocabulary…). Ở đây chia nhỏ theo LỖI CỤ THỂ người Việt hay mắc
 * (mạo từ, hoà hợp chủ ngữ–động từ, số nhiều, thì, giới từ…) bằng luật trên chính câu gốc / câu sửa / lời
 * giải thích của bộ chấm. Không gọi AI, không tốn lượt. Xu hướng: 5 bài gần nhất so với 5 bài trước đó.
 * Không import gì ngoài thư viện chuẩn: dùng được ở trình duyệt và trong scripts/check-*.ts.
 */
export type ErrRow = { category?: string; original?: string; corrected?: string; explanation?: unknown };
export type PatternRow = { created_at: string; error_corrections?: ErrRow[] | null };

export interface Pattern { id: string; label: string; hint: string }
export const PATTERNS: Pattern[] = [
  { id: 'spelling', label: 'Chính tả', hint: 'Đọc soát riêng một lượt chỉ để bắt chính tả; ghi lại các từ hay sai vào sổ từ.' },
  { id: 'register', label: 'Văn phong, sắc thái (trang trọng, mức chắc chắn)', hint: 'Tránh viết tắt và khẩu ngữ (a lot of, kids); nói vừa đủ chắc (is likely to, tends to) thay vì tuyệt đối.' },
  { id: 'article', label: 'Mạo từ a / an / the', hint: 'Danh từ đếm được số ít luôn cần a/an/the; dùng the khi người đọc đã biết là cái nào.' },
  { id: 'sva', label: 'Hoà hợp chủ ngữ – động từ', hint: 'Tìm đúng chủ ngữ chính (bỏ qua cụm of…, which…) rồi chia động từ theo nó.' },
  { id: 'plural', label: 'Số ít / số nhiều, đếm được / không đếm được', hint: 'Sau many, several, a number of… là danh từ số nhiều; information, advice, research không thêm -s.' },
  { id: 'tense', label: 'Thì của động từ', hint: 'Task 1: thì theo mốc thời gian của dữ liệu. Task 2: hiện tại đơn là chính, hiện tại hoàn thành cho xu hướng đến nay.' },
  { id: 'preposition', label: 'Giới từ', hint: 'Học giới từ theo cụm (increase by/to, depend on, responsible for), không dịch từng từ.' },
  { id: 'verb_form', label: 'Dạng động từ (V-ing, to V, bị động, song song)', hint: 'Sau giới từ dùng V-ing; các vế liệt kê cùng dạng; bị động = be + V3.' },
  { id: 'word_form', label: 'Dạng từ (danh / động / tính / trạng)', hint: 'Xác định vị trí trong câu cần loại từ nào trước khi chọn từ.' },
  { id: 'accuracy', label: 'Mô tả số liệu chưa chính xác', hint: 'Đối chiếu từng con số với biểu đồ; phân biệt rise by (tăng thêm) và rise to (tăng lên mức).' },
  { id: 'structure', label: 'Cấu trúc câu, trật tự từ (nối câu, câu cụt, câu chạy dài)', hint: 'Mỗi câu một mệnh đề chính; nối hai mệnh đề bằng liên từ hoặc dấu chấm phẩy, không chỉ bằng dấu phẩy.' },
  { id: 'punctuation', label: 'Dấu câu', hint: 'Dấu phẩy sau cụm mở đầu (However, In addition,) và trước mệnh đề không xác định.' },
  { id: 'reference', label: 'Tham chiếu và liên kết (this, it, they, từ nối)', hint: 'Mỗi this / it / they phải chỉ rõ một danh từ phía trước; không lặp một từ nối nhiều lần.' },
  { id: 'word_choice', label: 'Chọn từ, kết hợp từ (collocation)', hint: 'Ghi lại cặp từ đúng trong bản sửa (make a decision, pose a threat) và dùng lại ở bài sau.' },
  { id: 'grammar_other', label: 'Ngữ pháp khác', hint: 'Xem lại từng lỗi cụ thể trong phần chữa của bài gần nhất.' },
];
const LABEL = Object.fromEntries(PATTERNS.map(p => [p.id, p]));

const ARTICLES = new Set(['a', 'an', 'the']);
const PREPS = new Set(['in', 'on', 'at', 'to', 'for', 'of', 'by', 'with', 'from', 'about', 'into', 'over', 'between', 'among', 'during', 'since', 'towards', 'toward', 'through', 'within', 'than']);
const BE = [['is', 'are'], ['was', 'were'], ['has', 'have'], ['does', 'do']];
const words = (s: string) => (s.toLowerCase().match(/[a-z']+/g) || []);
const expl = (x: unknown) => (typeof x === 'string' ? x : x && typeof x === 'object' ? String((x as any).en || '') + ' ' + String((x as any).vi || '') : '');

/** Từ có ở bên này mà không có ở bên kia (tính cả số lần). */
function diff(a: string[], b: string[]) {
  const m = new Map<string, number>(); b.forEach(w => m.set(w, (m.get(w) || 0) + 1));
  const out: string[] = []; a.forEach(w => { const n = m.get(w) || 0; if (n > 0) m.set(w, n - 1); else out.push(w); });
  return out;
}

export function classify(e: ErrRow): string {
  const o = String(e.original || ''), c = String(e.corrected || ''), x = expl(e.explanation).toLowerCase(), cat = e.category || '';
  const wo = words(o), wc = words(c), gone = diff(wo, wc), added = diff(wc, wo), changed = [...gone, ...added];
  if (cat === 'spelling' || /spell|misspel|chính tả/.test(x)) return 'spelling';
  if (cat === 'register' || cat === 'tone' || /informal|contraction|colloquial|register|trang trọng/.test(x)) return 'register';
  if (changed.length && changed.every(w => ARTICLES.has(w)) || /\barticle|mạo từ/.test(x)) return 'article';
  if (/subject[- ]verb|agreement|hoà hợp|hòa hợp/.test(x) || BE.some(([s, p]) => (gone.includes(s) && added.includes(p)) || (gone.includes(p) && added.includes(s)))) return 'sva';
  if (/plural|singular|uncountable|countable|số nhiều|số ít|đếm được/.test(x)) return 'plural';
  if (/\btense|past simple|present perfect|past participle|\bthì\b/.test(x)) return 'tense';
  if (changed.length && changed.every(w => PREPS.has(w)) || /preposition|giới từ/.test(x)) return 'preposition';
  if (/word form|part of speech|\badverb\b|\badjective\b|noun form|dạng từ|loại từ/.test(x)) return 'word_form';
  if (/gerund|infinitive|participle|parallel|passive|\bbase form|-ing\b|bị động/.test(x)) return 'verb_form';
  if (/inaccura|misrepresent|the (chart|graph|table|data) (shows|indicates)|figure is|the figures?\b|percentage points?|actually (shows|is)|số liệu/.test(x)) return 'accuracy';
  if (/comma splice|run-on|fragment|sentence structure|incomplete sentence|word order|incoherent|ungrammatical construction|should (immediately )?precede|inverted|câu cụt|câu chạy|trật tự/.test(x)) return 'structure';
  if (/punctuat|comma|dấu phẩy|dấu câu/.test(x) || (o.replace(/[^a-z]/gi, '').toLowerCase() === c.replace(/[^a-z]/gi, '').toLowerCase() && o !== c && /[,;.:]/.test(o + c))) return 'punctuation';
  if (cat === 'reference' || /pronoun|reference|cohesi|linking|connector|antecedent|tham chiếu|từ nối/.test(x)) return 'reference';
  // khác nhau chỉ ở đuôi -s / -es của một từ (danh từ) → số nhiều
  if (gone.length === 1 && added.length === 1 && (gone[0] + 's' === added[0] || added[0] + 's' === gone[0] || gone[0] + 'es' === added[0] || added[0] + 'es' === gone[0])) return 'plural';
  if (cat === 'vocabulary' || /collocation|word choice|unnatural|wrong word|kết hợp từ|chọn từ/.test(x)) return 'word_choice';
  return 'grammar_other';
}

export interface PatternStat {
  id: string; label: string; hint: string; count: number;
  recent: number; older: number; recentEssays: number; olderEssays: number;
  trend: 'down' | 'up' | 'flat' | 'new';
  examples: { original: string; corrected: string }[];
}

/** rows: mới → cũ. 5 bài gần nhất có dữ liệu lỗi là "gần đây", 5 bài trước đó là "trước". */
export function patternProfile(rows: PatternRow[], window = 5): { stats: PatternStat[]; essays: number } {
  const withData = rows.filter(r => Array.isArray(r.error_corrections));
  const acc = new Map<string, PatternStat>();
  withData.slice(0, window * 2).forEach((r, i) => {
    const isRecent = i < window;
    (r.error_corrections || []).forEach(e => {
      const id = classify(e), p = LABEL[id];
      const s = acc.get(id) || { id, label: p.label, hint: p.hint, count: 0, recent: 0, older: 0, recentEssays: 0, olderEssays: 0, trend: 'flat' as const, examples: [] };
      s.count++; isRecent ? s.recent++ : s.older++;
      const o = String(e.original || '').trim(), c = String(e.corrected || '').trim();
      if (o && c && o !== c && o.length <= 140 && s.examples.length < 2 && !s.examples.some(x => x.original === o)) s.examples.push({ original: o, corrected: c });
      acc.set(id, s);
    });
  });
  const re = Math.min(window, withData.length), oe = Math.max(0, Math.min(window, withData.length - window));
  const stats = Array.from(acc.values()).map(s => {
    const rr = re ? s.recent / re : 0, or = oe ? s.older / oe : 0;
    const trend: PatternStat['trend'] = !oe ? 'new' : rr <= or * 0.7 ? 'down' : rr >= or * 1.3 + 0.2 ? 'up' : 'flat';
    return { ...s, recentEssays: re, olderEssays: oe, trend };
  }).sort((a, b) => b.count - a.count || a.id.localeCompare(b.id));
  return { stats, essays: withData.slice(0, window * 2).length };
}
