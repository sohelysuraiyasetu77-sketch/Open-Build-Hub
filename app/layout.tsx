import type { Metadata } from 'next';
import './globals.css';
import { LanguageProvider } from '@/components/language';

export const metadata: Metadata = {
  title: 'OpenBuild Hub — Build something real',
  description: 'A thoughtful workspace to plan, build and ship websites and applications.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><LanguageProvider>{children}</LanguageProvider></body></html>;
}
