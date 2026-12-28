import './globals.css';
import CookieNotice from './CookieNotice';
import AuthRecoveryRedirect from './AuthRecoveryRedirect';
import AccordionScrollManager from './AccordionScrollManager';

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://treniuj.pl').replace(/\/+$/, '');

export const metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'Tren!uj – treningi w domu i kalistenika dla początkujących',
    template: '%s | Tren!uj',
  },
  description:
    'Trenuj w domu z planami Full Body, biblioteką ćwiczeń i progresjami kalistenicznymi. Zapisuj treningi i śledź swoje postępy. Dla osób 18+.',
  applicationName: 'Tren!uj',
  openGraph: {
    title: 'Tren!uj – Twój trening w jednym miejscu',
    description: 'Plany Full Body, instrukcje ćwiczeń i progresje kalisteniczne dla początkujących.',
    url: siteUrl,
    siteName: 'Tren!uj',
    type: 'website',
    locale: 'pl_PL',
  },
  twitter: {
    card: 'summary',
    title: 'Tren!uj – treningi w domu i kalistenika',
    description: 'Plany Full Body, instrukcje ćwiczeń i śledzenie postępów. Dla osób 18+.',
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="pl">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700;800;900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}<AccordionScrollManager /><AuthRecoveryRedirect /><CookieNotice /></body>
    </html>
  );
}
