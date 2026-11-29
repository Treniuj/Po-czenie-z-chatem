# Tren!uj

Statyczna strona Next.js (eksport) + Supabase.

## Uruchomienie lokalnie
1. `npm install`
2. Skopiuj `.env.example` do `.env.local`
3. `npm run dev` i otwórz http://localhost:3000

## Cloudflare Pages
- Build command: `npm run build`
- Output directory: `out`
- Zmienne środowiskowe: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_KEY` (wartości z `.env.example`)
- Zmienna `NODE_VERSION` = `22`
