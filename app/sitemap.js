export const dynamic = 'force-static';

const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://po-czenie-z-chatem.pages.dev';

export default function sitemap() {
  const base = baseUrl.replace(/\/$/, '');
  return [
    { url: base + '/', changeFrequency: 'weekly', priority: 1 },
    { url: base + '/rejestracja/', changeFrequency: 'monthly', priority: 0.6 },
    { url: base + '/logowanie/', changeFrequency: 'monthly', priority: 0.4 },
  ];
}
