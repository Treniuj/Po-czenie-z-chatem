export const dynamic = 'force-static';

const baseUrl = 'https://treniuj.pl';

export default function sitemap() {
  return [
    { url: baseUrl + '/', changeFrequency: 'weekly', priority: 1 },
    { url: baseUrl + '/regulamin/', changeFrequency: 'yearly', priority: 0.3 },
    { url: baseUrl + '/polityka-prywatnosci/', changeFrequency: 'yearly', priority: 0.3 },
    { url: baseUrl + '/polityka-cookies/', changeFrequency: 'yearly', priority: 0.2 },
  ];
}
