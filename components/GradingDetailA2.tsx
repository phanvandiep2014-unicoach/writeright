'use client';
import { useState } from 'react';

/**
 * Các phần chỉ có ở bài chấm bằng prompt A2 (feedback.prompt_version = 'a2'):
 * checklist yêu cầu đề, "vì sao chưa lên band", nhận xét từng đoạn, nhãn lỗi chi tiết,
 * bài mẫu cao hơn một band. Bài cũ không có các trường này nên mỗi component tự ẩn.
 * Dùng chung cho /evaluate và EvalDetailView (/e, /lms-eval, /lms-report).
 */

type Bi = string | { en?: string; vi?: string };
const tEn = (f: unknown): string => !f ? '' : typeof f === 'string' ? f : (typeof f === 'object' && typeof (f as any).en === 'string' ? (f as any).en : '');
const tVi = (f: unknown): string => !f || typeof f !== 'object' ? '' : (typeof (f as any).vi === 'string' ? (f as any).vi : '');

function Bi2({ f, viClass }: { f: Bi | undefined; viClass?: string }) {
  const en = tEn(f); const vi = tVi(f);
  if (!en && !vi) return null;
  return (<span>{en}{vi ? <span className={viClass || 'block text-sm italic text-navy-400 mt-1 font-normal'}>{vi}</span> : null}</span>);
}

/** "Vì sao chưa lên band trên" — đặt dưới mỗi tiêu chí. */
export function WhyNotHigher({ f, band, color }: { f: unknown; band?: number; color: string }) {
  if (!tEn(f) && !tVi(f)) return null;
  if (typeof band === 'number' && band >= 9) return null;
  const next = typeof band === 'number' ? Math.min(9, Math.floor(band) + 1) : null;
  return (
    <div className="mt-4 pt-4 border-t border-navy-700/50">
      <div className="text-xs font-mono tracking-widest uppercase mb-2" style={{ color }}>
        {next ? `Vì sao chưa đạt band ${next}` : 'Vì sao chưa lên band trên'}
      </div>
      <p className="text-sm text-navy-300 leading-relaxed"><Bi2 f={f as Bi} /></p>
    </div>
  );
}

const STATUS_STYLE: Record<string, { icon: string; label: string; color: string }> = {
  met:     { icon: '✓', label: 'Đạt',      color: '#56B6A2' },
  partly:  { icon: '◐', label: 'Một phần', color: '#E5C07B' },
  missing: { icon: '✕', label: 'Thiếu',    color: '#E06C75' },
};

