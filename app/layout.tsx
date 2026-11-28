import type { Metadata } from 'next';
import { DM_Sans, IBM_Plex_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { ClinicProvider } from '@/components/providers/ClinicProvider';
import { ErrorBoundary } from '@/components/providers/ErrorBoundary';

const displayFont = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-display',
  display: 'swap',
});

const bodyFont = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-body',
  display: 'swap',
});

const monoFont = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Aarogyam Skin & Laser Clinic — Nexbot Booking Platform',
  description:
    'Multi-clinic appointment booking platform and protected clinical operations dashboard demonstrated for Aarogyam Skin & Laser Clinic.',
  openGraph: {
    title: 'Aarogyam Skin & Laser Clinic — Nexbot Booking Platform',
    description:
      'Multi-clinic appointment booking platform and protected clinical operations dashboard demonstrated for Aarogyam Skin & Laser Clinic.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Aarogyam Skin & Laser Clinic — Nexbot Booking Platform',
    description:
      'Multi-clinic appointment booking platform and protected clinical operations dashboard demonstrated for Aarogyam Skin & Laser Clinic.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${displayFont.variable} ${bodyFont.variable} ${monoFont.variable}`}
    >
      <body
        suppressHydrationWarning
        className="min-h-screen bg-[#F7F9FA] text-[#182631] font-sans antialiased selection:bg-[#1F6E73]/15 selection:text-[#182631]"
      >
        <ErrorBoundary>
          <ClinicProvider>{children}</ClinicProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}
