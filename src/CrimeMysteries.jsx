import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Snowfall from 'react-snowfall';
import Confetti from 'react-confetti';
import { useWindowSize } from 'react-use';
import { db } from './firebase';
import { doc, getDoc, updateDoc, setDoc, collection, onSnapshot, addDoc } from 'firebase/firestore';

// --- SYSTEM RANG ---
const getRankLevel = (solvedCount) => {
  if (solvedCount < 1) return 0; // Krawężnik (Stażysta)
  if (solvedCount < 2) return 1; // Posterunkowy
  if (solvedCount < 3) return 2; // Sierżant Sztabowy
  if (solvedCount < 5) return 3; // Komisarz
  return 4; // Główny Inspektor
};

const getRankName = (level) => {
  const ranks = ['Krawężnik (Stażysta)', 'Posterunkowy', 'Sierżant Sztabowy', 'Komisarz', 'Główny Inspektor'];
  return ranks[level] || 'Weteran';
};

// --- ROZBUDOWANA BAZA SPRAW KRYMINALNYCH (ZŁOŻONE NOTATKI I POSZLAKI) ---
const DEFAULT_CASES = [
  {
    id: 'case_1', title: 'Czerwony Śnieg pod Giewontem', type: 'Górski Thriller', difficulty: 'Średnia', reward: 400, minRankLevel: 0,
    intro: 'RAPORT WYDZIAŁU DOCHODZENIOWO-ŚLEDCZEGO: Zgłoszenie z Wojewódzkiego Centrum Powiadamiania Ratunkowego o godzinie 04:32. Na miejsce zadysponowano techników z Laboratorium Kryminalistycznego KWP. Ofiara to Ryszard K., brutalny deweloper planujący kontrowersyjną inwestycję u podnóża Tatr. Ciało odnaleziono nagie, przykute łańcuchami do skały poniżej Giewontu. Brak śladów walki wskazuje, że ofiara ufała sprawcy lub została wcześniej odurzona. W ustach denata technicy zabezpieczyli starożytną rzymską monetę (denar), co w kryminalistyce stanowi symboliczny podpis mordercy oznaczający bezlitosną zemstę za zdradę.',
    clues: [
      'Protokół z sekcji zwłok: W żołądku ofiary wykryto potężną dawkę rohypnolu. Sprawca musiał podać go w domowym zaciszu, po czym wywiózł nieprzytomnego dewelopera w góry, by uniknąć jakiejkolwiek szarpaniny i śladów oporu.',
      'Analiza bilingów i stacji BTS: Żona ofiary (Katarzyna) zeznała, że mąż wyjechał do Warszawy. Jednakże operator sieci komórkowej bezsprzecznie potwierdza, że jej smartfon o godzinie 02:15 w nocy logował się do sektora stacji bazowej zlokalizowanej bezpośrednio przy wejściu do Tatrzańskiego Parku Narodowego.',
      'Protokół oględzin miejsca zbrodni: Śnieg wokół skały nie był zadeptany. Zabezpieczono zaledwie jedną ścieżkę bardzo płytkich śladów butów trekkingowych w rozmiarze 38. Ofiara nosiła obuwie w rozmiarze 45. Niewielkie zagłębienia w pokrywie śnieżnej sugerują osobę o drobnej budowie ciała.'
    ],
    hint: 'Zwróć uwagę na motyw "zdrady" uosabiany przez rzymską monetę oraz fizyczne rozmiary zabezpieczonych śladów. Potężni mężczyźni (jak kłusownik czy wspólnik) z pewnością noszą znacznie większe obuwie niż zabezpieczony rozmiar 38.',
    labItem: 'Zaschłe drobiny błota zabezpieczone z gumowej wycieraczki w pojeździe jednego z wytypowanych podejrzanych.',
    labCost: 300,
    labResult: 'Szczegółowa ekspertyza geologiczna i spektrometria mas wykazuje, że zabezpieczone błoto to niezwykle rzadki konglomerat granitu i minerałów występujący w tej okolicy wyłącznie w wyższych partiach szlaku, dokładnie tam, gdzie przykuto ciało ofiary.',
    suspects: [
      { name: 'Wspólnik z firmy', motive: 'Kłócili się o kapitał na budowę hotelu. Groził ofierze procesem i zniszczeniem reputacji w branży deweloperskiej.' },
      { name: 'Katarzyna (Żona)', motive: 'Dowiedziała się o romansie męża z asystentką. Ze względu na intercyzę groziła jej całkowita utrata majątku przy rozwodzie. Nosi obuwie trekkingowe w rozmiarze 38.' },
      { name: 'Górski Kłusownik', motive: 'Kilkukrotnie notowany za agresję z użyciem niebezpiecznego narzędzia. Został wcześniej wywłaszczony ze swojej działki przez firmę denata.' },
      { name: 'Sąsiad z posesji obok', motive: 'Toczy wieloletnie spory prawne o miedzę i hałasujące w nocy quady, którymi ofiara urządzała pijackie rajdy.' },
      { name: 'Przewodnik Tatrzański', motive: 'Nienawidził dewelopera za niszczenie tatrzańskiej przyrody. Posiada klucze do szlabanów leśnych. Nosi nietypowy dla mężczyzn rozmiar buta 38.' }
    ],
    correctSuspectIndex: 1, // Katarzyna
    evidenceList: [
      'Zeznania górskiego kłusownika potwierdzające obecność ofiary w lesie.',
      'Rzymska moneta sklasyfikowana jako historyczny artefakt skradziony z muzeum.',
      'Geologiczny ślad tatrzańskiego błota w aucie żony skorelowany z logowaniem BTS.',
      'Notatka służbowa z przesłuchania pracowników o kłótni w biurze dewelopera.',
      'Fakt posiadania przez przewodnika górskiego butów o rozmiarze 38.'
    ],
    correctEvidenceIndex: 2,
    solvedMessage: 'Znakomita praca operacyjna. Ślady małych butów, kłamstwo w sprawie logowania telefonu na skraju Parku Narodowego oraz granitowe błoto w samochodzie bezsprzecznie uziemiły Katarzynę. Denar zostawiony w ustach zmarłego był chłodno zaplanowaną zemstą za zdrady i upokorzenia.'
  },
  {
    id: 'case_2', title: 'Zapis w Testamencie', type: 'Dramat Prawniczy', difficulty: 'Wysoka', reward: 600, minRankLevel: 0,
    intro: 'NOTATKA OPERACYJNA: Prestiżowa kancelaria prawna w biurowcu Rondo 1 w Warszawie. Janusz W., 68-letni partner zarządzający, osuwa się martwy na swoje mahoniowe biurko punktualnie o 8:15 rano. Oficjalna wersja zarządu to zawał serca. Technik kryminalistyki wyczuł w niedopitej filiżance kawy charakterystyczny, słodkawy zapach gorzkich migdałów zwiastujący kwas pruski (cyjanowodór). Analiza biurokratyczna wykazała, że kilkanaście godzin przed śmiercią ofiara kazała notariuszowi nanieść drastyczne poprawki w testamencie, zostawiając dotychczasowych spadkobierców z niczym.',
    clues: [
      'Protokół toksykologiczny: Cyjanek potasu w stężeniu śmiertelnym dodano bezpośrednio do czarnej kawy. Espresso zaparzono o 8:00 z profesjonalnego ekspresu w zamkniętym aneksie gabinetu, do którego dostęp zabezpieczony był kartą zbliżeniową.',
      'Zapis z monitoringu i systemu HR: Asystentka Monika, do której obowiązków należało parzenie kawy, tego jednego dnia nie stawiła się w biurze – o 7:30 rano wysłała maila z prośbą o urlop na żądanie.',
      'Analiza cywilnoprawna: Zmieniony dokument testamentowy całkowicie wydziedziczał jedynego syna ofiary, alokując 100% udziałów (wartych kilkadziesiąt milionów) na poczet nowo powstałej fundacji charytatywnej.'
    ],
    hint: 'Asystentka fizycznie nie wiedziała jeszcze o własnym zwolnieniu z pracy, gdyż dokumenty leżały w kadrach, więc morderstwo z zemsty tego ranka traci logikę. Szukaj osoby, która z dnia na dzień zbankrutowała w świetle prawa i mogła być zdesperowana, aby nowy testament nigdy nie wszedł w obieg.',
    labItem: 'Częściowo nadpalony niedopałek prestiżowego kubańskiego cygara zabezpieczony na klatce schodowej przy tylnym wejściu pożarowym.',
    labCost: 300,
    labResult: 'Zaawansowane profilowanie genetyczne (analiza STR) DNA wyizolowanego ze śliny na ustniku cygara wykazuje 99.9% zgodności z profilem bezpośredniego krewnego zmarłego w linii męskiej. Asystentki i prawnicy konkurencji zostają definitywnie wykluczeni z grona palaczy na tej klatce.',
    suspects: [
      { name: 'Asystentka Monika', motive: 'Przygotowano dla niej zwolnienie dyscyplinarne (oficjalnie dokumenty nie zostały jej jeszcze doręczone).' },
      { name: 'Konkurencyjny Mecenas', motive: 'Prowadził bezpardonową wojnę o przejęcie najbogatszych klientów korporacyjnych zmarłego.' },
      { name: 'Piotr (Syn ofiary)', motive: 'Dowiedział się o całkowitym wydziedziczeniu. Prowadzi wystawny tryb życia i jest winny niebezpiecznym lichwiarzom ponad 2 miliony złotych.' },
      { name: 'Była Żona', motive: 'Toczyła przedłużające się sprawy sądowe o podział zysków z wczesnych lat działania kancelarii.' },
      { name: 'Sprzątaczka', motive: 'Posiadała uniwersalną kartę dostępu Master, co dawało jej nieograniczony dostęp do ekspresu i gabinetu rano.' }
    ],
    correctSuspectIndex: 2, // Piotr
    evidenceList: [
      'Logi systemu HR udowadniające nieobecność asystentki w biurze.',
      'Szkic nowego testamentu wskazujący fundację jako jedynego spadkobiercę.',
      'Bezbłędny profil DNA syna zidentyfikowany na niedopałku cygara przy tylnym wejściu pożarowym.',
      'Zabezpieczone odciski palców sprzątaczki na uchwycie ekspresu ciśnieniowego.',
      'Groźby karalne wypowiadane przez konkurencyjnego mecenasa zarejestrowane na dyktafonie ofiary.'
    ],
    correctEvidenceIndex: 2,
    solvedMessage: 'Rewelacyjna dedukcja detektywie. Piotr dowiedział się o zmianie testamentu od przekupionego aplikanta w notariacie. Zakradł się wcześnie rano tylnym wejściem pożarowym, odpalił z nerwów cygaro na klatce, wszedł do gabinetu i dolał trucizny do kawy. Zrobił to, zanim zaktualizowany akt notarialny zdążył zostać procesowo wprowadzony do obrotu.'
  },
  {
    id: 'case_3', title: 'Krew na Śródce', type: 'Miejski Kryminał', difficulty: 'Średnia', reward: 450, minRankLevel: 1,
    intro: 'RAPORT KRYMINALISTYCZNY: Śródka, Poznań. W bocznej alejce za muralem odnaleziono zmasakrowane ciało 40-letniego właściciela modnej restauracji fusion. Złodziej zabrał portfel ofiary, próbując upozorować typowy rozbój z użyciem siły. Jednakże, lekarz medycyny sądowej obecny na miejscu odrzuca ten motyw. Uwagę techników zwraca precyzyjny, geometryczny i niezwykle ciężki charakter pęknięcia kości potylicznej czaszki, sugerujący użycie narzędzia zbrodni o nietypowej dla ulicznych bójek specyfikacji fizycznej.',
    clues: [
      'Analiza cybernetyczna sprzętu: Z chmury iCloud powiązanej z rozbitym telefonem ofiary wyciągnięto ostatnią zapisaną wiadomość SMS do dłużnika: "Nie mam tych pieniędzy, poczekaj tydzień. Te twoje zagraniczne odżywki i podejrzane proszki to syf, nikomu tego tu nie wcisnę".',
      'Raport patologa: Przyczyną nagłego zgonu było pojedyncze, miażdżące uderzenie w potylicę tępym narzędziem. Kształt rany jest charakterystyczny – to głębokie półkole, które dziwnie kończy się absolutnie płaskim spodem, co wyklucza tradycyjne kije bejsbolowe, rurki hydrauliczne czy młotki.',
      'Notatka z wywiadu środowiskowego: Śledczy ustalili, że żona denata ukrywała głośny romans z jednym z wytypowanych przez policję podejrzanych. Mężczyzna ten był wielokrotnie widywany pod jej domem, i nigdy nie rozstawał się z potężną, wypchaną ciężkim żelastwem sportową torbą podróżną, którą zawsze woził na tylnym siedzeniu auta.'
    ],
    hint: 'Skup się na fizycznym profilu narzędzia zbrodni. Półokrągła, żeliwna kula ścięta płasko u podstawy, ważąca dziesiątki kilogramów... Pistolet czy nóż szefa kuchni nijak się mają do tak brutalnych obrażeń miażdżących.',
    labItem: 'Odprysk czarnej, utwardzonej gumy technicznej zabezpieczony pincetą w fałdach marynarki przygniecionego ciała.',
    labCost: 300,
    labResult: 'Analiza materiałoznawcza i widmo spektroskopowe potwierdzają, że polimer to fragment powłoki ochronnej z poliuretanu, powszechnie stosowanej przy odlewaniu profesjonalnych, żeliwnych odważników treningowych typu Kettlebell (waga szacowana: 24 kg).',
    suspects: [
      { name: 'Diler (Krystian)', motive: 'Ogromne długi zmarłego za nielegalne substancje pobudzające wprowadzane do lokalu. Krystian jest bezwzględny, nosi broń palną i kastety.' },
      { name: 'Konkurent z sąsiedniej restauracji', motive: 'Chora rywalizacja o klientów. Zawsze nosi przy sobie luksusowy, stalowy zestaw japońskich noży szefa kuchni w aluminiowym neseserze.' },
      { name: 'Trener Personalny', motive: 'Niekontrolowana agresja wywołana sterydami oraz romans z żoną ofiary. Zawsze wozi w samochodzie ciężkie żeliwne odważniki Kettlebells do treningów plenerowych z klientami.' },
      { name: 'Lichwiarz', motive: 'Odzyskiwanie gigantycznej pożyczki. Do rutynowej windykacji długów wykorzystuje aluminiowy kij bejsbolowy.' },
      { name: 'Agresywny Biegacz', motive: 'Chuligańska awantura drogowa – pokłócił się z ofiarą o zablokowany luksusowym autem chodnik tuż przed godziną śmierci restauratora.' }
    ],
    correctSuspectIndex: 2, // Trener
    evidenceList: [
      'Kopia wiadomości SMS o rosnących długach za substancje psychoaktywne.',
      'Dowód z autopsji wskazujący na rany zadane przez żeliwny odważnik Kettlebell w połączeniu z odpryskiem polimeru z ubrań ofiary.',
      'Raport o zabezpieczonym zestawie noży gastronomicznych pokrytych niezidentyfikowaną krwią.',
      'Analiza uderzeń kijem bejsbolowym sporządzona przez biegłego z zakresu balistyki.',
      'Fakt zniknięcia portfela mający potwierdzić motyw rabunkowy w tej dzielnicy.'
    ],
    correctEvidenceIndex: 1,
    solvedMessage: 'Celny strzał. Zwykły nóż czy drewniany kij z pewnością nie zostawiłyby tak specyficznej, półokrągłej rany z płaskim spodem. Odprysk poliuretanowej gumy był gwoździem do trumny z mosiądzu. Trener personalny wpadł w sterydową furię i użył 24-kilogramowego odważnika jako improwizowanej broni obuchowej.'
  },
  {
    id: 'case_4', title: 'Tragiczny Build', type: 'Cyber-Thriller', difficulty: 'Trudna', reward: 650, minRankLevel: 1,
    intro: 'SYGNATURA AKT CYBER: 014/VC/2026. Klaustrofobiczna i lodowata serwerownia poznańskiego startupu finansowego. Ciało Głównego Inżyniera (Senior Developera) wciśnięte między szafy krosownicze. Brak nagrań z monitoringu wewnętrznego zmusza wydział do analizy logów zdalnych. Zabezpieczone serwery rejestrują przerażający ciąg zdarzeń: dokładnie o godzinie 01:14 (szacowany czas zgonu na podstawie temperatury ciała), z wewnątrz sieci wywołano nieautoryzowane wdrożenie wadliwego kodu bezpośrednio na platformę Vercel (Production Deploy), łamiąc wszelkie pipeline\'y bezpieczeństwa i odcinając dostęp milionom użytkowników platformy.',
    clues: [
      'Analiza pliku źródłowego z GitHuba: Narzędzia kryminalistyczne potwierdzają, że plik, który w ułamku sekundy zniszczył produkcję, posiadał banalny, wręcz amatorski błąd składniowy – zduplikowaną klamrę. Serwery kompilujące zwróciły log o treści: "Transform failed with 1 error: Unexpected }".',
      'Wywiad środowiskowy (IT): Zespół zmarłego używa zautomatyzowanych rygorystycznych linterów (Prettier/ESLint), które blokują tego typu usterki. Wyjątkiem w korporacji jest jedna, uparta osoba, która z braku doświadczenia modyfikuje kod bezpośrednio w notatniku tekstowym, notorycznie wywołując katastrofy z niedomkniętymi znakami.',
      'Odzyskane dane komunikatora: Na firmowym kanale Slack ofiara napisała przed północą wiadomość do zarządu: "Mam dość ignorancji tego dzieciaka. Jutro rano wyrzucam go dyscyplinarnie, nie potrafi nawet usunąć podwójnej klamry na końcu funkcji".'
    ],
    hint: 'Zabójca spanikował i próbował wykorzystać konsolę do wdrożenia zepsutego kodu, aby zatrzeć ślady morderstwa wywołaniem globalnej awarii. Szukaj osoby, która nie korzysta z profesjonalnych narzędzi, pisze w notatniku i ma historycznie udokumentowany, powtarzający się problem z klamrami w kodzie.',
    labItem: 'Pokryta potem i mikroskopijnymi śladami krwi, profesjonalna klawiatura mechaniczna leżąca na zasilaczu UPS w strefie zero serwerowni.',
    labCost: 300,
    labResult: 'Laboratorium daktyloskopijne, przy użyciu proszku magnetycznego, wyizolowało wyraźny odcisk palca naniesiony pod ogromnym naciskiem dokładnie na klawisz "Shift" oraz na klawisz prawego nawiasu klamrowego "}". Wzór linii papilarnych kategorycznie wyklucza zamordowanego inżyniera.',
    suspects: [
      { name: 'Project Manager', motive: 'Zmarły inżynier swoim perfekcjonizmem znacząco opóźniał oddanie projektu klientowi. PM jednak zupełnie nie zna technologii i nie wiedziałby nawet jak uruchomić terminal.' },
      { name: 'Cyber-Włamywacz', motive: 'Wielomilionowa kradzież wrażliwych baz danych firmy z danymi klientów VIP. Według analityków SIEM atak przeprowadzano w całości zdalnie, rutując IP z terytorium Chin.' },
      { name: 'UX Designer', motive: 'Agresywne kłótnie z ofiarą o notoryczne ignorowanie wytycznych graficznych dotyczących palety barw i nieprawidłowych gradientów w arkuszach CSS.' },
      { name: 'Stażysta Frontend', motive: 'Panicznie bał się zwolnienia z pierwszej pracy w IT. Znany w zespole z tego, że ignoruje ostrzeżenia IDE, pisze ręcznie i regularnie wkleja zepsute klamry, przez co wywalał już w przeszłości środowiska dev.' },
      { name: 'DevOps Engineer', motive: 'Długotrwały, toksyczny konflikt o zarządzanie dostępami (prawa ROOT) do infrastruktury chmurowej stwarzający zagrożenie dla pozycji w firmie.' }
    ],
    correctSuspectIndex: 3, // Stażysta
    evidenceList: [
      'Logi analizy zagrożeń wykazujące zmasowany ruch sieciowy IP pochodzący z Chin.',
      'Potwierdzony technicznie brak elementarnej wiedzy do modyfikacji kodu źródłowego u Managera.',
      'Daktyloskopijny dowód z klawiatury – odcisk palca stażysty pozostawiony pod wpływem silnego stresu bezpośrednio na klamrze zamykającej "}".',
      'Prawa ROOT do chmury obliczeniowej przydzielone inżynierowi DevOps.',
      'Błędy w plikach CSS powodujące nieczytelność strony dla osób niedowidzących.'
    ],
    correctEvidenceIndex: 2,
    solvedMessage: 'Znakomita analiza danych. Zdesperowany stażysta, wiedząc, że o świcie zostanie wyrzucony z wilczym biletem, przyszedł błagać szefa o litość. Kiedy ten odmówił, stażysta użył siły fizycznej. W szaleńczej panice próbował wepchnąć losowy kod do repozytorium, by upozorować awarię krytyczną odwracającą uwagę. Stres i brak linterów zadecydowały o wciśnięciu zduplikowanej klamry "}", co pozostawiło fizyczny ślad na klawiaturze i fatalny komunikat w logach narzędzia Vercel. Awans masz w kieszeni.'
  },
  {
    id: 'case_5', title: 'Tajemnica Domków nad Morzem', type: 'Zbrodnia Zuchwała', difficulty: 'Trudna', reward: 700, minRankLevel: 2,
    intro: 'NOTATKA INSPEKTORA WIDMO: Głucha, po-sezonowa zima w nadmorskiej miejscowości wypoczynkowej Żydowo. W luksusowym, opuszczonym domku inwestycyjnym doszło do rzadko spotykanej, zuchwałej i precyzyjnej kradzieży bezcennych akt notarialnych oraz planów zagospodarowania przestrzennego. Analiza bezpieczeństwa wykazała, że ryglowane zamki antywłamaniowe oraz pancerne drzwi frontowe pozostały w stanie nietkniętym i zaplombowanym. Jedyną drogą infiltracji i ucieczki okazał się wciśnięty głęboko we framugę pod sufitem wąziutki lufcik wentylacyjny, którego szerokość wprawiła techników w osłupienie.',
    clues: [
      'Pomiary fizyczne wejścia: Eksperci techniczni przeprowadzili symulację gabarytową – okno, przez które z gracją wślizgnął się sprawca, było niezwykle ciasne i wąskie. Oszacowano, na podstawie układu kości barkowych, że zdesperowany włamywacz musiał być szczupły, sprawny i nie mógł ważyć ani grama więcej niż 86 kg, bo zaklinowałby się w ramie na amen.',
      'Porzucony dokument: Obok rozsypanej na posadzce ziemi z butów, technicy policyjni podnieśli bardzo precyzyjnie rozpisany plan treningowo-dietetyczny z licznikiem kilokalorii. Z odręcznych notatek na marginesach wynikało czarno na białym, że właściciel rozpiski poddał się w ostatnich miesiącach morderczemu wyzwaniu – za cel postawił sobie zejście z wysokiej wagi 98 kg na wymarzone, odtłuszczone 85 kg.',
      'Bodziec zapachowy w pokoju: Pierwsi funkcjonariusze interwencyjni raportowali w protokole, że w zamkniętym, dusznym pokoju z sejfem zamiast zapachu morskiej bryzy długo unosił się niezwykle intensywny, chemiczny aromat potu zmieszanego z syntetyczną, owocową odżywką białkową.'
    ],
    hint: 'Zwykły chudy włamywacz nie gubi planów treningowych. Z kolei otyły inwestor fizycznie by się udusił we framudze okna. Poszukaj osoby, u której upór i drakońska redukcja ogromnej wagi zbiegły się w czasie, pozwalając na wykonanie tak brawurowego fizycznie numeru.',
    labItem: 'Kropla gęstego, zaschniętego potu zabezpieczona na plastikowej ramie ciasnego lufcika okiennego.',
    labCost: 300,
    labResult: 'Częstotliwość analizy spektrometrycznej oraz chromatografia cieczowa (HPLC) bezlitośnie udowodniły, że kwas mlekowy w wydzielinie potowej zmieszany był z gigantycznym stężeniem kreatyny i ciał ketonowych – markerów biologicznych występujących wyłącznie u kulturystów znajdujących się w stanie długotrwałej, rygorystycznej redukcji tkanki tłuszczowej.',
    suspects: [
      { name: 'Krystian (Drobny Złodziejaszek)', motive: 'Seryjny, lokalny włamywacz z wielokrotnymi wyrokami. Waży zaledwie 70 kg, z natury ektomorfik, który w swoim życiu nie przekroczył progu profesjonalnej siłowni.' },
      { name: 'Konkurencyjny Inwestor', motive: 'Zależało mu w pełni strategicznie na zdobyciu tajnego wglądu do rzutów i akt własności pobliskich gruntów. Mężczyzna jest jednak klinicznie otyły i waży blisko 120 kg przy rozmiarze ubrań XXL.' },
      { name: 'Krzysztof (Zmotywowany Bywalec Siłowni)', motive: 'Niesamowicie zdeterminowany na swój cel. Od połowy listopada wprowadził brutalną dietę i schudł z masy 98 kg na stabilne 85 kg. Miał silny prywatny motyw do sprawdzenia papierów gruntowych w tych domkach.' },
      { name: 'Samotny Plażowicz', motive: 'Notorycznie i podejrzanie kręcił się wokół opuszczonych posesji po zmroku, argumentując policji, że testuje nowy model wykrywacza metali.' },
      { name: 'Lokalny Stróż Nocny', motive: 'Zarabia najniższą krajową i tonie w niespłaconych pożyczkach z tzw. parabanków. Jako szef lokalnej agencji ochrony dysponuje legalnie pękiem kluczy-masterów otwierających każde frontowe drzwi w ośrodku.' }
    ],
    correctSuspectIndex: 2, // Krzysztof
    evidenceList: [
      'Pęk legalnych kluczy Master u stróża czyniący przedzieranie się przez lufcik karkołomnym absurdem.',
      'Naturalnie niska, wyniszczona waga Krystiana całkowicie przecząca rozpisanym morderczym dietom.',
      'Biegła medycyna sportowa łącząca pot nasycony kreatyną z udokumentowanym, gigantycznym spadkiem wagi Krzysztofa z 98 na 85 kg, co precyzyjnie wpasowało go w matematyczne ramy okna.',
      'Skrajnie wysokie BMI i waga 120 kg inwestora uniemożliwiające umieszczenie nawet barku w oknie.',
      'Odnaleziony sprzęt elektroniczny zakwalifikowany przez techników jako cywilny wykrywacz metali z zardzewiałą cewką.'
    ],
    correctEvidenceIndex: 2,
    solvedMessage: 'Znakomity tok rozumowania i rzetelne wnioskowanie, detektywie. Ostra ambicja na zrzucenie kilogramów przyniosła Krzysztofowi podwójny, niespodziewany w skutkach efekt – wypracował formę życia i co najważniejsze, uzyskał absolutnie graniczne parametry klatki piersiowej, które umożliwiły mu karkołomne prześlizgnięcie się przez wąski lufcik wentylacyjny z dokumentami w zębach. Gdyby owego dnia ważył choćby jeden kilogram więcej, udusiłby się w ramie na miejscu zbrodni.'
  },
  {
    id: 'case_6', title: 'Morderstwo na Jeżycach', type: 'Spisek Deweloperski', difficulty: 'Ekspert', reward: 900, minRankLevel: 3,
    intro: 'AKTA SPECJALNE WYDZIAŁU ZABÓJSTW: Środek nocy, pulsujące światła radiowozów na bruku pod masywnym, posępnym gmachem Urzędu Skarbowego Poznań-Jeżyce. Na betonowych schodach leży martwe ciało bezlitosnego naczelnika wydziału, człowieka słynącego z pogardy wobec obywateli i cynicznego podejścia do przepisów. Zuchwały morderca nie tylko zabił, ale w napadzie szału wdarł się do biura denata. Technicy zabezpieczyli na dębowym blacie dosłownie zmielone w dłoniach, podarte na mikroskopijne skrawki prywatne wnioski o przydział mieszkań społecznych w systemie TBS. Oczami policji stają się obiektywy kamer miejskiego monitoringu, które rejestrują potężny chaos na drogach ewakuacyjnych wokół urzędu.',
    clues: [
      'Ekspertyza ruchu drogowego (ITD): Analitycy z monitoringu z ulicy Kraszewskiego prześledzili trajektorie dwóch aut, które wyjechały z piskiem opon z miejsca morderstwa równocześnie. Pierwszy to luksusowy, aerodynamiczny i cichy hybrydowy sedan Lexus GS 450h. Drugi pojazd to stary, potężny, amerykański Ford Maverick napędzany wolnossącym silnikiem 3.0 V6 połączonym z klasyczną, bardzo leniwą, automatyczną skrzynią biegów.',
      'Wywiad z naocznym świadkiem akustycznym: Mieszkaniec poddasza sąsiedniej kamienicy nie widział aut w mroku, ale zeznał pod przysięgą na protokół, że ryk silnika uciekającego mordercy dudnił bardzo nietypowo. Zeznał, że słyszał "głośny, wręcz irytujący wibrujący rezonans blachy, który włączał się i wyłączał dokładnie pod specyficznym obciążeniem silnika".',
      'Kontrola zatrzymanego Lexusa: Patrol prewencji zatrzymał Lexusa na blokadzie 5 przecznic dalej. Manometr policji wskazał pedantycznie utrzymane ciśnienie 2.7 bar w oponach. Kierowca Lexusa na przesłuchaniu fanatycznie udowadnia, że komputer pokazuje mu w jeździe miejskiej zaledwie 7.9 l/100km, podczas gdy z ręcznych wyliczeń pod dystrybutorem wychodzi mu 8.2 l/100km, dowodząc, że nigdy nie "wdepnąłby gazu w podłogę", aby uciekać z miejsca zbrodni z piskiem opon.'
    ],
    hint: 'Zintegruj wiedzę z mechaniki pojazdowej i profilowania psychologicznego. Wymuskany układ hybrydowy generuje zupełnie inne spektrum fal dźwiękowych niż stary, widlasty silnik benzynowy V6 o pojemności 3 litrów. Przypomnij sobie legendarny motoryzacyjny problem – specyficzne pasmo rezonansu blachy osłonowej pojawiające się tylko w starych Fordach między konkretnymi obrotami.',
    labItem: 'Kawałek mocno osmolonego, plecionego przewodu izolacyjnego termicznego, wylot z zaworu recyrkulacji spalin (EGR), wyrwany z uchwytów i odnaleziony na asfalcie drogi ucieczkowej.',
    labCost: 300,
    labResult: 'Identyfikacja z katalogami części OEM oraz oficjalna ekspertyza serwisu autoryzowanego potwierdzają na 100%, że część nie posiada homologacji Lexusa. To rzadki komponent montowany seryjnie wokół kolektora w amerykańskich konstrukcjach Forda Mavericka (roczniki 2001-2004). Pęknięcie i poluzowanie tej konkretnej osłony zaworu wywołuje wysoce powtarzalny akustyczny rezonans wydechu występujący zawsze i wyłącznie w paśmie 1400 do 2300 obrotów na minutę (RPM).',
    suspects: [
      { name: 'Kierowca Lexusa (Kamil)', motive: 'Spanikował i uciekał po nocach, by ukryć rzekome oszustwa podatkowe przed planowaną na rano skrupulatną kontrolą Urzędu Skarbowego Jeżyce.' },
      { name: 'Agresywny Radny Osiedlowy', motive: 'Zablokowano mu ogromną dotację na budowę kontrowersyjnych zwężeń jezdni i ławek. Formalnie nie posiada prawa jazdy, a w nocy jeździ profesjonalną kolarzówką szosową.' },
      { name: 'Właściciel Mavericka (Krzysztof)', motive: 'Zdesperowany narzeczony, którego bezczelnie i niesprawiedliwie pozbawiono marzeń, gdy zmarły urzędnik własnoręcznym podpisem cofnął jego wieloletni wniosek o przydział mieszkania w nowoczesnym budynku TBS.' },
      { name: 'Deweloper z Podolan', motive: 'Multimilioner uwikłany w patologiczne spory o nielegalnie budowane wieżowce w strefach chronionych. Na wszystkie spotkania i imprezy lata komercyjnie wynajmowanym helikopterem z wynajętym prywatnym pilotem.' },
      { name: 'Przestraszony Przechodzień', motive: 'Osoba w kryzysie bezdomności, znaleziona pijaną śpiącą w krzakach vis-a-vis urzędu skarbowego. Skrajnie niefortunny zbieg okoliczności.' }
    ],
    correctSuspectIndex: 2, // Właściciel Mavericka (Krzysztof)
    evidenceList: [
      'Statystyki z kalkulatora spalania pokładowego hybrydowego Lexusa dyskwalifikujące jego gwałtowną, brawurową ewakuację spod gmachu.',
      'Fizyczne powiązanie odrzuconych wniosków o TBS i motywu zemsty ze znalezionym przy zwłokach pękniętym, głośno rezonującym osprzętem z amerykańskiego V6.',
      'Książka lotów i transpondery helikoptera wykluczające obecność bogatego dewelopera w ciasnych uliczkach Jeżyc.',
      'Sygnał GPS roweru szosowego radnego umieszczający go poza promieniem logowania stacji bazowych GSM w rejonie morderstwa.',
      'Cyfrowe taśmy z monitoringu miejskiego potwierdzające jedynie obecność śpiącego pieszego w pobliskim parku.'
    ],
    correctEvidenceIndex: 1,
    solvedMessage: 'Zimno, technicznie i bezlitośnie w punkt, oficerze. Skrajna frustracja Krzysztofa i chęć zbudowania nowej rodziny na stabilnym gruncie sięgnęła zenitu po aroganckim, urzędowym odrzuceniu wymarzonego mieszkania TBS, a całą życiową wściekłość przelał on brutalnie na szyderczego urzędnika. Choć w ciemnościach dwa nowoczesne pojazdy mogłyby zmylić niedoświadczonych funkcjonariuszy drogówki, to zjawiska akustyki inżynieryjnej bywają niepodważalne. Potężny rezonans fal dźwiękowych od 1400 do 2300 RPM emitowany z układu EGR amerykańskiej widlastej szóstki wydał sprawcę kategorycznie. Fizyka samochodowa wygrała z kłamstwami.'
  },
  {
    id: 'case_7', title: 'ARCHIWUM X: Złoty Bootloop', type: 'Sprawa Beznadziejna', difficulty: 'Niemożliwa', reward: 1500, minRankLevel: 4,
    intro: 'STATUS: SPRAWA KLAUFULOWANA, GRYF: ŚCIŚLE TAJNE. Teczka wędrująca od lat między wydziałami do spraw cyberterroryzmu Archiwum X. Dotyczy ona zuchwałej operacji przejęcia tożsamości kluczowych urzędników i przelania gigantycznych kwot przez siatki słupów do rajów podatkowych. Podczas operacji o kryptonimie "Czarna Burza", oddziały taktyczne zabezpieczyły na podziemnej serwerowni potężnego pasera tylko jeden materialny dowód rzeczowy, który przetrwał wymazanie termiczne. Był to zablokowany, sprzętowo uszkodzony smartfon – jedyny klucz mogący zdemaskować tożsamość geniusza, który to wszystko wyreżyserował w cieniu.',
    clues: [
      'Inżynieria wsteczna urządzenia: Urządzenie leżące przed analitykami to stosunkowo stary, aluminiowy smartfon Apple iPhone 7. W pamięci NVRAM zakodowano informację, że przed zaszyfrowaniem telefon operował z uporem maniaka na przestarzałym, dziurawym i niewspieranym oficjalnie już przez producenta systemie operacyjnym w wersji iOS 15.8.8.',
      'Krytyczna awaria sprzętowa: Logi diagnostyczne układu zasilania Tristar raportują, że z powodu zużycia komórek pamięci NAND smartfon wpadł w przerażający cykl nieskończonego restartowania – znany potocznie na forach jako "bootloop". Na ekranie wyświetla się jedynie białe logo Apple, które gaśnie po kilkunastu sekundach i proces rusza od nowa, nie dając absolutnie żadnego dostępu do systemu plików czy procesora.',
      'Kapitulacja certyfikowanych inżynierów: Standardowe procedury Apple używane przez policję (program Finder na macOS) zmuszają takie uceglone urządzenia do przejścia w tryb serwisowy Recovery/DFU i wymuszają tzw. twardy Restore. Skutkuje to całkowitym i nieodwracalnym bit po bicie zniszczeniem wszystkich kluczowych danych użytkowych. Sprawa byłaby zamknięta i wrzucona do szafy, gdyby nie fakt, że ktoś ostatecznie po cichu ominął serwery uwierzytelniające z Cupertino, podbijając paczki instalacyjne, wykonując wybitnie niebezpieczną instrukcję wgrania softu z dyrektywą zachowania prywatnych danych tzw. "Retain User Data". Odzyskał tym samym klucze RSA, ukradł zdjęcia, wyczyścił rachunki z gotówki po czym zaszył urządzenie w ścianie.'
    ],
    hint: 'Żaden profesjonalny, szanujący się szef grupy hackerskiej w garniturze za 20 tysięcy nie będzie marnował cennego czasu i umiejętności na wskrzeszanie leciwego, kapryśnego iPhone 7, używając skompilowanych po chińsku darmowych narzędzi. Zwykły, zestresowany złodziej również potrafi co najwyżej odsprzedać sprzęt na tzw. "części i zbitą szybkę". Gdzieś w Wielkopolsce (np. w Poznaniu) żyje prywatny hobbysta i entuzjasta, który z potężnego uporu samodzielnie diagnozował ten konkretnie model na tym systemie bez wymazywania z niego zdjęć (Retain Data), opanowując usterkę przy pomocy kombajnu oprogramowania zwanego 3uTools zainstalowanego na stacjonarnym domowym "Blaszaku" (PC Windows).',
    labItem: 'Klon binarny na poziomie sektorów ze skonfiskowanego, potężnego twardego dysku talerzowego (HDD 2TB) wydobytego ze stacjonarnego komputera podejrzanego "słupa" w bloku z wielkiej płyty, opartego o system operacyjny Microsoft Windows.',
    labCost: 300,
    labResult: 'Cicha weryfikacja sum kontrolnych oprogramowania diagnostycznego przez agentów Interpolu w dolinie krzemowej i samej siedzibie Cupertino bezlitośnie wskazuje prawdę: krytyczne pakiety dekompresji (tzw. shsh blobs i pliki IPSW podpisane przez serwery) oraz logi wgrania systemu operacyjnego za pośrednictwem "Flash & JB" omijając procedurę awaryjną Apple, pochodzą fizycznie z pliku dziennika narzędzia 3uTools zapisywanego z uporem maniaka pod konkretną i unikatową cywilną ścieżką w systemie Windows: "C:/Users/Krzysztof/AppData/...". Ominięcie zabezpieczeń sprzętowych układu A10 Fusion nastąpiło bezpośrednio z tego środowiska systemowego.',
    suspects: [
      { name: 'Krzysztof z Poznania', motive: 'Prywatny pasjonat, ukryty hobbysta-informatyk. Chwalił się kiedyś bliskim na zamkniętych czatach, że po długich zarwanych nocach wygrał heroiczną bitwę z bootloopem we wrednym, zablokowanym sprzętowo iPhonie 7 na archaicznym oprogramowaniu iOS 15.8.8 i przywrócił do życia usunięte pliki. Genialnie oszukał procedury odtwarzania Apple na starym Windowsie przy pomocy nieoficjalnego narzędzia 3uTools.' },
      { name: 'Szef Szajki Hakerów i Przestępczości Zorganizowanej', motive: 'Niewiarygodnie zamożny i bezlitosny. Nienawidzi wolnych technologii. Zawodowo otacza się wyłącznie opłacanymi informatykami używającymi wyłącznie najnowszego, opancerzonego iPhone 15 Pro Max z potrójnym szyfrowaniem, z obrzydzeniem nie dotykając starego, uceglonego złomu wyciągniętego komuś z brudnej kieszeni spod ziemi.' },
      { name: 'Lokalny Cinkciarz (Paser Elektroniki)', motive: 'Złapany podczas nocnego załadunku skrzyń. Skupuje za bezcen kradzione od lombardów i pijaczków zablokowane z iCloud telefony, ale z racji braku elementarnej wiedzy, nie potrafi ich nawet samoczynnie naładować i włączyć do trybu początkowego.' },
      { name: 'Cyniczny Pracownik Autoryzowanego Serwisu', motive: 'Miał dostęp do drogich maszyn, jednak odmawiał jakiejkolwiek próby naprawy i diagnostyki klientom, wyniośle tłumacząc, że w iPhone 7 "płyta główna, kodek i pamięć NAND już dawno zepsuły się na twardo" i należy u nich kupić nowy sprzęt na raty, bezwzględnie zbywając desperatów potrzebujących danych.' },
      { name: 'Zwykły Szary Użytkownik Kawiarni', motive: 'Zupełnie niezwiązany z technologią cywil. Tłumaczył łzawiąc na komendzie, że jego udział w kradzieży plików wynika jedynie z tego, że dziesięć razy błędnie wpisał hasło do swojego chmurowego notesu iCloud, doprowadzając do zablokowania usług, nie mając najmniejszego fizycznego wpływu na środowisko uruchomieniowe układów scalonych telefonu.' }
    ],
    correctSuspectIndex: 0, // Krzysztof z Poznania
    evidenceList: [
      'Stenogramy z podsłuchów udowadniające kategoryczny brak inżynieryjnego pojęcia o układach pamięci operacyjnej u osiedlowego pasera sprzętu z lombardu.',
      'Oficjalna, zdeponowana w archiwum pisemna odmowa jakiejkolwiek ryzykownej autoryzowanej naprawy i wgrywania softu obniżającego wartość przez pracownika drogiego serwisu.',
      'Potwierdzone logami serwerów bezpieczeństwa przypadkowe zawieszenie konta cywilnego AppleID, bez fizycznej możliwości ingerowania z zewnątrz w środowisko NAND.',
      'Raporty jednostek antyterrorystycznych wskazujące na ekskluzywne i wyłącznie nowe terminale operacyjne, zarekwirowane w penthousie bogatego zarządcy grupy przestępczej z pominięciem jakiegokolwiek przestarzałego sprzętu.',
      'Miażdżące i wygenerowane na twardo metadane programu naprawczego 3uTools, wpychające firmware iOS bez formata, bezspornie zagnieżdżone w lokalnym profilu użytkownika "C:/Users/Krzysztof" na skonfiskowanym blaszaku z Windowsem.'
    ],
    correctEvidenceIndex: 4,
    solvedMessage: 'NIEPRAWDOPODOBNE! Wykazałaś się analitycznym zmysłem dedukcji daleko wykraczającym poza standardy śledcze KGP! Rozwiązałaś hermetycznie zamkniętą, czerwoną sprawę z najbardziej elitarnego szczebla Archiwum X, o którą rozbiły się całe sztaby cyberinżynierów w garniturach! Logi z instalacji darmowego oprogramowania flashującego, pozostawione na prywatnym dysku komputera w podkatalogu z precyzyjnie przypisaną nazwą systemową "C:/Users/Krzysztof", stanowiły najpoważniejszy, bezsprzeczny i absolutnie niemożliwy do ręcznego sfałszowania cyfrowy dowód winy. Sukces Krzysztofa w ocaleniu zdjęć i pokonaniu wrednego bootloopa, którym tak się szczycił przed bliskimi, okazał się jednocześnie perfekcyjnym cyfrowym wyrokiem obciążającym jego alibi ponad wszelką, uzasadnioną wątpliwość. Od dzisiaj uchodzisz za absolutną legendę wydziału dowodów niemożliwych. Gratulacje Pani Inspektor.'
  }
];

