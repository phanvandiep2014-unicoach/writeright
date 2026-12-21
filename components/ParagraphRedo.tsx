'use client';
/**
 * Laureate — "Sửa và chấm lại một đoạn" (21/12/2026). API: app/api/evaluate/paragraph/route.ts.
 * Người chưa có Laureate thấy lời mời (học viên trung tâm → gói Laureate học viên 99k; người khác → Laureate).
 */
import { useEffect, useState } from 'react';
import { withBase } from '@/lib/base-path';
import { splitParagraphs } from '@/lib/paragraphs';
import { track } from '@/lib/track-client';

type Res = {
  verdict: { en: string; vi: string };
  criteria: { key: string; delta: 'better' | 'same' | 'worse'; note_vi: string }[];
  fixed: { vi: string }[];
  remaining: { quote: string; vi: string }[];
  corrections: { original: string; corrected: string; vi: string }[];
  used?: number; limit?: number;
};
const CRIT: Record<string, string> = { task: 'Đáp ứng đề', coherence: 'Mạch lạc, liên kết', lexical: 'Từ vựng', grammar: 'Ngữ pháp' };
const DELTA: Record<string, [string, string]> = {
  better: ['▲ Tốt hơn', 'text-emerald-300 border-emerald-700/60 bg-emerald-900/20'],
  same: ['= Như cũ', 'text-navy-200 border-navy-600 bg-navy-800'],
  worse: ['▼ Kém hơn', 'text-amber-300 border-amber-700/60 bg-amber-900/20'],
};

