/**
 * Laureate — "Sửa và chấm lại một đoạn" (21/12/2026).
 * GET  ?evaluation_id=…  → { laureate, enrolled, used, limit }  (giao diện biết hiện ô sửa hay lời mời nâng gói)
 * POST { evaluation_id, paragraph_index, revised } → chấm lại đoạn, trừ 1 lượt của gói.
 * Quyền: hasLaureate (hội viên Laureate còn hạn, hoặc học viên trung tâm đã mua Laureate 99k).
 * Lượt: Phan chốt 19/12 "chấm lại đoạn tính vào lượt chấm gói":
 *   - hội viên Laureate: bài chấm + đoạn chấm lại chung hạn mức 30 lượt / 30 ngày;
 *   - học viên trung tâm (chấm bài không giới hạn): đoạn chấm lại tối đa 30 / 30 ngày;
 *   - hết lượt gói thì dùng lượt đã mua (gói 49k / 99k) nếu còn.
 */
import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase-server';
import { createAdminSupabase } from '@/lib/supabase-admin';
import { MEMBER_WRITING_PER_30D, hasLaureate, paidCreditsLeft } from '@/lib/membership';
import { regradeParagraph, splitParagraphs } from '@/lib/paragraph-regrade';

export const maxDuration = 120;
const LIMIT_HV = 30;

async function context(userId: string) {
  const admin = createAdminSupabase();
  const { data: p } = await admin.from('profiles')
    .select('member_plan, tier, tier_expires_at, laureate_upgrade_expires_at, enrolled_override, paid_credits, paid_credits_expires_at')
    .eq('id', userId).maybeSingle();
  const prof: any = p || {};
  const since = new Date(Date.now() - 30 * 86400000).toISOString();
  const { count: regrades } = await admin.from('paragraph_regrades').select('id', { count: 'exact', head: true })
    .eq('user_id', userId).gte('created_at', since);
  const isMember = prof.member_plan === 'laureate' && hasLaureate({ ...prof, laureate_upgrade_expires_at: null });
  let used = regrades ?? 0, limit = LIMIT_HV;
  if (isMember) {
    const { count: evals } = await admin.from('evaluations').select('id', { count: 'exact', head: true })
      .eq('user_id', userId).gte('created_at', since);
    used += evals ?? 0; limit = MEMBER_WRITING_PER_30D.laureate;
  }
  return { prof, laureate: hasLaureate(prof), enrolled: !!prof.enrolled_override, used, limit, credits: paidCreditsLeft(prof) };
}

export async function GET(req: NextRequest) {
  const supabase = await createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Cần đăng nhập', code: 'AUTH_REQUIRED' }, { status: 401 });
  const c = await context(user.id);
  return NextResponse.json({ laureate: c.laureate, enrolled: c.enrolled, used: c.used, limit: c.limit, credits: c.credits });
}

export async function POST(req: NextRequest) {
  const supabase = await createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Cần đăng nhập', code: 'AUTH_REQUIRED' }, { status: 401 });
  let b: any; try { b = await req.json(); } catch { return NextResponse.json({ error: 'Dữ liệu không hợp lệ' }, { status: 400 }); }
  const idx = Number(b?.paragraph_index), revised = String(b?.revised || '').replace(/\r\n/g, '\n').trim();
  if (!b?.evaluation_id || !Number.isInteger(idx) || idx < 0) return NextResponse.json({ error: 'Thiếu bài hoặc đoạn cần chấm' }, { status: 400 });
  if (revised.length < 40 || revised.length > 2500) return NextResponse.json({ error: 'Đoạn sửa cần dài từ khoảng một câu (40 ký tự) đến 2.500 ký tự.' }, { status: 400 });

  // Bài phải là của chính học viên (RLS của evaluations chỉ trả bài của mình)
  const { data: ev } = await supabase.from('evaluations').select('id, user_id, task_type, task_prompt, essay_text, feedback')
    .eq('id', b.evaluation_id).maybeSingle();
  if (!ev || ev.user_id !== user.id) return NextResponse.json({ error: 'Không tìm thấy bài' }, { status: 404 });
  const essay = ev.essay_text || (ev.feedback as any)?.transcribed_essay || '';
  const paras = splitParagraphs(essay);
  if (idx >= paras.length) return NextResponse.json({ error: 'Đoạn không có trong bài' }, { status: 400 });
  if (revised === paras[idx]) return NextResponse.json({ error: 'Bạn chưa sửa gì trong đoạn này.' }, { status: 400 });

  const c = await context(user.id);
  if (!c.laureate) {
    return NextResponse.json({ error: 'Sửa và chấm lại từng đoạn có ở gói Laureate.', code: 'NOT_LAUREATE', enrolled: c.enrolled }, { status: 403 });
  }
  let usePaid = false;
  if (c.used >= c.limit) {
    if (c.credits > 0) usePaid = true;
    else return NextResponse.json({ error: `Bạn đã dùng hết ${c.limit} lượt trong 30 ngày qua. Lượt mở lại dần theo ngày đã dùng, hoặc mua thêm gói lượt.`, code: 'MEMBER_QUOTA_EXCEEDED', offer_packs: true }, { status: 403 });
  }

  let out;
  try {
    const fixes = ((ev.feedback as any)?.priority_fixes || []).map((f: any) => f?.en || f?.vi || '').filter(Boolean);
    out = await regradeParagraph({ taskType: ev.task_type === 1 ? 1 : 2, taskPrompt: ev.task_prompt || '', essay, index: idx, original: paras[idx], revised, priorityFixes: fixes });
  } catch (e: any) {
    return NextResponse.json({ error: (e?.message || 'Chưa chấm được') + ' Lượt chưa bị trừ.' }, { status: 502 });
  }

  const admin = createAdminSupabase();
  const { error: insErr } = await admin.from('paragraph_regrades').insert({
    user_id: user.id, evaluation_id: ev.id, paragraph_index: idx, original: paras[idx], revised, result: out.result,
  });
  if (insErr) console.error('[paragraph] khong luu duoc lan cham lai:', insErr.message);
  if (usePaid) {
    const cur = c.credits;
    await admin.from('profiles').update({ paid_credits: Math.max(0, cur - 1) }).eq('id', user.id).eq('paid_credits', cur);
  }
  return NextResponse.json({ ...out.result, used: c.used + 1, limit: c.limit, paid_credit_used: usePaid });
}
