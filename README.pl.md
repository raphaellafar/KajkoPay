# KajkoPay — koncepcja projektu i specyfikacja architektoniczna MVP

Aktualne [demo kasy](docs/DEMO.md) rozszerza poniższy projekt MVP o tEUR, terminal POS i opcjonalne napiwki przez WebAuthn na koncie kontraktowym.

**Wersja:** 0.4<br>
**Data:** 16 grudnia 2026 r.  
**Projekt:** KajkoPay<br>
**Hackathon:** Stellar Hacks: Full Orbit (2026)  
**Status:** P0 wdrożone na [GitHub Pages](https://raphaellafar.github.io/KajkoPay/). Płatność QR sprawdzona na Stellar Testnet. Portfel nie przeszedł niezależnego audytu.

[Repozytorium](https://github.com/raphaellafar/KajkoPay) · [Instrukcja i dowody transakcji](docs/DEMO.md)

**Poprzednie wersje:** v0.3 (implementacja P0 przed wdrożeniem), v0.2 (specyfikacja przed implementacją); v0.1: ZetPay-koncepcja-i-decyzje-architektoniczne-v0.1.md

## 1. Wizja

KajkoPay to otwartoźródłowy, samodzielny portfel płatniczy działający na Stellar, przeznaczony przede wszystkim dla użytkowników niebędących traderami. Pierwszym rynkiem jest Polska. Docelowo portfel powinien pozwalać przechowywać, przesyłać i wymieniać cyfrowe złotówki, dolary i euro oraz realizować płatności transgraniczne w różnych walutach.

Inspiracją funkcjonalną jest Vesseo, natomiast KajkoPay ma własną markę, własny interfejs i własny otwarty kod. StellarTerm jest wzorcem funkcjonalnym dla klienta bez backendu, ale KajkoPay nie jest jego forkiem.

**KajkoPay ma nie tylko obsługiwać rynek cyfrowych walut, lecz również ułatwiać jego stworzenie:** użytkownicy mogą dostarczać płynność do natywnych pul Stellar, a inne kompatybilne aplikacje mogą korzystać z tego samego publicznego rynku.

### 1.1. Najważniejsze wartości

- Self-custody: klucze i podpisy pozostają u użytkownika.
- Prostota: przelew, odbiór i wymiana walut bez konieczności znajomości DEX.
- Niezależność: brak własnego serwera aplikacyjnego i kont użytkowników w centralnej bazie.
- Natywne mechanizmy Stellar: aktywa, trustlines, AMM, SDEX, Path Payments.
- Otwarty rynek: płynność nie jest zamknięta w aplikacji ani przypisana do jednego operatora.
- Możliwość samodzielnego uruchomienia klienta z publicznego kodu.

### 1.2. Proponowany opis konkursowy (EN)

> KajkoPay is an open-source, self-custodial payment wallet for local currencies on Stellar, starting with test Polish zloty and US dollar assets. It combines everyday payments, atomic cross-currency transfers and direct participation in Stellar's native liquidity pools. KajkoPay operates without a proprietary application backend, allowing users to hold their keys and build a shared, open currency market.

Opis dotyczy celu projektu; przed zgłoszeniem należy dostosować go do faktycznie ukończonych funkcji. Aktywa hackathonowe są wyłącznie testowe.

## 2. Zatwierdzone decyzje

| ID | Obszar | Decyzja |
|---|---|---|
| ADR-01 | Platforma | Responsywna aplikacja webowa PWA, desktop i mobile. |
| ADR-02 | Baza kodu | Własna implementacja (Vite + JavaScript + `@stellar/stellar-sdk`) wzorowana funkcjonalnie na StellarTerm, **bez forka i bez kodu StellarTerm** (zob. §4 i `NOTICE`). |
| ADR-03 | Klucze | Samodzielny wbudowany portfel non-custodial. Lokalne podpisywanie i szyfrowane przechowywanie sekretów. |
| ADR-04 | Recovery | Fraza BIP-39, 24 słowa; standard derivacji Stellar SEP-0005. |
| ADR-05 | Sieć | Wyłącznie Stellar Testnet w MVP; brak przełącznika mainnet. |
| ADR-06 | Aktywa | XLM testnetu i własne aktywa testowe tPLN, tUSD. EUR w późniejszym etapie. |
| ADR-07 | Emitent | W fazie testów właściciel projektu; docelowo odpowiedni powołany podmiot. |
| ADR-08 | Rynek | Natywny AMM Stellar, podstawowa para tPLN/tUSD; tworzenie/zasilanie i wypłacanie płynności przez KajkoPay. |
| ADR-09 | Rozliczenia | Natywne płatności oraz Path Payments, bez własnych kontraktów i bez obowiązkowego brokera. |
| ADR-10 | Backend | Brak własnego serwera aplikacyjnego, centralnej bazy i obowiązkowych usług KajkoPay. |
| ADR-11 | Onboarding | Aktywacja konta i pokrywanie rezerw za pomocą testowych XLM. |
| ADR-12 | Opłaty | Użytkownik pokrywa opłaty w XLM. Sponsorowanie opłat i rezerw odłożone na etap po hackathonie. |
| ADR-13 | Zasilanie | Testowe XLM z Friendbot; w trybie demo wymiana XLM → tUSD → tPLN, opcjonalnie zasilenie przez operatora lub innych użytkowników. |
| ADR-14 | UX | Minimalistyczny, własny UI; przelewy, wymiana, płynność i historia. |
| ADR-15 | Języki | Polski i angielski. |
| ADR-16 | Dostęp i prywatność | Bez rejestracji, bez centralnego konta aplikacji, bez zbędnej telemetrii. |
| ADR-17 | Hosting | GitHub Pages jako pierwsze wdrożenie; samodzielna kompilacja i dowolny zgodny hosting statyczny. |
| ADR-18 | Licencja | Apache-2.0 z zachowaniem informacji licencyjnych zależności (oraz StellarTerm, gdyby jego kod został kiedykolwiek włączony). |
| ADR-19 | Realne waluty | Rzeczywiste PLN, USD, EUR i integracje fiat poza MVP; osobna weryfikacja emitentów i modelu biznesowego. |

Szczegóły implementacyjne ujęte dalej jako **robocze** można doprecyzować podczas tworzenia aplikacji, bez zmieniania powyższych decyzji. Dokument zastępuje v0.1 w zakresie zatwierdzonych ustaleń.

## 3. Zakres MVP

### P0 — wymagane funkcje hackathonowe

1. **Portfel**
    - Utwórz nowy portfel testowy z frazą 24 słów; potwierdź backup.
    - Odzyskaj konto z frazy; ustaw hasło lokalnej blokady.
    - Zablokuj, odblokuj i usuń lokalnie portfel po ostrzeżeniu o backupie.
    - Aktywuj konto na Testnet za pomocą testowego XLM.
2. **Salda**
    - tPLN, tUSD i XLM; widoczne dostępne XLM oraz rezerwa.
    - Utwórz brakujące trustlines do zatwierdzonych emitentów.
    - Wyraźne oznaczenie TESTNET / aktywów bez wartości.
3. **Przelewy i odbiór**
    - Przelew w tej samej walucie, w tym XLM do aktywnego konta.
    - Żądanie płatności SEP-7 Testnet z kwotą i aktywem, import zdjęcia QR lub URI, wykrycie wpłaty po memo.
    - Adres do skopiowania i kod QR; sprawdzenie danych odbiorcy.
    - Podgląd opłat, potwierdzenie podpisu i status sieciowy.
4. **Wymiana i płatność w innej walucie**
    - tPLN ↔ tUSD na własnym koncie i do innego konta.
    - Rzeczywiste ścieżki Stellar, ich warunki, kurs i limity ceny.
    - Przelew z przewalutowaniem korzysta ze Strict Receive. Wymiana na własnym koncie obsługuje też Strict Send.
5. **Płynność**
    - Odczyt stanu natywnej puli tPLN/tUSD, jej rezerw i własnego udziału.
    - Założenie rynku przez inicjalizację puli pustej lub pierwszą wpłatę.
    - Dodawanie i wycofywanie płynności poprzez rzeczywiste operacje Stellar.
    - Brak uprzywilejowanego dostępu dla KajkoPay: każdy posiadacz aktywów spełniający warunki protokołu może być LP.
6. **Historia**
    - Przelewy, path payments i operacje dostarczania/wycofywania płynności odczytywane z sieci.
    - Hash transakcji i link do eksploratora Testnet; rozróżnienie opłat i właściwych rozliczeń.
7. **Dostarczenie**
    - Instalowalna PWA PL/EN na GitHub Pages.
    - Publiczne repozytorium i odtwarzalne środowisko testowe z CLI.
    - README, instrukcja testowania, dowody transakcji on-chain.

### P1 — po kompletnym P0, jeśli wystarczy czasu

- Rozszerzenie obsługi SEP-7 poza żądania płatności KajkoPay.
- Opcjonalne lokalne kontakty i import świeżego testowego klucza Stellar.
- Orientacyjna wycena sald w tPLN z wyraźnym źródłem i ostrzeżeniem o kursie demonstracyjnym.
- Dodatkowe pary, np. XLM/tUSD, tylko jeśli pomagają demonstracji.
- Eksport historii, zaawansowane wykresy, integracja dodatkowych źródeł odczytu.

### Poza hackathonem — nie są zależnościami MVP

- **Fee Bump i sponsorowane rezerwy** (w tym automatyczna usługa sponsora).
- Prawdziwe aktywa PLN, EUR, USD; realne wpłaty i wypłaty bankowe, BLIK, karty.
- Mainnet, komercyjna emisja, KYC, integracje z anchorami, audyt produkcyjny.
- Własne smart kontrakty, mosty między łańcuchami, lending, staking czy własny token KajkoPay.
- Zaawansowane narzędzia traderskie i zarządzanie zleceniami SDEX w UI.
- Natywne aplikacje Android/iOS; pełna migracja stosu technologicznego.

## 4. StellarTerm jako wzorzec funkcjonalny (bez forka)

KajkoPay **nie jest forkiem** StellarTerm i nie zawiera jego kodu. StellarTerm (https://github.com/stellarterm/stellarterm, Apache-2.0, projekt Ultra Stellar) służy jako wzorzec funkcjonalny: pokazuje, jak klient webowy bez własnego backendu czyta konto z Horizon, buduje operacje, zarządza trustlines, podpisuje lokalnie i korzysta z path payments oraz AMM. Nie jest to oficjalny portfel Stellar Development Foundation.

### Zasady

- Implementacja jest własna: Vite, JavaScript, oficjalny `@stellar/stellar-sdk`, granice modułów z §5.2.
- Wzorowanie się oznacza przejmowanie **pomysłów i sprawdzonych podejść** (np. przepływ konta, trustlines, wyszukiwanie ścieżek), a nie kopiowanie kodu, interfejsu ani marki. Cudzych reguł prowizji nie przejmujemy.
- Zależności od StellarBrokerClient, płatnych pośredników, niestandardowych adresów opłat i obcych backendów nie występują; wymiana opiera się na natywnym path search Horizon i operacjach Stellar.
- Jeżeli w przyszłości do repozytorium trafi jakikolwiek fragment kodu StellarTerm, trzeba w tym samym commicie zachować jego nagłówki licencyjne, dopisać atrybucję i informację o zmianach do `NOTICE` oraz zaktualizować ten rozdział.
- Brak forka oznacza brak odziedziczonej historii Git, testów i zależności upstream; całość kodu i testów (jednostkowych oraz scenariusza na Testnecie) pochodzi z tego repozytorium i wymaga własnego przeglądu bezpieczeństwa.
- Nie zakłada się, że wzorzec jest bezpieczny tylko dlatego, że jest publiczny.

### Rozwój po hackathonie

- TypeScript (strict) dla nowych modułów i rozważenie frameworka UI, gdy uzasadni to złożoność interfejsu.
- Rozbudowa testów (E2E w przeglądarce w CI) i regularny przegląd zależności.
- Utrzymywanie zgodności warstwy Stellar i ciągłości formatu zapisanych portfeli (wersjonowany vault).
- Dostęp do środków nie może zależeć od przebudowy interfejsu; unikać masowych migracji w jednym commicie.

## 5. Architektura techniczna bez własnego backendu

```mermaid
flowchart TD
    U[Użytkownik] --> W[KajkoPay - PWA]
    W --> V[Lokalny szyfrowany vault]
    V --> K[Lokalny signer]
    W --> N[Stellar SDK i adapter sieci]
    K -->|Podpisany XDR| N
    N --> H[Konfigurowalny Horizon Testnet]
    H --> S[Stellar Testnet]
    S --> A[Aktywa i trustlines]
    S --> P[Path Payments i SDEX]
    S --> D[Natywny AMM]
    W -->|Publiczny adres| F[Friendbot Testnet]
    O[Operator - lokalne CLI] --> H
```

GitHub Pages dostarcza jedynie statyczne pliki aplikacji. Bezpośrednie połączenie klienta z publicznym Horizon obsługuje odczyty i publikację klasycznych transakcji. Adapter pozwala zastąpić instancję Horizon; obsługa innych API, np. Stellar RPC, jest możliwa później, ale nie zakłada się pełnej zamienności funkcji indeksowania i path search.

Brak własnego backendu nie oznacza braku zależności: aplikacja potrzebuje dostępu do sieci i działającego API. Publiczna infrastruktura może ograniczyć żądania, zmienić API lub ulec awarii. Użytkownik musi mieć możliwość uruchomienia własnego klienta i wyboru kompatybilnego API Testnet. Dane sieciowe są publiczne, a dostawca API może widzieć adresy IP i zapytania. Nie jest to anonimowy portfel.

### 5.1. Stos

| Warstwa | Decyzja implementacyjna |
|---|---|
| UI | Własny UI w czystym JavaScript (bez frameworka), responsywny, PWA. |
| Build | Vite, `package-lock.json`, względna ścieżka bazowa (GitHub Pages i dowolny hosting statyczny). Testy: Vitest. |
| SDK | Oficjalny `@stellar/stellar-sdk`, wersja przypięta w `package-lock.json`. |
| Network | Horizon Testnet, konfiguracja endpointu, stała passphrase Testnet. |
| Klucze | BIP-39 + SEP-0005, uznane biblioteki kryptograficzne, lokalny vault. |
| Storage | IndexedDB dla zaszyfrowanego kontenera i danych lokalnych; niesekretne ustawienia osobno. |
| Kwoty | Napisy dziesiętne, BigInt lub biblioteka dokładnej arytmetyki; 7 miejsc po przecinku w klasycznych aktywach. |
| Testy | Własne testy jednostkowe i integracyjne (Vitest, scenariusz na żywym Testnecie); E2E w przeglądarce według potrzeb. |
| CI/deploy | Odtwarzalny build statyczny, GitHub Pages, instrukcja alternatywnego hostingu. |
| CLI | Lokalny Node/JS, osobny katalog, bez stałej usługi. |

### 5.2. Granice modułów

Proponowana organizacja nowych modułów; dopasować do istniejącej struktury repozytorium, nie przeprowadzać masowej relokacji kodu:

```text
src/
  kajkopay/
    wallet/       # derivacja, vault, blokada, signer
    network/      # Horizon, konfiguracja i kontrola sieci
    assets/       # rejestr tPLN, tUSD, XLM
    balances/     # salda, rezerwy i trustlines
    payments/     # payment, receive, walidacja
    exchange/     # path search, kwotowania i Path Payments
    liquidity/    # pool ID, rezerwy, LP, deposit, withdraw
    history/      # historia i status transakcji
    tx/           # wspólny cykl: przygotowanie, potwierdzenie, podpis, wysyłka
    ui/
    i18n/
scripts/
  testnet/       # lokalne narzędzia operatora
tests/
docs/
```

Moduły UI nie otrzymują jawnych sekretów przez globalny store ani nie podpisują bezpośrednio dowolnych XDR. Wszystkie transakcje przechodzą przez wspólną warstwę przygotowania, potwierdzenia, podpisu i publikacji.

## 6. Sieć, konfiguracja i aktywa

### 6.1. Testnet-only

- Sieć podpisu: `Networks.TESTNET` (passphrase Test SDF Network ; September 2015).
- Rekomendowany startowy Horizon: https://horizon-testnet.stellar.org
- Rekomendowane zasilanie: https://friendbot.stellar.org
- Sprawdź aktualność i obsługę CORS endpointów z rzeczywistego hostingu.
- Zablokuj wybór mainnetu; sprawdzaj tożsamość dostępnej sieci według danych API. W razie niespójności nie podpisuj.
- Eksplorator: wybierz zweryfikowany explorer i prawidłowy szablon URL dla Testnet.
- Reset Testnet może skasować konta, trustlines, salda, pule i historię. Klucze lokalne nadal istnieją, ale stan sieci trzeba odbudować.

### 6.2. Rejestr aktywów

| Aktywo | Identyfikator | Rola |
|---|---|---|
| XLM | natywne aktywo Testnet | Opłaty, rezerwy i przelewy. |
| tPLN | kod tPLN + adres emitenta testowego PLN | Symulacja cyfrowej złotówki. |
| tUSD | kod tUSD + adres emitenta testowego USD | Symulacja cyfrowego dolara. |
| EUR | niedostępne w MVP | Etap przyszły. |

Nazwy tPLN/tUSD są roboczymi kodami testowymi, a nie rzeczywistymi stablecoinami, PLN bankowym, CBDC, USDC czy instrumentami z pokryciem. Nie obiecują stałego kursu ani wykupu.

Rejestr musi rozróżniać aktywa według sieci, kodu i **pełnego adresu emitenta**. Sam ticker nie jest identyfikatorem. Nie przyjmować obcego tokena o tej samej nazwie.

Przykładowy format publicznej konfiguracji (placeholdery zastępuje CLI, nie są prawdziwymi adresami):

```json
{
  "network": "testnet",
  "horizonUrl": "https://horizon-testnet.stellar.org",
  "assets": [
    {"type": "native", "symbol": "XLM"},
    {"type": "credit", "code": "tPLN", "issuer": "<PUBLIC_ISSUER_PLN>"},
    {"type": "credit", "code": "tUSD", "issuer": "<PUBLIC_ISSUER_USD>"}
  ],
  "pools": [
    {"assets": ["tPLN", "tUSD"], "feeBps": 30}
  ]
}
```

W implementacji odniesienia do aktywów w konfiguracji puli należy jednoznacznie rozwiązać do pełnych identyfikatorów; pool ID wylicza SDK. Żadnych kluczy emitenta w plikach PWA.

### 6.3. Emisja i narzędzia operatora

Robocza rekomendacja: osobne konta emitentów testowych PLN i USD, odseparowane konto dystrybucyjne dostarczające środki uczestnikom demo. Właściciel projektu ma kontrolę nad testową emisją; aplikacja nie dysponuje kluczami tych kont.

1. CLI (`scripts/testnet/bootstrap.mjs`; komendy `init`, `mint`, `pool`, `demo-offer`, `demo-pool`, `fund`, `status`, uruchamiane przez `npm run bootstrap -- <komenda>`) tworzy lub odczytuje testowe konta operatora i zasila je przez Friendbot. Sekrety są tylko w lokalnym, ignorowanym przez Git pliku `.kajkopay-operator.json`.
2. Ustawia parametry emisji dla aktywów testowych; dla otwartej płynności demo rekomendowane jest nieograniczanie trustlines obowiązkową autoryzacją, bez clawback i bez uprawnienia do zamrażania. Zweryfikować wymogi protokołu i zawsze dokumentować flagi.
3. Tworzy trustlines konta dystrybucyjnego i kont testowych. Wysyła tPLN/tUSD operacją Payment z emitentów.
4. Publikuje wyłącznie konfigurację z publicznymi adresami i opisem aktywów.
5. Operator lub użytkownik z odpowiednim saldem tworzy/zasila pulę, preferencyjnie za pomocą KajkoPay w demonstracji. CLI może odtworzyć płynność po resecie.
6. Udostępnia procedurę zasilania nowych testerów ręcznie. Bez stale działającego własnego faucet; nie obiecywać automatycznego tPLN/tUSD dla dowolnego użytkownika.

Wartości robocze do demo: np. początkowa pula 40 000 tPLN i 10 000 tUSD, czyli orientacyjny stosunek 4:1. To **przykład techniczny**, nie kurs rynkowy ani zatwierdzona wielkość podaży. Ostateczne ilości i dystrybucję ustalić podczas bootstrapu.

Skrypt musi być bezpieczny przy powtórzeniu: wykrywa istniejące konta, trustlines i pulę; nie emituje dodatkowych tokenów bez jawnej decyzji; nie zapisuje sekretów w logach, repozytorium ani artefaktach CI.

## 7. Portfel i podpisywanie

### 7.1. Onboarding

1. Wygeneruj 24 słowa BIP-39 z kryptograficznie bezpiecznej entropii.
2. Wyprowadź klucz Stellar Ed25519 według SEP-0005 (SLIP-0010, pierwszy rachunek: `m/44'/148'/0'`). Lista słów BIP-39 w języku angielskim, niezależnie od języka UI.
3. Pokaż frazę jednokrotnie w kontrolowanym widoku, wyjaśnij backup offline i wymagaj potwierdzenia.
4. Użytkownik ustawia hasło szyfrujące lokalny kontener. Rozdziel hasło blokady od frazy odzyskiwania; w MVP nie wprowadzaj opcjonalnej dodatkowej passphrase BIP-39.
5. Zapisz szyfrogram, adres publiczny i niezbędne metadane. Odblokowanie odbywa się lokalnie.
6. Zasil publiczny adres przez Friendbot; w razie awarii operator może aktywować konto manualnie.
7. Utwórz trustlines tPLN/tUSD po pokazaniu wymaganych rezerw.
8. Odczytaj rzeczywiste saldo i status gotowości do otrzymywania płatności.

Odzyskiwanie: ta sama fraza i ścieżka derivacji muszą dać identyczny adres. Potwierdź to testami wektorów SEP-0005. Użytkownik może odtworzyć dostęp bez KajkoPay, korzystając z kompatybilnego narzędzia. Nie importować sekretów z realnych portfeli do demo; klucz sam w sobie nie identyfikuje sieci.

### 7.2. Sejf (vault)

Roboczy kontrakt formatu z wersjonowaniem: `version`, `kdf`, parametry KDF, unikalna losowa sól, `cipher`, unikalny nonce/IV, szyfrogram i uwierzytelnione metadane. Dobór parametrów KDF wymaga pomiaru na telefonie i przeglądu bezpieczeństwa.

Rekomendowana implementacja: sprawdzona biblioteka Argon2id lub Web Crypto PBKDF2 przy dobrze ustalonych parametrach, uwierzytelnione szyfrowanie AES-GCM z unikalnym IV dla każdego szyfrowania. Nie implementować własnej kryptografii. Nie używać hasła bezpośrednio jako klucza AES. Unikać zbędnych kopii sekretu; po blokadzie usuwać referencje z pamięci (JavaScript nie daje gwarancji kompletnego wyzerowania pamięci).

Dane szyfrowane w IndexedDB; żadnej jawnej frazy, klucza ani hasła w localStorage, logach, URL, analityce, globalnym store, cache service workera lub requestach. Vault chroni przed prostym odczytem danych z dysku, nie przed złośliwym kodem działającym podczas odblokowania. Utrata zarówno backupu, jak i dostępu do vault oznacza utratę dostępu do konta.

### 7.3. Wspólny cykl transakcji

1. Pobierz saldo, rezerwy, trustlines, sequence i fee stats.
2. Waliduj adresy (StrKey), typ i emitenta aktywa, format i zakres kwot, opłaty oraz warunki operacji.
3. Zbuduj transakcję ze znaną siecią i krótkim time bound. Zaprezentuj faktyczne dane XDR w czytelnej postaci.
4. Potwierdzenie użytkownika jest wymagane przed podpisem każdej transakcji; sprawdź, że podpisywana transakcja odpowiada zatwierdzonej.
5. Podpisz lokalnie i wyślij przez wybrany Horizon. Nigdy nie przesyłaj klucza.
6. Pokaż hash, śledź status i odśwież saldo oraz historię po rozliczeniu.
7. Timeout jest statusem niepewnym: sprawdź hash i sequence przed ponownym przygotowaniem operacji. Nie buduj automatycznie drugiej płatności.
8. Zserializuj podpisywanie i wysyłanie dla jednego konta, by uniknąć kolizji sequence.

## 8. Płatności, FX i płynność

### 8.1. Klasyczny przelew i odbiór

Przelew wykorzystuje `Operation.payment` do istniejącego odbiorcy; aktywacja nowego konta to odrębny proces. Dla tPLN/tUSD sprawdź zgodną trustline i jej limit/autoryzację, dostępne saldo i zobowiązania nadawcy. Jeśli destination nie istnieje, pokaż instrukcję aktywacji; nie twórz automatycznie konta na koszt nadawcy bez jego zgody.

Odbiór obsługuje adres G…, kod QR adresu oraz żądania SEP-7 z ustaloną kwotą i aktywem. KajkoPay dopasowuje wpłatę do żądania po adresie, kwocie, aktywie i identyfikatorze w memo. Portfel nie obsługuje adresów muxed ani dowolnego memo.

### 8.2. Wymiana i Path Payments

- Strict Receive: użytkownik określa dokładną kwotę docelową; Horizon wyszukuje ścieżkę, aplikacja wyznacza i pokazuje `sendMax`, a transakcja używa `pathPaymentStrictReceive`.
- Strict Send: użytkownik określa kwotę wejściową; aplikacja oblicza `destMin` i używa `pathPaymentStrictSend`.
- Wymiana na własnym koncie oraz przewalutowany przelew na inne konto korzystają z tych samych mechanizmów; należy przetestować oba przypadki.
- Path Payment rozlicza wymianę i dostarczenie waluty w jednej atomowej operacji. Natywny routing może korzystać zarówno z AMM, jak i księgi zleceń, więc nie przypisuj konkretnej transakcji wyłącznie do puli bez potwierdzenia efektów.
- Brak ścieżki, przekroczenie limitu ceny, niska płynność lub nieprawidłowa trustline oznaczają czytelny błąd, nigdy symulowany sukces.
- Robocze wartości: tolerancja zmiany wyceny 1% i krótki czas ważności (np. 60 s); dostosować po testach, zawsze wyświetlić maksymalną kwotę do zapłaty/minimalną kwotę otrzymaną. Odświeżać przeterminowane kwotowania.
- Pokaż rzeczywisty wynik z sieci, a nie tylko wcześniej wyświetloną wycenę.

### 8.3. Natywna pula tPLN/tUSD

KajkoPay wykorzystuje klasyczny AMM Stellar, nie kontrakt Soroban i nie prywatną bazę sald. Model stałego iloczynu i opłata natywnej puli za wymianę 0,3% wynikają z protokołu. To oddzielny koszt od opłaty sieciowej w XLM.

- Znormalizuj kolejność aktywów zgodnie z regułami SDK, użyj `LiquidityPoolAsset` i wyliczonego pool ID. Nie sortuj wyłącznie według symbolu wyświetlanego użytkownikowi.
- Sprawdź warunki autoryzacji i istnienie trustlines dla obu aktywów.
- Dodaj trustline do udziałów w puli za pomocą `changeTrust` z aktywem puli. Jeżeli nie istnieje, protokół może utworzyć pustą pulę. Pierwszy depozyt inicjalizuje jej proporcje.
- `liquidityPoolDeposit`: podaj maksymalne kwoty A/B i ograniczenia `minPrice`/`maxPrice` zgodne z aktualnym stosunkiem rezerw. Dla nowej puli pokaż stosunek wynikający z wpłaty; dla istniejącej wylicz oczekiwane kwoty zgodnie z jej proporcjami. Nie obiecuj, że całe zadane maksima zostaną wykorzystane.
- `liquidityPoolWithdraw`: liczba własnych udziałów do umorzenia, `minAmountA`/`minAmountB` z jawnie zaakceptowaną tolerancją. Pokaż szacowane zwracane aktywa przed podpisem.
- Użytkownik zachowuje kontrolę nad udziałami na swoim koncie Stellar, a nie na koncie KajkoPay.
- Po potwierdzeniu pokaż faktycznie wykorzystane/otrzymane kwoty i udział. Możliwa późniejsza likwidacja pustej trustline do udziałów, aby odzyskać rezerwę, z osobnym potwierdzeniem.

Ekran „Płynność” ma udostępniać: parę, rezerwy A/B, kurs wynikający z proporcji, wielkość własnego udziału, przyciski „Dodaj” i „Wycofaj”, koszty, status. Orientacyjny procent udziału = własne udziały / wszystkie udziały (obsłuż pustą pulę). Szacowany wypłacalny udział wynika z proporcji bieżących rezerw, nie z sumy dawnych wpłat. Nie pokazywać gwarantowanych zysków/APR bez rzetelnej metody i danych. Zmiany kursu, poślizg, zmiana składu aktywów i straty względem trzymania tokenów są ryzykiem LP; w MVP tokeny są bezwartościowe.

Rynek nie należy do KajkoPay: inni klienci Stellar mogą korzystać z tej samej puli i ścieżek płatniczych. W przyszłości można dodać natywne oferty SDEX i nowe pary bez zmiany modelu portfela. W MVP nie ma własnej prowizji KajkoPay od transakcji.

## 9. Opłaty i rezerwy — bez sponsorowania na hackathon

Klasyczne minimum opłaty to 100 stroops (0,00001 XLM) na operację; ostatecznie opłata zależy m.in. od sieci i liczby operacji. Odczytuj aktualne dane dotyczące opłat; nie zakładaj stałej ceny.

Przykład przy base reserve 0,5 XLM, bez sponsoringu i dodatkowych wpisów:

| Stan konta | Minimalna rezerwa |
|---|---:|
| Aktywne konto | 1 XLM |
| + trustline tPLN | 1,5 XLM |
| + trustline tUSD | 2 XLM |
| + trustline udziałów puli tPLN/tUSD | 3 XLM |

Trustline udziałów w natywnym AMM wymaga dwóch base reserves (1 XLM przy powyższej wartości). Przy obliczaniu rzeczywistego minimum uwzględnij aktualną base reserve, subentries, sponsoring istniejących wpisów i zobowiązania. Rezerwa nie jest spalana jako opłata i nie jest dostępna do swobodnego wydania, dopóki obowiązuje. Unikaj zamrażania dodatkowej rezerwy w trakcie onboardingu — twórz trustline puli dopiero przy korzystaniu z LP.

**Decyzja o odroczeniu:** podstawowe działanie KajkoPay nie może wymagać sponsora. Friendbot zasila konta XLM Testnet, a użytkownicy sami podpisują i pokrywają opłaty. Nie integrować Fee Bump ani Sponsored Reserves na hackathon.

Po hackathonie można wdrożyć:
- Fee Bump: sponsor podpisuje zewnętrzną transakcję opłacającą podpisaną transakcję użytkownika.
- Sponsorowane rezerwy: odrębny mechanizm protokołu, wymagający autoryzacji sponsora.
- Bez własnego serwera da się organizować podpis sponsora manualnie, poprzez lokalne narzędzie obsługi lub przez zewnętrznego sponsora. Automatyczny, stale dostępny sponsoring wymaga dostępnego signera, finansowania i kontroli nadużyć; brak własnego backendu nie eliminuje tych wymagań. Klucz sponsora **nigdy** nie trafia do publicznej aplikacji.

Sposób wdrożenia i finansowania sponsoringu będzie osobnym ADR po konkursie.

## 10. Projekt interfejsu

Własny wygląd aplikacji, inspirowany prostotą portfeli płatniczych, nie odwzorowaniem StellarTerm/Vesseo. Na każdym widoku operacji stale widoczny tryb TESTNET. Domyślna lokalizacja PL, łatwy przełącznik EN (roboczo).

| Widok | Treść i działania |
|---|---|
| Start / recovery | Utwórz portfel, odzyskaj portfel, odblokuj. Ostrzeżenia o trybie testowym i backupie. |
| Portfel | tPLN, tUSD, XLM (dostępne, rezerwa), wyślij, odbierz, wymień, historia. |
| Wyślij | Adres, waluta źródłowa i docelowa, kwota, wycena i podsumowanie przed podpisem. |
| Odbierz | Adres, QR, gotowość linii zaufania, żądanie z kwotą i walutą, potwierdzenie odbioru. |
| Wymień | Para, kwota, kurs testowy, limit zmiany ceny, opłaty, potwierdzenie. |
| Płynność | Pula, rezerwy, własne udziały, wpłać/wycofaj. |
| Historia | Typ operacji, kwoty, status, czas, pełny hash na żądanie. |
| Ustawienia | Język, endpoint Testnet, blokada, usunięcie portfela, informacje o bezpieczeństwie i licencji. |

Nie prezentować sztucznych sald, kursów fiat ani fałszywych operacji bankowych. Przelew i wymiana powinny być łatwe dla zwykłego użytkownika; zaawansowane szczegóły pozostają dostępne do sprawdzenia.

## 11. Kontrakty danych i obsługa błędów

Robocze nazwy i kształty danych (nie są jeszcze gotową implementacją):

```ts
type AssetRef =
  | { kind: 'native' }
  | { kind: 'credit'; code: string; issuer: string };
type Amount = string; // decimal; walidacja Stellar i dokładne przeliczenia
type Quote = {
  source: AssetRef; destination: AssetRef;
  sendAmount: Amount; destAmount: Amount;
  mode: 'strictReceive' | 'strictSend';
  sendMax?: Amount; destMin?: Amount;
  path: AssetRef[]; expiresAt: number;
};
type TxState = 'draft' | 'awaiting_signature' | 'submitted'
  | 'unknown' | 'confirmed' | 'failed';
```

- `WalletService`: generate, restore, unlock, lock, getPublicKey, signApprovedTx.
- `NetworkAdapter`: getAccount, getFeeStats, getReserve, getPool, getPaths, submit, getTransaction, listOperations.
- `AssetRegistry`: identyfikacja i walidacja kodu/emitenta, obsługiwane aktywa.
- `PaymentService`: preparePayment, preparePathPayment, validateDestination.
- `LiquidityService`: getPoolState, estimateDeposit, estimateWithdraw, prepareDeposit, prepareWithdraw.
- `HistoryService`: grupowanie operacji według hash, normalizacja faktycznych rozliczeń.

UI powinien obsługiwać następujące stany bez błędnych deklaracji sukcesu:

| Błąd | Zachowanie |
|---|---|
| Konto nieaktywne | Instrukcja Friendbot / ręcznej aktywacji, ponowny odczyt. |
| Za mało wolnego XLM | Pokaż niedobór i rozróżnij rezerwę od opłaty. |
| Brak lub niedostępna trustline / przekroczony limit | Wyjaśnij konieczność prawidłowej trustline, nie podpisuj niepoprawnej operacji. |
| Brak płynności lub kurs poza limitem | Odśwież ofertę lub zwróć błąd. Bez automatycznego zwiększania limitu. |
| Zmiana rezerw przed depozytem/wypłatą | Ponów wycenę; nowe wartości wymagają potwierdzenia. |
| Endpoint błędny, CORS lub rate limit | Pokaż niedostępność, pozwól zmienić endpoint w ramach Testnet. |
| Błąd podpisu, sequence, timeout | Sprawdź stan transakcji i konta; nie duplikuj obciążenia. |
| Nieprawidłowe hasło / uszkodzony vault | Pozwól bezpiecznie powtórzyć odblokowanie lub odzyskać z backupu. |
| Reset Testnet | Oznacz brak stanu, uruchom procedurę odbudowy demo. |

## 12. Bezpieczeństwo, hosting i licencja

- Jednoznaczna izolacja Testnet (podpis, konfiguracja, explorer, widoczne ostrzeżenia).
- Kontrola zależności, blokada wersji, skan sekretów i przegląd własnego kodu i zależności.
- Nie wykonywać obcych skryptów i nie ładować zbędnych zasobów z niezaufanych CDN. Ograniczyć XSS, użyć możliwej polityki CSP zgodnej z hostingiem i frameworkiem; zweryfikować realnie wymuszane dyrektywy. Szyfrowanie lokalne nie zastępuje ochrony dostarczanego kodu.
- Service worker cache'uje publiczne pliki aplikacji, nie sekrety, requesty do API ani dane finansowe. Zapewnić spójne aktualizacje wersji. Offline oznacza dostęp do powłoki UI, nie wykonywanie płatności; nie pokazywać przestarzałych sald jako aktualnych.
- Brak centralnych kont użytkowników, analityki z identyfikatorami, przesyłania seedów i kluczy.
- GitHub Pages przez HTTPS, poprawna ścieżka hostingowa i manifest. CI buduje statyczne pliki, nie otrzymuje sekretów emitenta ani użytkowników. Wydanie podpisane lub z udokumentowanym hashem jest przyszłym rozszerzeniem.
- Licencja Apache-2.0, zachowanie attributions, informacji o zmianach i wymaganych licencji komponentów. Osobna marka KajkoPay, brak sugerowania oficjalnego poparcia SDF czy Ultra Stellar.
- Testnet MVP nie jest audytowanym portfelem produkcyjnym. Nie używać realnych środków. Przejście na mainnet wymaga niezależnego audytu i osobnej decyzji.

## 13. Testy i kryteria akceptacji

### Testy jednostkowe

- Wektory SEP-0005 i odzyskanie identycznego adresu z 24 słów.
- Vault: prawidłowe/nieprawidłowe hasło, integralność szyfrogramu, unikalność IV, obsługa wersji formatu.
- Walidacja sieci, adresów, pełnej tożsamości aktywów, kwot i rezerw.
- Wyliczenia limitów kursu przy 7 miejscach dziesiętnych, porządek aktywów puli, pool ID, szacowanie udziałów i wypłat.
- Sprawdzenie pól przygotowanych operacji, czasu ważności, zgodności podsumowania i XDR.
- Mapowanie błędów sieciowych, stan po timeout/nieudanym submit.

### Testy integracyjne na Testnet

- Utwórz konta z Friendbot, dodaj trustlines, prześlij oba aktywa testowe.
- Utwórz pustą/nową pulę i wykonaj pierwszy depozyt. Dodaj płynność z drugiego niezależnego konta.
- Wymień tPLN na tUSD i prześlij przewalutowaną płatność do innego konta w jednej transakcji. Zweryfikuj kwoty, efekty i rzeczywiste wykorzystanie płynności on-chain.
- Wycofaj część lub całość udziałów, porównaj stan puli i kont przed/po.
- Brak płynności, nieważny adres, nieprawidłowy emitent, niewystarczająca rezerwa, brak trustline, zmiana wyceny oraz niepewny submit.
- Odtwórz konfigurację i rynek po resecie albo na nowym zestawie kont/emitentów.

### Definition of Done

Stan na 16.12.2026. Zaznaczone pozycje zostały zweryfikowane testami lub na żywym Testnecie; uwagi opisują zakres weryfikacji.

- [x] Własna implementacja (bez forka) z przypiętymi zależnościami, własnym UI i licencją Apache-2.0 buduje się powtarzalnie. *(`npm ci`, `npm test`, `npm run build`.)*
- [x] [GitHub Pages](https://raphaellafar.github.io/KajkoPay/) udostępnia aplikację przez HTTPS. W dwóch sesjach Chromium sprawdzono płatność przy rozmiarze widoku 375 × 812 px. Lokalnie potwierdzono działanie service workera i brak błędów instalowalności.
- [x] PL i EN obejmują cały podstawowy przepływ. *(Test zgodności kluczy PL/EN.)*
- [x] Nowy portfel można utworzyć, zablokować, odblokować i odzyskać z frazy 24 słów. *(Sprawdzone w przeglądarce: utworzenie, odblokowanie po przeładowaniu, usunięcie i odzyskanie z frazy daje ten sam adres; plus wektory SEP-0005.)*
- [x] Testnet-only i rzeczywiste salda tPLN/tUSD/XLM; poprawna obsługa rezerw.
- [x] Przelew, wymiana i płatność z przewalutowaniem potwierdzone rzeczywistymi transakcjami Testnet. *(`npm run test:integration`; wymiana także przez UI.)*
- [x] Tworzenie/inicjalizacja puli oraz dołożenie i wycofanie płynności w UI działają on-chain. *(Inicjalizacja, dołożenie i wycofanie 50% wykonane przez UI; hashe w `docs/DEMO.md`.)*
- [x] Brak własnego serwera aplikacji i obowiązkowego brokera, brak ukrytych opłat KajkoPay.
- [x] Brak automatycznego sponsoringu, realnego fiat lub mainnet w P0.
- [x] Brak jawnych kluczy w repozytorium, logach, pamięci trwałej i żądaniach sieciowych; zweryfikować w devtools. *(Audyt storage, cache, konsoli i żądań: 0 trafień na 27 wzorców, zob. `docs/DEMO.md`; repozytorium: sekrety operatora w pliku ignorowanym przez Git.)*
- [x] Historia i linki do eksploratora pokazują faktyczne potwierdzenia.
- [x] README opisuje build, uruchomienie, testnet, bootstrap, licencję i ograniczenia.
- [x] Dostępne są publiczne demo, [instrukcja zasilenia oraz hashe transakcji](docs/DEMO.md).

### Stan realizacji

- **P0 w kodzie:** portfel i sejf, salda i rezerwy, przelewy, Strict Receive i Strict Send, natywna pula (inicjalizacja, dodanie, wycofanie, zamknięcie trustline udziałów), historia, PL/EN, PWA, CLI operatora.
- **Testy i wdrożenie.** [GitHub Actions](https://github.com/raphaellafar/KajkoPay/actions/runs/49827440462) zakończył 39 testów jednostkowych, zbudował aplikację i opublikował wersję `1384dac`. Kolejne zmiany na `main` uruchamiają ten sam proces.
- **Publiczne demo.** Konto tymczasowe otrzymuje XLM od Friendbota i kupuje tUSD przez ofertę SDEX. Osobna pula XLM/tUSD nie jest potrzebna. W [płatności QR](https://stellar.expert/explorer/testnet/tx/397214ff1230fa792c2e61e25ade47c784e87833a5709437f9bad5d897bf464f) płatnik wydał 2,5161050 tUSD, a odbiorca otrzymał 10 tPLN. [Efekty transakcji](https://horizon-testnet.stellar.org/transactions/397214ff1230fa792c2e61e25ade47c784e87833a5709437f9bad5d897bf464f/effects) potwierdzają użycie puli tPLN/tUSD.
- **Przed zgłoszeniem** pozostają test instalacji PWA na fizycznym telefonie, pomiar czasu wyprowadzania klucza z hasła na telefonie i nagranie wideo.
- **Poza zakresem (bez zmian):** Fee Bump, sponsorowane rezerwy, EUR, fiat, mainnet, muxed, dowolne memo i pełna obsługa SEP-7.

## 14. Plan realizacji i pokaz dla jury

Pierwotny harmonogram. Wdrożenie i test publicznej płatności zakończono 16 grudnia. Aktualny stan opisuje sekcja 13.

| Etap | Zakres | Warunek zakończenia |
|---|---|---|
| 16–18.12 | Szkielet projektu, build, przegląd zależności, test Horizon/CORS, projekt vault. | Odtwarzalny build i połączenie z Testnet. |
| 19–21.12 | Portfel, recovery, aktywacja, emitenci, trustlines, przelewy. | Dwa konta wykonują transakcje testowe. |
| 22–24.12 | Natywny AMM, deposit/withdraw i Path Payments. | Rzeczywista pula, wymiana i przewalutowany przelew. |
| 25–27.12 | UI PL/EN, historia, PWA, obsługa błędów, przegląd bezpieczeństwa i testy. | Pełny scenariusz działa na docelowym hostingu. |
| 28.12 | Dokumentacja, wideo, publiczny deploy i test od nowa. | Materiały i dowody on-chain gotowe. |
| 29.12 | Bufor i zgłoszenie. | Zgłoszenie przed obowiązującym terminem. |

Wcześniejszy przegląd ogłoszeń wskazywał Testnet jako dopuszczalne środowisko i termin 29.12.2026, 20:00 UTC (21:00 CET). Oficjalna strona DoraHacks nie została bezpośrednio zweryfikowana w tamtym przeglądzie. Przed zgłoszeniem sprawdzić aktualne zasady, termin, wymagania wobec prac pochodnych i wymagane materiały. W opisie zgłoszenia zaznaczyć, że KajkoPay jest własną implementacją wzorowaną funkcjonalnie na StellarTerm, nie forkiem.

### Scenariusz demo

Szybkie demo w dwóch kartach z płatnością QR opisuje [instrukcja](docs/DEMO.md). Poniższy scenariusz techniczny wymaga oddzielnej, pustej puli.

1. Pokaż KajkoPay w trybie TESTNET, bez rejestracji.
2. Utwórz dwa konta A i B; aktywuj je i dodaj trustlines. Przygotuj salda przez operatora testowego.
3. Konto A zainicjalizuje pulę tPLN/tUSD w ekranie Płynność.
4. Konto B dostarczy własną płynność do tej samej publicznej puli. Pokaż udziały.
5. Wykonaj przelew w tPLN. Następnie wymień tPLN na tUSD i zrealizuj płatność tPLN → tUSD do innego konta.
6. Pokaż potwierdzenia, zmianę sald, stan puli i historię. Zweryfikuj udział AMM w wykonanej ścieżce na podstawie efektów on-chain.
7. Wycofaj część udziałów B przez KajkoPay. Pokaż faktycznie otrzymane tPLN/tUSD.
8. Wyjaśnij: portfel i rynek działają bez własnego backendu, aktywa są testowe, realne waluty i sponsorowanie są następnym etapem.

## 15. Ustalenia i dalsze testy

| Temat | Co trzeba ustalić / przetestować |
|---|---|
| Repo i build | [raphaellafar/KajkoPay](https://github.com/raphaellafar/KajkoPay), Node.js 22, npm, GitHub Actions i GitHub Pages. |
| Vault | Konkretne biblioteki, parametry KDF, format wersjonowania, czas automatycznej blokady i testy na telefonie. |
| Endpointy | CORS, dostępność path search, opłaty, explorer Testnet i zachowanie po resecie. |
| Emisja | Publiczne adresy emitentów, ilości i faktyczne flagi, bezpieczna lokalna procedura operatora. |
| Płynność | Początkowa wielkość, proporcja, tolerancje ceny, minimalne kwoty, odtwarzalna inicjalizacja; przykłady w dokumencie nie są zatwierdzonymi parametrami. |
| UX | Logo, kolorystyka, detale nawigacji, domyślne wartości, format QR i ewentualna obsługa memo. |
| Sponsorowanie | Oddzielna decyzja po hackathonie — signer, dostępność, budżet, ochrona przed nadużyciami. |
| Przyszłe realne aktywa | Podmiot, weryfikacja odpowiednich emitentów, rezerw i wymienialności, on/off-ramp i analiza wymagań prawno-regulacyjnych. |

## 16. Kierunek po hackathonie

1. Utrzymuj własną bazę kodu, bezpieczeństwo i samodzielne wdrożenia aplikacji.
2. Rozważ sponsorowanie opłat i rezerw w osobnym etapie. Podstawowe przelewy nadal powinny działać bez usługi sponsora.
3. Włącz EUR i wybierz rzeczywiste aktywa USD/EUR oraz partnera/emitenta PLN, jeśli dostępne i wiarygodne.
4. Wypracuj model odpowiedzialnego podmiotu dla emisji i wymiany fiat. Przed realnym wdrożeniem wymagane są przegląd bezpieczeństwa i specjalistyczna ocena prawno-regulacyjna. KajkoPay jako portfel nie gwarantuje niezależności emitentów ani wypłacalności stablecoinów.
5. Rozwijaj publiczną płynność i integracje z innymi portfelami, zachowując możliwość korzystania z podstawowego klienta bez centralnego serwera KajkoPay.

Docelowy PLN to odrębne wyzwanie biznesowe i regulacyjne. Token oparty na PLN nie staje się wymienialną cyfrową złotówką jedynie dzięki puli AMM. Rynek wymaga wiarygodnego aktywa, płynności i realnej możliwości wymiany, nie tylko technologii portfela.

## 17. Materiały techniczne i odniesienia

- [StellarTerm — wzorzec funkcjonalny: kod źródłowy, README i licencja](https://github.com/stellarterm/stellarterm)
- [Stellar SDK JavaScript](https://github.com/stellar/js-stellar-sdk)
- [SEP-0005 — standard deterministycznych kluczy Stellar](https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0005.md)
- [SEP-0007 — URI żądań podpisu/płatności](https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0007.md)
- [CAP-0038 — natywny AMM, udziały i rezerwy](https://github.com/stellar/stellar-protocol/blob/master/core/cap-0038.md)
- [Stellar — dokumentacja operacji JS SDK](https://stellar.github.io/js-stellar-base/Operation.html)
- [Stellar — dokumentacja deweloperska](https://developers.stellar.org/)
- [Stellar — opłaty i limity](https://developers.stellar.org/docs/learn/fundamentals/fees-resource-limits-metering)
- [Friendbot — kod i opis testowego faucet](https://github.com/stellar/friendbot)
- [Stellar — odtwarzanie stanu po resecie Testnet](https://stellar.org/blog/developers/how-stellar-org-recovers-from-a-testnet-reset)
- [Stellar — fee sponsorship (etap przyszły)](https://developers.stellar.org/docs/build/guides/transactions/fee-sponsorship)
- [Stellar — sponsored reserves (etap przyszły)](https://developers.stellar.org/docs/build/guides/transactions/sponsored-reserves)
- [Stellar Hacks: Full Orbit — oficjalna strona konkursu](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail)
- [Rise In — opis wydarzenia](https://www.risein.com/programs/stellar-hacks-full-orbit)

**Zasada nadrzędna:** najpierw działający, otwarty portfel testowy i publiczny rynek tPLN/tUSD, następnie stopniowy rozwój. Nie uzależniać podstawowych płatności ani płynności od usług operatora KajkoPay.
