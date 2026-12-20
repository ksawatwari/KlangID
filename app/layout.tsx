import type { Metadata } from 'next';
import { Anuphan, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const anuphan = Anuphan({
  subsets: ['thai', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-anuphan',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'คลังไอดี — ตลาดซื้อขายบัญชีเกมระบบพักเงินกลาง',
  description:
    'แพลตฟอร์มซื้อขายบัญชีเกมพร้อมระบบพักเงินกลาง (Escrow) ที่โปร่งใส ตรวจสอบข้อมูลได้ก่อนปล่อยเงิน และมีนโยบายป้องกันการดึงรหัสคืนที่ชัดเจน',
  openGraph: {
    title: 'คลังไอดี — ตลาดซื้อขายบัญชีเกมระบบพักเงินกลาง',
    description:
      'แพลตฟอร์มซื้อขายบัญชีเกมพร้อมระบบพักเงินกลาง (Escrow) ที่โปร่งใส ตรวจสอบข้อมูลได้ก่อนปล่อยเงิน และมีนโยบายป้องกันการดึงรหัสคืนที่ชัดเจน',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'คลังไอดี — ตลาดซื้อขายบัญชีเกมระบบพักเงินกลาง',
    description:
      'แพลตฟอร์มซื้อขายบัญชีเกมพร้อมระบบพักเงินกลาง (Escrow) ที่โปร่งใส ตรวจสอบข้อมูลได้ก่อนปล่อยเงิน และมีนโยบายป้องกันการดึงรหัสคืนที่ชัดเจน',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th" className={`${anuphan.variable} ${jetbrainsMono.variable}`} suppressHydrationWarning>
      <body
        className="min-h-screen bg-[#FAFAFA] text-[#18181B] dark:bg-[#0F0F12] dark:text-[#F4F4F5] transition-colors duration-150"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
