import { Caladea, Source_Sans_3 } from 'next/font/google';
import '../../globals.css';

const display = Caladea({ subsets: ['latin'], weight: ['400', '700'], variable: '--font-display', display: 'swap' });
const body = Source_Sans_3({ subsets: ['latin'], variable: '--font-body', display: 'swap' });

export const metadata = { title: 'bemyn admin', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default function AdminRoot({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" dir="ltr" className={`${display.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
