'use client';
import CriterionEvidence from '@/components/CriterionEvidence';
import { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { GradingQueue } from '@/components/GradingQueue';
import Link from 'next/link';
import { QuotaBanner, DetailGate } from '@/components/DetailGate';
import { RoyalIcon } from '@/components/RoyalIcons';
import { BandUpCelebration } from '@/components/BandUp';
import { NurtureConsent } from '@/components/NurtureConsent';
import { ProgressDelta } from '@/components/ProgressDelta';
import TaskVisual from '@/components/mock/TaskChart';
import { findPracticeItem, PracticeItem } from '@/lib/practice';
import { revisionProgress } from '@/lib/revision';
import { PracticeTimer } from '@/components/PracticeTimer';
import { TASK_MIN_WORDS, taskKey } from '@/lib/practice-timer';
import BandDisclaimer from '@/components/BandDisclaimer';
import { track } from '@/lib/track-client';
import { withBase } from '@/lib/base-path';
import ParagraphRedo from '@/components/ParagraphRedo';

type Bi = string | { en: string; vi: string };
const tEn = (f: Bi | undefined): string => !f ? '' : typeof f === 'string' ? f : (f.en || '');
const tVi = (f: Bi | undefined): string => !f || typeof f === 'string' ? '' : (f.vi || '');
function BiText({ f, viClass }: { f: Bi | undefined; viClass?: string }) {
const en = tEn(f); const vi = tVi(f);
if (!en && !vi) return null;
return (<span>{en}{vi ? <span className={viClass || 'block text-sm italic text-navy-400 mt-1 font-normal'}>{vi}</span> : null}</span>);
}

const CAT_STYLE: Record<string, { label: string; vi: string; color: string }> = {
grammar: { label: 'Grammar', vi: 'Ngữ pháp', color: '#E06C75' },
vocabulary: { label: 'Vocabulary', vi: 'Từ vựng', color: '#B18CE8' },
register: { label: 'Register', vi: 'Văn phong', color: '#E5C07B' },
tone: { label: 'Tone', vi: 'Sắc thái', color: '#E8975A' },
reference: { label: 'Reference', vi: 'Quy chiếu', color: '#61AFEF' },
dialect: { label: 'Dialect', vi: 'Phương ngữ', color: '#56B6A2' },
spelling: { label: 'Spelling', vi: 'Chính tả', color: '#D678AE' },
};
const catOf = (c?: string) => (c && CAT_STYLE[c]) ? c : 'grammar';

type ErrCorr = { original: string; corrected: string; category?: string; explanation: Bi };
type CriterionResult = { band: number; feedback: Bi; improvements: Bi[]; evidence?: string[]; descriptor_match?: string };
type EvalResult = {
overall_band: number;
band_descriptor: string;
headline: Bi;
summary: Bi;
task_achievement: CriterionResult;
lexical_resource: CriterionResult;
grammatical_range: CriterionResult;
coherence_cohesion: CriterionResult;
key_strengths: Bi[];
priority_fixes: Bi[];
evaluation_id?: string;   // có khi chấm xong và đã lưu bài (sửa và chấm lại một đoạn)
error_corrections: ErrCorr[];
model_introduction: string;
model_rewrite?: string;
transcribed_essay?: string;
language_insights?: any;
};

const CRITERIA = [
{ key: 'task_achievement' as const, label: 'Task Achievement', short: 'TA', color: '#7B9FE0', bg: 'rgba(123,159,224,0.12)' },
{ key: 'coherence_cohesion' as const, label: 'Coherence & Cohesion', short: 'CC', color: '#56B6A2', bg: 'rgba(86,182,162,0.12)' },
{ key: 'lexical_resource' as const, label: 'Lexical Resource', short: 'LR', color: '#E06C75', bg: 'rgba(224,108,117,0.12)' },
{ key: 'grammatical_range' as const, label: 'Grammar & Accuracy', short: 'GR', color: '#E5C07B', bg: 'rgba(229,192,123,0.12)' },
];

const LS_PROMPT = 'wr_draft_prompt';
const LS_ESSAY = 'wr_draft_essay';
const MAX_IMAGES = 4;
const MAX_DIM = 1568;

type Img = { data: string; type: string };

/* Downscale + re-encode an image file so payloads stay small (Vercel 4.5MB body limit, Claude vision optimum ~1568px) */
function fileToImg(file: File): Promise<Img> {
return new Promise((resolve, reject) => {
const reader = new FileReader();
reader.onload = () => {
const src = reader.result as string;
const img = new Image();
img.onload = () => {
try {
const scale = Math.min(1, MAX_DIM / Math.max(img.width, img.height));
if (scale === 1 && file.size < 1200 * 1024) {
resolve({ data: src.split(',')[1], type: file.type || 'image/png' });
return;
}
const canvas = document.createElement('canvas');
canvas.width = Math.max(1, Math.round(img.width * scale));
canvas.height = Math.max(1, Math.round(img.height * scale));
const ctx = canvas.getContext('2d');
if (!ctx) { resolve({ data: src.split(',')[1], type: file.type || 'image/png' }); return; }
ctx.fillStyle = '#fff';
ctx.fillRect(0, 0, canvas.width, canvas.height);
ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
const out = canvas.toDataURL('image/jpeg', 0.85);
resolve({ data: out.split(',')[1], type: 'image/jpeg' });
} catch (e) { reject(e); }
};
img.onerror = reject;
img.src = src;
};
reader.onerror = reject;
reader.readAsDataURL(file);
});
}

const imageFilesFromClipboard = (dt: DataTransfer): File[] =>
Array.from(dt.items)
.filter(it => it.kind === 'file' && it.type.startsWith('image/'))
.map(it => it.getAsFile())
.filter(Boolean) as File[];

/* ────────────────────────── Band Ring ────────────────────────── */
function BandRing({ band, size = 128 }: { band: number; size?: number }) {
const r = (size - 10) / 2;
const circ = 2 * Math.PI * r;
const pct = Math.min(band / 9, 1);
return (
<svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="block">
<circle cx={size/2} cy={size/2} r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="8" />
<circle cx={size/2} cy={size/2} r={r} fill="none" stroke="url(#gold)" strokeWidth="8"
strokeDasharray={`${circ * pct} ${circ * (1 - pct)}`}
strokeLinecap="round" transform={`rotate(-90 ${size/2} ${size/2})`}
style={{ transition: 'stroke-dasharray 1s ease' }} />
<defs>
<linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
<stop offset="0%" stopColor="#8A6A28" /><stop offset="50%" stopColor="#C8A14B" /><stop offset="100%" stopColor="#E7CE8E" />
</linearGradient>
</defs>
</svg>
);
}

/* ────────────────────────── Radar Chart (4 criteria) ────────────────────────── */
function RadarChart({ result }: { result: EvalResult }) {
const size = 240, cx = size / 2, cy = size / 2, R = 82;
const axes = CRITERIA.map((c, i) => ({ ...c, band: result[c.key]?.band ?? 0, angle: -Math.PI / 2 + i * (Math.PI / 2) }));
const pt = (r: number, a: number): [number, number] => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
const poly = axes.map(a => pt(R * (a.band / 9), a.angle).join(',')).join(' ');
return (
<svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="block mx-auto">
{[3, 5, 7, 9].map(g => (
<polygon key={g} points={axes.map(a => pt(R * (g / 9), a.angle).join(',')).join(' ')}
fill="none" stroke="rgba(255,255,255,0.09)" strokeWidth="1" />
))}
{axes.map((a, i) => { const [x, y] = pt(R, a.angle); return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="rgba(255,255,255,0.09)" strokeWidth="1" />; })}
<polygon points={poly} fill="rgba(200,161,75,0.25)" stroke="#C8A14B" strokeWidth="2" strokeLinejoin="round" />
{axes.map((a, i) => { const [x, y] = pt(R * (a.band / 9), a.angle); return <circle key={i} cx={x} cy={y} r="4" fill={a.color} stroke="#11183A" strokeWidth="1.5" />; })}
{axes.map((a, i) => {
const [x, y] = pt(R + 26, a.angle);
return (
<g key={i} textAnchor="middle">
<text x={x} y={y - 4} fontSize="12" fontWeight="700" fill={a.color} fontFamily="monospace">{a.short}</text>
<text x={x} y={y + 12} fontSize="14" fontWeight="700" fill="#E7CE8E">{a.band}</text>
</g>
);
})}
<text x={cx} y={cy + 5} textAnchor="middle" fontSize="13" fill="rgba(255,255,255,0.35)" fontFamily="monospace">/9</text>
</svg>
);
}

/* ────────────────────────── Error category distribution ────────────────────────── */
function ErrorCategoryBars({ errors }: { errors: ErrCorr[] }) {
const counts = useMemo(() => {
const m: Record<string, number> = {};
errors.forEach(e => { const c = catOf(e.category); m[c] = (m[c] || 0) + 1; });
return Object.entries(m).sort((a, b) => b[1] - a[1]);
}, [errors]);
if (!counts.length) return null;
const max = counts[0][1];
return (
<div className="space-y-2">
{counts.map(([cat, n]) => (
<div key={cat} className="flex items-center gap-3">
<span className="w-24 flex-shrink-0 text-sm font-semibold text-right" style={{ color: CAT_STYLE[cat].color }}>{CAT_STYLE[cat].label}</span>
<div className="flex-1 h-4 rounded-full bg-white/5 overflow-hidden">
<div className="h-full rounded-full transition-all duration-700" style={{ width: `${(n / max) * 100}%`, background: CAT_STYLE[cat].color }} />
</div>
<span className="w-6 text-base font-bold text-white text-center">{n}</span>
</div>
))}
</div>
);
}

/* ────────────────────────── Highlighted essay ────────────────────────── */
type Segment = { text: string; errIdx: number | null };
function buildSegments(essay: string, errors: ErrCorr[]): { segments: Segment[]; foundIdx: Set<number> } {
const norm = (s: string) => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').toLowerCase();
const hay = norm(essay);
const matches: { start: number; end: number; errIdx: number }[] = [];
errors.forEach((e, i) => {
const needle = norm((e.original || '').trim());
if (!needle || needle.length < 2) return;
let from = 0;
while (from < hay.length) {
const at = hay.indexOf(needle, from);
if (at === -1) break;
const overlaps = matches.some(m => at < m.end && at + needle.length > m.start);
if (!overlaps) { matches.push({ start: at, end: at + needle.length, errIdx: i }); break; }
from = at + 1;
}
});
matches.sort((a, b) => a.start - b.start);
const segments: Segment[] = [];
const foundIdx = new Set<number>();
let cursor = 0;
matches.forEach(m => {
if (m.start > cursor) segments.push({ text: essay.slice(cursor, m.start), errIdx: null });
segments.push({ text: essay.slice(m.start, m.end), errIdx: m.errIdx });
foundIdx.add(m.errIdx);
cursor = m.end;
});
if (cursor < essay.length) segments.push({ text: essay.slice(cursor), errIdx: null });
return { segments, foundIdx };
}

function CriterionBar({ band, color }: { band: number; color: string }) {
return (
<div className="h-2 rounded-full bg-white/5 overflow-hidden">
<div className="h-full rounded-full transition-all duration-700" style={{ width: `${(band / 9) * 100}%`, background: color }} />
</div>
);
}

export default function EvaluatePage() {
const [taskType, setTaskType] = useState(2);
const [prompt, setPrompt] = useState('');
// Bài giao từ LMS (HIT Library): ?lms_ref=HIT-W-03&task=2&prompt=... — điền sẵn đề và gửi kèm mã khi chấm.
const [lmsRef, setLmsRef] = useState<string | null>(null);
const [essay, setEssay] = useState('');
const [images, setImages] = useState<Img[]>([]);
const [loading, setLoading] = useState(false);
// Chấm nền: xếp hàng rồi dán bài tiếp, kết quả ở Dashboard. Bật mặc định; nhớ lựa chọn trên máy này.
const [bgMode, setBgMode] = useState(true);
const [queueTick, setQueueTick] = useState(0);
const [queuedNote, setQueuedNote] = useState('');
useEffect(() => { try { if (localStorage.getItem('wr_bg_mode') === '0') setBgMode(false); } catch {} }, []);
const toggleBg = (v: boolean) => { setBgMode(v); setQueuedNote(''); try { localStorage.setItem('wr_bg_mode', v ? '1' : '0'); } catch {} };
const [result, setResult] = useState<EvalResult | null>(null);
const [error, setError] = useState('');
const [offerPacks, setOfferPacks] = useState(false);   // hết lượt: mời mua gói lượt (19/12/2026)
// Số từ tại lần bấm chấm đã cảnh báo "thiếu từ". Bấm lại khi số từ không đổi = vẫn chấm.
// (05/10/2026: một nửa bài Task 2 của khách bỏ đi dưới 250 từ, điểm tụt làm họ nản.)
const [shortWarnAt, setShortWarnAt] = useState<number | null>(null);
const [needsLogin, setNeedsLogin] = useState(false);
const [expandedCriterion, setExpandedCriterion] = useState<string | null>(null);
const [activeErr, setActiveErr] = useState<number | null>(null);
const [activeCats, setActiveCats] = useState<Set<string>>(new Set(Object.keys(CAT_STYLE)));
const [showRewrite, setShowRewrite] = useState(false);
const [revision, setRevision] = useState<ErrCorr[] | null>(null);
const [revealed, setRevealed] = useState<Set<number>>(new Set());
const [copied, setCopied] = useState(false);
const [practiceItem, setPracticeItem] = useState<PracticeItem | null>(null);
const fileRef = useRef<HTMLInputElement>(null);
const essayCardRef = useRef<HTMLDivElement>(null);

useEffect(() => {
let savedPrompt: string | null = null;
let savedEssay: string | null = null;
try {
savedPrompt = localStorage.getItem(LS_PROMPT);
savedEssay = localStorage.getItem(LS_ESSAY);
} catch {}

// /evaluate?practice=<id> — đến từ trang Luyện tập: điền sẵn đề. Nếu bản nháp đang lưu
// đúng là của đề này thì giữ lại bài đang viết dở; đề khác thì bắt đầu trang trắng.
const qs = new URLSearchParams(window.location.search);
const ref = (qs.get('lms_ref') || '').trim().toUpperCase();
const qPrompt = (qs.get('prompt') || '').trim();
if (/^[A-Z0-9][A-Z0-9-]{1,39}$/.test(ref) && qPrompt) {
setLmsRef(ref);
setTaskType(qs.get('task') === '1' ? 1 : 2);
setPrompt(qPrompt);
setEssay(savedPrompt === qPrompt && savedEssay ? savedEssay : '');
// Task 1: ảnh biểu đồ của đề (chỉ nhận đường dẫn nội bộ /img/hit/... của LMS) → gắn sẵn vào bài để máy chấm nhìn thấy
const qImg = qs.get('img') || '';
if (/^\/img\/hit\/[\w\/.-]+\.(png|jpe?g|webp)$/i.test(qImg)) {
fetch(qImg).then(r => (r.ok ? r.blob() : Promise.reject(new Error('img ' + r.status))))
.then(b => fileToImg(new File([b], qImg.split('/').pop() || 'chart.jpg', { type: b.type || 'image/jpeg' })))
.then(im => setImages([im]))
.catch(e => console.warn('[lms] không tải được ảnh đề', e));
}
return;
}
const item = findPracticeItem(qs.get('practice'));
if (item) {
setPracticeItem(item);
setTaskType(item.task);
setPrompt(item.promptText);
setEssay(savedPrompt === item.promptText && savedEssay ? savedEssay : '');
return;
}
if (savedPrompt) setPrompt(savedPrompt);
if (savedEssay) setEssay(savedEssay);
}, []);

useEffect(() => { try { localStorage.setItem(LS_PROMPT, prompt); } catch {} }, [prompt]);
useEffect(() => { try { localStorage.setItem(LS_ESSAY, essay); } catch {} }, [essay]);

const addImageFiles = useCallback(async (files: File[]) => {
const imgFiles = files.filter(f => f.type.startsWith('image/'));
if (!imgFiles.length) return;
const processed = await Promise.all(imgFiles.slice(0, MAX_IMAGES).map(f => fileToImg(f).catch(() => null)));
const ok = processed.filter(Boolean) as Img[];
if (ok.length) {
setImages(prev => [...prev, ...ok].slice(0, MAX_IMAGES));
setError('');
}
}, []);

// Paste handler for the textareas: grabs pasted image(s), lets pasted text flow into the field as normal.
// Students often paste the Task 1 prompt image together with their essay text in one Ctrl+V.
const handlePaste = (e: React.ClipboardEvent) => {
const files = imageFilesFromClipboard(e.clipboardData);
if (!files.length) return;
addImageFiles(files);
if (!e.clipboardData.getData('text/plain')) e.preventDefault();
};

// Page-level paste: catches Ctrl+V anywhere on the form (outside the textareas)
useEffect(() => {
const onDocPaste = (e: ClipboardEvent) => {
if (result || loading) return;
const dt = e.clipboardData;
if (!dt) return;
const t = e.target as HTMLElement | null;
if (t && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT')) return; // handled by the field's own onPaste
const files = imageFilesFromClipboard(dt);
if (!files.length) return;
addImageFiles(files);
if (!dt.getData('text/plain')) e.preventDefault();
};
document.addEventListener('paste', onDocPaste);
return () => document.removeEventListener('paste', onDocPaste);
}, [result, loading, addImageFiles]);

const wordCount = essay.trim() ? essay.trim().split(/\s+/).filter(Boolean).length : 0;
const minWords = TASK_MIN_WORDS[taskKey(taskType)];
const showShortWarn = shortWarnAt !== null && images.length === 0 && wordCount < minWords;

const essayForReview = result ? (essay || result.transcribed_essay || '') : '';
const { segments, foundIdx } = useMemo(
() => result && essayForReview ? buildSegments(essayForReview, result.error_corrections || []) : { segments: [], foundIdx: new Set<number>() },
[result, essayForReview]
);

const handleImage = (e: React.ChangeEvent<HTMLInputElement>) => {
const files = Array.from(e.target.files || []);
if (files.length) addImageFiles(files);
if (fileRef.current) fileRef.current.value = '';
};

const removeImage = (i: number) => setImages(prev => prev.filter((_, j) => j !== i));

const evaluate = async () => {
if (!prompt.trim() && images.length === 0) { setError('Vui lòng nhập đề bài hoặc dán ảnh chụp đề (Ctrl+V)'); return; }
if (!essay.trim() && images.length === 0) { setError('Vui lòng nhập bài luận hoặc dán/tải ảnh bài viết'); return; }
if (images.length === 0 && wordCount < minWords && shortWarnAt !== wordCount) { setShortWarnAt(wordCount); return; }
setShortWarnAt(null);
setLoading(true); setError(''); setOfferPacks(false); setResult(null); setNeedsLogin(false); setActiveErr(null); setShowRewrite(false);
track('evaluate_submit', '/evaluate');
try {
const res = await fetch(withBase('/api/evaluate'), {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify({
taskType, taskPrompt: prompt.trim() ? prompt : null, lmsRef,
essayText: essay.trim() ? essay : null,
images: images.length ? images.map(im => ({ data: im.data, media_type: im.type })) : null,
}),
});
const rawBody = await res.text();
let data: any;
try { data = JSON.parse(rawBody); }
catch {
// Vercel trả trang lỗi dạng chữ (quá thời gian / quá dung lượng) thay vì JSON
throw new Error(res.status === 413
? 'Ảnh đính kèm quá nặng. Hãy dùng ít ảnh hơn hoặc chụp/cắt nhỏ lại rồi chấm lại.'
: 'Máy chủ chấm bài phản hồi quá lâu hoặc bị gián đoạn (bài có ảnh cần nhiều thời gian hơn). Lượt chấm của bạn chưa bị trừ — vui lòng bấm chấm lại, hoặc dán bài viết dưới dạng chữ để chấm nhanh hơn.');
}
if (!res.ok || data.error) {
if (data.code === 'AUTH_REQUIRED') { track('auth_required', '/evaluate'); setNeedsLogin(true); return; }
if (data.offer_packs) { setOfferPacks(true); track('upsell_view', '/evaluate'); }
throw new Error(data.error);
}
// "evaluate_done" giờ được ghi phía máy chủ trong lib/grading.ts (đủ 100% bài) — không gửi từ đây nữa để khỏi đếm đôi.
setResult(data);
try { localStorage.removeItem(LS_PROMPT); localStorage.removeItem(LS_ESSAY); } catch {}
window.scrollTo({ top: 0, behavior: 'smooth' });
} catch (err: any) { setError(err.message); }
finally { setLoading(false); }
};

const enqueue = async () => {
if (!prompt.trim() && images.length === 0) { setError('Vui lòng nhập đề bài hoặc dán ảnh chụp đề (Ctrl+V)'); return; }
if (!essay.trim() && images.length === 0) { setError('Vui lòng nhập bài luận hoặc dán/tải ảnh bài viết'); return; }
if (images.length === 0 && wordCount < minWords && shortWarnAt !== wordCount) { setShortWarnAt(wordCount); return; }
setShortWarnAt(null);
setLoading(true); setError(''); setOfferPacks(false); setQueuedNote(''); setNeedsLogin(false);
track('evaluate_enqueue', '/evaluate');
try {
const res = await fetch(withBase('/api/evaluate/queue'), {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify({
taskType, taskPrompt: prompt.trim() ? prompt : null, lmsRef,
essayText: essay.trim() ? essay : null,
images: images.length ? images.map(im => ({ data: im.data, media_type: im.type })) : null,
}),
});
const rawBody = await res.text();
let data: any;
try { data = JSON.parse(rawBody); }
catch { throw new Error(res.status === 413 ? 'Ảnh đính kèm quá nặng. Hãy dùng ít ảnh hơn hoặc chụp/cắt nhỏ lại.' : 'Không xếp hàng được bài này. Vui lòng thử lại.'); }
if (!res.ok || data.error) {
if (data.code === 'AUTH_REQUIRED') { track('auth_required', '/evaluate'); setNeedsLogin(true); return; }
if (data.offer_packs) { setOfferPacks(true); track('upsell_view', '/evaluate'); }
throw new Error(data.error);
}
// Xếp hàng xong: xoá form để dán bài tiếp theo ngay (giữ nguyên loại Task).
setEssay(''); setPrompt(''); setImages([]);
try { localStorage.removeItem(LS_PROMPT); localStorage.removeItem(LS_ESSAY); } catch {}
setQueuedNote(`Đã xếp hàng chấm nền${data.ahead > 0 ? ` (phía trước còn ${data.ahead} bài)` : ''}. Bạn có thể dán bài tiếp theo hoặc rời trang — kết quả sẽ có trong Dashboard.`);
setQueueTick(t => t + 1);
} catch (err: any) { setError(err.message); }
finally { setLoading(false); }
};

const reset = () => {
setResult(null); setEssay(''); setPrompt(''); setImages([]); setPracticeItem(null); setLmsRef(null); setRevision(null); setRevealed(new Set());
setExpandedCriterion(null); setNeedsLogin(false); setActiveErr(null); setShowRewrite(false);
try { localStorage.removeItem(LS_PROMPT); localStorage.removeItem(LS_ESSAY); } catch {}
};

// Keep the same prompt + essay so the student can revise using the feedback and resubmit
const rewriteNow = () => {
if (!essay && essayForReview) setEssay(essayForReview);
if (result?.error_corrections?.length) { setRevision(result.error_corrections); setRevealed(new Set()); }
setResult(null); setActiveErr(null); setShowRewrite(false);
window.scrollTo({ top: 0, behavior: 'smooth' });
};

const toggleCat = (cat: string) => {
setActiveCats(prev => {
const next = new Set(prev);
if (next.has(cat)) next.delete(cat); else next.add(cat);
return next;
});
setActiveErr(null);
};

const jumpToErr = (i: number) => {
setActiveErr(i);
essayCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

const copyRewrite = () => {
if (result?.model_rewrite) {
navigator.clipboard.writeText(result.model_rewrite);
setCopied(true); setTimeout(() => setCopied(false), 2000);
}
};

const presentCats = useMemo(() => {
if (!result?.error_corrections) return [];
const s = new Set(result.error_corrections.map(e => catOf(e.category)));
return Object.keys(CAT_STYLE).filter(c => s.has(c));
}, [result]);

return (
<div className="min-h-screen">
{/* Header */}
<header className="app-header">
<div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between gap-4 flex-wrap">
<Link href="/" className="flex items-center gap-2">
<img src={withBase("/favicon.svg")} alt="" width={30} height={30} />
<span className="app-logo-wordmark">Write<span className="gold-foil">Right</span></span>
</Link>
<span style={{ flex: 1 }} /><Link href="/courses" className="app-nav-link">Khóa học</Link><Link href="/mock" className="app-nav-link">Thi thử</Link><Link href="/dashboard" className="app-nav-link">Dashboard</Link><Link href="/pricing" className="app-nav-link">Bảng giá</Link>
</div>
</header>

<main className="max-w-4xl mx-auto px-4 py-8">
<GradingQueue refreshKey={queueTick} />
<QuotaBanner onUpgrade={() => window.location.href = withBase('/pricing')} />

{/* ════════════ LOGIN PROMPT (AUTH_REQUIRED) ════════════ */}
{needsLogin && (
<div className="animate-fade-up bg-navy-800 border border-brand-500/40 rounded-2xl p-8 text-center">
<div className="w-14 h-14 rounded-full bg-brand-500/15 border border-brand-500/30 flex items-center justify-center text-3xl mx-auto mb-5">✦</div>
<h2 className="text-xl font-semibold text-white mb-2">Đăng nhập để chấm bài</h2>
<p className="text-navy-300 text-base mb-6 max-w-xs mx-auto leading-relaxed">
Bài luận của bạn đã được lưu. Đăng nhập để tiếp tục nhận kết quả chấm điểm.
</p>
<div className="flex flex-col sm:flex-row gap-3 justify-center">
<Link
href="/login?next=/evaluate"
className="btn-foil px-8 py-3 rounded-xl font-semibold text-base transition shadow-lg shadow-brand-500/20"
>
Đăng nhập với Google
</Link>
<button
onClick={() => setNeedsLogin(false)}
className="border border-navy-600 text-navy-300 px-6 py-3 rounded-xl text-base hover:border-brand-500/40 transition"
>
← Quay lại
</button>
</div>
</div>
)}

{/* ════════════ RESULTS ════════════ */}
{result && (
<div className="animate-fade-up space-y-6">
{/* Nghi thức mở phiếu chấm — con dấu sáp */}
<div className="seal-overlay" onClick={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}>
  <div className="seal-stamp"><span className="gold-foil seal-w">W</span></div>
  <div className="seal-motto">Per te, ad astra</div>
</div>


{/* Lễ thăng band — hiện khi phá kỷ lục */}
        <BandUpCelebration band={result.overall_band} />
        <NurtureConsent band={result.overall_band} />

        {/* ── Overall Score Card + Radar ── */}
<div className="bg-navy-800 border border-navy-700 rounded-2xl p-6 relative overflow-hidden">
<div className="absolute top-0 right-0 w-48 h-48 bg-brand-500/5 rounded-full -translate-y-1/2 translate-x-1/2" />
<div className="flex items-center gap-8 flex-wrap relative">
<div className="flex-shrink-0 relative">
<BandRing band={result.overall_band} />
<div className="absolute inset-0 flex items-center justify-center flex-col">
<span className="text-5xl font-bold text-brand-400">{result.overall_band}</span>
<span className="text-[10px] font-mono text-navy-500 uppercase tracking-widest">Band</span>
</div>
</div>
<div className="flex-1 min-w-[220px]">
<div className="text-sm font-mono text-brand-500/70 tracking-wider uppercase mb-1">{result.band_descriptor}</div>
<h2 className="text-2xl text-white font-semibold mb-2"><BiText f={result.headline} viClass="block text-base text-navy-400 italic mt-1 font-normal" /></h2>
<p className="text-base text-navy-300 leading-relaxed"><BiText f={result.summary} /></p>
</div>
<div className="flex-shrink-0 mx-auto">
<RadarChart result={result} />
<div className="text-center text-xs font-mono text-navy-500 uppercase tracking-widest -mt-1">Hồ sơ 4 tiêu chí</div>
</div>
</div>

{/* Mini criterion bars */}
<div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-navy-700/50">
{CRITERIA.map((c) => {
const d = result[c.key];
return d ? (
<div key={c.key} className="text-center">
<div className="text-2xl font-bold" style={{ color: c.color }}>{d.band}</div>
<div className="text-[10px] font-mono text-navy-500 uppercase tracking-wider mb-2">{c.label}</div>
<CriterionBar band={d.band} color={c.color} />
</div>
) : null;
})}
</div>
<BandDisclaimer />
</div>

{/* ── So với lần trước — không gọi thêm AI, chỉ đối chiếu dữ liệu đã có ── */}
<ProgressDelta
  taskType={taskType}
  current={{
    overall_band: result.overall_band,
    ta_band: result.task_achievement?.band,
    cc_band: result.coherence_cohesion?.band,
    lr_band: result.lexical_resource?.band,
    gra_band: result.grammatical_range?.band,
    error_count: (result.error_corrections || []).length,
  }}
/>

<DetailGate onUpgrade={() => window.location.href = withBase('/pricing')}>

{/* ── Your essay, with colour-coded mistakes ── */}
{essayForReview && (
<div ref={essayCardRef} className="bg-navy-800 border border-navy-700 rounded-2xl overflow-hidden scroll-mt-20">
<div className="px-6 py-4 border-b border-navy-700 flex items-center gap-3 flex-wrap">
<span className="text-brand-400 text-lg"><RoyalIcon name="scroll" size={20} /></span>
<div>
<div className="text-lg font-semibold text-white">Bài viết của bạn</div>
<div className="text-sm text-navy-500 italic">Nhấn vào phần được tô màu để xem cách sửa</div>
</div>
<span className="ml-auto text-sm font-mono text-navy-400 bg-navy-700 px-3 py-1 rounded-full">{foundIdx.size} lỗi được đánh dấu</span>
</div>

{/* Legend / category filter */}
{presentCats.length > 0 && (
<div className="px-6 py-3 border-b border-navy-700/50 flex flex-wrap gap-2">
{presentCats.map(cat => {
const on = activeCats.has(cat);
return (
<button key={cat} onClick={() => toggleCat(cat)}
className="text-sm font-semibold px-3 py-1.5 rounded-full border transition"
style={{
color: on ? CAT_STYLE[cat].color : 'rgba(255,255,255,0.25)',
borderColor: on ? CAT_STYLE[cat].color + '66' : 'rgba(255,255,255,0.1)',
background: on ? CAT_STYLE[cat].color + '1A' : 'transparent',
}}>
● {CAT_STYLE[cat].label} <span className="opacity-60 font-normal">· {CAT_STYLE[cat].vi}</span>
</button>
);
})}
</div>
)}

{/* Active error inspector */}
{activeErr !== null && result.error_corrections?.[activeErr] && (() => {
const e = result.error_corrections[activeErr];
const cat = catOf(e.category);
return (
<div className="mx-6 mt-4 rounded-xl border p-4 animate-fade-up" style={{ borderColor: CAT_STYLE[cat].color + '55', background: CAT_STYLE[cat].color + '12' }}>
<div className="flex items-center gap-2 mb-2">
<span className="text-xs font-mono uppercase tracking-widest px-2.5 py-1 rounded-full" style={{ color: CAT_STYLE[cat].color, background: CAT_STYLE[cat].color + '22' }}>{CAT_STYLE[cat].label} · {CAT_STYLE[cat].vi}</span>
<button onClick={() => setActiveErr(null)} className="ml-auto text-navy-500 hover:text-white transition text-lg leading-none">✕</button>
</div>
<div className="flex items-center gap-3 flex-wrap text-base mb-2">
<span className="line-through text-red-400/90">{e.original}</span>
<span className="text-navy-500">→</span>
<span className="text-green-400 font-semibold">{e.corrected}</span>
</div>
<p className="text-sm text-navy-300"><BiText f={e.explanation} /></p>
</div>
);
})()}

{/* Essay text with highlights */}
<div className="px-6 py-5">
<p className="whitespace-pre-wrap text-lg leading-9 text-navy-100" style={{ fontFamily: 'Georgia, serif' }}>
{segments.map((s, i) => {
if (s.errIdx === null) return <span key={i}>{s.text}</span>;
const e = result.error_corrections[s.errIdx];
const cat = catOf(e?.category);
const on = activeCats.has(cat);
const isActive = activeErr === s.errIdx;
if (!on) return <span key={i}>{s.text}</span>;
return (
<mark key={i} onClick={() => setActiveErr(isActive ? null : s.errIdx)}
title={`${e.original} → ${e.corrected}`}
className="cursor-pointer rounded px-1 transition"
style={{
background: CAT_STYLE[cat].color + (isActive ? '55' : '26'),
borderBottom: `3px solid ${CAT_STYLE[cat].color}`,
color: '#fff',
boxShadow: isActive ? `0 0 0 2px ${CAT_STYLE[cat].color}88` : 'none',
}}>
{s.text}
</mark>
);
})}
</p>
</div>
</div>
)}

{/* ── Criteria Detail Cards ── */}
<div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
{CRITERIA.map((c) => {
const d = result[c.key];
if (!d) return null;
const isOpen = expandedCriterion === c.key;
return (
<button key={c.key} onClick={() => setExpandedCriterion(isOpen ? null : c.key)}
className="text-left bg-navy-800 border rounded-xl p-5 transition-all hover:shadow-lg hover:shadow-black/20"
style={{ borderColor: isOpen ? c.color : 'rgba(255,255,255,0.08)' }}>
<div className="flex justify-between items-start mb-3">
<span className="inline-block text-xs font-mono tracking-widest uppercase px-2.5 py-1 rounded-full"
style={{ color: c.color, background: c.bg }}>{c.label}</span>
<span className="text-3xl font-bold" style={{ color: c.color }}>{d.band}</span>
</div>
<CriterionBar band={d.band} color={c.color} />
<p className="text-base text-navy-300 leading-relaxed mt-3"><BiText f={d.feedback} /></p>
{isOpen && d.improvements.length > 0 && (
<ul className="mt-4 pt-4 border-t border-navy-700/50 space-y-2.5 list-none">
{d.improvements.map((tip, i) => (
<li key={i} className="text-base text-navy-300 pl-5 relative">
<span className="absolute left-0 font-bold" style={{ color: c.color }}>→</span><BiText f={tip} />
</li>
))}
</ul>
)}
{isOpen && <CriterionEvidence evidence={d.evidence} descriptorMatch={d.descriptor_match} color={c.color} />}
<div className="text-xs font-mono text-navy-500 mt-3">{isOpen ? '▲ Thu gọn' : (d.evidence?.length ? '▼ Xem căn cứ chấm & gợi ý cải thiện' : '▼ Xem gợi ý cải thiện')}</div>
</button>
);
})}
</div>

{/* ── Error Corrections + category chart ── */}
{result.error_corrections?.length > 0 && (
<div className="bg-navy-800 border border-navy-700 rounded-2xl overflow-hidden">
<div className="px-6 py-4 border-b border-navy-700 flex items-center gap-2">
<span className="text-red-400 text-lg"><RoyalIcon name="quill" size={20} color="#E06C75" /></span>
<span className="text-lg font-semibold text-white">Sửa lỗi chi tiết</span>
<span className="ml-auto text-sm font-mono text-navy-400 bg-navy-700 px-3 py-1 rounded-full">{result.error_corrections.length} lỗi</span>
</div>
<div className="px-6 py-4 border-b border-navy-700/50 bg-navy-900/30">
<div className="text-xs font-mono text-navy-500 uppercase tracking-widest mb-3">Phân bố lỗi theo nhóm</div>
<ErrorCategoryBars errors={result.error_corrections} />
</div>
<div className="divide-y divide-navy-700/50">
{result.error_corrections.map((c, i) => {
const cat = catOf(c.category);
return (
<div key={i} onClick={() => foundIdx.has(i) && jumpToErr(i)}
className={`px-6 py-4 transition ${foundIdx.has(i) ? 'cursor-pointer hover:bg-white/[0.03]' : ''} ${activeErr === i ? 'bg-white/[0.04]' : ''}`}>
<div className="flex items-center gap-2 mb-2">
<span className="inline-block text-xs font-mono uppercase tracking-widest px-2.5 py-1 rounded-full" style={{ color: CAT_STYLE[cat].color, background: CAT_STYLE[cat].color + '22' }}>{CAT_STYLE[cat].label}</span>
{foundIdx.has(i) && <span className="text-xs text-navy-500 font-mono">↑ xem trong bài</span>}
</div>
<div className="flex items-start gap-3 flex-wrap mb-1.5 text-base">
<span className="text-red-400/90 line-through">{c.original}</span>
<span className="text-navy-600">→</span>
<span className="text-green-400 font-semibold">{c.corrected}</span>
</div>
<p className="text-sm text-navy-400 italic"><BiText f={c.explanation} /></p>
</div>
);
})}
</div>
</div>
)}

{/* ── Language Insights ── */}
{result.language_insights && (
<div className="bg-navy-800 border border-navy-700 rounded-2xl overflow-hidden">
<div className="px-6 py-4 border-b border-navy-700 flex items-center gap-2">
<span className="text-brand-400 text-lg"><RoyalIcon name="lens" size={20} /></span>
<span className="text-lg font-semibold text-white">Language Insights</span>
<span className="text-sm text-navy-500 italic ml-1">Phân tích ngôn ngữ chuyên sâu</span>
</div>
<div className="divide-y divide-navy-700/50">
{[
{ key: 'register', title: 'Register', sub: 'Văn phong', extra: result.language_insights.register?.rating },
{ key: 'tone_nuance', title: 'Tone & Nuance', sub: 'Sắc thái' },
{ key: 'reference_cohesion', title: 'Reference & Cohesion', sub: 'Quy chiếu & Liên kết' },
{ key: 'dialect', title: 'Dialect', sub: 'Phương ngữ', extra: result.language_insights.dialect?.variety },
].map(g => {
const grp = (result.language_insights as any)[g.key];
if (!grp || !grp.notes || grp.notes.length === 0) return null;
return (
<div key={g.key} className="px-6 py-4">
<div className="flex items-center gap-2 mb-3">
<span className="text-base font-semibold text-brand-400">{g.title}</span>
<span className="text-sm text-navy-500 italic">{g.sub}</span>
{g.extra && <span className="ml-auto text-xs font-mono uppercase tracking-widest px-2.5 py-1 rounded-full bg-navy-700 text-navy-300">{g.extra}</span>}
</div>
<ul className="space-y-2.5 list-none">
{grp.notes.map((n: any, i: number) => (
<li key={i} className="text-base text-navy-300 pl-5 relative leading-relaxed">
<span className="absolute left-0 text-brand-500">•</span><BiText f={n} />
</li>
))}
</ul>
</div>
);
})}
</div>
</div>
)}

{/* ── Strengths + Priority Fixes ── */}
<div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
<div className="bg-navy-800 border border-green-900/40 rounded-2xl p-5">
<div className="flex items-center gap-2 mb-4">
<span className="w-6 h-6 rounded-full bg-green-500/20 flex items-center justify-center text-green-400 text-sm">✓</span>
<span className="text-sm font-mono tracking-wider uppercase text-green-500">Điểm mạnh</span>
</div>
<ul className="space-y-3 list-none">
{result.key_strengths?.map((s, i) => (
<li key={i} className="text-base text-navy-200 pl-4 border-l-2 border-green-800"><BiText f={s} /></li>
))}
</ul>
</div>
<div className="bg-navy-800 border border-amber-900/40 rounded-2xl p-5">
<div className="flex items-center gap-2 mb-4">
<span className="w-6 h-6 rounded-full bg-amber-500/20 flex items-center justify-center text-amber-400 text-sm">!</span>
<span className="text-sm font-mono tracking-wider uppercase text-amber-500">Ưu tiên cải thiện</span>
</div>
<ul className="space-y-3 list-none">
{result.priority_fixes?.map((f, i) => (
<li key={i} className="text-base text-navy-200 pl-4 border-l-2 border-amber-800"><BiText f={f} /></li>
))}
</ul>
</div>
</div>

{/* ── Model Introduction ── */}
{result.model_introduction && (
<div className="bg-navy-800 border border-brand-500/20 rounded-2xl p-6 relative overflow-hidden">
<div className="absolute top-0 left-0 w-1 h-full bg-gradient-to-b from-brand-500 to-brand-500/20" />
<div className="flex items-center gap-2 mb-3">
<span className="text-brand-400 text-lg">✦</span>
<span className="text-lg font-semibold text-white">Mở bài mẫu Band 9</span>
<span className="text-xs font-mono text-navy-500 bg-navy-700 px-2.5 py-1 rounded-full ml-auto">Viết riêng cho đề này</span>
</div>
<p className="text-base text-navy-100 leading-relaxed italic pl-3">{result.model_introduction}</p>
</div>
)}

{/* ── Laureate: sửa và chấm lại từng đoạn (21/12/2026) ── */}
{result.evaluation_id && essay.trim() && <ParagraphRedo evaluationId={result.evaluation_id} essay={essay} />}

{/* ── Model Rewrite (full essay) ── */}
{result.model_rewrite && (
<div className="bg-gradient-to-b from-navy-800 to-navy-900 border border-brand-500/30 rounded-2xl overflow-hidden">
<div className="px-6 py-4 border-b border-brand-500/20 flex items-center gap-3 flex-wrap">
<span className="text-brand-400 text-xl">👑</span>
<div>
<div className="text-lg font-semibold text-white">Bài của bạn — phiên bản Band 8.5+</div>
<div className="text-sm text-navy-400 italic">Giữ nguyên ý tưởng của bạn, nâng cấp từ vựng, ngữ pháp và liên kết</div>
</div>
<div className="ml-auto flex gap-2">
<button onClick={copyRewrite}
className="text-sm font-mono border border-brand-500/40 text-brand-400 px-4 py-1.5 rounded-full hover:bg-brand-500/10 transition">
{copied ? '✓ Đã sao chép' : '⧉ Sao chép'}
</button>
<button onClick={() => setShowRewrite(!showRewrite)}
className="text-sm font-mono btn-foil px-4 py-1.5 rounded-full font-semibold transition">
{showRewrite ? '▲ Ẩn bài mẫu' : '▼ Xem bài mẫu'}
</button>
</div>
</div>
{showRewrite && (
<div className="px-6 py-5 animate-fade-up">
<p className="whitespace-pre-wrap text-lg leading-9 text-navy-100" style={{ fontFamily: 'Georgia, serif' }}>{result.model_rewrite}</p>
<p className="text-sm text-navy-500 italic mt-4 pt-4 border-t border-navy-700/50">
💡 So sánh từng đoạn với bài gốc của bạn ở trên: chú ý cách nâng cấp từ vựng học thuật, cấu trúc câu phức và từ nối. Sau đó tự viết lại bài — đừng học thuộc.
</p>
</div>
)}
</div>
)}

{/* ── Rewrite CTA ── */}
<div className="bg-navy-800 border-2 border-brand-500/40 rounded-2xl p-6 text-center relative overflow-hidden">
<div className="absolute inset-0 bg-brand-500/5" />
<div className="relative">
<div className="text-2xl mb-2">✍️</div>
<h3 className="text-xl font-semibold text-white mb-2">Viết lại ngay để tăng band!</h3>
<p className="text-base text-navy-300 mb-5 max-w-md mx-auto leading-relaxed">
Áp dụng các gợi ý sửa lỗi ở trên và nộp lại bài — luyện viết lại ngay khi còn nhớ lỗi là cách tăng band nhanh nhất.
</p>
<button onClick={rewriteNow}
className="btn-foil px-10 py-3.5 rounded-xl text-lg font-semibold transition shadow-lg shadow-brand-500/25">
✦ Viết lại bài này ngay
</button>
</div>
</div>

</DetailGate>

{/* ── Action Buttons ── */}
<div className="flex gap-3">
<button onClick={reset} className="flex-1 border border-navy-600 text-navy-300 py-3.5 rounded-xl font-mono text-base hover:border-brand-500/50 transition">
← Chấm bài mới
</button>
{practiceItem && (
<Link href="/practice" className="px-6 flex items-center bg-brand-500/15 border border-brand-500/30 text-brand-400 rounded-xl font-mono text-base hover:bg-brand-500/25 transition">
Next prompt
</Link>
)}
<button onClick={() => { navigator.clipboard.writeText(window.location.href); }}
className="px-6 bg-brand-500/15 border border-brand-500/30 text-brand-400 py-3.5 rounded-xl font-mono text-base hover:bg-brand-500/25 transition">
Chia sẻ ↗
</button>
</div>
</div>
)}

{/* ════════════ FORM ════════════ */}
{!result && !(loading && !bgMode) && !needsLogin && (
<div className="animate-fade-up max-w-3xl mx-auto">
<div className="text-center mb-8">
<div className="text-sm font-mono tracking-widest uppercase text-brand-400 mb-3">Chấm bài Writing</div>
<h1 className="text-3xl text-white font-semibold">Nộp bài luận để chấm điểm</h1>
<p className="text-sm text-navy-400 mt-2">Có thể dán (Ctrl+V) cả ảnh đề bài và bài viết cùng một lúc — ảnh sẽ tự hiện bên dưới</p>
</div>

{practiceItem && (
<div className="mb-6 bg-navy-800 border border-brand-500/30 rounded-2xl p-5">
<div className="flex items-center gap-3 mb-3">
<span className="text-xs font-mono uppercase tracking-wider text-brand-400">Practice · Task {practiceItem.task}</span>
<Link href="/practice" className="ml-auto text-sm text-navy-300 hover:text-brand-400 transition">← Choose another prompt</Link>
</div>
{practiceItem.task1 ? (
<>
<p className="text-navy-200 text-sm leading-relaxed mb-3">{practiceItem.task1.instruction}</p>
<TaskVisual task={practiceItem.task1} />
</>
) : (
<p className="text-white text-base leading-relaxed" style={{ fontFamily: 'var(--font-subhead)' }}>{practiceItem.promptText}</p>
)}
</div>
)}

<div className="mb-5">
<label className="text-sm font-mono tracking-wider uppercase text-brand-400 mb-2 block">Loại bài</label>
<div className="grid grid-cols-2 gap-3">
{[{ n: 2, label: 'Task 2', desc: 'Opinion, discussion, problem/solution' }, { n: 1, label: 'Task 1', desc: 'Graphs, charts, diagrams, maps' }].map((t) => (
<button key={t.n} onClick={() => setTaskType(t.n)} className={`p-4 rounded-xl border-2 text-left transition ${taskType === t.n ? 'border-brand-500 bg-brand-500/10' : 'border-navy-700 bg-navy-800 hover:border-brand-500/30'}`}>
<div className="text-sm font-mono tracking-wider uppercase text-brand-400 mb-1">{t.label}</div>
<div className="text-sm text-navy-400">{t.desc}</div>
</button>
))}
</div>
</div>

{lmsRef && (
<div className="mb-4 rounded-xl border border-brand-500/40 bg-brand-500/10 px-4 py-3 text-sm text-navy-200">
🏆 Bài <b className="text-brand-400">{lmsRef}</b> giao từ UNICOACH LMS — chấm xong, điểm tự ghi về HIT Library. Giữ nguyên đề bài để bài được tính.
</div>
)}
<div className="mb-5">
<label className="text-sm font-mono tracking-wider uppercase text-brand-400 mb-2 block">Đề bài</label>
<textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} onPaste={handlePaste} placeholder="Dán đề bài IELTS Writing — hoặc dán ảnh chụp đề (Ctrl+V), ví dụ biểu đồ Task 1..."
className="w-full bg-navy-800 border border-navy-700 rounded-xl p-4 text-white placeholder-navy-500 focus:border-brand-500 outline-none resize-y min-h-[80px] text-base leading-relaxed" />
</div>

{revision && revision.length > 0 && (() => {
const prog = revisionProgress(essay, revision);
if (prog.total === 0) return null;
const done = prog.fixed === prog.total;
return (
<div className="mb-5 bg-navy-800 border border-brand-500/30 rounded-2xl overflow-hidden">
<div className="px-5 py-4 border-b border-navy-700 flex items-center gap-3 flex-wrap">
<span className="text-sm font-mono tracking-wider uppercase text-brand-400">Viết lại có hướng dẫn</span>
<span className="text-sm font-mono text-navy-300">{prog.fixed}/{prog.total} lỗi đã sửa</span>
<button type="button" onClick={() => setRevision(null)} className="ml-auto text-sm text-navy-400 hover:text-white transition">Ẩn bảng</button>
</div>
<div className="h-1.5 bg-navy-700" role="progressbar" aria-valuemin={0} aria-valuemax={prog.total} aria-valuenow={prog.fixed}>
<div className="h-full bg-brand-500 transition-all" style={{ width: `${(prog.fixed / prog.total) * 100}%` }} />
</div>
{done && (
<p className="px-5 py-3 text-sm text-green-400 border-b border-navy-700/50">Bạn đã xử lý hết các lỗi lần chấm trước. Kiểm tra lại toàn bài rồi bấm chấm để xem band có tăng không.</p>
)}
<ul className="divide-y divide-navy-700/50 max-h-[22rem] overflow-y-auto">
{prog.items.map(it => {
const cat = catOf(it.error.category);
const open = revealed.has(it.index);
return (
<li key={it.index} className="px-5 py-3">
<div className="flex items-start gap-3">
<span className={`mt-1 shrink-0 w-5 h-5 rounded-full border flex items-center justify-center text-xs ${it.fixed ? 'bg-green-500/20 border-green-500 text-green-400' : 'border-navy-600 text-transparent'}`} aria-hidden>✓</span>
<div className="min-w-0 flex-1">
<div className="flex items-center gap-2 mb-1">
<span className="text-[11px] font-mono uppercase tracking-widest px-2 py-0.5 rounded-full" style={{ color: CAT_STYLE[cat].color, background: CAT_STYLE[cat].color + '22' }}>{CAT_STYLE[cat].label}</span>
<span className="sr-only">{it.fixed ? 'Đã sửa' : 'Chưa sửa'}</span>
</div>
<div className={`text-base ${it.fixed ? 'text-navy-500 line-through' : 'text-red-400/90'}`}>{it.error.original}</div>
{!it.fixed && (
open ? (
<div className="mt-1.5 text-sm">
<div className="text-green-400 font-semibold">{it.error.corrected}</div>
<p className="text-navy-400 italic mt-0.5"><BiText f={it.error.explanation as Bi} /></p>
</div>
) : (
<button type="button" onClick={() => setRevealed(prev => new Set(prev).add(it.index))} className="mt-1 text-sm text-brand-400 hover:underline">Gợi ý cách sửa</button>
)
)}
</div>
</div>
</li>
);
})}
</ul>
</div>
);
})()}

<div className="mb-4">
<label className="text-sm font-mono tracking-wider uppercase text-brand-400 mb-2 block">Bài luận</label>
<textarea value={essay} onChange={(e) => setEssay(e.target.value)} onPaste={handlePaste} placeholder="Dán hoặc nhập bài luận vào đây... Dán kèm ảnh cũng được (ảnh đề, ảnh bài viết tay)."
className="w-full bg-navy-800 border border-navy-700 rounded-xl p-4 text-white placeholder-navy-500 focus:border-brand-500 outline-none resize-y min-h-[200px] text-base leading-relaxed" />
<div className="flex items-start justify-between gap-3 flex-wrap">
<PracticeTimer taskType={taskType} wordCount={wordCount} />
<div className={`text-right text-sm font-mono mt-1 ${wordCount < TASK_MIN_WORDS[taskKey(taskType)] ? 'text-amber-500' : 'text-green-500'}`}>{wordCount} từ · tối thiểu {TASK_MIN_WORDS[taskKey(taskType)]}</div>
</div>
</div>

<div className="mb-4">
<label className="text-sm font-mono tracking-wider uppercase text-brand-400 mb-2 block">Ảnh đính kèm <span className="text-navy-500 normal-case tracking-normal">· đề bài / biểu đồ Task 1 / bài viết tay</span></label>
{images.length > 0 && (
<div className="flex flex-wrap gap-3 mb-3">
{images.map((im, i) => (
<div key={i} className="relative">
<img src={`data:${im.type};base64,${im.data}`} alt={`Ảnh ${i + 1}`} className="h-28 rounded-lg border border-navy-700" />
<button onClick={() => removeImage(i)}
className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-red-500 text-white text-xs font-bold flex items-center justify-center shadow hover:bg-red-400 transition">✕</button>
</div>
))}
</div>
)}
{images.length < MAX_IMAGES && (
<label
onDragOver={(e) => e.preventDefault()}
onDrop={(e) => { e.preventDefault(); addImageFiles(Array.from(e.dataTransfer.files)); }}
className="block border-2 border-dashed border-navy-600 rounded-xl p-5 text-center cursor-pointer hover:border-brand-500/50 bg-navy-800 transition">
<input type="file" accept="image/*" multiple onChange={handleImage} ref={fileRef} className="hidden" />
<p className="text-base text-navy-400"><strong className="text-brand-400">Dán ảnh (Ctrl+V)</strong>, nhấn để tải ảnh, hoặc kéo thả</p>
<p className="text-sm text-navy-600 mt-1">JPG, PNG — tối đa {MAX_IMAGES} ảnh. Ảnh chụp đề bài, biểu đồ Task 1 hoặc bài viết tay</p>
</label>
)}
</div>

{error && <div className="bg-red-900/20 border border-red-800 text-red-300 text-base px-4 py-3 rounded-xl mb-4">{error}</div>}
{error && offerPacks && (
<div className="border border-amber-700/60 bg-amber-900/10 text-base px-4 py-3 rounded-xl mb-4">
<p className="mb-2 font-semibold">Chấm tiếp ngay, không cần đăng ký tháng:</p>
<div className="flex flex-wrap gap-2">
<a className="btn-ghost" style={{ minHeight: 44 }} href={withBase('/pricing?plan=trial_49')} onClick={() => track('checkout_click', '/evaluate')}>Thử sức 49.000đ · 3 lượt</a>
<a className="btn-ghost" style={{ minHeight: 44 }} href={withBase('/pricing?plan=writing_10')} onClick={() => track('checkout_click', '/evaluate')}>Writing 10 lượt · 99.000đ</a>
<a className="btn-ghost" style={{ minHeight: 44 }} href={withBase('/pricing')}>Xem gói hội viên</a>
</div>
</div>
)}

{showShortWarn && (
<div className="bg-amber-900/20 border border-amber-700 text-amber-200 text-base px-4 py-3 rounded-xl mb-4">
Bài của bạn có <strong>{wordCount} từ</strong>, dưới mức tối thiểu <strong>{minWords} từ</strong> của Task {taskKey(taskType)}.
{' '}Giám khảo trừ điểm Task {taskKey(taskType) === 1 ? 'Achievement' : 'Response'} khi bài thiếu từ, nên band sẽ thấp hơn sức thật của bạn.
{' '}Hãy viết thêm cho đủ, hoặc bấm nút bên dưới lần nữa để chấm luôn.
</div>
)}

{queuedNote && <div className="bg-green-900/20 border border-green-800 text-green-200 text-base px-4 py-3 rounded-xl mb-4">{queuedNote}</div>}

<label className="flex items-start gap-3 text-sm text-navy-300 mb-3 cursor-pointer select-none">
<input type="checkbox" checked={bgMode} onChange={(e) => toggleBg(e.target.checked)} className="mt-1" />
<span><strong className="text-brand-400">Chấm nền, nhiều bài liên tiếp</strong> — bấm chấm là dán bài tiếp được ngay, không phải chờ; kết quả hiện ở Dashboard khi xong.</span>
</label>

<button onClick={bgMode ? enqueue : evaluate} disabled={loading} className="w-full btn-foil py-3.5 rounded-xl text-lg font-semibold hover:-translate-y-0.5 transition-all shadow-lg shadow-brand-500/25 flex items-center justify-center gap-2 mt-2 disabled:opacity-60">
<span>✦</span> {showShortWarn ? 'Vẫn chấm bài này' : bgMode ? 'Xếp hàng chấm bài' : 'Chấm bài ngay'}
</button>
</div>
)}

{/* ════════════ LOADING ════════════ */}
{loading && !bgMode && (
<div className="text-center py-16 animate-fade-up">
<div className="w-14 h-14 border-[3px] border-navy-600 border-t-brand-500 rounded-full animate-spin-slow mx-auto mb-6" />
<p className="text-navy-300 italic text-lg" style={{ fontFamily: 'var(--font-subhead)' }}>Mentor đang đọc bài của bạn…</p>
<div className="font-mono text-sm text-navy-500 mt-4 space-y-1.5">
{images.length > 0 && <p className="loading-line" style={{ animationDelay: '.3s' }}>Đang đọc ảnh bài viết tay…</p>}
<p className="loading-line" style={{ animationDelay: '1.2s' }}>Đang đọc mở bài của bạn…</p>
<p className="loading-line" style={{ animationDelay: '3s' }}>Đối chiếu band descriptor 4 tiêu chí…</p>
<p className="loading-line" style={{ animationDelay: '5.5s' }}>Đánh dấu từng lỗi ngữ pháp, từ vựng…</p>
<p className="loading-line" style={{ animationDelay: '8s' }}>Thảo nhận xét và bài mẫu Band 8.5+…</p>
</div>
</div>
)}
</main>
</div>
);
}
