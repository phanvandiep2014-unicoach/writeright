'use client';
// Kết quả phiếu đồng ý nghiên cứu (/phieu-nghien-cuu). Đọc từ /api/admin/phieu-nghien-cuu, chỉ admin.
import { useEffect, useState } from 'react';
import { BmsShell, Card, Empty, PageHead, TableWrap, Th, Td, fmtDate, btnPri } from '@/components/bms/ui';
import { withBase } from '@/lib/base-path';
import type { overview } from '@/lib/phieu-nghien-cuu';

type Data = ReturnType<typeof overview>;
const LABELS: [keyof Data['count'], string][] = [['dong_y', 'Đồng ý'], ['duoi_18', 'Dưới 18 tuổi, chưa hiệu lực'], ['tu_choi', 'Không tham gia'], ['rut_lai', 'Đã rút lại']];

function Inner() {
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    fetch(withBase('/api/admin/phieu-nghien-cuu'), { cache: 'no-store' })
      .then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.error || r.statusText); setData(j); })
      .catch(e => setErr(e.message));
  }, []);
  if (err) return <><PageHead title="Phiếu nghiên cứu" /><Empty msg={`Không tải được: ${err}`} /></>;
  if (!data) return <><PageHead title="Phiếu nghiên cứu" /><p className="text-navy-400 text-sm">Đang tải…</p></>;
  return (
    <>
      <PageHead title="Phiếu nghiên cứu">
        <a className={btnPri} href={withBase('/api/admin/phieu-nghien-cuu?csv=1')}>Tải danh sách đồng ý (CSV)</a>
      </PageHead>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
        {LABELS.map(([k, label]) => (
          <Card key={k}><div className="text-2xl text-white font-semibold">{data.count[k]}</div><div className="text-navy-300 text-sm">{label}</div></Card>
        ))}
      </div>
      <Card className="mb-5">
        <p className="text-navy-300 text-sm">
          Phiếu trên LMS có danh sách riêng. Khi ghép hai danh sách, ai đã từ chối hoặc rút lại ở một nơi thì không dùng bài của người đó.
          Trước khi phân tích, bỏ cột wr_user_id, lms_student_code và email, chỉ giữ pid.
        </p>
      </Card>
      <h2 className="text-white font-semibold mb-2">Đã rút lại: gỡ bài trong vòng 7 ngày</h2>
      {data.withdrawn.length ? (
        <TableWrap><thead><tr><Th>Email</Th><Th>Ngày rút</Th></tr></thead>
          <tbody>{data.withdrawn.map(w => <tr key={w.user_id}><Td>{w.email ?? w.user_id}</Td><Td>{fmtDate(w.at)}</Td></tr>)}</tbody></TableWrap>
      ) : <Empty msg="Chưa có ai rút lại." />}
    </>
  );
}

export default function Page() {
  return <BmsShell allow={['admin']}><Inner /></BmsShell>;
}