export default function CrimeMysteries() {
  const { width, height } = useWindowSize();
  
  // Auth & DB State
  const [currentUser, setCurrentUser] = useState(null);
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState('');
  
  // Game Arrays
  const [balance, setBalance] = useState(0);
  const [solvedCases, setSolvedCases] = useState([]);
  const [failedCases, setFailedCases] = useState([]); 
  const [purchasedHints, setPurchasedHints] = useState([]);
  const [purchasedLabs, setPurchasedLabs] = useState([]);
  
  // Lista spraw (bazowe + customowe z DB)
  const [customCases, setCustomCases] = useState([]);
  const allCases = [...DEFAULT_CASES, ...customCases];

  // Admin State
  const [isAdminMode, setIsAdminMode] = useState(false);
  const [adminForm, setAdminForm] = useState({
    title: '', type: 'Włamanie', difficulty: 'Średnia', reward: 300, minRankLevel: 0,
    intro: '', hint: '', labItem: '', labCost: 300, labResult: '', solvedMessage: '',
    clues: '', evidenceList: '', correctSuspectIndex: 0, correctEvidenceIndex: 0,
    s0Name: '', s0Motive: '',
    s1Name: '', s1Motive: '',
    s2Name: '', s2Motive: '',
    s3Name: '', s3Motive: '',
    s4Name: '', s4Motive: ''
  });
  
  // Active Case UI
  const [selectedCase, setSelectedCase] = useState(null);
  const [arrestTarget, setArrestTarget] = useState(null); 
  const [selectedEvidence, setSelectedEvidence] = useState(''); 
  const [caseStatus, setCaseStatus] = useState('open'); 
  const [showConfetti, setShowConfetti] = useState(false);
  const [caseToReopen, setCaseToReopen] = useState(null);

  // --- BAZA DANYCH USERA I SPRAW CUSTOMOWYCH ---
  useEffect(() => {
    const unsubCases = onSnapshot(collection(db, 'crime_cases'), (snap) => {
      const arr = [];
      snap.forEach(doc => arr.push({ id: doc.id, ...doc.data() }));
      setCustomCases(arr);
    });

    if (currentUser && currentUser !== 'admin') {
      const fetchUser = async () => {
        const uRef = doc(db, 'casino_users', currentUser);
        const snap = await getDoc(uRef);
        if (snap.exists()) {
          const d = snap.data();
          setBalance(d.balance || 0);
          setSolvedCases(d.solvedCases || []);
          setFailedCases(d.failedCases || []);
          setPurchasedHints(d.purchasedHints || []);
          setPurchasedLabs(d.purchasedLabs || []);
        }
      };
      fetchUser();
    }
    return () => unsubCases();
  }, [currentUser]);

  const handleAuth = async (isRegister) => {
    if (usernameInput === 'admin' && passwordInput === 'admin') {
      setIsAdminMode(true);
      setCurrentUser('admin');
      return;
    }

    if (usernameInput.length < 3 || passwordInput.length < 3) return setAuthError('Wymagane minimum 3 znaki operacyjne!');
    const uRef = doc(db, 'casino_users', usernameInput);
    const snap = await getDoc(uRef);

    if (isRegister) {
      if (snap.exists()) return setAuthError('Taka tożsamość już figuruje w rejestrze bazy wydziału!');
      await setDoc(uRef, { password: passwordInput, balance: 100, solvedCases: [], failedCases: [], purchasedHints: [], purchasedLabs: [] });
      setCurrentUser(usernameInput); setBalance(100); setSolvedCases([]); setFailedCases([]); setPurchasedHints([]); setPurchasedLabs([]); setAuthError('');
    } else {
      if (!snap.exists() || snap.data().password !== passwordInput) return setAuthError('Błędne poświadczenia bezpieczeństwa!');
      const d = snap.data();
      setCurrentUser(usernameInput); 
      setBalance(d.balance || 0); 
      setSolvedCases(d.solvedCases || []); 
      setFailedCases(d.failedCases || []);
      setPurchasedHints(d.purchasedHints || []);
      setPurchasedLabs(d.purchasedLabs || []);
      setAuthError('');
    }
  };

  // --- LOGIKA WZNOWIENIA ZIMNEJ SPRAWY (ŁAPÓWKA -500 ZŁ) ---
  const confirmReopen = async () => {
    if (balance < 500) {
      alert("Odmawiają współpracy. Brakuje środków na łapówkę operacyjną (-500 zł)!");
      return;
    }
    const newBalance = balance - 500;
    const newFailed = failedCases.filter(id => id !== caseToReopen.id);
    
    const uRef = doc(db, 'casino_users', currentUser);
    await updateDoc(uRef, { balance: newBalance, failedCases: newFailed });
    
    setBalance(newBalance); 
    setFailedCases(newFailed);
    setCaseToReopen(null);
    alert(`Sukces. Przekazano fundusze pod stołem. Akta referencyjne ${caseToReopen.id.toUpperCase()} zostały oficjalnie i po cichu wykreślone z archiwum Zimnych Spraw. Możesz podjąć śledztwo na nowo.`);
  };

  // --- LOGIKA NAKAZU ARESZTOWANIA (1 SZANSA) ---
  const confirmArrest = async () => {
    if (!arrestTarget || selectedEvidence === '') return alert("Uchybienie formalne: Musisz wybrać powiązany dowód z listy operacyjnej, by złożyć uzasadniony wniosek do prokuratora!");
    
    const uRef = doc(db, 'casino_users', currentUser);
    const isSuspectCorrect = arrestTarget.index === selectedCase.correctSuspectIndex;
    const isEvidenceCorrect = parseInt(selectedEvidence, 10) === selectedCase.correctEvidenceIndex;

    if (isSuspectCorrect && isEvidenceCorrect) {
      setCaseStatus('solved');
      setShowConfetti(true);
      const audio = new Audio('https://cdn.pixabay.com/audio/2021/08/09/audio_417ca36b2b.mp3');
      audio.volume = 0.5; audio.play().catch(()=>{});

      const newBalance = balance + selectedCase.reward;
      const newSolvedCases = [...solvedCases, selectedCase.id];
      
      await updateDoc(uRef, { balance: newBalance, solvedCases: newSolvedCases });
      setBalance(newBalance); setSolvedCases(newSolvedCases);
      setArrestTarget(null);
    } else {
      const penalty = 200;
      const newBalance = balance - penalty;
      const newFailedCases = [...failedCases, selectedCase.id];
      
      await updateDoc(uRef, { balance: newBalance, failedCases: newFailedCases });
      setBalance(newBalance); setFailedCases(newFailedCases);
      
      setArrestTarget(null);
      setCaseStatus('error');
      
      setTimeout(() => setCaseStatus('open'), 6000);
    }
  };

  const buyHint = async () => {
    if (balance < 50) return alert("Brakuje środków na budżecie operacyjnym na nieoficjalne opłacenie cichego informatora z czarnego rynku (-50 zł)!");
    const newBalance = balance - 50;
    const newHints = [...purchasedHints, selectedCase.id];
    
    const uRef = doc(db, 'casino_users', currentUser);
    await updateDoc(uRef, { balance: newBalance, purchasedHints: newHints });
    
    setBalance(newBalance); setPurchasedHints(newHints);
  };

  const buyLab = async () => {
    if (balance < selectedCase.labCost) return alert(`Nadzwyczaj kosztowna i priorytetowa operacja poza biurokracją. Koszt niezależnego laboratorium wynosi aż ${selectedCase.labCost} zł. Twoje aktualne fundusze są niewystarczające!`);
    const newBalance = balance - selectedCase.labCost;
    const newLabs = [...purchasedLabs, selectedCase.id];
    
    const uRef = doc(db, 'casino_users', currentUser);
    await updateDoc(uRef, { balance: newBalance, purchasedLabs: newLabs });
    
    setBalance(newBalance); setPurchasedLabs(newLabs);
  };

  const closeCase = () => {
    setSelectedCase(null); setArrestTarget(null); setSelectedEvidence(''); setCaseStatus('open'); setShowConfetti(false);
  };

  // --- LOGIKA ADMINA ---
  const handleAdminSubmit = async (e) => {
    e.preventDefault();
    try {
      const suspects = [
        { name: adminForm.s0Name, motive: adminForm.s0Motive },
        { name: adminForm.s1Name, motive: adminForm.s1Motive },
        { name: adminForm.s2Name, motive: adminForm.s2Motive },
        { name: adminForm.s3Name, motive: adminForm.s3Motive },
        { name: adminForm.s4Name, motive: adminForm.s4Motive }
      ];
      
      const newCase = {
        title: adminForm.title,
        type: adminForm.type,
        difficulty: adminForm.difficulty,
        reward: Number(adminForm.reward),
        minRankLevel: Number(adminForm.minRankLevel),
        intro: adminForm.intro,
        hint: adminForm.hint,
        labItem: adminForm.labItem,
        labCost: Number(adminForm.labCost),
        labResult: adminForm.labResult,
        solvedMessage: adminForm.solvedMessage,
        clues: adminForm.clues.split('\n').filter(l => l.trim() !== ''),
        evidenceList: adminForm.evidenceList.split('\n').filter(l => l.trim() !== ''),
        suspects: suspects,
        correctSuspectIndex: Number(adminForm.correctSuspectIndex),
        correctEvidenceIndex: Number(adminForm.correctEvidenceIndex)
      };

      await addDoc(collection(db, 'crime_cases'), newCase);
      alert('Nowa sprawa pomyślnie zdeponowana w archiwum bazy danych Firebase!');
      
      setAdminForm({...adminForm, title: '', intro: '', clues: '', evidenceList: '', solvedMessage: '', labResult: ''});
    } catch(err) {
      alert('Wystąpił krytyczny błąd wdrożeniowy przy próbie autoryzacji do Firestore: ' + err.message);
    }
  };

  // --- WIDOK ADMINA ---
  if (isAdminMode) {
    return (
      <div className="min-h-screen bg-slate-900 text-slate-200 p-4 sm:p-8 font-mono overflow-y-auto overflow-x-hidden">
        <div className="max-w-4xl mx-auto bg-slate-800 p-5 sm:p-8 rounded border border-emerald-500 shadow-2xl">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8 border-b border-emerald-500 pb-4">
            <h1 className="text-2xl sm:text-3xl font-black text-emerald-400">Panel Tworzenia Akt Operacyjnych</h1>
            <button type="button" onClick={() => { setIsAdminMode(false); setCurrentUser(null); }} className="bg-red-700 hover:bg-red-600 text-white px-4 py-2 font-bold uppercase text-xs rounded">Zamknij Terminal i Wróć</button>
          </div>
          
          <form onSubmit={handleAdminSubmit} className="space-y-6 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
              <div>
                <label className="block text-emerald-500 font-bold mb-1">Tytuł Sprawy (Akta):</label>
                <input required type="text" value={adminForm.title} onChange={e=>setAdminForm({...adminForm, title:e.target.value})} className="w-full bg-slate-900 border border-slate-600 p-2 text-white rounded" />
              </div>
              <div>
                <label className="block text-emerald-500 font-bold mb-1">Typ Sprawy (Gatunek):</label>
                <input required type="text" value={adminForm.type} onChange={e=>setAdminForm({...adminForm, type:e.target.value})} className="w-full bg-slate-900 border border-slate-600 p-2 text-white rounded" />
              </div>
              <div>
                <label className="block text-emerald-500 font-bold mb-1">Trudność (np. Średnia, Trudna, Niemożliwa):</label>
                <input required type="text" value={adminForm.difficulty} onChange={e=>setAdminForm({...adminForm, difficulty:e.target.value})} className="w-full bg-slate-900 border border-slate-600 p-2 text-white rounded" />
              </div>
              <div>
                <label className="block text-emerald-500 font-bold mb-1">Nagroda do Funduszu (zł):</label>
                <input required type="number" value={adminForm.reward} onChange={e=>setAdminForm({...adminForm, reward:e.target.value})} className="w-full bg-slate-900 border border-slate-600 p-2 text-white rounded" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-emerald-500 font-bold mb-1">Wymagana Ranga (0-Krawężnik, 4-Inspektor):</label>
                <input required type="number" min="0" max="4" value={adminForm.minRankLevel} onChange={e=>setAdminForm({...adminForm, minRankLevel:e.target.value})} className="w-full bg-slate-900 border border-slate-600 p-2 text-white rounded" />
              </div>
            </div>

            <div>
              <label className="block text-emerald-500 font-bold mb-1">Wstęp / Notatka Służbowa (długa i profesjonalna):</label>
              <textarea required value={adminForm.intro} onChange={e=>setAdminForm({...adminForm, intro:e.target.value})} className="w-full bg-slate-900 border border-slate-600 p-2 text-white h-24 rounded" />
            </div>

            <div>
              <label className="block text-emerald-500 font-bold mb-1">Ślady na Miejscu Zbrodni (każdy punkt w nowej linii (Enter)):</label>
              <textarea required value={adminForm.clues} onChange={e=>setAdminForm({...adminForm, clues:e.target.value})} placeholder={"Ślad 1...\nŚlad 2..."} className="w-full bg-slate-900 border border-slate-600 p-2 text-white h-24 rounded" />
            </div>

            <div>
              <label className="block text-emerald-500 font-bold mb-1">Wskazówka od informatora (długa, fabularna):</label>
              <textarea required value={adminForm.hint} onChange={e=>setAdminForm({...adminForm, hint:e.target.value})} className="w-full bg-slate-900 border border-slate-600 p-2 text-white h-16 rounded" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 bg-slate-900 p-4 border border-slate-700 rounded">
              <div>
                <label className="block text-blue-400 font-bold mb-1">Zabezpieczony Przedmiot do Labu:</label>
                <input required type="text" value={adminForm.labItem} onChange={e=>setAdminForm({...adminForm, labItem:e.target.value})} className="w-full bg-slate-800 border border-slate-600 p-2 text-white rounded" />
              </div>
              <div>
                <label className="block text-blue-400 font-bold mb-1">Koszt Labu (zł):</label>
                <input required type="number" value={adminForm.labCost} onChange={e=>setAdminForm({...adminForm, labCost:e.target.value})} className="w-full bg-slate-800 border border-slate-600 p-2 text-white rounded" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-blue-400 font-bold mb-1">Wynik Ekspertyzy (oficjalnie i naukowo):</label>
                <textarea required value={adminForm.labResult} onChange={e=>setAdminForm({...adminForm, labResult:e.target.value})} className="w-full bg-slate-800 border border-slate-600 p-2 text-white h-20 rounded" />
              </div>
            </div>

            <div className="bg-slate-900 p-4 border border-slate-700 space-y-4 rounded">
              <h3 className="text-amber-500 font-bold uppercase border-b border-slate-700 pb-2">Lista 5 Podejrzanych</h3>
              {[0,1,2,3,4].map(idx => (
                <div key={idx} className="flex flex-col sm:flex-row gap-2 sm:gap-4">
                  <input required type="text" placeholder={`Imię podejrzanego ${idx}`} value={adminForm[`s${idx}Name`]} onChange={e=>setAdminForm({...adminForm, [`s${idx}Name`]:e.target.value})} className="w-full sm:w-1/3 bg-slate-800 border border-slate-600 p-2 text-white rounded" />
                  <input required type="text" placeholder={`Motyw i rzetelne alibi ${idx}`} value={adminForm[`s${idx}Motive`]} onChange={e=>setAdminForm({...adminForm, [`s${idx}Motive`]:e.target.value})} className="flex-1 bg-slate-800 border border-slate-600 p-2 text-white rounded" />
                </div>
              ))}
            </div>

            <div>
              <label className="block text-emerald-500 font-bold mb-1">Dowody Rzeczowe na Sali Sądowej (dokładnie 5, każdy w nowej linii (Enter)):</label>
              <textarea required value={adminForm.evidenceList} onChange={e=>setAdminForm({...adminForm, evidenceList:e.target.value})} placeholder={"Dowód 0...\nDowód 1...\nDowód 2...\nDowód 3...\nDowód 4..."} className="w-full bg-slate-900 border border-slate-600 p-2 text-white h-32 rounded" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 p-4 bg-red-900/30 border border-red-900 rounded">
              <div>
                <label className="block text-red-400 font-bold mb-1">Indeks Poprawnego Podejrzanego (0 do 4):</label>
                <input required type="number" min="0" max="4" value={adminForm.correctSuspectIndex} onChange={e=>setAdminForm({...adminForm, correctSuspectIndex:e.target.value})} className="w-full bg-slate-900 border border-red-700 p-2 text-white font-bold rounded" />
              </div>
              <div>
                <label className="block text-red-400 font-bold mb-1">Indeks Rozstrzygającego Dowodu (0 do 4):</label>
                <input required type="number" min="0" max="4" value={adminForm.correctEvidenceIndex} onChange={e=>setAdminForm({...adminForm, correctEvidenceIndex:e.target.value})} className="w-full bg-slate-900 border border-red-700 p-2 text-white font-bold rounded" />
              </div>
            </div>

            <div>
              <label className="block text-emerald-500 font-bold mb-1">Przemowa Podsumowująca Sędziego (wiadomość po rozwiązaniu sprawy):</label>
              <textarea required value={adminForm.solvedMessage} onChange={e=>setAdminForm({...adminForm, solvedMessage:e.target.value})} className="w-full bg-slate-900 border border-slate-600 p-2 text-white h-24 rounded" />
            </div>

            <button type="submit" className="w-full bg-emerald-700 hover:bg-emerald-600 text-white font-black py-4 uppercase tracking-widest text-sm sm:text-lg shadow-lg rounded">
              [Zatwierdź i Wyślij Akta na Serwer (Zapis Firebase)]
            </button>
          </form>
        </div>
      </div>
    );
  }

  // --- WIDOK LOGOWANIA (Gracza) ---
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-900 via-gray-900 to-black flex flex-col items-center justify-center p-4 overflow-x-hidden">
        <Link to="/" className="absolute top-6 left-6 text-2xl text-slate-400 hover:text-white transition-colors">← Wróć</Link>
        <Snowfall color="#475569" snowflakeCount={30} style={{ opacity: 0.5 }} />
        <div className="bg-black/60 backdrop-blur-md p-6 sm:p-8 rounded-3xl w-full max-w-sm border border-slate-600 text-center shadow-2xl z-10">
          <h2 className="text-2xl sm:text-3xl font-black text-slate-200 mb-2 uppercase tracking-widest" style={{ fontFamily: 'Georgia, serif' }}>Wydział Śledczy</h2>
          <p className="text-slate-400 text-xs mb-6 uppercase tracking-widest leading-relaxed">System zintegrowany. Podaj identyfikator operacyjny oraz tajne hasło dostępowe.</p>
          <input type="text" value={usernameInput} onChange={e => setUsernameInput(e.target.value)} className="w-full bg-slate-800/50 border border-slate-600 text-white rounded-xl p-3 mb-4 text-center font-mono" placeholder="Identyfikator (Nick z Kasyna)" />
          <input type="password" value={passwordInput} onChange={e => setPasswordInput(e.target.value)} className="w-full bg-slate-800/50 border border-slate-600 text-white rounded-xl p-3 mb-6 text-center font-mono" placeholder="Hasło autoryzacyjne" />
          {authError && <p className="text-red-400 text-sm mb-4 font-bold p-2 bg-red-900/40 rounded border border-red-800">{authError}</p>}
          <div className="flex flex-col sm:flex-row gap-3 sm:gap-4">
            <button type="button" onClick={() => handleAuth(false)} className="flex-1 bg-slate-700 hover:bg-slate-600 text-white font-bold py-3 rounded-xl transition-colors text-xs uppercase tracking-widest">Logowanie</button>
            <button type="button" onClick={() => handleAuth(true)} className="flex-1 bg-red-800 hover:bg-red-700 text-white font-bold py-3 rounded-xl transition-colors text-xs uppercase tracking-widest">Utwórz Profil</button>
          </div>
        </div>
      </div>
    );
  }

  // --- WIDOK GŁÓWNY (LISTA SPRAW) ---
  const currentRankLevel = getRankLevel(solvedCases.length);
  const policeRankName = getRankName(currentRankLevel);

  if (!selectedCase) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center relative overflow-x-hidden font-sans p-4 md:p-8">
        <Snowfall color="#475569" snowflakeCount={20} style={{ opacity: 0.5, zIndex: 0 }} />
        
        <div className="w-full max-w-6xl bg-slate-900 border border-slate-700 p-4 rounded-2xl shadow-2xl z-10 flex justify-between items-center gap-3 mb-8">
          <Link to="/" className="text-slate-400 hover:text-white transition-colors font-bold uppercase tracking-widest text-xs flex items-center gap-2 shrink-0">
            <span className="text-xl">←</span> Główna Centrala
          </Link>
          <div className="flex flex-col items-end min-w-0">
            <span className="text-[9px] uppercase tracking-widest text-slate-500 font-bold mb-1">Fundusze Operacyjne</span>
            <div className="bg-slate-800 px-3 md:px-4 py-1 rounded-full flex items-center gap-2 border border-slate-700 shadow-inner">
              <span>💼</span><span className={`text-base md:text-lg font-black ${balance < 0 ? 'text-red-500' : 'text-emerald-500'}`}>{balance} zł</span>
            </div>
            <span className="text-[9px] uppercase tracking-widest text-amber-500 font-bold mt-1.5 text-right break-words">
              {policeRankName} ({solvedCases.length} Rozw.)
            </span>
          </div>
        </div>

        <div className="w-full max-w-6xl z-10 mb-10 text-center">
          <h1 className="text-3xl sm:text-4xl md:text-6xl font-black text-white uppercase tracking-tighter mb-4 drop-shadow-xl" style={{ fontFamily: 'Georgia, serif' }}>Wydział <span className="text-red-600">Śledczy</span></h1>
          <p className="text-slate-400 font-mono text-xs md:text-sm tracking-wide">Analizuj i profiluj akta podwyższonego ryzyka. Używaj dostępnego budżetu do weryfikacji w laboratorium kryminalistycznym. Skompletuj twarde dowody i udowodnij winę jednym, bezbłędnym nakazem do prokuratora. Błędy formalne nie podlegają w tym wydziale negocjacjom.</p>
        </div>

        <div className="w-full max-w-6xl grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 z-10">
          {allCases.map((c, loopIdx) => {
            const isSolved = solvedCases.includes(c.id);
            const isFailed = failedCases.includes(c.id);
            const isLocked = currentRankLevel < c.minRankLevel && !isSolved && !isFailed;
            const isXFiles = c.id === 'case_7';
            
            return (
              <div key={c.id || loopIdx} className={`relative p-5 rounded-xl border-2 transition-all duration-300 flex flex-col justify-between ${
                isLocked ? 'bg-slate-900/80 border-slate-800 opacity-60 grayscale' :
                isFailed ? 'bg-red-950/30 border-red-900/60 opacity-80' :
                isSolved ? 'bg-slate-900/50 border-emerald-900/50 opacity-80' : 
                isXFiles ? 'bg-red-950/20 border-red-900 hover:border-red-500 shadow-[0_0_15px_rgba(220,38,38,0.2)]' :
                'bg-slate-800 border-slate-600 hover:border-red-500 hover:shadow-[0_0_20px_rgba(220,38,38,0.15)] transform hover:-translate-y-1'
              }`}>
                
                {isLocked && (
                  <div className="absolute inset-0 flex items-center justify-center z-20 bg-slate-950/60 rounded-xl backdrop-blur-[2px] p-4">
                    <div className="text-center">
                      <div className="text-4xl mb-2">🔒</div>
                      <div className="text-slate-400 font-bold uppercase text-xs">Ograniczenie Systemowe:<br/>Klucz Wymaganej Rangi:<br/><span className="text-red-400 font-black">{getRankName(c.minRankLevel)}</span></div>
                    </div>
                  </div>
                )}

                {isSolved && <div className="absolute top-4 right-4 text-emerald-500 font-black uppercase text-2xl opacity-20 rotate-12 border-4 border-emerald-500 p-1 pointer-events-none z-10">ZAMKNIĘTA</div>}
                
                <div>
                  <div className="flex justify-between items-start gap-2 mb-4 relative z-10">
                    <div className={`${isXFiles ? 'bg-red-600 text-white' : 'bg-red-950/80 text-red-400'} border ${isXFiles ? 'border-red-400' : 'border-red-800/50'} text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded shadow-sm`}>
                      Akta Ref: {String(c.id).replace('case_', '#00')}
                    </div>
                    <div className="text-emerald-400 font-bold text-sm bg-emerald-950/50 px-3 py-1 rounded-full border border-emerald-800/50 shadow-inner whitespace-nowrap">Premia: +{c.reward} zł</div>
                  </div>
                  
                  <h3 className={`text-xl font-black mb-2 leading-tight break-words ${isSolved ? 'text-slate-500' : isFailed ? 'text-red-600' : isXFiles ? 'text-red-500' : 'text-slate-200'}`} style={{ fontFamily: 'Georgia, serif', minHeight: '60px' }}>{c.title}</h3>
                  <p className="text-slate-400 text-[10px] uppercase font-bold tracking-widest mb-6">{c.type} • Stopień Zagrożenia: <span className={c.difficulty === 'Niemożliwa' ? 'text-purple-500' : c.difficulty === 'Ekspert' ? 'text-red-400' : c.difficulty === 'Trudna' || c.difficulty === 'Wysoka' ? 'text-amber-400' : 'text-emerald-400'}>{c.difficulty}</span></p>
                </div>
                
                <button 
                  type="button"
                  onClick={() => {
                    if (isLocked) return;
                    if (isFailed) setCaseToReopen(c);
                    else setSelectedCase(c);
                  }}
                  disabled={isLocked}
                  className={`w-full py-3 px-2 rounded-lg font-bold uppercase tracking-widest text-xs transition-all mt-auto z-10 ${
                    isLocked ? 'bg-slate-800 text-slate-600 border border-slate-700 cursor-not-allowed' :
                    isFailed ? 'bg-red-900 hover:bg-red-800 text-white shadow-[0_0_15px_rgba(220,38,38,0.5)] border border-red-500' :
                    isSolved ? 'bg-slate-800 text-slate-500 border border-slate-700 hover:bg-slate-700' : 
                    isXFiles ? 'bg-red-600 hover:bg-red-500 text-white shadow-[0_0_15px_rgba(220,38,38,0.5)] border border-red-400' :
                    'bg-gradient-to-r from-slate-700 to-slate-800 hover:from-slate-600 hover:to-slate-700 text-white shadow-lg border border-slate-500'
                  }`}
                >
                  {isLocked ? 'Brak Autoryzacji Zabezpieczeń' : isFailed ? 'Wznów Śledztwo (-500 zł)' : isSolved ? 'Przejrzyj Raport Sądowy' : 'Otwórz Dokumentację Akt'}
                </button>
              </div>
            );
          })}
        </div>

        {/* MODAL WZNOWIENIA ZIMNEJ SPRAWY */}
        {caseToReopen && (
          <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-3 sm:p-4 backdrop-blur-md overflow-y-auto">
             <div className="bg-slate-200 border-4 border-slate-800 p-5 sm:p-8 max-w-lg w-full rounded shadow-2xl relative max-h-[90dvh] overflow-y-auto my-auto">
                <div className="absolute top-0 left-0 w-full h-3 bg-red-700 shadow-md"></div>
                <h3 className="font-black text-2xl sm:text-3xl uppercase text-center mb-4 mt-2" style={{ fontFamily: 'Georgia, serif' }}>Wznowienie Zimnej Sprawy</h3>
                <p className="text-center font-mono text-xs sm:text-[13px] mb-6 border-b-2 border-slate-400 pb-6 leading-relaxed font-bold text-slate-800 break-words">
                  Akta operacyjne <strong className="text-red-700">{caseToReopen.title}</strong> spoczywają głęboko na dnie archiwum z powodu Twojego wcześniejszego, katastrofalnego błędu w sądzie.<br/><br/>
                  Możesz po cichu przekupić skorumpowanego prokuratora okręgowego i odzyskać pełen dostęp do materiałów dowodowych, aby naprawić swój błąd.
                </p>
                
                <div className="bg-red-100 border-2 border-red-400 p-4 sm:p-5 mb-6 sm:mb-8 text-[11px] text-red-900 font-bold text-left sm:text-justify leading-relaxed shadow-sm rounded">
                  ⚠️ OSTRZEŻENIE DLA DETEKTYWA: Koszt wręczenia łapówki i wykreślenia sygnatury z archiwum wynosi rygorystycznie <span className="font-black text-red-700 text-sm">500 zł</span> w gotówce. Kwota zostanie bezzwrotnie i natychmiastowo potrącona z Twojego budżetu operacyjnego pod stołem. Po dokonaniu wpłaty, uzyskasz powtórną, pojedynczą szansę na wytypowanie sprawcy w systemie.
                </div>

                <div className="flex flex-col sm:flex-row gap-3 sm:gap-4">
                  <button type="button" onClick={() => setCaseToReopen(null)} className="w-full sm:flex-1 bg-slate-500 hover:bg-slate-600 text-white font-bold py-3 sm:py-4 px-3 uppercase text-[10px] tracking-widest shadow-md transition-colors border border-slate-600 rounded">Zrezygnuj z Ryzyka</button>
                  <button type="button" onClick={confirmReopen} className="w-full sm:flex-1 bg-red-700 hover:bg-red-800 text-white font-black py-3 sm:py-4 px-3 uppercase text-[10px] sm:text-[11px] tracking-widest shadow-2xl transition-transform hover:scale-[1.01] border-2 border-red-900 rounded">Wręcz Łapówkę (-500 zł)</button>
                </div>
             </div>
          </div>
        )}

      </div>
    );
  }

  // --- WIDOK AKT SPRAWY ---
  const isCurrentlySolved = solvedCases.includes(selectedCase.id);
  const isCurrentlyFailed = failedCases.includes(selectedCase.id);
  const hasHint = purchasedHints.includes(selectedCase.id);
  const hasLab = purchasedLabs.includes(selectedCase.id);

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center relative overflow-x-hidden font-sans p-3 sm:p-4 md:p-8">
      {showConfetti && <Confetti width={width} height={height} recycle={false} numberOfPieces={500} colors={['#ef4444', '#f59e0b', '#10b981']} />}
      
      {/* Tło policyjna taśma */}
      <div className="fixed top-20 -left-10 w-[120%] h-8 bg-yellow-400/20 rotate-3 z-0 pointer-events-none flex items-center justify-around overflow-hidden border-y border-yellow-500/30">
        {[...Array(10)].map((_,i) => <span key={i} className="text-black font-black uppercase text-xs tracking-[0.5em] opacity-30">CRIME SCENE DO NOT CROSS POLICE LINE</span>)}
      </div>

      <div className="w-full max-w-4xl bg-[#eef0f2] rounded-sm shadow-[0_20px_50px_rgba(0,0,0,0.6)] p-5 sm:p-6 md:p-12 relative mt-4 z-10 border-l-8 border-slate-800 break-words">
        <style>{`.bg-dossier { background-image: radial-gradient(#cbd5e1 1.5px, transparent 1.5px); background-size: 24px 24px; }`}</style>
        <div className="absolute inset-0 bg-dossier opacity-40 pointer-events-none"></div>

        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-8 relative z-10 border-b-2 border-slate-300 pb-4">
           <button type="button" onClick={closeCase} className="text-slate-500 hover:text-black font-bold uppercase tracking-widest text-[10px] border border-slate-400 px-3 py-1 rounded transition-colors bg-white/50 shadow-sm">Zwróć Teczkę do Głównej Szafki Wydziału</button>
           <div className="text-slate-500 font-mono text-[10px] uppercase font-bold text-left sm:text-right">Departament Spraw<br/>Trudnych i Niewyjaśnionych</div>
        </div>

        <div className="text-center mb-10 relative z-10">
          <div className="inline-block border-y-[3px] border-black py-3 mb-4 px-4 sm:px-8 bg-white/40 max-w-full">
            <h2 className="text-2xl sm:text-3xl md:text-5xl font-black text-black uppercase tracking-tighter break-words" style={{ fontFamily: 'Georgia, serif' }}>{selectedCase.title}</h2>
          </div>
          <div className="text-slate-700 font-mono text-[10px] sm:text-xs uppercase tracking-widest font-bold">Oficjalna Sygnatura Akt Operacyjnych: {String(selectedCase.id).toUpperCase()} • STATUS: W ŚCISŁYM POUFNYM OBIEGU</div>
        </div>

        <div className="space-y-10 sm:space-y-12 font-mono text-sm text-slate-800 leading-relaxed relative z-10">
          
          <section>
            <h4 className="font-black uppercase border-b-2 border-slate-800 mb-3 text-white bg-slate-800 inline-block px-3 py-1 text-xs tracking-widest shadow-sm">1. Wstępna Notatka Służbowa Oficera Śledczego Z Miejsca Zdarzenia</h4>
            <p className="text-left sm:text-justify font-medium bg-white/80 p-4 sm:p-6 border-l-4 border-slate-600 leading-relaxed sm:leading-loose shadow-sm text-xs sm:text-[13px]">{selectedCase.intro}</p>
          </section>
          
          <section>
            <h4 className="font-black uppercase border-b-2 border-slate-800 mb-3 text-white bg-slate-800 inline-block px-3 py-1 text-xs tracking-widest shadow-sm">2. Zabezpieczone Dowody, Zeznania i Zarejestrowane Poszlaki Kryminalistyczne</h4>
            <ul className="space-y-4">
              {selectedCase.clues.map((clue, idx) => (
                <li key={idx} className="flex flex-col sm:flex-row gap-2 sm:gap-4 bg-white/80 p-4 border border-slate-400 shadow-sm text-xs sm:text-[13px]">
                  <span className="text-red-700 font-black shrink-0">[DOWÓD - {idx+1}]</span> <span className="leading-relaxed sm:leading-loose font-medium">{clue}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* INFORMATOR */}
          <section className="bg-amber-50/70 p-4 sm:p-5 border border-amber-300 border-dashed rounded shadow-sm">
            <h4 className="font-black uppercase mb-3 text-amber-900 text-xs tracking-widest">3. Raport Niejawny z Zasadzki Na Czarnym Rynku (Informator Z Zewnętrznych Struktur)</h4>
            {hasHint || isCurrentlySolved || isCurrentlyFailed ? (
               <div className="bg-amber-100 border-l-4 border-amber-500 p-4 sm:p-5 text-amber-900 font-bold italic leading-relaxed text-xs sm:text-[13px] shadow-inner">
                 "Posłuchaj uważnie mnie, detektywie, ja ryzykuję głową na ulicy za przekazanie ci tych strzępków faktów... <span className="font-black underline decoration-amber-400">{selectedCase.hint}</span>"
               </div>
            ) : (
               <div className="flex flex-col sm:flex-row justify-between items-center gap-4 sm:gap-5 bg-white/80 p-4 sm:p-5 border border-amber-300 shadow-sm">
                 <span className="text-slate-700 text-[11px] font-bold text-center sm:text-left leading-relaxed">Utknąłeś w martwym punkcie z logicznym dedukowaniem faktów? Zapłać cichemu informatorowi na brudnej ulicy za wysoce pomocną aluzję i zwrócenie uwagi na najważniejsze fakty pominięte w protokole. Bezpardonowo pobierzemy stałą kwotę z Twojego budżetu operacyjnego.</span>
                 <button type="button" onClick={buyHint} className="w-full sm:w-auto whitespace-nowrap bg-amber-600 hover:bg-amber-500 text-white font-black uppercase text-[10px] tracking-widest px-5 py-3 rounded shadow-md transition-colors">
                   Kup Niejawną Wskazówkę (-50 zł)
                 </button>
               </div>
            )}
          </section>

          {/* LABORATORIUM KRYMINALISTYCZNE */}
          <section className="bg-blue-50/70 p-4 sm:p-5 border border-blue-300 border-dashed rounded shadow-sm">
            <h4 className="font-black uppercase mb-3 text-blue-900 text-xs tracking-widest">4. Wydział Techniki / Centralne Laboratorium Kryminalistyczne Komendy Głównej Policji</h4>
            <div className="bg-white/90 p-4 sm:p-5 border border-slate-400 shadow-sm mb-4 leading-relaxed text-xs sm:text-[13px]">
              <span className="font-black text-black uppercase underline decoration-2 decoration-blue-500">Zabezpieczony w sterylnym worku zamek materiał dowodowy (Oczekuje na procesy chemiczne w magazynie wydziału):</span> <br/><br/>{selectedCase.labItem}
            </div>
            {hasLab || isCurrentlySolved || isCurrentlyFailed ? (
               <div className="bg-blue-100 border-l-4 border-blue-600 p-4 sm:p-5 text-blue-900 font-bold font-mono text-xs leading-relaxed sm:leading-loose shadow-inner">
                 <span className="text-red-700 bg-red-100 px-1">[OFICJALNY DOKUMENT Z PIECZĘCIĄ BIEGŁEGO EKSPERTA MEDYCYNY I INŻYNIERII KRYMINALNEJ]:</span><br/><br/>{selectedCase.labResult}
               </div>
            ) : (
               <div className="flex flex-col sm:flex-row justify-between items-center gap-4 sm:gap-5 bg-white/80 p-4 sm:p-5 border border-blue-300 shadow-sm">
                 <span className="text-slate-700 text-[11px] font-bold text-center sm:text-left leading-relaxed">Nadzwyczaj droga, pomijająca biurokrację i skomplikowana ekspertyza naukowa wymagająca sprowadzania chemicznych odczynników profilujących z zagranicy. Cennik to aż <span className="text-blue-700">{selectedCase.labCost} zł</span> potrącane twardo z funduszy wydziału. Wynik na piśmie z ostatecznym profilowaniem dowodowym otrzymasz natychmiastowo na swój ekran roboczy.</span>
                 <button type="button" onClick={buyLab} className="w-full sm:w-auto whitespace-nowrap bg-blue-700 hover:bg-blue-600 text-white font-black uppercase text-[10px] tracking-widest px-5 py-3 rounded shadow-md transition-colors">
                   Zleć Drogi Proces Badania Naukowego (-{selectedCase.labCost} zł)
                 </button>
               </div>
            )}
          </section>

          {/* PODEJRZANI & NAKAZ ARESZTOWANIA */}
          <section>
            <h4 className="font-black uppercase border-b-2 border-slate-800 mb-4 text-white bg-slate-800 inline-block px-3 py-1 text-xs tracking-widest shadow-sm">5. Osoby Fizyczne Znajdujące się w Bezpośrednim Kręgu Podejrzeń Operacyjnych Prokuratora</h4>
            <div className="grid grid-cols-1 gap-6">
              {selectedCase.suspects.map((suspect, idx) => (
                <div key={idx} className="border border-slate-400 p-4 sm:p-5 bg-white/90 shadow-sm flex flex-col md:flex-row items-start md:items-center gap-4 sm:gap-6 transition-colors hover:bg-slate-100">
                  <div className="w-14 h-14 sm:w-16 sm:h-16 bg-slate-200 border-2 border-slate-400 flex items-center justify-center text-2xl sm:text-3xl shadow-inner grayscale shrink-0">👤</div>
                  <div className="flex-1 min-w-0">
                    <div className="font-black text-black uppercase border-b border-slate-300 pb-2 mb-2 tracking-widest text-sm sm:text-[15px]">{suspect.name}</div>
                    <div className="text-xs text-slate-800 leading-relaxed font-medium"><span className="font-black text-red-700 uppercase bg-red-100 px-1 shadow-sm">Główny Ustalony Motyw Operacyjny Oraz Rzekome Alibi Obywatela:</span><br/> {suspect.motive}</div>
                  </div>
                  
                  {!isCurrentlySolved && !isCurrentlyFailed && caseStatus !== 'solved' && (
                    <button 
                      type="button"
                      onClick={() => setArrestTarget({ ...suspect, index: idx })}
                      className="mt-2 md:mt-0 w-full md:w-48 bg-slate-800 hover:bg-red-700 text-white font-bold uppercase text-[10px] tracking-widest px-4 py-3.5 sm:py-4 shadow-md transition-colors shrink-0 border border-slate-600 rounded"
                    >
                      Konfrontacja i Aresztowanie Obiektu
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* MODAL NAKAZU ARESZTOWANIA (Wybór dowodu - zoptymalizowany pod iPhone z rozwijanym pouczeniem) */}
        {arrestTarget && (
          <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-3 sm:p-4 backdrop-blur-md overflow-y-auto">
             <div className="bg-slate-200 border-4 border-slate-800 p-5 sm:p-8 max-w-lg w-full rounded shadow-2xl relative max-h-[90dvh] overflow-y-auto my-auto">
                <div className="absolute top-0 left-0 w-full h-3 bg-red-700 shadow-md"></div>
                <h3 className="font-black text-xl sm:text-3xl uppercase text-center mb-3 sm:mb-4 mt-2 leading-tight" style={{ fontFamily: 'Georgia, serif' }}>Oficjalny Sądowy Wniosek o Wydanie Prawnego Nakazu Aresztowania</h3>
                <p className="text-center font-mono text-xs sm:text-[13px] mb-4 sm:mb-6 border-b-2 border-slate-400 pb-4 sm:pb-6 leading-relaxed font-bold">
                  Z pełną świadomością swoich przywilejów konstytucyjnych i materialnej odpowiedzialności zawodowej, uroczyście ryzykujesz wnioskowanie izolacyjne i środek zapobiegawczy przed sądem dla osoby fizycznej:<br/><strong className="text-red-700 text-lg sm:text-2xl mt-2 sm:mt-3 block underline decoration-4 decoration-red-400 break-words">{arrestTarget.name}</strong>
                </p>
                
                <div className="mb-5 sm:mb-6">
                  <label className="block text-[10px] sm:text-[11px] font-black uppercase mb-2 sm:mb-3 text-slate-800 leading-relaxed">Dopasuj i wybierz jeden kluczowy dowód procesowy w 100% potwierdzający materialną winę wymienionego oskarżonego i w sposób inżynieryjny wylkuczający bezsprzecznie wszystkie inne, postawione wcześniej hipotezy alibi na miejscu zbrodni:</label>
                  <select 
                    value={selectedEvidence} 
                    onChange={(e) => setSelectedEvidence(e.target.value)} 
                    className="w-full p-3 sm:p-4 border border-slate-500 bg-white font-mono text-xs uppercase shadow-inner cursor-pointer font-bold text-slate-800 rounded"
                  >
                    <option value="" disabled>--- Wybierz dowód z listy ---</option>
                    {selectedCase.evidenceList.map((ev, i) => (
                      <option key={i} value={i}>{ev}</option>
                    ))}
                  </select>

                  {selectedEvidence !== '' && (
                    <div className="mt-3 p-3 bg-white/90 border border-slate-400 rounded font-mono text-xs text-slate-900 leading-relaxed break-words">
                      <span className="font-black text-slate-700 block mb-1">Wybrany dowód:</span>
                      {selectedCase.evidenceList[parseInt(selectedEvidence, 10)]}
                    </div>
                  )}
                </div>

                <details className="bg-red-100 border-2 border-red-400 p-3.5 sm:p-4 mb-5 sm:mb-8 text-[11px] text-red-900 font-bold leading-relaxed shadow-sm rounded group">
                  <summary className="cursor-pointer font-black uppercase text-red-950 select-none list-none flex items-center justify-between gap-2">
                    <span>⚠️ KRYTYCZNE OSTRZEŻENIE PROCEDURALNE I POUCZENIE DLA DETEKTYWA (Kliknij, aby rozwinąć)</span>
                    <span className="text-xs shrink-0 group-open:rotate-180 transition-transform">▼</span>
                  </summary>
                  <div className="mt-3 pt-3 border-t border-red-300 text-left sm:text-justify">
                    Skazanie błędnej i niewinnej w świetle polskiego prawa osoby fizycznej LUB podciągnięcie i powiązanie z wnioskiem chociażby źle sformułowanego i logicznie niepasującego dowodu poszlakowego z listy rejestrowanej w systemie biurokratycznym, skutkuje natychmiastowym i nieodwołalnym ODRZUCENIEM twojego sformułowanego wniosku bezpośrednio podczas tajnego orzekania na sali sądowej w trybie zaocznym przez przewodniczącego prokuratora. 
                    <br/><br/>Zostaniesz wtedy z miejsca srogo i bezapelacyjnie ukarany potężną redukcją i grzywną z oficjalnego budżetu wydziału finansowego na kwotę <span className="font-black text-red-700 text-xs sm:text-sm">-200 zł</span> za kolosalne naruszenie i zniszczenie karier urzędniczych, a przerażony, morderczo instynktowny sprawca skutecznie zniszczy dowody i ucieknie bez śladu wektorami ucieczkowymi za granicę kraju pod fałszywym pretekstem biznesowym. Cała zebrana spawa trafi pośpiesznie z permanentnym statusem tajności do ciemnej, biurokratycznej szuflady na samym dnie archiwum policyjnego z ostateczną, nieusuwalną czerwoną pieczątką jako mroczna (Zimna Sprawa, bez szans na apelację po latach)! BĄDŹ NADZWYCZAJ OSTROŻNY, ZŁOŻENIE WNIOSKU OZNACZA ŻE MASZ TYLKO I WYŁĄCZNIE 1 (SŁOWNIE: JEDNĄ) MOŻLIWĄ STRZAŁĘ DO CELU W SYSTEMIE SĄDOWYM!
                  </div>
                </details>

                <div className="flex flex-col sm:flex-row gap-3 sm:gap-4">
                  <button type="button" onClick={() => {setArrestTarget(null); setSelectedEvidence('');}} className="w-full sm:flex-1 bg-slate-500 hover:bg-slate-600 text-white font-bold py-3 sm:py-4 px-3 uppercase text-[10px] tracking-widest shadow-md transition-colors border border-slate-600 rounded">Wycofaj się i analizuj dalej</button>
                  <button type="button" onClick={confirmArrest} className="w-full sm:flex-[2] bg-red-700 hover:bg-red-800 text-white font-black py-3 sm:py-4 px-3 uppercase text-[10px] sm:text-[11px] tracking-widest shadow-2xl transition-transform hover:scale-[1.01] border-2 border-red-900 rounded">Złóż podpisany wniosek sądowy</button>
                </div>
             </div>
          </div>
        )}

        {/* WYNIK ŚLEDZTWA */}
        <div className="mt-12 sm:mt-14 pt-8 relative z-10">
          {isCurrentlySolved || caseStatus === 'solved' ? (
            <div className="bg-emerald-50 border-4 border-emerald-500 p-5 sm:p-8 rounded-lg text-center relative overflow-hidden shadow-[0_10px_40px_rgba(16,185,129,0.3)]">
              <div className="hidden sm:block absolute -right-6 -top-10 text-emerald-500/10 font-black text-[14rem] pointer-events-none">✓</div>
              <h3 className="text-emerald-800 font-black text-2xl sm:text-3xl md:text-4xl uppercase tracking-widest mb-5 relative z-10 drop-shadow-sm" style={{ fontFamily: 'Georgia, serif' }}>SPRAWA OFICJALNIE I PRAWOMOCNIE ZAMKNIĘTA W SĄDZIE</h3>
              <p className="text-emerald-950 font-mono text-xs sm:text-[14px] leading-relaxed sm:leading-loose relative z-10 bg-white/80 p-4 sm:p-6 rounded border border-emerald-300 text-left sm:text-justify font-medium shadow-inner">{selectedCase.solvedMessage}</p>
              <div className="mt-6 sm:mt-8 inline-block bg-emerald-600 text-white px-6 sm:px-10 py-3 sm:py-4 rounded-full font-black text-xs sm:text-sm tracking-widest shadow-xl relative z-10 border-2 border-emerald-400">
                Oficjalnie Wypłacono Na Twój Indywidualny Fundusz Państwowy Potężną, Wywalczoną Nagrodę Premię Operacyjną W Wysokości: +{selectedCase.reward} zł
              </div>
            </div>
          ) : caseStatus === 'error' || isCurrentlyFailed ? (
             <div className="bg-red-50 border-4 border-red-700 p-5 sm:p-8 rounded-lg text-center shadow-[0_10px_40px_rgba(220,38,38,0.4)] relative overflow-hidden">
                <div className="hidden sm:block absolute -left-6 -top-10 text-red-700/10 font-black text-[14rem] pointer-events-none">X</div>
                <h3 className="text-red-900 font-black text-2xl sm:text-3xl md:text-4xl uppercase tracking-widest mb-5 relative z-10 drop-shadow-sm" style={{ fontFamily: 'Georgia, serif' }}>ABSOLUTNIE ZIMNA SPRAWA (ZASZUFLADOWANA NA STAŁE W ARCHIWUM)</h3>
                <p className="text-red-950 font-mono text-xs sm:text-[14px] leading-relaxed sm:leading-loose font-bold relative z-10 bg-white/80 p-4 sm:p-6 border border-red-300 text-left sm:text-justify shadow-inner">Niezależny aparat sędziowski na niejawnym posiedzeniu dyscyplinarnym twardo, z absolutną pogardą i natychmiastowym rygorem ostatecznie odrzucił tak karygodnie sformułowany, naiwny, niepełny i przeraźliwie dziurawy pod kątem logicznym oraz fizycznym przedstawiony pisemnie akt poważnego oskarżenia morderstwa przedłożony przez naiwny profil działania Twojego amatorskiego w oczach sądu wydziału dochodzeniowego. Przez całkowity i rażący, zaniedbany brak rzetelnych, mocno i fizycznie ugruntowanych, niepodważalnych materiałów dowodowych spisanych oficjalnie na twardym i wiążącym piśmie lub za całkowicie błędne, wręcz karygodne i absurdalne do opisu w protokołach amatorskie zaaresztowanie przedwcześnie niewinnej na ulicy w świetle rzetelnego polskiego rygorystycznego prawa i biurokracji osoby (co naraziło organ sprawiedliwości na głośny, medialny proces z urzędu i kolosalne miliardowe odszkodowania odszkodowawcze pozwane w Strasburgu), straciliście w urzędzie bezpowrotnie morderczo cenny z upływem czasu czas oraz krytyczny w kryminalistyce moment cichego, zatajonego zaskoczenia dla podejrzanego sprawcy. Ostrzeżony głośną w brukowcach publiczną i spaloną, uchybioną, przegraną błędną próbą policyjnego aresztowania u bram urzędu w mroku nocy sprytny sprawca zbrodni na ofierze na oczach całej giełdy zdążył dosłownie z dnia na dzień i w mgnieniu cyfrowego transferu zaszyfrowanym łączem VPN błyskawicznie po ciemku, ze złością w oku wyprzedać całkowicie anonimowo za grube ułamki procentowe swój lokalnie zgromadzony na brudno brudny majątek z lombardów, przelać gotówkę, wymrozić cyfrowe konta bankowe za granicą, zataił z pomocą rosyjskich prawników rejestrowane transakcje na giełdach i nieusuwalnie zatarł serwerowe, twarde bankowe oraz logistyczne logi bilingowe z masztów GSM by na koniec operacji ostatecznie na lata cicho i całkowicie skutecznie uciec, wylatując cichcem pierwszym helikopterem lotem pasażerskim z kraju z pomocą skradzionego ukraińskiego certyfikowanego, fałszywego granicznego paszportu biometrycznego. Nikt już w Polsce, z psem policyjnym z komendy przy włącznie z wydziałami w Warszawie, nie odnajdzie po nim na osiedlu chociażby spalonego w popielniczce śladu ucieczki. Twoja naiwna sprawa trafia bez powrotu na dno szafy na resztę twojej bolesnej kariery u inspektora w stopniu.</p>
                {caseStatus === 'error' && (
                  <div className="mt-6 sm:mt-8 inline-block bg-red-800 text-white px-6 sm:px-10 py-3 sm:py-4 rounded font-black text-xs sm:text-sm tracking-widest relative z-10 shadow-xl animate-bounce border-2 border-red-900">
                    SĄDOWA, RYGORYSTYCZNA KARA PIENIĘŻNA POTRĄCONA Z TWOJEGO WYDZIAŁU: -200 zł
                  </div>
                )}
             </div>
          ) : null}
        </div>
        
        {/* Naklejka "ŚCIŚLE TAJNE" */}
        <div className="hidden sm:block absolute top-12 right-6 text-red-700/10 font-black uppercase text-6xl md:text-7xl rotate-12 pointer-events-none border-[10px] border-red-700/10 px-6 py-2" style={{ fontFamily: 'Georgia, serif' }}>
          ŚCIŚLE POUFNE
        </div>
      </div>
    </div>
  );
}