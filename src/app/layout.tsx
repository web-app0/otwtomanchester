import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'OTW TO MANCHESTER — AI Voice English Mentor',
  description:
    'Belajar Bahasa Inggris berbasis suara penuh bersama Gemini AI. Asesmen level otomatis, misi adaptif, dan buku kosakata tersimpan di Supabase.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0F172A',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
