import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'FollowScope — Your Instagram, clearly.',
  description: 'A private workspace for Instagram Creator analytics, connection status and guided relationship management.',
  robots: { index: false, follow: false }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
