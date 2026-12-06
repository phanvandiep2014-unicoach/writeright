import { NextRequest, NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase-admin';

/**
 * Cron hằng ngày (audit CEO 07/12/2026, P1-8): đơn 'pending' quá 24 giờ → 'expired'.
 * 07/12 có 69 đơn treo từ tháng 7 (15 người, mỗi người 4–5 link) làm sai số liệu doanh thu/chuyển đổi.
 *
 * AN TOÀN VỚI KHÁCH TRẢ MUỘN: app/api/payos-webhook tìm đơn theo order_code bất kể trạng thái và chỉ
 * bỏ qua khi đã 'paid' → khách trả tiền sau khi đơn bị đánh 'expired' vẫn được nâng gói bình thường.
 */
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: 'CRON_SECRET chua duoc dat' }, { status: 500 });
  if (req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await createAdminSupabase()
    .from('orders')
    .update({ status: 'expired' })
    .eq('status', 'pending')
    .lt('created_at', cutoff)
    .select('id');
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, expired: data?.length ?? 0, cutoff });
}
