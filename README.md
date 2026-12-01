# Tren!uj

Statyczna strona Next.js (eksport) + Supabase.

## Uruchomienie lokalne
1. `npm install`
2. Skopiuj `.env.example` do `.env.local`
3. `npm run dev` i otwórz http://localhost:3000

## Cloudflare Pages
- Build command: `npm run build`
- Output directory: `out`
- Zmienne środowiskowe ustaw w Cloudflare Pages → Settings → Variables and Secrets:
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_KEY`
- Dodaj je dla Production i Preview. Zmiany zaczną działać przy kolejnym wdrożeniu.
- Zmienna `NODE_VERSION` = `22`
