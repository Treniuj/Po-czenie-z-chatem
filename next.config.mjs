/** Statyczny eksport: strona działa na Cloudflare Pages bez serwera. */
const nextConfig = {
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
};
export default nextConfig;