/** Checklist yêu cầu của đề (Task 1 Academic / thư GT / Task 2). */
export function TaskChecklist({ items }: { items: unknown }) {
  const list = Array.isArray(items) ? items.filter((x: any) => x && (tEn(x.item) || tVi(x.item))) : [];
  if (!list.length) return null;
  const met = list.filter((x: any) => x.status === 'met').length;
  return (
    <div className="bg-navy-800 border border-navy-700 rounded-2xl overflow-hidden">
      <div className="px-6 py-4 border-b border-navy-700 flex items-center gap-2">
        <span className="text-brand-400 text-lg">☑</span>
        <span className="text-lg font-semibold text-white">Bài đã đáp ứng yêu cầu đề chưa?</span>
        <span className="ml-auto text-sm font-mono text-navy-400 bg-navy-700 px-3 py-1 rounded-full">{met}/{list.length} đạt</span>
      </div>
      <ul className="divide-y divide-navy-700/50 list-none">
        {list.map((x: any, i: number) => {
          const st = STATUS_STYLE[x.status] || STATUS_STYLE.partly;
          return (
            <li key={i} className="px-6 py-3 flex gap-3">
              <span className="font-bold text-base w-5 shrink-0 text-center" style={{ color: st.color }} title={st.label}>{st.icon}</span>
              <div className="min-w-0">
                <p className="text-base text-navy-100"><Bi2 f={x.item} /></p>
                {(tEn(x.note) || tVi(x.note)) && <p className="text-sm text-navy-400 mt-1"><Bi2 f={x.note} /></p>}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const ROLE_VI: Record<string, string> = {
  introduction: 'Mở bài', overview: 'Tổng quan', body: 'Thân bài', conclusion: 'Kết bài',
  salutation: 'Lời chào', other: 'Đoạn',
};

/** Nhận xét từng đoạn. */
export function ParagraphFeedback({ items }: { items: unknown }) {
  const list = Array.isArray(items) ? items.filter((x: any) => x && (tEn(x.comment) || tVi(x.comment))) : [];
  if (!list.length) return null;
  return (
    <div className="bg-navy-800 border border-navy-700 rounded-2xl overflow-hidden">
      <div className="px-6 py-4 border-b border-navy-700 flex items-center gap-2">
        <span className="text-brand-400 text-lg">¶</span>
        <span className="text-lg font-semibold text-white">Nhận xét từng đoạn</span>
      </div>
      <div className="divide-y divide-navy-700/50">
        {list.map((x: any, i: number) => (
          <div key={i} className="px-6 py-4">
            <div className="text-xs font-mono uppercase tracking-widest text-navy-500 mb-2">
              Đoạn {typeof x.paragraph === 'number' ? x.paragraph : i + 1}{x.role && ROLE_VI[x.role] ? ` · ${ROLE_VI[x.role]}` : ''}
            </div>
            <p className="text-base text-navy-200 leading-relaxed"><Bi2 f={x.comment} /></p>
            {(tEn(x.suggestion) || tVi(x.suggestion)) && (
              <p className="text-sm text-navy-300 mt-2 pl-5 relative">
                <span className="absolute left-0 text-brand-400 font-bold">→</span><Bi2 f={x.suggestion} />
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

const TYPE_VI: Record<string, string> = {
  article: 'Mạo từ', tense: 'Thì', subject_verb_agreement: 'Hoà hợp chủ–vị', plural_countable: 'Số nhiều/đếm được',
  preposition: 'Giới từ', word_form: 'Dạng từ', word_choice: 'Chọn từ', collocation: 'Kết hợp từ',
  spelling: 'Chính tả', punctuation: 'Dấu câu', sentence_structure: 'Cấu trúc câu', pronoun_reference: 'Đại từ/quy chiếu',
  linking_device: 'Từ nối', register: 'Văn phong', other: 'Khác',
};
const SEV_STYLE: Record<string, { label: string; color: string }> = {
  minor:    { label: 'nhẹ',         color: '#8B93B0' },
  moderate: { label: 'vừa',         color: '#E5C07B' },
  major:    { label: 'nặng',        color: '#E06C75' },
};
const CRIT_SHORT: Record<string, string> = {
  task_achievement: 'TA', coherence_cohesion: 'CC', lexical_resource: 'LR', grammatical_range: 'GRA',
};

/** Nhãn phụ cho một lỗi: loại lỗi, mức độ, tiêu chí bị ảnh hưởng. */
export function ErrorMeta({ err }: { err: any }) {
  if (!err) return null;
  const type = typeof err.type === 'string' ? TYPE_VI[err.type] : undefined;
  const sev = typeof err.severity === 'string' ? SEV_STYLE[err.severity] : undefined;
  const crit = typeof err.criterion === 'string' ? CRIT_SHORT[err.criterion] : undefined;
  if (!type && !sev && !crit) return null;
  return (
    <>
      {type && <span className="text-xs font-mono text-navy-300 bg-navy-700/60 px-2 py-0.5 rounded-full">{type}</span>}
      {sev && <span className="text-xs font-mono px-2 py-0.5 rounded-full" style={{ color: sev.color, background: sev.color + '22' }}>lỗi {sev.label}</span>}
      {crit && <span className="text-xs font-mono text-navy-500">ảnh hưởng {crit}</span>}
    </>
  );
}

/** Bài viết lại cao hơn đúng một band so với bài của học viên. */
export function NextBandRewrite({ data }: { data: unknown }) {
  const [open, setOpen] = useState(false);
  const d = data as any;
  const text = d && typeof d.text === 'string' ? d.text.trim() : '';
  if (!text) return null;
  const target = typeof d.target_band === 'number' ? d.target_band : null;
  return (
    <div className="bg-navy-800 border border-navy-700 rounded-2xl overflow-hidden">
      <div className="px-6 py-4 border-b border-navy-700 flex items-center gap-3 flex-wrap">
        <span className="text-brand-400 text-xl">⬆</span>
        <div>
          <div className="text-lg font-semibold text-white">Bài viết — phiên bản{target ? ` Band ${target}` : ' cao hơn một band'}</div>
          <div className="text-sm text-navy-400 italic">Bước tiếp theo vừa sức: giữ ý của bạn, chỉ sửa những gì cần để lên một band</div>
        </div>
        <button onClick={() => setOpen(!open)}
          className="ml-auto text-sm font-mono border border-brand-500/50 text-brand-300 px-4 py-1.5 rounded-full font-semibold hover:bg-brand-500/10 transition">
          {open ? '▲ Ẩn bài' : '▼ Xem bài'}
        </button>
      </div>
      {open && (
        <div className="px-6 py-5">
          <p className="whitespace-pre-wrap text-lg leading-9 text-navy-100" style={{ fontFamily: 'Georgia, serif' }}>{text}</p>
        </div>
      )}
    </div>
  );
}

/** Một dòng nhỏ về cách chấm: số từ do hệ thống đếm, các điều chỉnh, chấm lần hai. */
export function GradingNote({ fb }: { fb: any }) {
  if (!fb || fb.prompt_version !== 'a2') return null;
  const parts: string[] = [];
  if (typeof fb.word_count === 'number') parts.push(`Hệ thống đếm được ${fb.word_count} từ.`);
  if (Array.isArray(fb.adjustments) && fb.adjustments.some((a: any) => typeof a === 'string' && /^task_achievement/.test(a))) {
    parts.push('Bài chưa đủ số từ tối thiểu nên điểm Task Achievement bị giới hạn theo quy định.');
  }
  if (fb.second_reading) parts.push('Bài nằm sát ranh giới hai band nên đã được chấm thêm một lần nữa và lấy kết quả chung.');
  if (!parts.length) return null;
  return <p className="text-sm text-navy-500 italic leading-relaxed">{parts.join(' ')}</p>;
}
