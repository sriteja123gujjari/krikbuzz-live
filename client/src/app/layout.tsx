import type { Metadata, Viewport } from 'next';
import { Inter, Barlow_Condensed, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

const display = Barlow_Condensed({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-display',
  display: 'swap',
});

const mono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Krikbuzz Live — Live Cricket Match Centre',
  description:
    'Live ball-by-ball cricket scoreboard, win probability, partnerships, over predictions, fan chat, and grounded Ask-the-Match Q&A.',
  manifest: '/manifest.json',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/favicon.png', sizes: '32x32', type: 'image/png' },
    ],
    shortcut: '/favicon.ico',
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  openGraph: {
    title: 'Krikbuzz Live — Live Cricket Match Centre',
    description:
      'Ball-by-ball live cricket with AI commentary, over predictions, fan chat, real match scores, and answers grounded in match data.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Krikbuzz Live — Live Cricket Match Centre',
    description:
      'Ball-by-ball live cricket with AI commentary, over predictions, fan chat, and grounded match Q&A.',
  },
};

export const viewport: Viewport = {
  themeColor: '#102030',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme="white"
      className={`${inter.variable} ${display.variable} ${mono.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-screen font-sans antialiased">
        {children}
      </body>
    </html>
  );
}