export default function ParagraphRedo({ evaluationId, essay }: { evaluationId: string; essay: string }) {
  const paras = splitParagraphs(essay);
  const [info, setInfo] = useState<{ laureate: boolean; enrolled: boolean; used: number; limit: number; credits: number } | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [res, setRes] = useState<Record<number, Res>>({});

  useEffect(() => {
    fetch(withBase('/api/evaluate/paragraph?evaluation_id=' + encodeURIComponent(evaluationId)))
      .then(r => (r.ok ? r.json() : null)).then(setInfo).catch(() => setInfo(null));
  }, [evaluationId]);
  if (!paras.length || !info) return null;

  const plan = info.enrolled ? 'laureate_hv' : 'laureate_monthly';
  if (!info.laureate) {
    return (
      <div className="border border-brand-500/30 rounded-2xl px-6 py-5 bg-navy-900/60" onMouseEnter={() => track('upsell_view', '/evaluate')}>
        <p className="text-lg font-semibold text-white mb-1">✍️ Sửa và chấm lại từng đoạn</p>
        <p className="text-base text-navy-200 mb-3">Viết lại đoạn yếu nhất theo các việc ưu tiên ở trên, rồi chấm lại riêng đoạn đó để biết đã tốt hơn chưa. Có ở gói Laureate{info.enrolled ? ' (học viên đang học tại UNICOACH: 99.000đ/tháng)' : ''}.</p>
        <a className="btn-ghost inline-flex items-center" style={{ minHeight: 44 }} href={withBase('/pricing?plan=' + plan)} onClick={() => track('checkout_click', '/evaluate')}>
          {info.enrolled ? 'Lên Laureate 99.000đ/tháng' : 'Xem gói Laureate'}
        </a>
      </div>
    );
  }

  const submit = async (i: number) => {
    setBusy(true); setErr('');
    try {
      const r = await fetch(withBase('/api/evaluate/paragraph'), { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ evaluation_id: evaluationId, paragraph_index: i, revised: text }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Chưa chấm được');
      setRes(x => ({ ...x, [i]: d })); setInfo(x => (x ? { ...x, used: d.used ?? x.used + 1 } : x));
    } catch (e: any) { setErr(e.message); }
    setBusy(false);
  };

  return (
    <div className="border border-brand-500/30 rounded-2xl overflow-hidden bg-navy-900/60">
      <div className="px-6 py-4 border-b border-brand-500/20 flex items-center gap-3 flex-wrap">
        <span className="text-lg font-semibold text-white">✍️ Sửa và chấm lại từng đoạn</span>
        <span className="text-xs font-mono text-navy-400 ml-auto">Laureate · đã dùng {info.used}/{info.limit} lượt trong 30 ngày</span>
      </div>
      <div className="px-6 py-4 space-y-4">
        <p className="text-base text-navy-200">Chọn đoạn yếu nhất, sửa theo các việc ưu tiên ở trên rồi chấm lại. Mỗi lần chấm lại một đoạn tính 1 lượt. Kết quả cho biết đoạn đó tốt hơn hay chưa ở từng tiêu chí, không cho band riêng cho một đoạn (band chỉ có nghĩa với cả bài).</p>
        {paras.map((p, i) => (
          <div key={i} className="border border-navy-700 rounded-xl p-4">
            <div className="flex items-center gap-3 mb-2">
              <span className="text-sm font-mono text-navy-400">Đoạn {i + 1}</span>
              {open !== i && (
                <button type="button" className="btn-ghost ml-auto" style={{ minHeight: 44 }} onClick={() => { setOpen(i); setText(p); setErr(''); }}>Sửa đoạn này</button>
              )}
            </div>
            {open === i ? (
              <>
                <label className="sr-only" htmlFor={'redo-' + i}>Đoạn {i + 1} sau khi sửa</label>
                <textarea id={'redo-' + i} value={text} onChange={e => setText(e.target.value)} rows={7}
                  className="w-full rounded-lg bg-navy-950 border border-navy-600 p-3 text-lg leading-8 text-white" style={{ fontFamily: 'Georgia, serif' }} />
                <div className="flex flex-wrap gap-2 mt-3">
                  <button type="button" className="btn-royal" style={{ minHeight: 44 }} disabled={busy || text.trim() === p.trim()} onClick={() => submit(i)}>
                    {busy ? 'Đang chấm lại…' : 'Chấm lại đoạn này (1 lượt)'}
                  </button>
                  <button type="button" className="btn-ghost" style={{ minHeight: 44 }} disabled={busy} onClick={() => setOpen(null)}>Đóng</button>
                </div>
                {err && <p className="text-red-300 mt-2" role="alert">{err}</p>}
              </>
            ) : (
              <p className="text-base text-navy-100 leading-8 line-clamp-3" style={{ fontFamily: 'Georgia, serif' }}>{p}</p>
            )}
            {res[i] && <Result r={res[i]} />}
          </div>
        ))}
      </div>
    </div>
  );
}

function Result({ r }: { r: Res }) {
  return (
    <div className="mt-4 space-y-3" role="status">
      {r.verdict.vi && <p className="text-lg text-white">{r.verdict.vi}</p>}
      <div className="flex flex-wrap gap-2">
        {r.criteria.map(c => (
          <span key={c.key} title={c.note_vi} className={'text-sm px-3 py-1.5 rounded-full border ' + DELTA[c.delta][1]}>
            {CRIT[c.key] || c.key}: {DELTA[c.delta][0]}
          </span>
        ))}
      </div>
      {r.criteria.some(c => c.note_vi) && (
        <ul className="text-base text-navy-200 list-disc pl-5 space-y-1">
          {r.criteria.filter(c => c.note_vi).map(c => <li key={c.key}><b className="text-navy-100">{CRIT[c.key]}:</b> {c.note_vi}</li>)}
        </ul>
      )}
      {r.fixed.length > 0 && (
        <div><p className="font-semibold text-emerald-300">Đã sửa được</p>
          <ul className="list-disc pl-5 text-base text-navy-100">{r.fixed.map((f, i) => <li key={i}>{f.vi}</li>)}</ul></div>
      )}
      {r.remaining.length > 0 && (
        <div><p className="font-semibold text-amber-300">Còn cần sửa</p>
          <ul className="list-disc pl-5 text-base text-navy-100 space-y-1">{r.remaining.map((x, i) => (
            <li key={i}>{x.quote && <span className="italic text-navy-300">“{x.quote}” — </span>}{x.vi}</li>))}</ul></div>
      )}
      {r.corrections.length > 0 && (
        <div><p className="font-semibold text-white">Lỗi còn lại trong đoạn</p>
          <ul className="text-base text-navy-100 space-y-1">{r.corrections.map((c, i) => (
            <li key={i}><s className="text-red-300">{c.original}</s> → <span className="text-emerald-300">{c.corrected}</span>{c.vi && <span className="text-navy-300"> · {c.vi}</span>}</li>))}</ul></div>
      )}
    </div>
  );
}
