import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'So sánh hai bản chấm · WriteRight',
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
