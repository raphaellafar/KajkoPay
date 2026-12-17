# KajkoPay — demo i dowody on-chain (Testnet)

[Otwórz KajkoPay](https://raphaellafar.github.io/KajkoPay/) · [Wdrożenie wersji `1384dac`](https://github.com/raphaellafar/KajkoPay/actions/runs/49827440462) · [Adresy emitentów](../public/config.json)

**Tylko Stellar Testnet.** Aktywa nie mają wartości pieniężnej. Do demonstracji nie potrzebujesz własnej frazy odzyskiwania ani dostępu do konta operatora.

## Szybkie demo w dwóch kartach

1. Wybierz **Otwórz kasę demo**. Sprawdź i podpisz konfigurację konta testowego. Po potwierdzeniu zamknij okno wyniku.
2. Wybierz **Cappuccino** i **Zapłać w drugiej karcie**. Zostaw kasę otwartą. W nowej karcie wybierz **Otwórz demo klienta · tUSD** lub **Otwórz demo klienta · tEUR** i zatwierdź konfigurację drugiego portfela.
3. Zweryfikuj odbiorcę i kwotę 10 tPLN. Pobierz wycenę w wybranej walucie, sprawdź maksymalny koszt i podpisz płatność.
4. W pierwszej karcie sprawdź potwierdzenie i link do eksploratora. Aplikacja porównuje odbiorcę, kwotę, aktywo i identyfikator memo wśród ostatnich 50 operacji. Zamknięcie ekranu wyłącza sprawdzanie, ale nie unieważnia kodu QR.

5. Wybierz **Nowe zamówienie**. Podsumowanie obejmuje tylko płatności wykryte przez otwartą kasę do blokady portfela. Ponowne opłacenie tego samego QR nadal jest możliwe.

[Film z testu kasy](KajkoPay.mp4) · [Płatność z 17 grudnia 2026](https://stellar.expert/explorer/testnet/tx/8e2e9dd0bc7038f5cb183c6bfa1909d2881ba0405dff96a8e263316c00a8948e)

Po odświeżeniu strony, wyjściu z demo lub automatycznej blokadzie tracisz dostęp do tymczasowego konta. Aby uruchomić aplikację lokalnie, wykonaj `npm ci && npm run dev`.

## Test publicznej wersji z 16 grudnia 2026 r.

W dwóch sesjach Chromium przetestowano import obrazu QR, płatność Strict Receive, automatyczne potwierdzenie odbioru oraz unieważnienie wyceny po zmianie kwoty.

| Krok | Wynik i dowód |
|---|---|
| Zasilenie dwóch portfeli | [Odbiorca](https://stellar.expert/explorer/testnet/tx/08df596f0531ffd0fb0630e1ca94e592d7764663d6a3945e4dfdc81bacfd65af) · [Płatnik](https://stellar.expert/explorer/testnet/tx/5f5feda1ed34e5923a95d406c668df799500a044a62c93cbb1c299178b2fed4d) |
| Płatność QR | [Płatnik wydał 2,5161050 tUSD, odbiorca dostał dokładnie 10 tPLN](https://stellar.expert/explorer/testnet/tx/397214ff1230fa792c2e61e25ade47c784e87833a5709437f9bad5d897bf464f) |
| Wykonanie wymiany | [Horizon](https://horizon-testnet.stellar.org/transactions/397214ff1230fa792c2e61e25ade47c784e87833a5709437f9bad5d897bf464f/effects) potwierdza udział natywnej puli przez efekt `liquidity_pool_trade`. |

Kwota w tUSD zależy od aktualnego kursu. Powyższy wynik dotyczy jednej transakcji.

## Przygotowanie rynku przez operatora

Po resecie Testnetu wykonaj kolejno `init`, `mint`, `pool` oraz `demo-offer` i `euro-market` według [instrukcji w README](../README.md#testnet-bootstrap-operator-local-only). Starsze transakcje mogą po resecie zniknąć z eksploratora.

- **XLM → tUSD** obsługuje [oferta SDEX](https://stellar.expert/explorer/testnet/tx/87d8ab5384a9b7b80adf867901cf2bfe18c1a66ff4897a267b6ffdcb876c0468) na początkowe 4000 tUSD po 0,4 testowego XLM za sztukę. Przed pokazem sprawdź, czy oferta nadal ma środki. Osobna pula XLM/tUSD nie jest wymagana.
- **tUSD → tPLN** korzysta z publicznego rynku Stellar. Podczas testu płatności QR wymianę wykonała pula tPLN/tUSD.

## Opcjonalne zasilenie trwałego portfela przez operatora

1. Otwórz aplikację, utwórz portfel, zapisz frazę, ustaw hasło.
2. Ekran Portfel → **Aktywuj (Friendbot)**, potem **Dodaj trustline** tPLN i tUSD.
3. Poproś operatora o aktywa: `npm run bootstrap -- fund <TWÓJ_ADRES> --pln 1000 --usd 250`
   (wymaga trustline'ów z kroku 2). Można też otrzymać je od innego użytkownika (Odbierz → adres/QR).
4. Wymień / wyślij / dodaj płynność w zakładkach Wymień, Wyślij, Płynność.

## Scenariusz przez UI (przeglądarka, automatycznie sterowana)

| Krok | Wynik | Transakcja |
|---|---|---|
| Utworzenie portfela, aktywacja, trustline tPLN i tUSD | salda 0 tPLN / 0 tUSD, rezerwa 2 XLM | — |
| Inicjalizacja puli tPLN/tUSD 8000 : 2000 | pula utworzona, 4000 udziałów | [42ce404a…5b13768](https://stellar.expert/explorer/testnet/tx/42ce404a59bd149cb6949c0a710520f3621e0fdf8252351db76e812ff5b13768) |
| Usunięcie portfela i odzyskanie z 24 słów | ten sam adres | — |
| Wycofanie 50% udziałów | rezerwy 4000 / 1000, wypłata 4000 tPLN + 1000 tUSD | [5c3804d2…8faf82708](https://stellar.expert/explorer/testnet/tx/5c3804d2381b2c364330654ef5b1bc6484546680f426cf8ef1e9d8b8faf82708) |

## Scenariusz `npm run test:integration` (moduły KajkoPay, świeże konta)

| Krok | Transakcja |
|---|---|
| Inicjalizacja puli przez A | [e33e2c2b…f0875bf](https://stellar.expert/explorer/testnet/tx/e33e2c2b4fad3794372abfac243239a5b805d83c4728212a56ef2b0a7f0875bf) |
| Dołożenie płynności przez B | [7b8ea566…ffaebc](https://stellar.expert/explorer/testnet/tx/7b8ea5665849aaba8f1aa1c8109f0823d9b80b26a073e207ced00dec77ffaebc) |
| Przelew 100 tPLN A→B | [f408cb0f…bd5497](https://stellar.expert/explorer/testnet/tx/f408cb0ff77d3d674cefd536273890703ac8d5c38512b8f9ec356ed6debd5497) |
| Wymiana tPLN→tUSD (Strict Receive) | [41076288…e31f1a](https://stellar.expert/explorer/testnet/tx/41076288f4c8883a06d9a0125fc45d0c8e525a39730713655947ab1f67e31f1a) |
| Płatność z przewalutowaniem A→B (Strict Send) | [5aa48afb…f0af0b03](https://stellar.expert/explorer/testnet/tx/5aa48afbb8e1f8d3a71cef158e55e0c3e31a5f2cc2acdb206c2f7550f0af0b03) |
| Wycofanie 50% przez B | [6c6e53a9…2f83c42e](https://stellar.expert/explorer/testnet/tx/6c6e53a924e637c6ed24f4ea2924f0044b9faed42bd1fe79787474122f83c42e) |

## Kontrola prywatności (devtools/CDP, 16.12.2026)

Sprawdzono localStorage, sessionStorage, cookies, IndexedDB, nazwy plików w cache service workera, konsolę i wszystkie żądania
sieciowe (URL, treść, nagłówki) pod kątem frazy (pełnej i par kolejnych słów), klucza prywatnego i haseł: **0 trafień na 27 wzorców**.
Żądania szły wyłącznie do hosta aplikacji, `horizon-testnet.stellar.org` i `friendbot.stellar.org`.
W IndexedDB jest tylko zaszyfrowany kontener (`version, kdf, iterations, cipher, publicKey, salt, iv, ciphertext`).

[Drugi wariant płatności](https://stellar.expert/explorer/testnet/tx/5979d5bc67034ed773774ea5432975c4253b033b04fd305ef05997cec8db5fb9) · 2,1222292 tEUR → XLM → tUSD → 10 tPLN. Kursy demonstracyjne nie są kursami rynkowymi.

## Opcjonalny napiwek przez passkey

Po potwierdzeniu płatności w karcie klienta pozostaw otwarte okno wyniku. Przygotuj sponsora, utwórz klucz dostępu, sprawdź odbiorcę i podpisz napiwek 1 testowego XLM. Osobne konto z Friendbota płaci za operacje i zasila kontrakt. Zamknięcie okna kończy sesję kontraktu. Klucz może pozostać w menedżerze haseł. Płatność za kawę działa niezależnie od napiwku.

[Test na Stellar Testnet z wirtualnym uwierzytelniaczem Chromium](https://stellar.expert/explorer/testnet/tx/c6556971d94c0c665d69af7f0e17e7a196880a0e145467f6edc67a5bed2cf589)
