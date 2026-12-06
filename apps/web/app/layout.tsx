import type { Metadata } from 'next';
import { Geist } from 'next/font/google';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import './globals.css';

const geist = Geist({ subsets: ['latin'], variable: '--font-sans' });

export const metadata: Metadata = {
  title: { default: 'PointVault Console', template: '%s · PointVault Console' },
  description: 'Operator console for the PointVault loyalty wallet',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={cn('font-sans', geist.variable)}>
      <body className="bg-muted/40 min-h-screen antialiased">
        <header className="bg-background border-b">
          <div className="mx-auto flex h-14 max-w-5xl items-center gap-6 px-4">
            <Link href="/members" className="font-semibold">
              PointVault Console
            </Link>
            <nav className="text-muted-foreground text-sm">
              <Link href="/members" className="hover:text-foreground">
                Members
              </Link>
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
      </body>
    </html>
  );
}
