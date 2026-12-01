# Tren!uj — konfiguracja płatności i uruchomienie

## Co jest już wdrożone

- Supabase Edge Function `ecomfly-access` sprawdza dostęp zalogowanego użytkownika w API Ecomfly po stronie serwera.
- Funkcja używa tokenu API Ecomfly i identyfikatora produktu jako sekretów — nie są umieszczane w kodzie przeglądarki.
- Po potwierdzeniu zakupu zapisuje okres dostępu 365 dni w `access_periods`; po utracie dostępu usuwa okresy synchronizowane z Ecomfly.
- Panel użytkownika wywołuje sprawdzenie dostępu przy wejściu.
- Przycisk zakupu w panelu pojawi się po ustawieniu publicznego adresu checkout.

## Wymagane ustawienia w Supabase

W Supabase Dashboard → Edge Functions → Secrets dodaj:

- `ECOMFLY_API_TOKEN` — token API z Ecomfly (uprawnienie do odczytu zamówień i sprzedaży).
- `ECOMFLY_PRODUCT_SLUG` — slug produktu jednorazowego za 89 zł / 365 dni.

Funkcja korzysta z istniejących sekretów środowiskowych Supabase:
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`

Nie dodawaj tokenu Ecomfly ani klucza service role do zmiennych `NEXT_PUBLIC_*`, GitHuba ani kodu strony.

## Wymagane ustawienia w Cloudflare Pages

Dodaj dla Production i Preview zmienną:

- `NEXT_PUBLIC_ECOMFLY_CHECKOUT_URL` — pełny link płatności produktu, np. `https://www.ecomfly.shop/c/TWOJ-SLUG`.

Po dodaniu zmiennej uruchom nowy deployment. Nie wstawiaj przykładowego linku — użyj dokładnego linku skopiowanego z produktu w Ecomfly.

## Konfiguracja produktu Ecomfly

1. Utwórz produkt cyfrowy/jednorazowy.
2. Ustaw cenę 89 zł.
3. Opis produktu: dostęp do platformy Tren!uj na 365 dni.
4. Wyłącz automatyczne odnawianie/subskrypcję.
5. Skopiuj link płatności i slug produktu.
6. Włącz płatności Stripe w Ecomfly i sprawdź dostępność BLIK/karty.

## Testy przed uruchomieniem

- Użytkownik bez zakupu: funkcja powinna zwrócić `access: false`, a trening pozostaje zablokowany przez RLS.
- Użytkownik z opłaconym produktem: funkcja powinna zwrócić `access: true`, a okres w bazie ma kończyć się 365 dni po dacie zakupu.
- Zwrot / odebranie dostępu: kolejne sprawdzenie powinno usunąć okres Ecomfly.
- Sprawdź konto administratora, które ma dostęp bez zakupu.
- Wykonaj prawdziwy zakup kontrolny dopiero po upewnieniu się, że cena, produkt i konto Stripe są poprawne. Dokumentacja Ecomfly informuje, że nie ma trybu testowego dla płatności produktu.

## Warunki startu

- Wstawiony rzeczywisty link checkout i slug produktu.
- Sekrety Ecomfly ustawione w Supabase.
- Przetestowany zakup i nadanie 365 dni.
- Gotowy regulamin i polityka prywatności (obecne pliki w repo są placeholderami).
- Podpięta domena, poprawne HTTPS i test mobilny/desktop.
- Sprawdzone wiadomości e-mail, reset hasła i usuwanie konta.
