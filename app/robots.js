export const dynamic = 'force-static';

const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://po-czenie-z-chatem.pages.dev';

export default function robots() {
  return {
    rules: [{ userAgent: '*', allow: '/' }],
    sitemap: baseUrl.replace(/\/$/, '') + '/sitemap.xml',
  };
}
