'use client';
import { useEffect, useState } from 'react';
import { promoOpen } from '@/lib/uu-dai-nam-moi';

/** Xét ngày trên trình duyệt: trang được dựng sẵn lúc build nên không thể xét ngày ở đó. */
export function usePromoOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => { setOpen(promoOpen()); }, []);
  return open;
}
