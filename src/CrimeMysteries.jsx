import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Snowfall from 'react-snowfall';
import Confetti from 'react-confetti';
import { useWindowSize } from 'react-use';
import { db } from './firebase';
import { doc, getDoc, updateDoc, setDoc } from 'firebase/firestore';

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
const CASES = [
  {
    id: 'case_1', title: 'Czerwony Śnieg pod Giewontem', type: 'Górski Thriller', difficulty: 'Średnia', reward: 400, minRankLevel: 0,
    intro: 'Zgłoszenie wpłynęło o 04:32 od zmarzniętego turysty. Ofiara to Ryszard K., brutalny deweloper planujący zabetonować Dolinę Strążyską. Ciało odnaleziono nagie, przykute łańcuchami do skały poniżej Giewontu. Brak śladów walki wskazuje, że ofiara ufała sprawcy lub została wcześniej odurzona. W ustach denata technicy zabezpieczyli starożytną rzymską monetę (denar), co często w kryminalistyce stanowi symboliczny podpis mordercy oznaczający bezlitosną zemstę za zdradę lub "sprzedanie" kogoś za pieniądze. Śledztwo od rana znajduje się pod ogromną presją lokalnych i ogólnopolskich mediów.',
    clues: [
      'Raport z sekcji zwłok: W żołądku ofiary wykryto potężną dawkę środka nasennego. Sprawca musiał podać go w domowym zaciszu, po czym wywiózł nieprzytomnego dewelopera w góry, by uniknąć jakiejkolwiek szarpaniny na szlaku.',
      'Zeznania żony (Katarzyny): Kobieta zarzeka się, że od dwóch dni nie widziała męża, który rzekomo miał wyjechać na kluczową konferencję branżową do Warszawy. Jednakże bilingi operatora sieci komórkowej bezsprzecznie potwierdzają, że jej smartfon o godzinie 02:15 w nocy logował się do stacji BTS zlokalizowanej bezpośrednio przy wejściu do Tatrzańskiego Parku Narodowego.',
      'Oględziny miejsca zbrodni: Śnieg wokół skały nie był mocno zadeptany. Zabezpieczono jedną, niezwykle wyraźną ścieżkę płytkich śladów butów trekkingowych w rozmiarze 38. Ofiara nosiła obuwie w rozmiarze 45, a lekkość śladów na śniegu sugeruje drobną osobę, która nie mogła używać brutalnej siły fizycznej do wniesienia ciała.'
    ],
    hint: 'Zwróć uwagę na motyw zdrady uosabiany przez rzymską monetę oraz fizyczne rozmiary śladów. Potężni górale czy biznesmeni z pewnością mają dużo większe stopy niż zabezpieczone ślady butów.',
    labItem: 'Zaschłe drobiny błota zabezpieczone na gumowej wycieraczce jednego z samochodów należących do podejrzanych.',
    labCost: 300,
    labResult: 'Szczegółowa analiza geologiczna wykazuje, że zabezpieczone błoto to niezwykle rzadki rodzaj granitu połączony z wapieniem, występujący wyłącznie w wyższych partiach szlaku, w miejscu, gdzie odnaleziono przykute ciało ofiary.',
    suspects: [
      { name: 'Wspólnik z firmy', motive: 'Kłócili się o budowę kontrowersyjnego hotelu pod samymi Tatrami. Groził ofierze procesem sądowymi i zniszczeniem reputacji.' },
      { name: 'Katarzyna (Żona)', motive: 'Zdrada męża z młodszą asystentką oraz widmo całkowitej utraty majątku ze względu na intercyzę przed zbliżającym się rozwodem. Nosi buty trekkingowe w rozmiarze 38.' },
      { name: 'Górski Kłusownik', motive: 'Kilkukrotnie notowany za agresję, widziany z bronią palną w okolicy. Został wcześniej wywłaszczony przez firmę denata.' },
      { name: 'Sąsiad z posesji obok', motive: 'Wieloletnie spory o miedzę i hałasujące w nocy quady, którymi ofiara urządzała pijackie rajdy.' },
      { name: 'Przewodnik Tatrzański', motive: 'Nienawidził dewelopera za niszczenie unikalnej tatrzańskiej przyrody. Jest drobnym mężczyzną, nosi nietypowy dla mężczyzn rozmiar 38.' }
    ],
    correctSuspectIndex: 1, // Katarzyna
    evidenceList: [
      'Zeznania górskiego kłusownika potwierdzające obecność ofiary.',
      'Rzymska moneta potraktowana jako historyczny artefakt kradziony z muzeum.',
      'Błoto ze szlaku w aucie żony powiązane z nocnym logowaniem przy TPN.',
      'Zeznania pracowników o kłótni o hotel w biurze.',
      'Fakt posiadania przez przewodnika górskiego butów w rozmiarze 38.'
    ],
    correctEvidenceIndex: 2,
    solvedMessage: 'Znakomita praca operacyjna. Ślady małych butów, kłamstwo w sprawie logowania telefonu na skraju Parku Narodowego oraz granitowe błoto na wycieraczce bezsprzecznie uziemiły Katarzynę. Rzymska moneta zostawiona w ustach zmarłego była chłodno zaplanowaną zemstą za zdrady i upokorzenia.'
  },
  {
    id: 'case_2', title: 'Zapis w Testamencie', type: 'Dramat Prawniczy', difficulty: 'Wysoka', reward: 600, minRankLevel: 0,
    intro: 'Prestiżowa kancelaria prawna na ostatnim piętrze biurowca Rondo 1 w Warszawie. Janusz W., 68-letni partner zarządzający, osuwa się martwy na swoje mahoniowe biurko punktualnie o 8:15 rano. Oficjalna wersja to zawał serca wywołany chronicznym stresem. Jednak technik z wydziału zabójstw, pochylając się nad ciałem, wyczuwa w niedopitej filiżance kawy charakterystyczny, słodki i migdałowy zapach, który zwiastuje obecność silnej trucizny. Dzień wcześniej, po burzliwej kłótni, która wstrząsnęła całym piętrem biurowca, ofiara kazała swojemu notariuszowi nanieść drastyczne poprawki w testamencie, zostawiając dotychczasowych spadkobierców bez grosza.',
    clues: [
      'Ekspertyza toksykologiczna: Cyjanek potasu w wysokim stężeniu dodano bezpośrednio do filiżanki z czarną kawą. Kawa musiała zostać zaparzona niedługo przed zgonem z profesjonalnego ekspresu ciśnieniowego, który znajdował się na wyłączność w prywatnym, zamykanym aneksie gabinetu ofiary.',
      'Grafik pracy biura i zeznania portiera: Asystentka Monika, do której obowiązków należało punktualne podanie espresso o 7:45, w tym jednym konkretnym dniu nie stawiła się w pracy. W systemie kadrowym odnotowano, że o 7:30 wysłała maila z prośbą o pilny urlop na żądanie z powodów rzekomo zdrowotnych.',
      'Motyw finansowy: Zmieniony i podpisany zaledwie kilkanaście godzin wcześniej testament brutalnie wydziedziczał jedynego syna ofiary, przekazując 100% wartych dziesiątki milionów złotych udziałów w kancelarii na rzecz obcej fundacji charytatywnej.'
    ],
    hint: 'Zwolniona asystentka jeszcze nie zdążyła się o tym dowiedzieć, gdy brała urlop, więc morderstwo z zemsty tego ranka odpada. Poszukaj osoby, która z dnia na dzień straciła gwarancję życia w luksusie i miała fizyczną szansę być na miejscu.',
    labItem: 'Lekko nadpalony niedopałek kubańskiego cygara znaleziony na odizolowanej klatce schodowej przy tylnym wejściu pożarowym do biurowca.',
    labCost: 300,
    labResult: 'Zaawansowane profilowanie DNA zabezpieczone ze śliny na ustniku cygara wykazuje 99.9% zgodności z bezpośrednim krewnym zmarłego w linii prostej męskiej. Pracownicy fizyczni, asystentki i konkurencja zostają ostatecznie wykluczeni z grona palaczy przebywających na klatce schodowej.',
    suspects: [
      { name: 'Asystentka Monika', motive: 'Zwolniona dyscyplinarnie dzień przed śmiercią (dokumenty przygotowano w HR, choć oficjalnie jeszcze o tym nie wiedziała).' },
      { name: 'Konkurencyjny Mecenas', motive: 'Od lat prowadził bezpardonową wojnę o przejęcie najważniejszych, najbogatszych klientów korporacyjnych zmarłego.' },
      { name: 'Piotr (Syn ofiary)', motive: 'Dowiedział się o utracie wielomilionowego majątku. Prowadzi wystawny tryb życia i na cito potrzebował ogromnej gotówki na spłatę narastających długów u ludzi z tzw. miasta.' },
      { name: 'Była Żona', motive: 'Toczyła przedłużające się w nieskończoność spory majątkowe i prawne z przeszłości o podział zysków z wczesnych lat firmy.' },
      { name: 'Sprzątaczka', motive: 'Mimo ścisłych procedur bezpieczeństwa miała pełen fizyczny dostęp do gabinetu i ekspresu do kawy w godzinach porannych.' }
    ],
    correctSuspectIndex: 2, // Piotr
    evidenceList: [
      'Brak obecności asystentki w pracy od samego rana.',
      'Nowy testament przekazujący wszystko fundacji charytatywnej.',
      'Bezsporne DNA syna zidentyfikowane na niedopałku cygara przy tylnym wejściu.',
      'Zabezpieczone odciski palców sprzątaczki na uchwycie ekspresu do kawy.',
      'Zeznania i groźby konkurencji wypowiadane publicznie w środowisku prawniczym.'
    ],
    correctEvidenceIndex: 2,
    solvedMessage: 'Rewelacyjna dedukcja detektywie. Piotr dowiedział się o zmianie testamentu od przekupionego wcześniej pracownika notariatu. Zakradł się wcześnie rano tylnym wejściem pożarowym, odpalił z nerwów cygaro na klatce, po czym wszedł do gabinetu i dolał trucizny do kawy zanim ktokolwiek pojawił się w biurze. Wszystko po to, by najnowszy testament nie zdążył wejść w obieg prawny.'
  },
  {
    id: 'case_3', title: 'Krew na Śródce', type: 'Miejski Kryminał', difficulty: 'Średnia', reward: 450, minRankLevel: 1,
    intro: 'Klimatyczna i zazwyczaj spokojna uliczka na poznańskiej Śródce, tuż za słynnym, trójwymiarowym muralem. W kałuży krwi obok zaparkowanego w cieniu nowiutkiego Porsche odnaleziono zwłoki 40-letniego właściciela modnej restauracji fusion. Otoczenie wskazuje na panikę i brutalną szarpaninę – poprzewracane kubły i porysowana karoseria auta. Złodziej zabrał wypchany gotówką portfel, jednak technik na miejscu zbrodni odrzucił motyw czysto rabunkowy, zwracając uwagę na precyzyjny, geometryczny i makabryczny kształt pęknięcia czaszki ofiary, sugerujący użycie wysoce niecodziennego narzędzia zbrodni.',
    clues: [
      'Analiza danych chmurowych z rozbitego smartfona ofiary: Odtworzono ostatnią wiadomość SMS, wysłaną do podejrzanego dłużnika. Jej treść brzmiała agresywnie: "Nie mam teraz tych pieniędzy, poczekaj tydzień. Te twoje zagraniczne proszki, odżywki i suplementy to czysty syf, nikomu tego tu nie wcisnę".',
      'Raport patologa: Przyczyną nagłego zgonu było pojedyncze, miażdżące uderzenie w potylicę tępym narzędziem. Kształt rany jest charakterystyczny – to głębokie półkole, które dziwnie kończy się absolutnie płaskim spodem, co wyklucza tradycyjne kije bejsbolowe, rurki hydrauliczne czy młotki.',
      'Notatka z wywiadu środowiskowego: Śledczy ustalili, że żona denata ukrywała głośny romans z jednym z wytypowanych przez policję podejrzanych. Mężczyzna ten był wielokrotnie widywany pod jej domem, i nigdy nie rozstawał się z potężną, wypchaną ciężkim żelastwem sportową torbą podróżną, którą zawsze woził na tylnym siedzeniu auta.'
    ],
    hint: 'Zastanów się, co mogłoby zostawić w czaszce ślad przypominający kulę armatnią ściętą na płasko u podstawy. Narzędzie zbrodni ważyło kilkadziesiąt kilogramów i na pewno nie jest to typowa broń z ulicy czy sprzęt kuchenny.',
    labItem: 'Odprysk czarnej, niezwykle twardej gumy technicznej zabezpieczony w fałdach marynarki przygniecionego ciała.',
    labCost: 300,
    labResult: 'Analiza w laboratorium materiałoznawstwa potwierdziła, że polimer to fragment grubej powłoki ochronnej powszechnie stosowanej przy produkcji profesjonalnych, żeliwnych odważników treningowych typu Kettlebell o wadze 24 kg.',
    suspects: [
      { name: 'Diler (Krystian)', motive: 'Ogromne długi ofiary wynikające z obrotu nielegalnymi substancjami pobudzającymi w lokalu. Krystian jest znany z tego, że zastrasza ludzi bronią palną i nosi pistolet.' },
      { name: 'Konkurent z sąsiedniej restauracji', motive: 'Chora, wieloletnia zawiść i brudna rywalizacja o klientów i pracowników. Widziany wielokrotnie z profesjonalnym, stalowym zestawem japońskich noży szefa kuchni w neseserze.' },
      { name: 'Trener Personalny', motive: 'Niekontrolowana agresja i potajemny romans z żoną ofiary. Świadkowie potwierdzają, że zawsze wozi w bagażniku żeliwne, ciężkie Kettlebells na swoje treningi plenerowe.' },
      { name: 'Lichwiarz', motive: 'Brak terminowej spłaty gigantycznej pożyczki zaciągniętej na poczet nowej restauracji. Do windykacji używa drewnianego kija bejsbolowego.' },
      { name: 'Agresywny Biegacz', motive: 'Wdał się w chuligańską awanturę i pokłócił się z ofiarą na ulicy tuż przed jej śmiercią z powodu zablokowanego chodnika.' }
    ],
    correctSuspectIndex: 2, // Trener
    evidenceList: [
      'Wiadomość z chmury o rosnących długach za narkotyki i podejrzane proszki.',
      'Fizyczny ślad powłoki żeliwnego Kettlebella w pełni pasujący do płaskiego dnie rany czaszki.',
      'Zabezpieczony profesjonalny zestaw japońskich noży gastronomicznych w pobliskim lokalu.',
      'Drewniany kij bejsbolowy odnaleziony podczas przeszukania bagażnika lichwiarza.',
      'Zniknięcie portfela ofiary i u upozorowanie motywu rabunkowego na Śródce.'
    ],
    correctEvidenceIndex: 1,
    solvedMessage: 'Celny strzał. Zwykły nóż czy kij nie zostawiłyby tak specyficznej, półokrągłej rany z płaskim spodem, a odprysk gumy był ostatecznym gwoździem do trumny. Trener personalny wpadł w furię po kłótni na ulicy o żonę ofiary i użył 24-kilogramowego odważnika jako improwizowanej, brutalnej broni.'
  },
  {
    id: 'case_4', title: 'Tragiczny Build', type: 'Cyber-Thriller', difficulty: 'Trudna', reward: 650, minRankLevel: 1,
    intro: 'Klaustrofobiczna, głośna i lodowato zimna serwerownia poznańskiego startupu w piwnicach biurowca Bałtyk. Ciało 32-letniego Głównego Inżyniera Oprogramowania (Senior Developera) znaleziono wciśnięte w wąską szczelinę między szafami krosowniczymi. Brak kamer wewnątrz pomieszczenia sprawia, że dochodzenie opiera się całkowicie na cyfrowych logach. Policja informatyczna odkrywa przerażający zbieg okoliczności: dokładnie w szacowanym czasie zgonu, o godzinie 01:14 w nocy, ktoś zainicjował krytyczne i nieautoryzowane wdrożenie kodu (deploy na serwerach Vercel) pomijając wszelkie systemy zabezpieczeń i przeglądów kodu. To działanie doprowadziło do natychmiastowego uszkodzenia bazy i gigantycznych strat giełdowych firmy.',
    clues: [
      'Biegły informatyk sprawdził repozytorium GitHub: Plik, który został celowo wepchnięty na produkcję i doprowadził do awarii, zawierał jeden krytyczny, banalny, wręcz amatorski błąd składniowy na samym końcu komponentu. System logował błąd parsowania o brzmieniu: "Unexpected }".',
      'Wywiad wśród programistów firmy wykazuje jednoznacznie, że cały zespół od lat pracuje na automatycznych linterach i formaterach wymuszających czysty kod. Poza jedną, jedyną osobą, która przez swoje niechlujstwo i ręczne edytowanie plików w notatniku notorycznie psuje kod zespołu dublując i nie domykając nawiasów klamrowych.',
      'Kluczowy dowód ze Slacka: Ofiara tuż przed śmiercią groziła na kanale menedżerskim, że już następnego ranka natychmiast dyscyplinarnie zwolni pracownika odpowiedzialnego za bezustanne ucinanie kodu, ponieważ jego brak kompetencji zaczął grozić utratą ważnych kontraktów.'
    ],
    hint: 'Morderca działający pod wpływem szaleńczego stresu próbował zatwierdzić psujący się kod i zatuszować morderstwo awarią systemu, ale jego amatorskie nawyki wzięły górę. Szukaj kogoś, kto ma historycznie udokumentowane problemy z domykaniem klamer kodu w Reakcie.',
    labItem: 'Lekko zakrwawiona i pokryta potem, bezprzewodowa klawiatura mechaniczna leżąca na przenośnym stanowisku zasilania awaryjnego w samym sercu serwerowni.',
    labCost: 300,
    labResult: 'Laboratorium daktyloskopijne używając proszku magnetycznego zabezpieczyło jeden wyraźny, spocony odcisk palca dokładnie na klawiszu "Shift" i klawiszu nawiasu zamykającego "}". Kształt linii papilarnych nie pokrywa się z odciskami zamordowanego inżyniera.',
    suspects: [
      { name: 'Project Manager', motive: 'Zmarły inżynier swoim perfekcjonizmem znacząco opóźniał oddanie projektu klientowi. PM jednak zupełnie nie zna się na technologii i nie potrafiłby nawet otworzyć terminala wdrożeniowego.' },
      { name: 'Cyber-Włamywacz', motive: 'Klasyczna, bezwzględna kradzież wrażliwych baz danych firmy z danymi klientów VIP. Według analityków sieci atak przeprowadzano jednak w całości zdalnie, rutując IP z terytorium Chin.' },
      { name: 'UX Designer', motive: 'Ciągłe, agresywne kłótnie z ofiarą o ignorowanie jego wytycznych dotyczących palety barw i nieprawidłowych gradientów w systemie.' },
      { name: 'Stażysta Frontend', motive: 'Panicznie bał się zwolnienia z pierwszej poważnej pracy w IT. Znany był w firmie z tego, że ignoruje lintery, pisze na brudno i wkleja zepsute klamry, przez co wywalał już wewnętrzne środowiska testowe.' },
      { name: 'DevOps Engineer', motive: 'Zażarty i długotrwały konflikt personalny o nadawanie ostatecznych uprawnień (prawa ROOT) do chmury obliczeniowej, co stwarzało ryzyko utraty władzy.' }
    ],
    correctSuspectIndex: 3, // Stażysta
    evidenceList: [
      'Logi ataków DDoS wskazujące na zagraniczne adresy IP z Chin.',
      'Potwierdzony brak elementarnej znajomości pisania kodu przez Project Managera.',
      'Fizyczny, spocony odcisk palca pozostawiony przez stażystę dokładnie na klamrze zamykającej "}" na klawiaturze z miejsca zbrodni.',
      'Szerokie uprawnienia dostępowe do infrastruktury chmurowej należące do DevOpsa.',
      'Rażące błędy estetyczne i zły kontrast kolorów w plikach CSS ignorowanych przez ofiarę.'
    ],
    correctEvidenceIndex: 2,
    solvedMessage: 'Gratulacje, świetnie połączone fakty. Zdesperowany stażysta, wiedząc, że rano zostanie zwolniony, przyszedł błagać szefa o litość. Kiedy ten odmówił, stażysta zabił go, po czym w szaleńczej panice próbował wepchnąć losowy kod, by upozorować gigantyczną awarię systemu odwracającą uwagę. Brak linterów i zły nawyk wciskania zduplikowanej klamry zostawił fizyczny ślad na klawiaturze i fatalny błąd w logach Vercela, stając się jego żenującym gwoździem do trumny.'
  },
  {
    id: 'case_5', title: 'Tajemnica Domków nad Morzem', type: 'Zbrodnia Zuchwała', difficulty: 'Trudna', reward: 700, minRankLevel: 2,
    intro: 'Głucha, po-sezonowa cisza w nadmorskiej miejscowości Żydowo. W luksusowych, opuszczonych na zimę domkach letniskowych doszło do arcydziwnej, niemalże iluzjonistycznej i zuchwałej kradzieży bezcennych dokumentów operacyjnych i akt notarialnych. Zamki i drzwi w opancerzonym domku były zupełnie nienaruszone. Po wykluczeniu teorii o spisku wewnątrz agencji ochrony, policjanci z niedowierzaniem stwierdzają, że złodziej wpełzł i wyczołgał się ze zdobyczą z powrotem przez wąski, uchylony zaledwie pod kątem lufcik okienny znajdujący się wysoko pod sufitem. Sprawca odjechał w mrok, zostawiając policji jedną, kluczową zagadkę anatomiczną.',
    clues: [
      'Pomiary fizyczne wejścia: Eksperci techniczni przeprowadzili symulację gabarytową – okno, przez które z gracją wślizgnął się sprawca, było niezwykle ciasne i wąskie. Oszacowano, na podstawie układu kości barkowych, że zdesperowany włamywacz musiał być szczupły, sprawny i nie mógł ważyć ani grama więcej niż 86 kg, bo zaklinowałby się w ramie na amen.',
      'Porzucony dokument: Obok rozsypanej na posadzce ziemi z butów, technicy policyjni podnieśli bardzo precyzyjnie rozpisany plan treningowo-dietetyczny z licznikiem kilokalorii. Z odręcznych notatek na marginesach wynikało czarno na białym, że właściciel rozpiski poddał się w ostatnich miesiącach morderczemu wyzwaniu – za cel postawił sobie zejście z wysokiej wagi 98 kg na wymarzone, odtłuszczone 85 kg.',
      'Bodziec zapachowy w pokoju: Pierwsi funkcjonariusze interwencyjni raportowali w protokole, że w zamkniętym, dusznym pokoju z sejfem zamiast zapachu morskiej bryzy długo unosił się niezwykle intensywny, chemiczny aromat potu zmieszanego z syntetyczną, owocową odżywką białkową.'
    ],
    hint: 'Zwykły chudy włamywacz nie gubi planów treningowych. Z kolei ociężały inwestor zaklinowałby się w framudze po kilku centymetrach. Szukaj osoby, u której upór i drakońska redukcja ogromnej wagi zbiegły się w czasie, pozwalając na wykonanie tak brawurowego fizycznie numeru.',
    labItem: 'Kropla gęstego, zaschniętego potu zabezpieczona na plastikowej ramie ciasnego lufcika okiennego.',
    labCost: 300,
    labResult: 'Częstotliwość analizy spektrometrycznej udowodniła, że wydzielina potowa zawiera gigantyczne stężenie specyficznego aminokwasu (kreatyny) oraz ciał ketonowych typowych dla profesjonalnych atletów i osób na bardzo ostrej, zdeterminowanej redukcji sportowej.',
    suspects: [
      { name: 'Krystian (Drobny Złodziejaszek)', motive: 'Seryjny, lokalny włamywacz z wielokrotnymi wyrokami. Waży zaledwie 70 kg, z natury bardzo chudy patyk, nigdy w życiu nie przekroczył progu siłowni i nie używa suplementów.' },
      { name: 'Konkurencyjny Inwestor', motive: 'Zależało mu strategicznie na zdobyciu wglądu do rzutów i akt własności pobliskich gruntów pod ogromny kurort. Mężczyzna cierpi jednak na otyłość, nosi rozmiar ubrań XXL i waży ponad 120 kg.' },
      { name: 'Krzysztof (Bywalec Siłowni)', motive: 'Niesamowicie zdeterminowany na swój cel. Od połowy listopada wprowadził brutalną dietę i schudł z masy 98 kg na stabilne 85 kg. Miał silny prywatny motyw do sprawdzenia papierów gruntowych w tych domkach.' },
      { name: 'Samotny Plażowicz', motive: 'Notorycznie kręcił się wokół ogrodzonych, prywatnych posesji domków po zmroku z wykrywaczem metali, rzekomo szukając zgubionego zegarka żony.' },
      { name: 'Lokalny Stróż Nocny', motive: 'Jako szef ochrony dysponuje pękiem kluczy-masterów otwierających frontowe i tylne drzwi do każdego z domków. Zarabia najniższą krajową i tonie w niespłaconych pożyczkach z parabanków.' }
    ],
    correctSuspectIndex: 2, // Krzysztof
    evidenceList: [
      'Fakt posiadania oryginalnych kluczy do drzwi wejściowych przez stróża nocnego – włamanie okienne traci dla niego logiczny sens.',
      'Naturalnie niska waga i wątła budowa Krystiana nie pasująca do znalezionych planów ostrej redukcji.',
      'Połączenie potu z kreatyną na ramie oraz bezsporny fakt brawurowego, celowego zrzucenia przez oskarżonego wagi z 98 kg na 85 kg, co uczyniło ten wyczyn biomechanicznie możliwym.',
      'Gigantyczny rozmiar ubrań i waga inwestora dyskwalifikująca jego ciało z możliwości przejścia przez małą lukę.',
      'Znaleziony nieopodal płotu zabrudzony rdzą i piaskiem amatorski wykrywacz metali.'
    ],
    correctEvidenceIndex: 2,
    solvedMessage: 'Znakomity tok rozumowania detektywie. Ostra ambicja na zrzucenie kilogramów przyniosła Krzysztofowi podwójny, niespodziewany efekt – formę życia oraz idealne, graniczne parametry klatki piersiowej, które umożliwiły mu karkołomne prześlizgnięcie się przez malutki lufcik. Gdyby ważył kilogram więcej, utknąłby na miejscu zbrodni.'
  },
  {
    id: 'case_6', title: 'Morderstwo na Jeżycach', type: 'Spisek Deweloperski', difficulty: 'Ekspert', reward: 900, minRankLevel: 3,
    intro: 'Głucha noc i ostre światła kogutów policyjnych pod wejściem do surowego gmachu Urzędu Skarbowego Poznań-Jeżyce. Na bruku przed wejściem leży ciało bezwzględnego naczelnika wydziału budownictwa. Urzędnik słynął z braku litości dla zwykłych ludzi. Morderca przed ucieczką wdarł się jeszcze do biura ofiary, zostawiając wściekłą wiadomość – na dębowym blacie brutalnie podarł w drobne, nieczytelne strzępy kilka specjalnych wniosków o przydział długo wyczekiwanych mieszkań społecznych (w systemie TBS). W ciemnościach okoliczni mieszkańcy usłyszeli tylko ryk silnika, jednak miejski monitoring drogowców rzuca na sprawę mętne, bardzo techniczne światło.',
    clues: [
      'Gęsta analiza zapisu kamer miejskich z ulicy Kraszewskiego i Polnej wykazała, że z miejsca morderstwa, gwałtownie i bez wyłączania świateł, ewakuowały się dwa zupełnie różne, niepasujące do siebie samochody: nowiutki, aerodynamiczny i hybrydowy sedan Lexus GS 450h oraz stary, ciężki, terenowo-miejski SUV Ford Maverick wyposażony w potężny silnik benzynowy 3.0 V6 sprzężony ze starą automatyczną skrzynią biegów.',
      'Kluczowe zeznanie przypadkowego palacza w oknie pobliskiej kamienicy: Świadek zarzeka się, że odgłos uciekającego z piskiem opon mordercy nie brzmiał jak wyścigowe Ferrari, ale potężnie, gardłowo i uciążliwie dudnił w ścianach budynków. Zwrócił uwagę na głośny, wibrujący rezonans wydechu pod obciążeniem.',
      'Fakty o Lexusie podczas wstępnego zatrzymania do wyjaśnienia: Funkcjonariusze drogówki sprawdzili ciśnienie – opony Japończyka były pedantycznie napompowane równiutko do 2.7 bar. Jego kierowca fanatycznie opowiadał na przesłuchaniu, że dba o każdy kropelkę benzyny i od tygodnia wpatruje się w różnicę spalania (komputer pokazuje 7.9 l/100km, chociaż fizycznie dystrybutor leje mu 8.2 l/100km). Tak zapalony ekokierowca przysięga, że nigdy z zasady nie dodaje gwałtownie gazu do oporu.'
    ],
    hint: 'Zastanów się nad kulturą pracy i fizyką układów napędowych. Lexus to skomplikowana, bezstopniowa i przeraźliwie cicha hybryda optymalizowana na ekojazdę, której właściciel przelicza setne litra spalania. Przypomnij sobie legendarny "rezonans" charakterystyczny dla starego widlastego silnika (V6) pracującego na automacie. Ten ryk budzi jeżyckie kamienice.',
    labItem: 'Silnie osmolony, pęknięty kawałek termicznego, plecionego przewodu wyrwany z osłony zaworu EGR, który odpadł z uciekającego samochodu i potoczył się po kostce brukowej.',
    labCost: 300,
    labResult: 'Identyfikacja z użyciem katalogów OEM i ekspertyzy ASO wykluczyła powiązanie części z nowoczesną hybrydą. Potwierdzono, że jest to specyficzna, rzadka część montowana na osłonie bloku silnika i kolektorze w amerykańskich konstrukcjach Forda Mavericka z lat 2001-2004. Biegły dodał, że poluzowanie tej osłony zawsze skutkuje uciążliwym wibrującym rezonansem w przedziale od 1400 do 2300 obrotów na minutę silnika.',
    suspects: [
      { name: 'Kierowca Lexusa (Kamil)', motive: 'Spanikował i uciekał po nocach, by ukryć rzekome oszustwa podatkowe przed planowaną na rano skrupulatną kontrolą urzędu skarbowego na Jeżycach.' },
      { name: 'Porywczy Radny Osiedlowy', motive: 'Zablokowano mu budżet obywatelski i dotację unijną na ławki z donicami na asfalcie. Nie posiada prawa jazdy, a po mieście manifestacyjnie porusza się wyłącznie sportowym rowerem.' },
      { name: 'Właściciel Mavericka (Krzysztof)', motive: 'Urzędnik tuż przed śmiercią złośliwie, niesprawiedliwie i pismem urzędowym odrzucił wniosek o mieszkanie w systemie TBS złożony przez niego i jego narzeczoną, burząc ich marzenia.' },
      { name: 'Bezwzględny Deweloper z Podolan', motive: 'Toczył wielomilionowy spór o nielegalnie postawiony blok. Zamiast stać w korkach, uwielbia na spotkania biznesowe i prywatne imprezy latać wynajmowanym helikopterem z wynajętym pilotem.' },
      { name: 'Przestraszony Przechodzień', motive: 'Bezdomny, który spał w rowie naprzeciwko urzędu i widział całe zajście, znalazłszy się w bardzo złym miejscu w najbardziej niewłaściwym czasie.' }
    ],
    correctSuspectIndex: 2, // Właściciel Mavericka (Krzysztof)
    evidenceList: [
      'Minimalne zużycie paliwa w komputerze pokładowym hybrydowego Lexusa i opory toczenia w jego gładkich oponach wykluczają ostrą ucieczkę.',
      'Odrzucony w złośliwy sposób wniosek o TBS dla narzeczonych powiązany fizycznie i mechanicznie ze znalezionym przy zwłokach pękniętym, rezonującym przewodem V6 od Mavericka.',
      'Książka lotów helikoptera i odczyty z wieży kontroli lotów stawiające poza marginesem błędu podejrzanego dewelopera.',
      'Niepodważalne zeznania roztrzęsionego rowerzysty zarejestrowane na kamerce GoPro umieszczonej na kasku kierownika osiedla.',
      'Odrestaurowane, cyfrowe taśmy z nocnego monitoringu straży miejskiej nagrywające pobliski skwer.'
    ],
    correctEvidenceIndex: 1,
    solvedMessage: 'Zimno, bezlitośnie w punkt detektywie! Frustracja Krzysztofa sięgnęła zenitu po aroganckim, biurokratycznym odrzuceniu wymarzonego mieszkania TBS, a wściekłość przelał on na sadyzm wobec urzędnika. Choć w ciemnościach dwa samochody zmyliły trop, to potężny mechaniczny rezonans uciekającego z miejsca wibracjami amerykańskiego V6 powiązanego z odpadniętą w pośpiechu uszczelką, bezapelacyjnie go pogrążył. Zwycięża fizyka i logika motoryzacyjna.'
  },
  {
    id: 'case_7', title: 'ARCHIWUM X: Złoty Bootloop', type: 'Sprawa Beznadziejna', difficulty: 'Niemożliwa', reward: 1500, minRankLevel: 4,
    intro: 'Złota, ciężka i lekko zakurzona tektura oznaczona krwistoczerwoną pieczęcią Departamentu Spraw Ściśle Tajnych i Niewyjaśnionych (ARCHIWUM X). Od lat nierozwiązana, wstrząsająca sprawa wielkiej kradzieży tożsamości i gigantycznych przelewów wyprowadzonych z rządowego konta operacyjnego do rajów podatkowych. Podczas brawurowego nocnego nalotu na ukrytą dziuplę w centrum miasta śledczy CBŚP zabezpieczyli u potężnego pasera tylko jeden dowód rzeczowy, skrywający miliardowe logi bankowe i kontakty – zablokowany sprzętowo telefon ofiary.',
    clues: [
      'Inspekcja techniczna i softwareowa w kwaterze głównej wykazała bez wątpliwości, że zabezpieczone urządzenie to dość leciwy model smartfona: Apple iPhone 7. Analiza oprogramowania w logach zewnętrznych pokazała, że urządzenie uparcie, przez lata działało na archaicznym, niszowym systemie operacyjnym w wersji iOS 15.8.8, odmawiając aktualizacji po wygaśnięciu wsparcia producenta.',
      'Sprzęt uległ krytycznemu, pozornie niemożliwemu do obejścia uszkodzeniu pamięci startowej – wpadł w przerażający dla użytkowników stan tzw. "bootloopa" (czyli tkwił w nieskończonej pętli bezsensownych restartów, wyświetlając tylko gasnące i pulsujące logo czarno-białego jabłka).',
      'Elitarne jednostki hakerów z działu cyberprzestępczości Komendy Głównej załamały ręce. Systemowe oprogramowanie Apple (iTunes na Windows / Finder na MacOS) wymusza w takich uceglonych modelach procedurę tzw. Recovery i czystego Restore, co nieuchronnie niszczy (wymazuje do zera) bezcenne dane wewnątrz i aktywuje zaporę. Jedynym ratunkiem by zachować piki był cud lub niebezpieczny, omijający zabezpieczenia flash oprogramowania z zachowaniem danych użytkownika "Retain User Data". Ktoś to po cichu wykonał, wyczyścił rachunki z gotówki i zatarł w telefonie kluczowe aplikacje, nie kasując zdjęć.'
    ],
    hint: 'Żaden profesjonalny, szanujący się szef grupy hackerskiej w garniturze za 20 tysięcy nie będzie marnował cennego czasu i umiejętności na wskrzeszanie leciwego, kapryśnego iPhone 7, używając skompilowanych po chińsku darmowych narzędzi. Zwykły, zestresowany złodziej również potrafi co najwyżej odsprzedać sprzęt na tzw. "części i zbitą szybkę". Gdzieś w Wielkopolsce (np. w Poznaniu) żyje prywatny hobbysta i entuzjasta, który z potężnego uporu samodzielnie diagnozował ten konkretnie model na tym systemie bez wymazywania z niego zdjęć (Retain Data), opanowując usterkę przy pomocy kombajnu oprogramowania zwanego 3uTools zainstalowanego na stacjonarnym domowym 'Blaszaku' (PC Windows).',
    labItem: 'Klon binarny twardego dysku talerzowego (HDD) komputera stacjonarnego na systemie operacyjnym Microsoft Windows 11 przejętego przez śledczych na kwaterze jednego z cywilnych podejrzanych o kontakty z siatką przestępczą.',
    labCost: 300,
    labResult: 'Cicha weryfikacja sum kontrolnych oprogramowania diagnostycznego przez agentów Interpolu w dolinie krzemowej i samej siedzibie Cupertino bezlitośnie wskazuje prawdę: krytyczne pakiety dekompresji (tzw. shsh blobs i pliki IPSW podpisane przez serwery) oraz logi wgrania systemu operacyjnego za pośrednictwem "Flash & JB" omijając procedurę awaryjną Apple, pochodzą fizycznie z pliku dziennika narzędzia 3uTools zapisywanego z uporem maniaka pod konkretną i unikatową cywilną ścieżką w systemie Windows: "C:/Users/Krzysztof/AppData/...".',
    suspects: [
      { name: 'Krzysztof z Poznania', motive: 'Prywatny pasjonat, ukryty hobbysta-informatyk. Chwalił się na wąskich forach, że po godzinach samodzielnie wygrał wielką nierówną batalię z bootloopem we wrednym układzie NAND w modelu iPhone 7 na przestarzałym sofcie iOS 15.8.8, odzyskując zablokowane od dawna wrażliwe fotografie. Genialnie oszukał procedury odtwarzania Apple na starym Windowsie przy pomocy nieoficjalnego narzędzia 3uTools.' },
      { name: 'Szef Szajki Hakerów i Przestępczości Zorganizowanej', motive: 'Niewiarygodnie zamożny i bezlitosny. Nienawidzi wolnych technologii. Zawodowo otacza się wyłącznie opłacanymi informatykami używającymi wyłącznie najnowszego, opancerzonego iPhone 15 Pro Max z potrójnym szyfrowaniem, z obrzydzeniem nie dotykając starego, uceglonego złomu wyciągniętego komuś z brudnej kieszeni spod ziemi.' },
      { name: 'Lokalny Cinkciarz i Paser Elektroniki', motive: 'Złapany na gorącym uczynku. Skupuje za bezcen kradzione od lombardów i pijaczków zablokowane z iCloud telefony, ale z racji braku elementarnej wiedzy, nie potrafi ich nawet samoczynnie naładować i włączyć do trybu początkowego.' },
      { name: 'Cyniczny Pracownik Autoryzowanego Serwisu', motive: 'Miał dostęp do drogich maszyn, jednak odmawiał jakiejkolwiek próby naprawy i diagnostyki klientom, wyniośle tłumacząc, że w iPhone 7 "płyta główna, kodek i pamięć NAND już dawno zepsuły się na twardo" i należy u nich kupić nowy sprzęt na raty, bezwzględnie zbywając desperatów potrzebujących danych.' },
      { name: 'Zwykły Szary Użytkownik Kawiarni', motive: 'Brak mu jakichkolwiek finansów na zapłatę okupu hakerom, po prostu po raz dziesiąty zgubił zapisaną na karteczce odpowiedź na sekretne pytanie iCloud.' }
    ],
    correctSuspectIndex: 0, // Krzysztof z Poznania
    evidenceList: [
      'Brak jakiejkolwiek specjalistycznej wiedzy technologicznej udowodniony na taśmie z podsłuchu przez ulicznego i ograniczonego pasera lombardowego.',
      'Oficjalna, arogancka pismem urzędowym odmowa jakiejkolwiek ryzykownej autoryzowanej naprawy i wgrywania softu obniżającego wartość przez pracownika drogiego serwisu.',
      'Potwierdzone trzykrotnym pomyśleniem zablokowane amatorskie konto AppleID w chmurze iCloud zwykłego spanikowanego użytkownika bez wpływu na środowisko uruchomieniowe NAND.',
      'Odnalezienie najnowszego sprzętu marki premium oraz logów drogich narzędzi szyfrujących używanych przez paranoicznego szefa szajki hakerów.',
      'Potężne i bezsprzeczne wygenerowane logi z narzędzia 3uTools ratujące z bootloopa oprogramowanie systemowe iOS z zachowaniem danych, osadzone w rzekomo czystym cywilnym katalogu komputera z etykietą dysku "C:/Users/Krzysztof" pracującym na systemie Microsoft Windows.'
    ],
    correctEvidenceIndex: 4,
    solvedMessage: 'NIEPRAWDOPODOBNE! Wykazałaś się analitycznym zmysłem poza skalą! Rozwiązałaś zablokowaną od lat czerwoną sprawę z elitarnego Archiwum X, przed którą uginały się całe sztaby ekspertów w garniturach! Logi instalacyjne darmowego chińskiego 3uTools pozostawione bez odpowiedniego zamazania na prywatnym blaszaku PC u zwykłego, zdawałoby się, entuzjasty wprost z katalogu "C:/Users/Krzysztof", stanowiły ostateczny, bezsprzeczny i niemożliwy do sfałszowania dowód cichego wskrzeszenia przeklętego systemu i udanego włamania do iPhone 7 z wersją iOS 15.8.8. Chapeau bas, Pani Inspektor. Jesteś prawdziwą legendą tego wydziału.'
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
  
  // Active Case UI
  const [selectedCase, setSelectedCase] = useState(null);
  const [arrestTarget, setArrestTarget] = useState(null); 
  const [selectedEvidence, setSelectedEvidence] = useState(''); 
  
  const [caseStatus, setCaseStatus] = useState('open'); 
  const [showConfetti, setShowConfetti] = useState(false);

  // --- BAZA DANYCH ---
  useEffect(() => {
    if (!currentUser) return;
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
  }, [currentUser]);

  const handleAuth = async (isRegister) => {
    if (usernameInput.length < 3 || passwordInput.length < 3) return setAuthError('Minimum 3 znaki!');
    const uRef = doc(db, 'casino_users', usernameInput);
    const snap = await getDoc(uRef);

    if (isRegister) {
      if (snap.exists()) return setAuthError('Nazwa zajęta!');
      await setDoc(uRef, { password: passwordInput, balance: 100, solvedCases: [], failedCases: [], purchasedHints: [], purchasedLabs: [] });
      setCurrentUser(usernameInput); setBalance(100); setSolvedCases([]); setFailedCases([]); setPurchasedHints([]); setPurchasedLabs([]); setAuthError('');
    } else {
      if (!snap.exists() || snap.data().password !== passwordInput) return setAuthError('Błędne dane!');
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

  // --- LOGIKA NAKAZU ARESZTOWANIA (1 SZANSA) ---
  const confirmArrest = async () => {
    if (!arrestTarget || selectedEvidence === '') return alert("Wybierz dowód z listy, by złożyć prawidłowy, uzasadniony wniosek!");
    
    const uRef = doc(db, 'casino_users', currentUser);
    
    // Weryfikacja: podejrzany ORAZ dowód muszą być poprawne by wygrać
    const isSuspectCorrect = arrestTarget.index === selectedCase.correctSuspectIndex;
    const isEvidenceCorrect = parseInt(selectedEvidence) === selectedCase.correctEvidenceIndex;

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
      // KARA -200 ZŁ ORAZ ZIMNA SPRAWA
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
    if (balance < 50) return alert("Brakuje środków na opłacenie cichego informatora (-50 zł)!");
    const newBalance = balance - 50;
    const newHints = [...purchasedHints, selectedCase.id];
    
    const uRef = doc(db, 'casino_users', currentUser);
    await updateDoc(uRef, { balance: newBalance, purchasedHints: newHints });
    
    setBalance(newBalance); setPurchasedHints(newHints);
  };

  const buyLab = async () => {
    if (balance < 300) return alert("Droga operacja. Koszt priorytetowego laboratorium to aż 300 zł. Nie masz budżetu operacyjnego!");
    const newBalance = balance - 300;
    const newLabs = [...purchasedLabs, selectedCase.id];
    
    const uRef = doc(db, 'casino_users', currentUser);
    await updateDoc(uRef, { balance: newBalance, purchasedLabs: newLabs });
    
    setBalance(newBalance); setPurchasedLabs(newLabs);
  };

  const closeCase = () => {
    setSelectedCase(null); setArrestTarget(null); setSelectedEvidence(''); setCaseStatus('open'); setShowConfetti(false);
  };

  // --- WIDOK LOGOWANIA ---
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-900 via-gray-900 to-black flex flex-col items-center justify-center p-4">
        <Link to="/" className="absolute top-6 left-6 text-2xl text-slate-400 hover:text-white transition-colors">← Wróć</Link>
        <Snowfall color="#475569" snowflakeCount={30} style={{ opacity: 0.5 }} />
        <div className="bg-black/60 backdrop-blur-md p-8 rounded-3xl w-full max-w-sm border border-slate-600 text-center shadow-2xl z-10">
          <h2 className="text-3xl font-black text-slate-200 mb-2 uppercase tracking-widest" style={{ fontFamily: 'Georgia, serif' }}>Wydział Śledczy</h2>
          <p className="text-slate-400 text-xs mb-6 uppercase tracking-widest">Zaloguj się do akt operacyjnych</p>
          <input type="text" value={usernameInput} onChange={e => setUsernameInput(e.target.value)} className="w-full bg-slate-800/50 border border-slate-600 text-white rounded-xl p-3 mb-4 text-center font-mono" placeholder="Identyfikator (Nick z Kasyna)" />
          <input type="password" value={passwordInput} onChange={e => setPasswordInput(e.target.value)} className="w-full bg-slate-800/50 border border-slate-600 text-white rounded-xl p-3 mb-6 text-center font-mono" placeholder="Hasło dostępowe" />
          {authError && <p className="text-red-400 text-sm mb-4 font-bold">{authError}</p>}
          <div className="flex gap-4">
            <button onClick={() => handleAuth(false)} className="flex-1 bg-slate-700 hover:bg-slate-600 text-white font-bold py-3 rounded-xl transition-colors">Zaloguj</button>
            <button onClick={() => handleAuth(true)} className="flex-1 bg-red-800 hover:bg-red-700 text-white font-bold py-3 rounded-xl transition-colors">Nowy Profil</button>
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
        
        {/* Pasek nawigacji detektywa */}
        <div className="w-full max-w-6xl bg-slate-900 border border-slate-700 p-4 rounded-2xl shadow-2xl z-10 flex justify-between items-center mb-8">
          <Link to="/" className="text-slate-400 hover:text-white transition-colors font-bold uppercase tracking-widest text-xs flex items-center gap-2">
            <span className="text-xl">←</span> Główna Centrala
          </Link>
          <div className="flex items-center gap-4 md:gap-8">
            <div className="hidden md:flex flex-col items-end">
              <span className="text-[10px] uppercase tracking-widest text-slate-500 font-bold mb-1">Ranga Operacyjna ({solvedCases.length} Rozw.)</span>
              <span className="text-sm font-black text-amber-500 uppercase tracking-wider">{policeRankName}</span>
            </div>
            <div className="flex flex-col items-end">
              <span className="text-[10px] uppercase tracking-widest text-slate-500 font-bold mb-1">Budżet Śledczy</span>
              <div className="bg-slate-800 px-4 py-1 rounded-full flex items-center gap-2 border border-slate-700 shadow-inner">
                <span>💼</span><span className={`text-lg font-black ${balance < 0 ? 'text-red-500' : 'text-emerald-500'}`}>{balance} zł</span>
              </div>
            </div>
          </div>
        </div>

        <div className="w-full max-w-6xl z-10 mb-10 text-center">
          <h1 className="text-4xl md:text-6xl font-black text-white uppercase tracking-tighter mb-3 drop-shadow-xl" style={{ fontFamily: 'Georgia, serif' }}>Wydział <span className="text-red-600">Śledczy</span></h1>
          <p className="text-slate-400 font-mono text-sm md:text-base">Wybierz odpowiednie akta. Zapłać za laboratorium. Udowodnij winę twardymi poszlakami jednym, bezbłędnym strzałem.</p>
        </div>

        <div className="w-full max-w-6xl grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 z-10">
          {CASES.map(c => {
            const isSolved = solvedCases.includes(c.id);
            const isFailed = failedCases.includes(c.id);
            const isLocked = currentRankLevel < c.minRankLevel && !isSolved && !isFailed;
            const isXFiles = c.id === 'case_7';
            
            return (
              <div key={c.id} className={`relative p-5 rounded-xl border-2 transition-all duration-300 flex flex-col justify-between ${
                isLocked ? 'bg-slate-900/80 border-slate-800 opacity-60 grayscale' :
                isFailed ? 'bg-red-950/30 border-red-900/60 opacity-60' :
                isSolved ? 'bg-slate-900/50 border-emerald-900/50 opacity-80' : 
                isXFiles ? 'bg-red-950/20 border-red-900 hover:border-red-500 shadow-[0_0_15px_rgba(220,38,38,0.2)]' :
                'bg-slate-800 border-slate-600 hover:border-red-500 hover:shadow-[0_0_20px_rgba(220,38,38,0.15)] transform hover:-translate-y-1'
              }`}>
                
                {isLocked && <div className="absolute inset-0 flex items-center justify-center z-20 bg-slate-950/60 rounded-xl backdrop-blur-[2px]">
                   <div className="text-center">
                     <div className="text-4xl mb-2">🔒</div>
                     <div className="text-slate-400 font-bold uppercase text-xs">Ograniczenie Dostępowe:<br/>Wymagana Ranga:<br/><span className="text-red-400">{getRankName(c.minRankLevel)}</span></div>
                   </div>
                </div>}

                {isSolved && <div className="absolute top-4 right-4 text-emerald-500 font-black uppercase text-2xl opacity-20 rotate-12 border-4 border-emerald-500 p-1 pointer-events-none z-10">ZAMKNIĘTA</div>}
                {isFailed && <div className="absolute top-4 right-2 text-red-600 font-black uppercase text-xl opacity-30 -rotate-12 border-4 border-red-600 p-1 pointer-events-none z-10">NIEROZWIĄZANA</div>}
                
                <div>
                  <div className="flex justify-between items-start mb-4 relative z-10">
                    <div className={`${isXFiles ? 'bg-red-600 text-white' : 'bg-red-950/80 text-red-400'} border ${isXFiles ? 'border-red-400' : 'border-red-800/50'} text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded shadow-sm`}>
                      Akta: {c.id.replace('case_', '#00')}
                    </div>
                    <div className="text-emerald-400 font-bold text-sm bg-emerald-950/50 px-3 py-1 rounded-full border border-emerald-800/50 shadow-inner">Premia: +{c.reward} zł</div>
                  </div>
                  
                  <h3 className={`text-xl font-black mb-2 leading-tight ${isSolved ? 'text-slate-500' : isFailed ? 'text-red-900' : isXFiles ? 'text-red-500' : 'text-slate-200'}`} style={{ fontFamily: 'Georgia, serif', minHeight: '60px' }}>{c.title}</h3>
                  <p className="text-slate-400 text-[10px] uppercase font-bold tracking-widest mb-6">{c.type} • Trudność: <span className={c.difficulty === 'Niemożliwa' ? 'text-purple-500' : c.difficulty === 'Ekspert' ? 'text-red-400' : c.difficulty === 'Trudna' || c.difficulty === 'Wysoka' ? 'text-amber-400' : 'text-emerald-400'}>{c.difficulty}</span></p>
                </div>
                
                <button 
                  onClick={() => !isLocked && !isFailed && setSelectedCase(c)}
                  disabled={isLocked || isFailed}
                  className={`w-full py-3 rounded-lg font-bold uppercase tracking-widest text-xs transition-all mt-auto z-10 ${
                    isLocked ? 'bg-slate-800 text-slate-600 border border-slate-700 cursor-not-allowed' :
                    isFailed ? 'bg-red-950 text-red-900 border border-red-900 cursor-not-allowed' :
                    isSolved ? 'bg-slate-800 text-slate-500 border border-slate-700 hover:bg-slate-700' : 
                    isXFiles ? 'bg-red-600 hover:bg-red-500 text-white shadow-[0_0_15px_rgba(220,38,38,0.5)] border border-red-400' :
                    'bg-gradient-to-r from-slate-700 to-slate-800 hover:from-slate-600 hover:to-slate-700 text-white shadow-lg border border-slate-500'
                  }`}
                >
                  {isLocked ? 'Zablokowane' : isFailed ? 'Zimna Sprawa' : isSolved ? 'Przejrzyj Raport' : 'Otwórz Akta, Detektywie'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // --- WIDOK AKT SPRAWY ---
  const isCurrentlySolved = solvedCases.includes(selectedCase.id);
  const isCurrentlyFailed = failedCases.includes(selectedCase.id);
  const hasHint = purchasedHints.includes(selectedCase.id);
  const hasLab = purchasedLabs.includes(selectedCase.id);

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center relative font-sans p-4 md:p-8">
      {showConfetti && <Confetti width={width} height={height} recycle={false} numberOfPieces={500} colors={['#ef4444', '#f59e0b', '#10b981']} />}
      
      {/* Tło policyjna taśma */}
      <div className="fixed top-20 -left-10 w-[120%] h-8 bg-yellow-400/20 rotate-3 z-0 pointer-events-none flex items-center justify-around overflow-hidden border-y border-yellow-500/30">
        {[...Array(10)].map((_,i) => <span key={i} className="text-black font-black uppercase text-xs tracking-[0.5em] opacity-30">CRIME SCENE DO NOT CROSS</span>)}
      </div>

      <div className="w-full max-w-4xl bg-[#eef0f2] rounded-sm shadow-[0_20px_50px_rgba(0,0,0,0.6)] p-6 md:p-12 relative mt-4 z-10 border-l-8 border-slate-800">
        <style>{`.bg-dossier { background-image: radial-gradient(#cbd5e1 1.5px, transparent 1.5px); background-size: 24px 24px; }`}</style>
        <div className="absolute inset-0 bg-dossier opacity-40 pointer-events-none"></div>

        <div className="flex justify-between items-center mb-8 relative z-10 border-b-2 border-slate-300 pb-4">
           <button onClick={closeCase} className="text-slate-500 hover:text-black font-bold uppercase tracking-widest text-[10px] border border-slate-400 px-3 py-1 rounded transition-colors bg-white/50 shadow-sm">Odłóż teczkę do szafki</button>
           <div className="text-slate-500 font-mono text-[10px] uppercase font-bold text-right">Departament Spraw<br/>Trudnych i Niewyjaśnionych</div>
        </div>

        <div className="text-center mb-10 relative z-10">
          <div className="inline-block border-y-[3px] border-black py-3 mb-4 px-8">
            <h2 className="text-3xl md:text-5xl font-black text-black uppercase tracking-tighter" style={{ fontFamily: 'Georgia, serif' }}>{selectedCase.title}</h2>
          </div>
          <div className="text-slate-600 font-mono text-xs uppercase tracking-widest font-bold">Oficjalna Sygnatura Akt Operacyjnych: {selectedCase.id.toUpperCase()} • STATUS: POUFNE</div>
        </div>

        <div className="space-y-10 font-mono text-sm text-slate-800 leading-relaxed relative z-10">
          
          <section>
            <h4 className="font-black uppercase border-b-2 border-slate-800 mb-3 text-white bg-slate-800 inline-block px-3 py-1 text-xs tracking-widest shadow-sm">Notatka Służbowa Oficera Śledczego (Wstęp z miejsca zdarzenia)</h4>
            <p className="text-justify font-medium bg-white/70 p-6 border-l-4 border-slate-500 leading-loose shadow-sm">{selectedCase.intro}</p>
          </section>
          
          <section>
            <h4 className="font-black uppercase border-b-2 border-slate-800 mb-3 text-white bg-slate-800 inline-block px-3 py-1 text-xs tracking-widest shadow-sm">Zabezpieczone Zeznania i Zarejestrowane Poszlaki</h4>
            <ul className="space-y-4">
              {selectedCase.clues.map((clue, idx) => (
                <li key={idx} className="flex gap-4 bg-white/70 p-4 border border-slate-300 shadow-sm">
                  <span className="text-red-700 font-black">[{idx+1}]</span> <span className="leading-relaxed">{clue}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* INFORMATOR */}
          <section className="bg-amber-50/50 p-4 border border-amber-300 border-dashed rounded shadow-sm">
            <h4 className="font-black uppercase mb-3 text-amber-800 text-xs tracking-widest">Wskazówka od informatora z Czarnego Rynku</h4>
            {hasHint || isCurrentlySolved || isCurrentlyFailed ? (
               <div className="bg-amber-100 border-l-4 border-amber-500 p-4 text-amber-900 font-bold italic leading-relaxed">
                 "Posłuchaju uważnie detektywie, nie za darmo ryzykuję głową... {selectedCase.hint}"
               </div>
            ) : (
               <div className="flex flex-col sm:flex-row justify-between items-center gap-4 bg-white/60 p-4 border border-amber-300 shadow-sm">
                 <span className="text-slate-600 text-xs text-center sm:text-left leading-relaxed">Utknąłeś w martwym punkcie z logicznym dedukowaniem? Zapłać cichemu informatorowi na ulicy za pomocną aluzję i zwrócenie uwagi na ważne fakty. Bezpardonowo pobierzemy kwotę z Twojego budżetu operacyjnego.</span>
                 <button onClick={buyHint} className="whitespace-nowrap bg-amber-600 hover:bg-amber-500 text-white font-black uppercase text-[10px] tracking-widest px-4 py-3 rounded shadow-md transition-colors">
                   Kup Wskazówkę (-50 zł)
                 </button>
               </div>
            )}
          </section>

          {/* LABORATORIUM KRYMINALISTYCZNE */}
          <section className="bg-blue-50/50 p-4 border border-blue-300 border-dashed rounded shadow-sm">
            <h4 className="font-black uppercase mb-3 text-blue-800 text-xs tracking-widest">Wydział Techniki / Specjalistyczne Laboratorium Kryminalistyczne</h4>
            <div className="bg-white/70 p-4 border border-slate-300 shadow-sm mb-4 leading-relaxed">
              <span className="font-bold text-black uppercase underline decoration-2 decoration-blue-500">Zabezpieczony fizyczny materiał (Oczekuje na badania chemiczne w magazynie):</span> {selectedCase.labItem}
            </div>
            {hasLab || isCurrentlySolved || isCurrentlyFailed ? (
               <div className="bg-blue-100 border-l-4 border-blue-600 p-4 text-blue-900 font-bold font-mono text-xs leading-relaxed shadow-inner">
                 <span className="text-red-700">[OFICJALNY DOKUMENT EKSPERTYZY]:</span><br/><br/>{selectedCase.labResult}
               </div>
            ) : (
               <div className="flex flex-col sm:flex-row justify-between items-center gap-4 bg-white/60 p-4 border border-blue-300 shadow-sm">
                 <span className="text-slate-600 text-xs text-center sm:text-left leading-relaxed">Pominięcie biurokracji i bardzo droga ekspertyza naukowa wymagająca sprowadzania odczynników zagranicznych. Cennik to aż 300 zł ucinane z funduszy. Wynik (pieczęć biegłego) z profilowaniem otrzymasz natychmiastowo na ekran.</span>
                 <button onClick={buyLab} className="whitespace-nowrap bg-blue-700 hover:bg-blue-600 text-white font-black uppercase text-[10px] tracking-widest px-4 py-3 rounded shadow-md transition-colors">
                   Zleć Badania Naukowe (-300 zł)
                 </button>
               </div>
            )}
          </section>

          {/* PODEJRZANI & NAKAZ ARESZTOWANIA */}
          <section>
            <h4 className="font-black uppercase border-b-2 border-slate-800 mb-4 text-white bg-slate-800 inline-block px-3 py-1 text-xs tracking-widest shadow-sm">Osoby znajdujące się w Kręgu Zainteresowania Prokuratora (Podejrzani)</h4>
            <div className="grid grid-cols-1 gap-5">
              {selectedCase.suspects.map((suspect, idx) => (
                <div key={idx} className="border border-slate-400 p-5 bg-white shadow-sm flex flex-col md:flex-row items-start md:items-center gap-5 transition-colors hover:bg-slate-50">
                  <div className="w-14 h-14 bg-slate-200 border border-slate-400 flex items-center justify-center text-2xl shadow-inner grayscale shrink-0">👤</div>
                  <div className="flex-1">
                    <div className="font-black text-black uppercase border-b border-slate-300 pb-2 mb-2 tracking-wide text-sm">{suspect.name}</div>
                    <div className="text-xs text-slate-700 leading-relaxed"><span className="font-black text-red-700 uppercase bg-red-100 px-1">Główny Motyw Operacyjny Oraz Alibi:</span><br/> {suspect.motive}</div>
                  </div>
                  
                  {!isCurrentlySolved && !isCurrentlyFailed && caseStatus !== 'solved' && (
                    <button 
                      onClick={() => setArrestTarget({ ...suspect, index: idx })}
                      className="mt-4 md:mt-0 w-full md:w-40 bg-slate-800 hover:bg-red-700 text-white font-bold uppercase text-[10px] tracking-widest px-4 py-3 shadow-md transition-colors shrink-0 border border-slate-600"
                    >
                      Aresztuj Osobę
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* MODAL NAKAZU ARESZTOWANIA (Wybór dowodu) */}
        {arrestTarget && (
          <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
             <div className="bg-slate-200 border-4 border-slate-800 p-8 max-w-lg w-full rounded shadow-2xl relative">
                <div className="absolute top-0 left-0 w-full h-3 bg-red-700"></div>
                <h3 className="font-black text-3xl uppercase text-center mb-4 mt-2" style={{ fontFamily: 'Georgia, serif' }}>Wniosek o nakaz aresztowania prokuratora</h3>
                <p className="text-center font-mono text-sm mb-6 border-b-2 border-slate-400 pb-6 leading-relaxed">
                  Z pełną świadomością konstytucyjną ryzykujesz wnioskowanie izolacyjne dla osoby:<br/><strong className="text-red-700 text-2xl mt-2 block underline">{arrestTarget.name}</strong>
                </p>
                
                <div className="mb-8">
                  <label className="block text-xs font-black uppercase mb-3 text-slate-800">Wybierz jeden kluczowy dowód procesowy w 100% potwierdzający winę oskarżonego i wylkuczający wszystkie pozostałe hipotezy alibi:</label>
                  <select 
                    value={selectedEvidence} 
                    onChange={(e) => setSelectedEvidence(e.target.value)} 
                    className="w-full p-4 border border-slate-500 bg-white font-mono text-[11px] uppercase shadow-inner cursor-pointer"
                  >
                    <option value="" disabled>--- Kliknij aby rozwinąć listę dowodów rzeczowych ---</option>
                    {selectedCase.evidenceList.map((ev, i) => (
                      <option key={i} value={i}>{ev}</option>
                    ))}
                  </select>
                </div>

                <div className="bg-red-100 border border-red-400 p-4 mb-8 text-xs text-red-900 font-bold text-justify leading-relaxed shadow-sm">
                  ⚠️ PAMIĘTAJ O ZASADACH ŚLEDZTWA, DETEKTYWIE: Wskazanie przed sędzią niewinnej osoby LUB dopasowanie chociażby źle sformułowanego dowodu z listy skutkuje błyskawicznym ODRZUCENIEM twojego wniosku w sądzie. 
                  Zostaniesz srogo ukarany z budżetu wydziału grzywną <span className="font-black text-red-700 text-sm">-200 zł</span>, a przerażony morderca skutecznie ucieknie za granicę. Sprawa trafi permanentnie do szuflady bez dna z pieczątką (Zimna Sprawa - Nierozwiązana)! MASZ TYLKO 1 JEDNĄ STRZAŁĘ!
                </div>

                <div className="flex gap-4">
                  <button onClick={() => {setArrestTarget(null); setSelectedEvidence('');}} className="flex-1 bg-slate-500 hover:bg-slate-600 text-white font-bold py-4 uppercase text-[10px] tracking-widest shadow-md transition-colors">Wycofaj się i myśl dalej</button>
                  <button onClick={confirmArrest} className="flex-[2] bg-red-700 hover:bg-red-800 text-white font-black py-4 uppercase text-xs tracking-widest shadow-xl transition-transform hover:scale-[1.02] border-2 border-red-900">Złóż Podpisany Wniosek Sądowy</button>
                </div>
             </div>
          </div>
        )}

        {/* WYNIK ŚLEDZTWA */}
        <div className="mt-12 pt-8 relative z-10">
          {isCurrentlySolved || caseStatus === 'solved' ? (
            <div className="bg-emerald-50 border-4 border-emerald-500 p-8 rounded-lg text-center relative overflow-hidden shadow-[0_10px_30px_rgba(16,185,129,0.3)]">
              <div className="absolute -right-6 -top-10 text-emerald-500/20 font-black text-[12rem] pointer-events-none">✓</div>
              <h3 className="text-emerald-800 font-black text-3xl uppercase tracking-widest mb-4 relative z-10" style={{ fontFamily: 'Georgia, serif' }}>SPRAWA OFICJALNIE ZAMKNIĘTA W SĄDZIE</h3>
              <p className="text-emerald-900 font-mono text-[13px] leading-loose relative z-10 bg-white/70 p-6 rounded border border-emerald-300 text-justify">{selectedCase.solvedMessage}</p>
              <div className="mt-6 inline-block bg-emerald-600 text-white px-8 py-3 rounded-full font-black text-sm tracking-widest shadow-xl relative z-10 border border-emerald-400">
                Wypłacono na fundusz państwowy potężną premię operacyjną: +{selectedCase.reward} zł
              </div>
            </div>
          ) : caseStatus === 'error' || isCurrentlyFailed ? (
             <div className="bg-red-50 border-4 border-red-700 p-8 rounded-lg text-center shadow-[0_10px_30px_rgba(220,38,38,0.3)] relative overflow-hidden">
                <div className="absolute -left-6 -top-10 text-red-700/10 font-black text-[12rem] pointer-events-none">X</div>
                <h3 className="text-red-900 font-black text-3xl uppercase tracking-widest mb-4 relative z-10 drop-shadow-sm" style={{ fontFamily: 'Georgia, serif' }}>ZIMNA SPRAWA (ZASZUFLADOWANA W ARCHIWUM)</h3>
                <p className="text-red-950 font-mono text-[13px] font-bold relative z-10 bg-white/60 p-4 border border-red-200">Sąd na posiedzeniu odrzucił dziurawy akt oskarżenia przedłożony przez Twój wydział. Przez brak rzetelnych dowodów na piśmie lub absurdalne, amatorskie aresztowanie niewinnej z punktu widzenia prawa osoby, straciliście cenny czas. Ostrzeżony realny sprawca błyskawicznie wyprzedał majątek, zatarł logi bankowe i na stałe uciekł z kraju z fałszywym paszportem nie zostawiając żadnych śladów ucieczki.</p>
                {caseStatus === 'error' && (
                  <div className="mt-6 inline-block bg-red-800 text-white px-8 py-3 rounded font-black text-sm tracking-widest relative z-10 shadow-xl animate-bounce border border-red-900">
                    SĄDOWA KARA PIENIĘŻNA POTRĄCONA Z TWOJEGO WYDZIAŁU: -200 zł
                  </div>
                )}
             </div>
          ) : null}
        </div>
        
        {/* Naklejka "ŚCIŚLE TAJNE" */}
        <div className="absolute top-12 right-6 text-red-700/10 font-black uppercase text-6xl rotate-12 pointer-events-none border-[8px] border-red-700/10 px-4 py-2" style={{ fontFamily: 'Georgia, serif' }}>
          ŚCIŚLE TAJNE
        </div>
      </div>
    </div>
  );
}