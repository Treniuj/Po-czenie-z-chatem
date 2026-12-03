import './globals.css';
import CookieNotice from './CookieNotice';
import { Montserrat } from 'next/font/google';

const montserrat = Montserrat({ subsets: ['latin', 'latin-ext'], weight: ['400', '500', '600', '700', '800', '900'], display: 'swap', variable: '--font-montserrat' });

export const metadata = {
  title: 'Tren!uj – Twój trening. Twój własny progres.',
  description:
    'Wybierz plan Full-Body 30, 60 lub 90 minut. Trenuj krok po kroku, zapisuj serie i obserwuj swoje postępy w Tren!uj.',
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://treniuj.pl'),
  openGraph: {
    title: 'Tren!uj – Twój trening. Twój własny progres.',
    description: 'Plany treningowe, prowadzenie treningu i historia postępów — w jednym miejscu.',
    type: 'website',
    locale: 'pl_PL',
    siteName: 'Tren!uj',
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="pl">
      <head>
        <meta name="theme-color" content="#ffffff" />
        <meta name="color-scheme" content="light" />
      </head>
      <body className={montserrat.className}>{children}<CookieNotice /></body>
    </html>
  );
}
