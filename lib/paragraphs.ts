// Dùng được ở cả trình duyệt lẫn máy chủ (không import gì phía máy chủ).
/** Tách bài thành đoạn (dòng trống hoặc xuống dòng). Dùng chung cho máy chủ và giao diện. */
export function splitParagraphs(essay: string): string[] {
  const t = String(essay || '').replace(/\r\n/g, '\n').trim();
  if (!t) return [];
  const byBlank = t.split(/\n\s*\n/).map(s => s.trim()).filter(Boolean);
  return byBlank.length > 1 ? byBlank : t.split(/\n/).map(s => s.trim()).filter(Boolean);
}


export type Delta = 'better' | 'same' | 'worse';
export type ParagraphResult = {
  verdict: { en: string; vi: string };
  criteria: { key: 'task' | 'coherence' | 'lexical' | 'grammar'; delta: Delta; note_vi: string }[];
  fixed: { vi: string }[];
  remaining: { quote: string; vi: string }[];
  corrections: { original: string; corrected: string; vi: string }[];
};

/** Giữ đúng khuôn, bỏ phần AI trích sai (không có trong đoạn đã sửa) để giao diện tô màu không lệch. */
export function normalise(r: any, revised: string): ParagraphResult {
  const KEYS = ['task', 'coherence', 'lexical', 'grammar'] as const;
  const d = (x: any): Delta => (x === 'better' || x === 'worse' ? x : 'same');
  const str = (x: any) => (typeof x === 'string' ? x.trim() : '');
  const crit = KEYS.map(k => {
    const c = Array.isArray(r?.criteria) ? r.criteria.find((x: any) => x?.key === k) : null;
    return { key: k, delta: d(c?.delta), note_vi: str(c?.note_vi) };
  });
  const inRev = (q: string) => !!q && revised.includes(q);
  return {
    verdict: { en: str(r?.verdict?.en), vi: str(r?.verdict?.vi) },
    criteria: crit,
    fixed: (Array.isArray(r?.fixed) ? r.fixed : []).map((f: any) => ({ vi: str(f?.vi) })).filter((f: any) => f.vi).slice(0, 5),
    remaining: (Array.isArray(r?.remaining) ? r.remaining : []).map((x: any) => ({ quote: str(x?.quote), vi: str(x?.vi) }))
      .filter((x: any) => x.vi).map((x: any) => ({ ...x, quote: inRev(x.quote) ? x.quote : '' })).slice(0, 3),
    corrections: (Array.isArray(r?.corrections) ? r.corrections : [])
      .map((x: any) => ({ original: str(x?.original), corrected: str(x?.corrected), vi: str(x?.vi) }))
      .filter((x: any) => inRev(x.original) && x.corrected && x.corrected !== x.original).slice(0, 8),
  };
}
