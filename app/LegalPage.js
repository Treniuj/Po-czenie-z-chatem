const seller = 'Jonasz Mierzejewski, osoba fizyczna prowadząca działalność nierejestrowaną';
const address = 'ul. Opaczewska 34, 02-372 Warszawa, Polska';
const email = 'Treniujmarka@gmail.com';
const phone = '455 408 855';

export const legalDocuments = {
  regulamin: {
    title: 'Regulamin Tren!uj',
    intro: 'Regulamin określa zasady korzystania z platformy internetowej Tren!uj oraz zakupu rocznego dostępu.',
    sections: [
      ['1. Sprzedawca i kontakt', `Sprzedawcą i usługodawcą jest ${seller}. Adres: ${address}. E-mail: ${email}. Telefon: ${phone}. Sprzedawca prowadzi sprzedaż w ramach działalności nierejestrowanej, o ile spełnia aktualne warunki określone w przepisach. W razie zmiany statusu lub danych sprzedawcy dokument zostanie zaktualizowany.`],
      ['2. Definicje i zakres usługi', 'Tren!uj jest usługą cyfrową dostępną przez przeglądarkę internetową na telefonie i komputerze. Obejmuje w szczególności plany treningowe dla początkujących, instrukcje i bibliotekę ćwiczeń, progresje, zapisywanie treningów, historię, kalendarz i cele. Aktualny zakres funkcji wynika z opisu oferty i funkcji dostępnych na platformie. Platforma nie jest aplikacją do pobrania.'],
      ['3. Konto i wymagania', 'Z platformy mogą korzystać wyłącznie osoby, które ukończyły 18 lat. Założenie konta wymaga podania prawidłowego adresu e-mail, pseudonimu i hasła oraz potwierdzenia pełnoletności. Użytkownik odpowiada za poufność danych logowania. Nie wolno udostępniać konta innym osobom ani obchodzić zabezpieczeń.'],
      ['4. Cena, zakup i czas dostępu', 'Cena dostępu prezentowana w aktualnej ofercie wynosi 89 zł za 365 dni. Jest to jednorazowa płatność. Dostęp nie odnawia się automatycznie i nie powoduje cyklicznych obciążeń. Przed złożeniem zamówienia użytkownik widzi łączną cenę i warunki zakupu. Okres dostępu rozpoczyna się po potwierdzeniu płatności i aktywacji dostępu. Po upływie 365 dni funkcje wymagające aktywnego dostępu mogą zostać zablokowane; konto i historia mogą pozostać zachowane.'],
      ['5. Płatności i dostarczenie usługi', 'Płatność jest obsługiwana przez Ecomfly oraz operatora płatności wskazanego w formularzu zakupu. Dostęp jest aktywowany po otrzymaniu i pozytywnej weryfikacji informacji o płatności przez system Tren!uj. Dostarczenie usługi następuje elektronicznie przez aktywację dostępu na koncie użytkownika. W razie braku aktywacji po prawidłowej płatności skontaktuj się ze sprzedawcą.'],
      ['6. Prawo odstąpienia od umowy', 'Konsument, który zawarł umowę na odległość, co do zasady ma 14 dni na odstąpienie od niej bez podawania przyczyny. Oświadczenie można wysłać na adres e-mail sprzedawcy lub pocztą na adres wskazany w regulaminie. Do zachowania terminu wystarczy wysłanie oświadczenia przed jego upływem. Samo rozpoczęcie korzystania z platformy nie oznacza automatycznie utraty prawa odstąpienia. Jeżeli konsument wyraźnie zażąda rozpoczęcia świadczenia usługi przed upływem terminu odstąpienia, a następnie odstąpi od umowy, może być zobowiązany do zapłaty za świadczenia spełnione do chwili odstąpienia, na zasadach określonych w ustawie. Prawo odstąpienia może zostać wyłączone wyłącznie w przypadkach i po spełnieniu wszystkich przesłanek przewidzianych w ustawie. Sprzedawca nie uznaje samej akceptacji regulaminu za odrębne żądanie rozpoczęcia świadczenia ani za zrzeczenie się prawa odstąpienia. Wzór oświadczenia: „Ja/My (*) niniejszym informuję/informujemy (*) o odstąpieniu od umowy o świadczenie usługi cyfrowej Tren!uj, zawartej dnia __________. Imię i nazwisko: __________. Adres e-mail użyty przy zakupie: __________. Data: __________. Podpis (tylko jeżeli formularz jest przesyłany w wersji papierowej): __________. (*) Niepotrzebne skreślić.”'],
      ['7. Reklamacje i zgodność usługi z umową', `Reklamacje dotyczące zakupu lub działania platformy można składać e-mailem na ${email} lub pocztą na adres ${address}. W zgłoszeniu opisz problem, datę jego wystąpienia i adres e-mail konta. Sprzedawca udzieli odpowiedzi w terminie 14 dni od otrzymania reklamacji. Sprzedawca odpowiada za zgodność usługi cyfrowej z umową na zasadach określonych w obowiązujących przepisach. Regulamin nie wyłącza ani nie ogranicza praw konsumenta.`],
      ['8. Zasady korzystania', 'Użytkownik zobowiązuje się korzystać z platformy zgodnie z prawem, nie naruszać praw osób trzecich, nie podejmować prób nieuprawnionego dostępu oraz nie zakłócać działania serwisu. Prywatne notatki i wyniki treningów są przeznaczone do użytku danego użytkownika. Użytkownik nie powinien zamieszczać w notatkach danych szczególnych kategorii ani danych innych osób.'],
      ['9. Bezpieczeństwo treningu', 'Materiały Tren!uj mają charakter ogólnoinformacyjny i edukacyjny. Nie stanowią porady lekarskiej, diagnozy, rehabilitacji ani indywidualnego planu medycznego. Użytkownik sam ocenia swoje możliwości i odpowiada za bezpieczne wykonywanie ćwiczeń. W razie choroby, urazu, bólu lub wątpliwości należy skonsultować aktywność z lekarzem lub fizjoterapeutą. Ćwiczenie należy przerwać w przypadku bólu lub złego samopoczucia.'],
      ['10. Dostępność, zmiany i zakończenie korzystania', 'Sprzedawca może wykonywać prace techniczne i aktualizacje, starając się ograniczać przerwy. O istotnych zmianach usługi lub regulaminu użytkownicy zostaną poinformowani w odpowiedni sposób. Użytkownik może żądać usunięcia konta, z uwzględnieniem obowiązków prawnych dotyczących przechowywania dokumentacji transakcyjnej i rozliczeniowej.'],
      ['11. Pozasądowe sposoby rozwiązywania sporów', 'Konsument może skorzystać z pomocy miejskiego lub powiatowego rzecznika konsumentów, Inspekcji Handlowej lub innych dostępnych ustawowo sposobów pozasądowego rozwiązywania sporów. Informacje o prawach konsumenta publikuje Urząd Ochrony Konkurencji i Konsumentów.'],
      ['12. Postanowienia końcowe', 'W sprawach nieuregulowanych zastosowanie mają przepisy prawa polskiego, z poszanowaniem bezwzględnie obowiązujących praw konsumenta. Jeżeli którekolwiek postanowienie okaże się nieważne, pozostałe postanowienia pozostają w mocy. Data obowiązywania wersji: 4 grudnia 2026 r.']
    ]
  },
  'polityka-prywatnosci': {
    title: 'Polityka prywatności',
    intro: 'Informacje o przetwarzaniu danych osobowych użytkowników platformy Tren!uj.',
    sections: [
      ['1. Administrator danych i kontakt', `Administratorem danych osobowych jest ${seller}. Adres: ${address}. E-mail: ${email}. Telefon: ${phone}. W sprawach dotyczących danych osobowych możesz skontaktować się z administratorem pod tymi danymi.`],
      ['2. Jakie dane przetwarzamy', 'W zależności od korzystania z platformy przetwarzamy: adres e-mail, pseudonim, dane konta i uwierzytelnienia, informację o potwierdzeniu pełnoletności, status i historię dostępu, dane dotyczące płatności przekazane przez operatora, wyniki i historię treningów, wybrane plany i ćwiczenia, cele, prywatne notatki, ustawienia konta oraz dane techniczne i logi bezpieczeństwa. Nie prosimy o podawanie danych o zdrowiu. Nie wpisuj w notatkach diagnoz ani innych danych wrażliwych.'],
      ['3. Cele i podstawy prawne', 'Dane konta i dane potrzebne do świadczenia platformy przetwarzamy w celu zawarcia i wykonania umowy (art. 6 ust. 1 lit. b RODO). Dane transakcyjne i dokumenty księgowe – w celu wypełnienia obowiązków prawnych (art. 6 ust. 1 lit. c RODO). Dane i logi niezbędne do bezpieczeństwa, zapobiegania nadużyciom i dochodzenia roszczeń – w prawnie uzasadnionym interesie administratora (art. 6 ust. 1 lit. f RODO). Jeżeli w przyszłości zostaną uruchomione opcjonalne działania marketingowe lub analityczne wymagające zgody, zgoda będzie dobrowolna i odrębna.'],
      ['4. Odbiorcy danych', 'Dane mogą być przekazywane dostawcom technologicznym niezbędnym do działania platformy: Supabase (uwierzytelnianie i baza danych), Cloudflare (hosting, sieć dostarczania treści i bezpieczeństwo), Ecomfly oraz operatorowi płatności wskazanemu w formularzu zakupu. Dostawcy otrzymują wyłącznie dane potrzebne do realizacji ich usług. Administrator powinien utrzymywać aktualne umowy i informacje o rolach poszczególnych dostawców.'],
      ['5. Przekazywanie danych poza EOG', 'Dostawcy technologiczni mogą korzystać z infrastruktury lub podwykonawców poza Europejskim Obszarem Gospodarczym. Jeżeli dane są przekazywane poza EOG, administrator zapewnia podstawę i zabezpieczenia wymagane w rozdziale V RODO, np. decyzję stwierdzającą odpowiedni stopień ochrony albo standardowe klauzule umowne. Zakres transferów należy ustalać na podstawie aktualnych umów i dokumentacji dostawców.'],
      ['6. Okres przechowywania', 'Dane konta i treningów przechowujemy przez okres korzystania z konta. Po usunięciu konta część danych może być przechowywana przez okres niezbędny do rozliczeń, wypełnienia obowiązków prawnych, obsługi reklamacji lub dochodzenia i obrony roszczeń. Dokumenty księgowe przechowujemy przez okres wymagany przepisami. Logi bezpieczeństwa przechowujemy przez okres niezbędny do ochrony platformy i wyjaśniania incydentów.'],
      ['7. Prawa użytkownika', 'Masz prawo żądać dostępu do danych, ich sprostowania, usunięcia lub ograniczenia przetwarzania, a także prawo do przenoszenia danych – w przypadkach przewidzianych w RODO. Możesz wnieść sprzeciw wobec przetwarzania opartego na prawnie uzasadnionym interesie. Jeżeli podstawą jest zgoda, możesz ją wycofać w dowolnym momencie. Wnioski kieruj na adres ' + email + '.'],
      ['8. Skarga do organu nadzorczego', 'Jeżeli uważasz, że dane są przetwarzane niezgodnie z prawem, możesz złożyć skargę do Prezesa Urzędu Ochrony Danych Osobowych.'],
      ['9. Dobrowolność podania danych', 'Podanie danych wymaganych do utworzenia konta, świadczenia usługi lub obsługi płatności jest niezbędne do skorzystania z odpowiednich funkcji. Brak tych danych może uniemożliwić założenie konta, zakup lub korzystanie z platformy.'],
      ['10. Zautomatyzowane decyzje i profilowanie', 'Platforma automatycznie sprawdza status opłaconego dostępu i zapisuje wyniki treningów w celu działania funkcji usługi. Administrator nie wykorzystuje tych danych do podejmowania decyzji wywołujących skutki prawne wobec użytkownika ani do profilowania reklamowego.'],
      ['11. Bezpieczeństwo', 'Administrator stosuje środki techniczne i organizacyjne odpowiednie do ryzyka, w tym kontrolę dostępu, uwierzytelnianie i szyfrowane połączenia. Użytkownik powinien chronić hasło i wylogowywać się na urządzeniach współdzielonych.'],
      ['12. Zmiany polityki', 'Polityka może być aktualizowana w razie zmian prawnych, technologicznych lub funkcjonalnych. Aktualna wersja jest publikowana na tej stronie. Data obowiązywania wersji: 4 grudnia 2026 r.']
    ]
  },
  'polityka-cookies': {
    title: 'Polityka plików cookies',
    intro: 'Informacje o plikach cookies i podobnych technologiach używanych przez Tren!uj.',
    sections: [
      ['1. Czym są cookies i podobne technologie', 'Cookies to niewielkie informacje zapisywane przez przeglądarkę na urządzeniu użytkownika. Podobną funkcję mogą pełnić localStorage i sessionStorage.'],
      ['2. Technologie wykorzystywane przez Tren!uj', 'Platforma korzysta z localStorage przeglądarki do utrzymywania sesji logowania Supabase. Używa też klucza localStorage „trenuj-cookie-notice-dismissed” do zapamiętania zamknięcia komunikatu informacyjnego o cookies. Biblioteka Supabase może zapisywać dane sesji uwierzytelnienia w pamięci przeglądarki. Są to zapisy wykorzystywane do działania konta i zapamiętania ustawienia komunikatu. Nie są używane do śledzenia aktywności w celach reklamowych.'],
      ['3. Analityka i reklama', 'W aktualnie sprawdzonym kodzie strony nie znaleziono integracji Google Analytics ani Meta Pixel. Nie deklarujemy używania opcjonalnych narzędzi analitycznych lub reklamowych. Jeżeli takie narzędzia zostaną dodane, polityka i mechanizm uzyskiwania zgód zostaną zaktualizowane przed ich uruchomieniem.'],
      ['4. Podstawa prawna i zgoda', 'Informacje o zapisie lub odczycie danych w urządzeniu końcowym przekazujemy zgodnie z art. 399 Prawa komunikacji elektronicznej. Technologie niezbędne do działania funkcji wyraźnie żądanych przez użytkownika mogą korzystać z ustawowego wyjątku od obowiązku uzyskania zgody. Komunikat „Rozumiem” służy potwierdzeniu zapoznania się z informacją i nie jest zgodą na narzędzia analityczne ani reklamowe.'],
      ['5. Jak zarządzać danymi przeglądarki', 'Możesz usunąć cookies i dane witryny w ustawieniach przeglądarki. Usunięcie danych sesji może spowodować wylogowanie i konieczność ponownego zalogowania. Po usunięciu zapamiętanego ustawienia komunikat informacyjny może pojawić się ponownie.'],
      ['6. Usługi zewnętrzne i czcionki', 'Strona ładuje czcionkę Montserrat z Google Fonts, co powoduje połączenie przeglądarki z serwerami Google i może wiązać się z przekazaniem danych technicznych, takich jak adres IP. Platforma korzysta również z usług Supabase i Cloudflare. Formularz zakupu jest obsługiwany przez Ecomfly i wskazanego w nim operatora płatności. Zakres danych i ewentualnych zapisów tych dostawców zależy od ich aktualnych konfiguracji i polityk.'],
      ['7. Kontakt', 'W sprawach dotyczących cookies skontaktuj się z administratorem: ' + email + '.']
    ]
  }
};

export default function LegalPage({ slug }) {
  const doc = legalDocuments[slug];
  if (!doc) return null;
  return (
    <main className="legal-page">
      <div className="legal-wrap">
        <a className="logo" href="/">Tren<b>!</b>uj</a>
        <h1>{doc.title}</h1>
        <p className="legal-intro">{doc.intro}</p>
        {doc.sections.map(([heading, body]) => <section key={heading}><h2>{heading}</h2><p>{body}</p></section>)}
        <p className="legal-intro">Data obowiązywania: 4 grudnia 2026 r.</p>
        <a className="btn small" href="/">Wróć na stronę główną</a>
      </div>
    </main>
  );
}
