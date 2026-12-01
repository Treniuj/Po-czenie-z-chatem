import './globals.css';

export const metadata = {
  title: 'Tren!uj – internetowa platforma treningowa',
  description:
    'Tren!uj to platforma treningowa dla osób pełnoletnich. Plan krok po kroku, instrukcje ćwiczeń i śledzenie postępów.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="pl">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:ital,wght@0,700;0,800;1,800&family=Barlow:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
