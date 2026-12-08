import './globals.css';
import CookieNotice from './CookieNotice';
import AuthRecoveryRedirect from './AuthRecoveryRedirect';

export const metadata = {
  title: 'Tren!uj – internetowa platforma treningowa',
  description:
    'Tren!uj to platforma treningowa dla osób pełnoletnich. Plan krok po kroku, instrukcje ćwiczeń i śledzenie postępów.',
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://po-czenie-z-chatem.pages.dev'),
  openGraph: {
    title: 'Tren!uj – Twój trening w jednym miejscu',
    description: 'Gotowe plany, instrukcje do ćwiczeń i wygodne śledzenie postępów.',
    type: 'website',
    locale: 'pl_PL',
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
      <body>{children}<AuthRecoveryRedirect /><CookieNotice /></body>
    </html>
  );
}
