export const dynamic = 'force-static';

const baseUrl = 'https://treniuj.pl';

export default function robots() {
  return {
    rules: [{
      userAgent: '*',
      allow: '/',
      disallow: [
        '/admin/',
        '/panel/',
        '/trening/',
        '/kalendarz/',
        '/postepy/',
        '/ustawienia/',
        '/technika/',
        '/start/',
        '/logowanie/',
        '/rejestracja/',
        '/zapomniane-haslo/',
        '/nowe-haslo/',
      ],
    }],
    sitemap: baseUrl + '/sitemap.xml',
  };
}
