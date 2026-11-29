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

// --- ROZBUDOWANA BAZA SPRAW KRYMINALNYCH ---
const CASES = [
  {
    id: 'case_1', title: 'Czerwony Śnieg pod Giewontem', type: 'Górski Thriller', difficulty: 'Średnia', reward: 400, minRankLevel: 0,
    intro: 'W mroźny, grudniowy poranek TOPR odnajduje na szlaku ciało znanego zakopiańskiego dewelopera. Został przywiązany do skały, a w jego ustach morderca zostawił starą, rzymską monetę.',
    clues: [
      'Moneta w ustach ofiary to symbol zdrady (judaszowe srebrniki).',
      'Żona ofiary twierdzi, że mąż wyjechał do Warszawy. Jej telefon logował się jednak w nocy przy wejściu do TPN.',
      'Na śniegu obok ofiary zabezpieczono płytkie, małe ślady butów w rozmiarze 38.'
    ],
    hint: 'Zwróć uwagę na motyw zdrady i rozmiar butów. Potężni mężczyźni mają większe stopy.',
    labItem: 'Drobiny błota na wycieraczce jednego z samochodów podejrzanych.',
    labCost: 300,
    labResult: 'Analiza geologiczna wykazuje, że to rzadki rodzaj granitu występujący tylko na szlaku, gdzie znaleziono ofiarę.',
    suspects: [
      { name: 'Wspólnik z firmy', motive: 'Kłócili się o budowę kontrowersyjnego hotelu pod samymi Tatrami.' },
      { name: 'Katarzyna (Żona)', motive: 'Zdrada męża i widmo utraty majątku przed rozwodem. Nosi buty w rozmiarze 38.' },
      { name: 'Górski Kłusownik', motive: 'Notowany za agresję, widziany z bronią w okolicy.' },
      { name: 'Sąsiad z posesji obok', motive: 'Spory o miedzę i hałasujące quady ofiary.' },
      { name: 'Przewodnik Tatrzański', motive: 'Nienawidził dewelopera za niszczenie przyrody. Nosi rozmiar 38.' }
    ],
    correctSuspectIndex: 1, // Katarzyna
    evidenceList: [
      'Zeznania górskiego kłusownika',
      'Rzymska moneta jako historyczny artefakt',
      'Błoto ze szlaku w aucie żony + logowanie przy TPN',
      'Kłótnia o hotel w biurze',
      'Buty przewodnika górskiego'
    ],
    correctEvidenceIndex: 2,
    solvedMessage: 'Dokładnie. Ślady butów, logowanie telefonu i błoto na wycieraczce bezsprzecznie uziemiły Katarzynę.'
  },
  {
    id: 'case_2', title: 'Zapis w Testamencie', type: 'Dramat Prawniczy', difficulty: 'Wysoka', reward: 600, minRankLevel: 0,
    intro: 'W prestiżowej warszawskiej kancelarii prawnej umiera starszy partner. Toksykologia wykazuje obecność rzadkiej trucizny. Dzień wcześniej ofiara zmieniła testament.',
    clues: [
      'Truciznę podano w ulubionej kawie z ekspresu w gabinecie ofiary.',
      'Asystentka parzy kawę codziennie, ale tego dnia wzięła nagły urlop na żądanie.',
      'Zmieniony testament wydziedziczał syna ofiary, przekazując udziały fundacji.'
    ],
    hint: 'Asystentka nie wiedziała jeszcze o zwolnieniu. Szukaj kogoś, kto stracił majątek i był w budynku.',
    labItem: 'Niedopałek cygara znaleziony na klatce schodowej przy tylnym wejściu.',
    labCost: 300,
    labResult: 'Zabezpieczone DNA należy do bezpośredniego krewnego ofiary.',
    suspects: [
      { name: 'Asystentka Monika', motive: 'Zwolniona dyscyplinarnie (choć jeszcze o tym nie wiedziała).' },
      { name: 'Konkurencyjny Mecenas', motive: 'Chciał przejąć klientów zmarłego.' },
      { name: 'Piotr (Syn ofiary)', motive: 'Utrata wielomilionowego spadku. Pilnie potrzebował gotówki.' },
      { name: 'Była Żona', motive: 'Stare spory majątkowe z przeszłości.' },
      { name: 'Sprzątaczka', motive: 'Miała dostęp do gabinetu i ekspresu.' }
    ],
    correctSuspectIndex: 2, // Piotr
    evidenceList: [
      'Brak asystentki w pracy rano',
      'Testament przekazany fundacji',
      'DNA syna na niedopałku przy tylnym wejściu',
      'Odciski sprzątaczki na ekspresie do kawy',
      'Zeznania konkurencji'
    ],
    correctEvidenceIndex: 2,
    solvedMessage: 'Znakomita dedukcja! Piotr zakradł się rano tylnym wejściem i dolał trucizny, by stary testament pozostał w mocy.'
  },
  {
    id: 'case_3', title: 'Krew na Śródce', type: 'Miejski Kryminał', difficulty: 'Średnia', reward: 450, minRankLevel: 1,
    intro: 'Na poznańskiej Śródce odnaleziono zwłoki restauratora. Rana na głowie ofiary ma charakterystyczny półokrągły kształt z płaskim dnem.',
    clues: [
      'Brak portfela i rozbity telefon, ale zgrano z niego dziwną wiadomość o "spłacie długu za suplementy".',
      'Rana nie pasuje do standardowych narzędzi zbrodni jak młotek czy nóż.',
      'Jeden z podejrzanych ma w aucie bardzo nietypowy ciężar.'
    ],
    hint: 'Szukaj narzędzia, które jest żeliwne, ma półokrągły kształt i płaskie dno. Zwykły pistolet nie pasuje.',
    labItem: 'Czarna, twarda guma znaleziona przy ciele.',
    labCost: 300,
    labResult: 'To fragment powłoki ochronnej z odważnika typu Kettlebell (24 kg).',
    suspects: [
      { name: 'Diler (Krystian)', motive: 'Długi ofiary. Zawsze nosi przy sobie pistolet.' },
      { name: 'Konkurent z sąsiedniej restauracji', motive: 'Zawiść. Nosi zestaw noży japońskich w neseserze.' },
      { name: 'Trener Personalny', motive: 'Romans z żoną ofiary. Zawsze wozi w bagażniku żeliwne Kettlebells.' },
      { name: 'Lichwiarz', motive: 'Brak spłaty pożyczki. Używa kija bejsbolowego.' },
      { name: 'Biegacz', motive: 'Pokłócił się z ofiarą na ulicy.' }
    ],
    correctSuspectIndex: 2, // Trener
    evidenceList: [
      'Wiadomość o długach za narkotyki',
      'Ślad żeliwnego Kettlebella pasujący do rany',
      'Zestaw japońskich noży',
      'Kij bejsbolowy w bagażniku',
      'Zniknięcie portfela ofiary'
    ],
    correctEvidenceIndex: 1,
    solvedMessage: 'Bez pudła. Trener wpadł w furię i użył 24-kilogramowego odważnika jako improwizowanej broni.'
  },
  {
    id: 'case_4', title: 'Tragiczny Build', type: 'Cyber-Thriller', difficulty: 'Trudna', reward: 650, minRankLevel: 1,
    intro: 'W serwerowni startupu znaleziono martwego Senior Developera. Systemy logują wdrożenie zepsutego kodu na Vercel dokładnie w momencie jego śmierci.',
    clues: [
      'Wdrożony kod wywalił stronę błędem: "Unexpected }".',
      'Wszyscy w zespole używają linterów. Oprócz jednej osoby, która notorycznie ma problemy z klamrami w React.',
      'Ofiara chciała dzisiaj zwolnić winowajcę ucinającego kod.'
    ],
    hint: 'Zabójca w panice próbował zatwierdzić psujący się kod. Kto ma udokumentowane problemy z domykaniem klamer?',
    labItem: 'Klawiatura w serwerowni.',
    labCost: 300,
    labResult: 'Zabezpieczono odcisk palca sprawcy na klawiszu Shift i "}".',
    suspects: [
      { name: 'Project Manager', motive: 'Zmarły opóźniał projekt. PM nie potrafi jednak w ogóle kodować.' },
      { name: 'Cyber-Włamywacz', motive: 'Kradzież baz danych. Atakował zdalnie z Chin.' },
      { name: 'UX Designer', motive: 'Kłótnie o kolory przycisków.' },
      { name: 'Stażysta Frontend', motive: 'Bał się zwolnienia. Pisze kod w notatniku, robi błędy w składni.' },
      { name: 'DevOps Engineer', motive: 'Skonfliktowany o prawa dostępu do chmury.' }
    ],
    correctSuspectIndex: 3, // Stażysta
    evidenceList: [
      'Logi ataku z Chin',
      'Brak znajomości kodu przez PMa',
      'Odcisk palca na klamrze "}" pozostawiony przez stażystę',
      'Prawa dostępowe DevOpsa',
      'Zły kontrast kolorów w CSS'
    ],
    correctEvidenceIndex: 2,
    solvedMessage: 'Zgadza się! Stażysta zabił szefa, a z nerwów wypchnął kod z podwójną klamrą zamykającą. Dowód z klawiatury jest ostateczny.'
  },
  {
    id: 'case_5', title: 'Tajemnica Domków nad Morzem', type: 'Zbrodnia Zuchwała', difficulty: 'Trudna', reward: 700, minRankLevel: 2,
    intro: 'W domkach nad morzem kradziono dokumenty. Okno, przez które wszedł sprawca, było niezwykle wąskie.',
    clues: [
      'Sprawca musiał ważyć max 86 kg, by przejść przez lufcik.',
      'Na podłodze znaleziono plan dietetyczny (cel: redukcja z 98 kg na 85 kg).',
      'W pokoju unosił się zapach owocowej odżywki białkowej.'
    ],
    hint: 'Nie szukaj chudego złodzieja, tylko kogoś, kto niedawno i celowo zrzucił dużo kilogramów.',
    labItem: 'Plama potu na parapecie.',
    labCost: 300,
    labResult: 'Pot ma stężenie kreatyny typowe dla kulturystów na ostrej redukcji wagi.',
    suspects: [
      { name: 'Krystian (Złodziejaszek)', motive: 'Seryjny włamywacz. Waży 70 kg, nie ćwiczy.' },
      { name: 'Konkurencyjny Inwestor', motive: 'Zależy mu na działkach. Nosi XXL, waży 120 kg.' },
      { name: 'Krzysztof (Bywalec Siłowni)', motive: 'Zjechał z wagi 98 kg na 85 kg od listopada. Zależało mu na aktach.' },
      { name: 'Plażowicz', motive: 'Kręcił się w okolicy z wykrywaczem metali.' },
      { name: 'Stróż Nocny', motive: 'Ma klucze do wszystkich drzwi, nie musiałby wchodzić oknem.' }
    ],
    correctSuspectIndex: 2, // Krzysztof
    evidenceList: [
      'Klucze stróża nocnego',
      'Niska waga Krystiana',
      'Pot z kreatyną i idealne dopasowanie po zrzuceniu wagi z 98 do 85 kg',
      'Duży rozmiar ubrań inwestora',
      'Wykrywacz metali'
    ],
    correctEvidenceIndex: 2,
    solvedMessage: 'Dokładnie! Ostra redukcja wagi Krzysztofa do 85 kg pozwoliła mu na precyzyjne przejście przez malutkie okno.'
  },
  {
    id: 'case_6', title: 'Morderstwo na Jeżycach', type: 'Spisek Deweloperski', difficulty: 'Ekspert', reward: 900, minRankLevel: 3,
    intro: 'Pod US Poznań-Jeżyce znaleziono ciało urzędnika i podarte wnioski o TBS. Dwa samochody gwałtownie odjechały z miejsca zbrodni.',
    clues: [
      'Jeden to Lexus GS 450h (opony na 2.7 bar, jechał powoli, bo kierowca dbał o spalanie 7.9 l/100 km).',
      'Drugi to stary Ford Maverick 3.0 V6 w automacie.',
      'Świadek słyszał głośny rezonans przy ucieczce (między 1400 a 2300 RPM).'
    ],
    hint: 'Lexus to cicha hybryda, a kierowca miał obsesję na punkcie ekojazdy. Szukaj głośnego V6 w automacie.',
    labItem: 'Kawałek przetartego przewodu od EGR znaleziony na ulicy.',
    labCost: 300,
    labResult: 'Część pochodzi bezpośrednio z maskownicy i układu Forda Mavericka V6.',
    suspects: [
      { name: 'Kierowca Lexusa (Kamil)', motive: 'Uciekał przed kontrolą skarbową Jeżyce.' },
      { name: 'Radny Osiedlowy', motive: 'Zablokowano mu dotację. Jeździ rowerem.' },
      { name: 'Właściciel Mavericka (Krzysztof)', motive: 'Urzędnik złośliwie odrzucił wniosek o TBS dla niego i narzeczonej.' },
      { name: 'Deweloper z Podolan', motive: 'Spór o łapówkę. Lata helikopterem.' },
      { name: 'Przechodzień', motive: 'Był w złym miejscu o złym czasie.' }
    ],
    correctSuspectIndex: 2, // Właściciel Mavericka
    evidenceList: [
      'Niskie spalanie w hybrydzie',
      'Odrzucony wniosek o TBS powiązany z rezonującym przewodem V6 Mavericka',
      'Loty helikopterem dewelopera',
      'Zeznania rowerzysty',
      'Taśma z monitoringu'
    ],
    correctEvidenceIndex: 1,
    solvedMessage: 'W punkt! Właściciel Forda Mavericka wpadł w furię po odrzuceniu TBS-u. Rezonans silnika wydał go całkowicie.'
  },
  {
    id: 'case_7', title: 'ARCHIWUM X: Złoty Bootloop', type: 'Sprawa Beznadziejna', difficulty: 'Niemożliwa', reward: 1500, minRankLevel: 4,
    intro: 'Teczka ze statusem ŚCIŚLE TAJNE. Zabezpieczono stary, uszkodzony dowód – zablokowany iPhone w bootloopie z krytycznymi danymi operacyjnymi.',
    clues: [
      'Telefon to iPhone 7 działający na starym systemie iOS 15.8.8.',
      'Znajduje się w bootloopie (nieskończone resetowanie).',
      'Policyjni hakerzy poddali się. Hasło zdjął i uratował pliki ktoś z użyciem chińskiego softu 3uTools na PC.'
    ],
    hint: 'Zwykły haker woli nowoczesny sprzęt. Kto prywatnie hobbystycznie ratuje stare iPhone 7?',
    labItem: 'Kopia dysku twardego podejrzanego komputera.',
    labCost: 300,
    labResult: 'Logi Apple wskazują, że operację ratunkową wykonano w katalogu "C:/Users/Krzysztof" za pomocą 3uTools.',
    suspects: [
      { name: 'Szef Szajki Hakerów', motive: 'Używa tylko iPhone 15 Pro, nie dotyka staroci.' },
      { name: 'Lokalny Paser', motive: 'Skupuje kradzione telefony, ale nie potrafi ich nawet włączyć.' },
      { name: 'Krzysztof z Poznania', motive: 'Pasjonat, niedawno naprawił swojego iPhone 7 na iOS 15.8.8.' },
      { name: 'Pracownik Serwisu', motive: 'Odmówił naprawy, twierdząc, że "płyta padła".' },
      { name: 'Zwykły Użytkownik', motive: 'Zgubił hasło do iCloud.' }
    ],
    correctSuspectIndex: 2, // Krzysztof z Poznania
    evidenceList: [
      'Brak wiedzy pasera',
      'Odmowa naprawy przez serwis',
      'Konto iCloud zwykłego użytkownika',
      'Najnowszy sprzęt szefa szajki',
      'Logi z 3uTools w katalogu C:/Users/Krzysztof'
    ],
    correctEvidenceIndex: 4,
    solvedMessage: 'NIEPRAWDOPODOBNE! Rozwiązałaś sprawę z Archiwum X! Logi 3uTools na PC u Krzysztofa stanowiły bezsprzeczny dowód włamana do iPhone 7.'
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
  const [failedCases, setFailedCases] = useState([]); // NOWOŚĆ: Przegrane sprawy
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
    if (!arrestTarget || selectedEvidence === '') return alert("Wybierz dowód z listy!");
    
    const uRef = doc(db, 'casino_users', currentUser);
    
    // Weryfikacja: podejrzany ORAZ dowód muszą być poprawne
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
      
      setTimeout(() => setCaseStatus('open'), 5000);
    }
  };

  const buyHint = async () => {
    if (balance < 50) return alert("Brakuje środków na opłacenie informatora (-50 zł)!");
    const newBalance = balance - 50;
    const newHints = [...purchasedHints, selectedCase.id];
    
    const uRef = doc(db, 'casino_users', currentUser);
    await updateDoc(uRef, { balance: newBalance, purchasedHints: newHints });
    
    setBalance(newBalance); setPurchasedHints(newHints);
  };

  const buyLab = async () => {
    if (balance < 300) return alert("Koszt laboratorium to 300 zł. Nie masz budżetu operacyjnego!");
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
          <p className="text-slate-400 text-xs mb-6 uppercase tracking-widest">Zaloguj się do akt</p>
          <input type="text" value={usernameInput} onChange={e => setUsernameInput(e.target.value)} className="w-full bg-slate-800/50 border border-slate-600 text-white rounded-xl p-3 mb-4 text-center font-mono" placeholder="Identyfikator (Nick)" />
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
          <p className="text-slate-400 font-mono text-sm md:text-base">Wybierz akta. Zapłać za laboratorium. Udowodnij winę jednym strzałem.</p>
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
                isFailed ? 'bg-red-950/20 border-red-900/50 opacity-60' :
                isSolved ? 'bg-slate-900/50 border-emerald-900/50 opacity-80' : 
                isXFiles ? 'bg-red-950/20 border-red-900 hover:border-red-500 shadow-[0_0_15px_rgba(220,38,38,0.2)]' :
                'bg-slate-800 border-slate-600 hover:border-red-500 hover:shadow-[0_0_20px_rgba(220,38,38,0.15)] transform hover:-translate-y-1'
              }`}>
                
                {isLocked && <div className="absolute inset-0 flex items-center justify-center z-20 bg-slate-950/60 rounded-xl backdrop-blur-[2px]">
                   <div className="text-center">
                     <div className="text-4xl mb-2">🔒</div>
                     <div className="text-slate-400 font-bold uppercase text-xs">Ranga:<br/><span className="text-red-400">{getRankName(c.minRankLevel)}</span></div>
                   </div>
                </div>}

                {isSolved && <div className="absolute top-4 right-4 text-emerald-500 font-black uppercase text-2xl opacity-20 rotate-12 border-4 border-emerald-500 p-1 pointer-events-none z-10">ZAMKNIĘTA</div>}
                {isFailed && <div className="absolute top-4 right-2 text-red-600 font-black uppercase text-xl opacity-30 -rotate-12 border-4 border-red-600 p-1 pointer-events-none z-10">NIEROZWIĄZANA</div>}
                
                <div>
                  <div className="flex justify-between items-start mb-4 relative z-10">
                    <div className={`${isXFiles ? 'bg-red-600 text-white' : 'bg-red-950/80 text-red-400'} border ${isXFiles ? 'border-red-400' : 'border-red-800/50'} text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded shadow-sm`}>
                      Akta: {c.id.replace('case_', '#00')}
                    </div>
                    <div className="text-emerald-400 font-bold text-sm bg-emerald-950/50 px-3 py-1 rounded-full border border-emerald-800/50">+{c.reward} zł</div>
                  </div>
                  
                  <h3 className={`text-xl font-black mb-2 ${isSolved ? 'text-slate-500' : isFailed ? 'text-red-900' : isXFiles ? 'text-red-500' : 'text-slate-200'}`} style={{ fontFamily: 'Georgia, serif', minHeight: '56px' }}>{c.title}</h3>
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
                  {isLocked ? 'Zablokowane' : isFailed ? 'Zimna Sprawa' : isSolved ? 'Przejrzyj Raport' : 'Otwórz Akta'}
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
           <button onClick={closeCase} className="text-slate-500 hover:text-black font-bold uppercase tracking-widest text-[10px] border border-slate-400 px-3 py-1 rounded transition-colors bg-white/50">Zamknij Akta</button>
           <div className="text-slate-500 font-mono text-[10px] uppercase font-bold text-right">Departament Spraw<br/>Trudnych i Niewyjaśnionych</div>
        </div>

        <div className="text-center mb-10 relative z-10">
          <div className="inline-block border-y-[3px] border-black py-3 mb-4 px-8">
            <h2 className="text-3xl md:text-5xl font-black text-black uppercase tracking-tighter" style={{ fontFamily: 'Georgia, serif' }}>{selectedCase.title}</h2>
          </div>
          <div className="text-slate-600 font-mono text-xs uppercase tracking-widest font-bold">Sygnatura akt: {selectedCase.id.toUpperCase()} • POUFNE</div>
        </div>

        <div className="space-y-10 font-mono text-sm text-slate-800 leading-relaxed relative z-10">
          
          <section>
            <h4 className="font-black uppercase border-b-2 border-slate-800 mb-3 text-white bg-slate-800 inline-block px-3 py-1 text-xs tracking-widest shadow-sm">Notatka Służbowa / Wstęp</h4>
            <p className="text-justify font-medium bg-white/60 p-4 border-l-4 border-slate-400">{selectedCase.intro}</p>
          </section>
          
          <section>
            <h4 className="font-black uppercase border-b-2 border-slate-800 mb-3 text-white bg-slate-800 inline-block px-3 py-1 text-xs tracking-widest shadow-sm">Zabezpieczone Poszlaki</h4>
            <ul className="space-y-3">
              {selectedCase.clues.map((clue, idx) => (
                <li key={idx} className="flex gap-3 bg-white/60 p-3 border border-slate-300 shadow-sm">
                  <span className="text-red-700 font-black">[{idx+1}]</span> <span>{clue}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* INFORMATOR */}
          <section className="bg-amber-50/50 p-4 border border-amber-200 border-dashed rounded">
            <h4 className="font-black uppercase mb-2 text-amber-800 text-xs tracking-widest">Wskazówka z Czarnego Rynku</h4>
            {hasHint || isCurrentlySolved || isCurrentlyFailed ? (
               <div className="bg-amber-100 border-l-4 border-amber-500 p-3 text-amber-900 font-bold italic">
                 "Posłuchaj detektywie... {selectedCase.hint}"
               </div>
            ) : (
               <div className="flex flex-col sm:flex-row justify-between items-center gap-4 bg-white/50 p-4 border border-amber-200 shadow-sm">
                 <span className="text-slate-600 text-xs text-center sm:text-left">Utknąłeś? Zapłać lokalnemu informatorowi. Środki zostaną pobrane z funduszu operacyjnego.</span>
                 <button onClick={buyHint} className="whitespace-nowrap bg-amber-600 hover:bg-amber-500 text-white font-black uppercase text-[10px] tracking-widest px-4 py-2 rounded shadow-md transition-colors">
                   Kup Wskazówkę (-50 zł)
                 </button>
               </div>
            )}
          </section>

          {/* LABORATORIUM KRYMINALISTYCZNE */}
          <section className="bg-blue-50/50 p-4 border border-blue-200 border-dashed rounded">
            <h4 className="font-black uppercase mb-2 text-blue-800 text-xs tracking-widest">Laboratorium Kryminalistyczne</h4>
            <div className="bg-white/60 p-3 border border-slate-300 shadow-sm mb-3">
              <span className="font-bold text-black">Zabezpieczony materiał (Oczekuje w magazynie):</span> {selectedCase.labItem}
            </div>
            {hasLab || isCurrentlySolved || isCurrentlyFailed ? (
               <div className="bg-blue-100 border-l-4 border-blue-500 p-3 text-blue-900 font-bold font-mono text-xs">
                 [WYNIK EKSPERTYZY]: {selectedCase.labResult}
               </div>
            ) : (
               <div className="flex flex-col sm:flex-row justify-between items-center gap-4 bg-white/50 p-4 border border-blue-200 shadow-sm">
                 <span className="text-slate-600 text-xs text-center sm:text-left">Droga i skomplikowana ekspertyza naukowa. Wynik otrzymasz natychmiastowo.</span>
                 <button onClick={buyLab} className="whitespace-nowrap bg-blue-700 hover:bg-blue-600 text-white font-black uppercase text-[10px] tracking-widest px-4 py-2 rounded shadow-md transition-colors">
                   Zleć Badania (-300 zł)
                 </button>
               </div>
            )}
          </section>

          {/* PODEJRZANI & NAKAZ ARESZTOWANIA */}
          <section>
            <h4 className="font-black uppercase border-b-2 border-slate-800 mb-4 text-white bg-slate-800 inline-block px-3 py-1 text-xs tracking-widest shadow-sm">Podejrzani (Kliknij, aby aresztować)</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {selectedCase.suspects.map((suspect, idx) => (
                <div key={idx} className="border border-slate-400 p-4 bg-white shadow-sm flex flex-col items-start gap-4">
                  <div className="flex items-center gap-3 w-full border-b border-slate-200 pb-2">
                    <div className="w-10 h-10 bg-slate-200 border border-slate-400 flex items-center justify-center text-xl shadow-inner grayscale shrink-0">👤</div>
                    <div className="font-black text-black uppercase leading-tight">{suspect.name}</div>
                  </div>
                  <div className="text-xs text-slate-700 leading-relaxed flex-1"><span className="font-bold text-red-700">MOTYW / ALIBI:</span> {suspect.motive}</div>
                  
                  {!isCurrentlySolved && !isCurrentlyFailed && caseStatus !== 'solved' && (
                    <button 
                      onClick={() => setArrestTarget({ ...suspect, index: idx })}
                      className="mt-auto w-full bg-slate-800 hover:bg-red-700 text-white font-bold uppercase text-[10px] tracking-widest px-4 py-3 shadow transition-colors"
                    >
                      Aresztuj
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
             <div className="bg-slate-200 border-4 border-slate-800 p-6 max-w-md w-full rounded shadow-2xl relative">
                <div className="absolute top-0 left-0 w-full h-2 bg-red-600"></div>
                <h3 className="font-black text-2xl uppercase text-center mb-2" style={{ fontFamily: 'Georgia, serif' }}>Wniosek o areszt</h3>
                <p className="text-center font-mono text-sm mb-6 border-b border-slate-400 pb-4">
                  Wskazujesz jako sprawcę:<br/><strong className="text-red-700 text-xl">{arrestTarget.name}</strong>
                </p>
                
                <div className="mb-6">
                  <label className="block text-xs font-black uppercase mb-2 text-slate-700">Wybierz kluczowy dowód potwierdzający winę:</label>
                  <select 
                    value={selectedEvidence} 
                    onChange={(e) => setSelectedEvidence(e.target.value)} 
                    className="w-full p-3 border border-slate-400 bg-white font-mono text-xs uppercase"
                  >
                    <option value="" disabled>--- Wybierz dowód z listy ---</option>
                    {selectedCase.evidenceList.map((ev, i) => (
                      <option key={i} value={i}>{ev}</option>
                    ))}
                  </select>
                </div>

                <div className="bg-red-100 border border-red-300 p-3 mb-6 text-xs text-red-900 font-bold text-justify leading-relaxed">
                  ⚠️ PAMIĘTAJ: Zła osoba LUB wskazanie nieprawidłowego dowodu skutkuje ODRZUCENIEM przez prokuratora. 
                  Otrzymasz karę <span className="font-black text-red-700">-200 zł</span>, a sprawa trafi permanentnie do archiwum (Zimna Sprawa)! MASZ TYLKO 1 PRÓBĘ.
                </div>

                <div className="flex gap-3">
                  <button onClick={() => {setArrestTarget(null); setSelectedEvidence('');}} className="flex-1 bg-slate-400 hover:bg-slate-500 text-white font-bold py-3 uppercase text-[10px] tracking-widest">Anuluj</button>
                  <button onClick={confirmArrest} className="flex-1 bg-red-700 hover:bg-red-800 text-white font-bold py-3 uppercase text-[10px] tracking-widest shadow-lg">Złóż Wniosek</button>
                </div>
             </div>
          </div>
        )}

        {/* WYNIK ŚLEDZTWA */}
        <div className="mt-12 pt-8 relative z-10">
          {isCurrentlySolved || caseStatus === 'solved' ? (
            <div className="bg-emerald-50 border-2 border-emerald-500 p-6 rounded-lg text-center relative overflow-hidden shadow-lg">
              <div className="absolute -right-4 -top-4 text-emerald-500/20 font-black text-8xl">✓</div>
              <h3 className="text-emerald-800 font-black text-2xl uppercase tracking-widest mb-3 relative z-10" style={{ fontFamily: 'Georgia, serif' }}>SPRAWA ZAMKNIĘTA</h3>
              <p className="text-emerald-900 font-mono text-sm leading-relaxed relative z-10 bg-white/50 p-4 rounded border border-emerald-200">{selectedCase.solvedMessage}</p>
              <div className="mt-4 inline-block bg-emerald-600 text-white px-6 py-2 rounded-full font-black text-sm tracking-widest shadow-md relative z-10">
                Wypłacono premię: +{selectedCase.reward} zł
              </div>
            </div>
          ) : caseStatus === 'error' || isCurrentlyFailed ? (
             <div className="bg-red-100 border-2 border-red-600 p-6 rounded-lg text-center shadow-lg relative overflow-hidden">
                <div className="absolute -left-4 -top-4 text-red-600/10 font-black text-8xl">X</div>
                <h3 className="text-red-800 font-black text-2xl uppercase tracking-widest mb-2 relative z-10" style={{ fontFamily: 'Georgia, serif' }}>ZIMNA SPRAWA (ARCHIWUM)</h3>
                <p className="text-red-900 font-mono text-sm font-bold relative z-10">Odrzucony akt oskarżenia. Brak rzetelnych dowodów lub aresztowanie niewinnej osoby. Sprawca uciekł z kraju.</p>
                {caseStatus === 'error' && (
                  <div className="mt-4 inline-block bg-red-700 text-white px-6 py-2 rounded font-black text-sm tracking-widest relative z-10 animate-bounce">
                    KARA PROKURATORSKA: -200 zł
                  </div>
                )}
             </div>
          ) : null}
        </div>
        
        {/* Naklejka "ŚCIŚLE TAJNE" */}
        <div className="absolute top-12 right-6 text-red-600/10 font-black uppercase text-5xl rotate-12 pointer-events-none border-[6px] border-red-600/10 px-3 py-1" style={{ fontFamily: 'Georgia, serif' }}>
          TAJNE
        </div>
      </div>
    </div>
  );
}