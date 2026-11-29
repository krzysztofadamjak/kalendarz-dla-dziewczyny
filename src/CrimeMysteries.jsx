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
    id: 'case_1', title: 'Czerwony Śnieg pod Giewontem', type: 'Górski Thriller', difficulty: 'Średnia', reward: 150, minRankLevel: 0,
    intro: 'W mroźny, grudniowy poranek TOPR odnajduje na szlaku ciało znanego zakopiańskiego dewelopera. Został przywiązany do skały, a w jego ustach morderca zostawił starą, rzymską monetę.',
    clues: [
      'Moneta w ustach ofiary to symbol zdrady (judaszowe srebrniki).',
      'Żona ofiary twierdzi, że mąż wyjechał do Warszawy. Jej telefon logował się jednak w nocy przy wejściu do TPN.',
      'Na śniegu obok ofiary zabezpieczono płytkie, małe ślady butów w rozmiarze 38.'
    ],
    hint: 'Zwróć uwagę na motyw zdrady i rozmiar butów. Wspólnik na pewno nosi większe niż 38.',
    labItem: 'Drobiny błota na wycieraczce samochodu żony.',
    labCost: 20,
    labResult: 'Analiza geologiczna wykazuje, że to rzadki rodzaj granitu występujący tylko na szlaku, gdzie znaleziono ofiarę.',
    suspects: [
      { name: 'Katarzyna (Żona)', motive: 'Zdrada męża i widmo utraty majątku przed rozwodem. Nosi buty w rozmiarze 38.' },
      { name: 'Wspólnik z firmy', motive: 'Kłócili się o budowę kontrowersyjnego hotelu pod samymi Tatrami.' },
      { name: 'Górski Kłusownik', motive: 'Notowany za agresję, widziany z bronią w okolicy.' }
    ],
    answerKeywords: ['katarzyna', 'żona', 'zona'],
    solvedMessage: 'Dokładnie. Ślady butów, logowanie telefonu i błoto na wycieraczce uziemiły Katarzynę. Rzymska moneta była zemstą za zdradę.'
  },
  {
    id: 'case_2', title: 'Zapis w Testamencie', type: 'Dramat Prawniczy', difficulty: 'Wysoka', reward: 350, minRankLevel: 0,
    intro: 'W prestiżowej warszawskiej kancelarii prawnej umiera starszy partner. Oficjalnie to zawał, ale toksykologia wykazuje obecność rzadkiej trucizny. Odkryto, że dzień wcześniej ofiara zmieniła testament.',
    clues: [
      'Truciznę podano w ulubionej kawie z ekspresu w gabinecie ofiary.',
      'Asystentka parzy kawę codziennie, ale tego dnia wzięła nagły urlop na żądanie.',
      'Zmieniony testament wydziedziczał syna ofiary, przekazując udziały w kancelarii fundacji charytatywnej.'
    ],
    hint: 'Asystentka nie wiedziała jeszcze o zwolnieniu, więc nie miała motywu tego poranka. Kto stracił miliony?',
    labItem: 'Niedopałek cygara znaleziony na klatce schodowej przy tylnym wejściu.',
    labCost: 40,
    labResult: 'Zabezpieczone na nim DNA należy w 99.9% do krewnego ofiary w linii prostej. Złodziej i asystentka odpadają.',
    suspects: [
      { name: 'Asystentka Monika', motive: 'Zwolniona dyscyplinarnie dzień przed śmiercią prawnika (choć jeszcze o tym nie wiedziała).' },
      { name: 'Syn ofiary (Piotr)', motive: 'Utrata wielomilionowego spadku. Pilnie potrzebował gotówki na spłatę długów u lichwiarzy.' },
      { name: 'Konkurencyjny Mecenas', motive: 'Chciał przejąć najważniejszych klientów zmarłego.' }
    ],
    answerKeywords: ['syn', 'piotr'],
    solvedMessage: 'Znakomita dedukcja! Piotr wiedział o zmianie testamentu. Zakradł się rano tylnym wejściem, zapalił cygaro z nerwów i dolał trucizny, by stary testament pozostał w mocy.'
  },
  {
    id: 'case_3', title: 'Krew na Śródce', type: 'Miejski Kryminał', difficulty: 'Średnia', reward: 200, minRankLevel: 1,
    intro: 'Na poznańskiej Śródce odnaleziono zwłoki znanego restauratora. Ślady wskazują na walkę, ale na miejscu zbrodni znaleziono dziwny, okrągły ślad po uderzeniu tępym, wyjątkowo ciężkim narzędziem.',
    clues: [
      'Brak portfela, rozbity telefon. Na telefonie ostatnia wiadomość dotyczy "spłaty długu za dziwne suplementy".',
      'Rana na głowie ofiary ma charakterystyczny półokrągły kształt z płaskim dnem.',
      'Jeden z podejrzanych zawsze nosi przy sobie w aucie nietypowy sprzęt sportowy.'
    ],
    hint: 'Kto z podejrzanych mógł użyć czegoś bardzo ciężkiego, żeliwnego, co pasuje do opisu rany?',
    labItem: 'Czarna, twarda guma znaleziona przy ciele.',
    labCost: 25,
    labResult: 'To fragment powłoki ochronnej z żeliwnego odważnika typu Kettlebell 24kg.',
    suspects: [
      { name: 'Konkurent z sąsiedniej restauracji', motive: 'Rywalizacja o klientów. Posiada zestaw bardzo drogich noży szefa kuchni.' },
      { name: 'Diler (Krystian)', motive: 'Długi ofiary za nielegalne substancje. Używa pistoletu.' },
      { name: 'Trener Personalny', motive: 'Romans z żoną ofiary. Zawsze wozi w bagażniku żeliwne Kettlebells na treningi plenerowe.' }
    ],
    answerKeywords: ['trener'],
    solvedMessage: 'Bez pudła. Trener wpadł w furię po kłótni o żonę ofiary i uderzył go tym, co akurat wyciągnął z bagażnika – 24-kilogramowym odważnikiem.'
  },
  {
    id: 'case_4', title: 'Tragiczny Build', type: 'Cyber-Thriller', difficulty: 'Trudna', reward: 400, minRankLevel: 1,
    intro: 'W serwerowni poznańskiego startupu znaleziono martwego Senior Developera. Systemy logują tajemnicze wdrożenie kodu (deploy na Vercel) na produkcję dokładnie w momencie jego śmierci.',
    clues: [
      'Kod, który wypchnięto na produkcję, wywalił całą stronę. W logach widnieje błąd składni: "Unexpected }".',
      'Wszyscy w zespole mają zautomatyzowane lintery i piszą czysty kod. Oprócz jednej osoby, która robi to ręcznie i często psuje buildy.',
      'Ofiara groziła dzień wcześniej, że zwolni osobę odpowiedzialną za notoryczne pomyłki w klamrach.'
    ],
    hint: 'Tylko jedna osoba mogła dodać kod ze złą klamrą tuż po zamordowaniu szefa.',
    labItem: 'Klawiatura w serwerowni.',
    labCost: 50,
    labResult: 'Zabezpieczono odcisk palca na klawiszu Shift i nawiasie zamykającym "}". Ślad nie należy do ofiary.',
    suspects: [
      { name: 'Project Manager', motive: 'Zmarły opóźniał projekt. Manager jednak zupełnie nie zna się na programowaniu.' },
      { name: 'Stażysta Frontend', motive: 'Panicznie bał się zwolnienia, często psuł kod przez ucinanie i dodawanie błędnych klamer "}".' },
      { name: 'Cyber-Włamywacz', motive: 'Kradzież wrażliwych baz danych firmy z zewnątrz.' }
    ],
    answerKeywords: ['stażysta', 'stazysta', 'frontend'],
    solvedMessage: 'Dokładnie! Stażysta pokłócił się z szefem w serwerowni, zabił go, po czym w panice próbował zatwierdzić kod z błędną klamrą, by upozorować błąd systemu. Logi Vercela go zdradziły.'
  },
  {
    id: 'case_5', title: 'Tajemnica Domków nad Morzem', type: 'Zbrodnia Zuchwała', difficulty: 'Trudna', reward: 450, minRankLevel: 2,
    intro: 'W letniskowych domkach nad morzem doszło do zuchwałej kradzieży dokumentów. Złodziej uciekł w stronę Żydowa. Zostawił jednak dziwny ślad.',
    clues: [
      'Okno, przez które wszedł sprawca, było niezwykle wąskie. Oszacowano, że włamywacz nie mógł ważyć więcej niż 86 kg.',
      'Znaleziono porzucony plan dietetyczny, z którego wynikało, że złodziej próbował zrzucić wagę z 98 kg na docelowe 85 kg.',
      'Na miejscu unosił się intensywny zapach owocowej odżywki.'
    ],
    hint: 'Ktoś musiał bardzo ciężko trenować w ostatnich miesiącach, żeby w końcu zmieścić się przez to wąskie okienko...',
    labItem: 'Plama potu na parapecie okna.',
    labCost: 30,
    labResult: 'Pot zawiera ogromne stężenie kreatyny. Sprawca jest na ostrej, restrykcyjnej redukcji.',
    suspects: [
      { name: 'Krystian (Drobny Złodziejaszek)', motive: 'Seryjny włamywacz. Waży 70 kg, jest chudy i nie ćwiczy.' },
      { name: 'Krzysztof (Bywalec Siłowni)', motive: 'Od listopada schudł z 98 kg na 85 kg. Używa aplikacji dietetycznej, bardzo zależało mu na aktach gruntów.' },
      { name: 'Konkurencyjny Inwestor', motive: 'Zależy mu na przejęciu gruntów nad morzem. Nosi rozmiar XXL, waży 120 kg.' }
    ],
    answerKeywords: ['krzysztof', 'bywalec'],
    solvedMessage: 'Znakomita intuicja! Ostra redukcja wagi Krzysztofa przyniosła podwójny efekt – formę życia i idealne parametry do prześlizgnięcia się przez malutkie okno włamania.'
  },
  {
    id: 'case_6', title: 'Morderstwo na Jeżycach', type: 'Spisek Deweloperski', difficulty: 'Ekspert', reward: 500, minRankLevel: 3,
    intro: 'Pod urzędem skarbowym Poznań-Jeżyce znaleziono ciało urzędnika. Morderca zostawił na biurku podarte wnioski o mieszkania TBS. Śledczy zabezpieczyli dziwne dowody audio.',
    clues: [
      'Z monitoringu uciekały dwa auta: hybrydowy Lexus GS 450h oraz stary Ford Maverick 3.0 V6 w automacie.',
      'Świadek słyszał głośny rezonans przy ucieczce. Pojawiał się on tylko przy specyficznych obrotach: między 1400 a 2300 RPM.',
      'Lexus miał opony napompowane równo do 2.7 bar, a jego kierowca uparcie twierdzi, że z dystrybutora wychodzi mu 8.2 l/100 km, więc nie mógł jechać szybko.'
    ],
    hint: 'Cichy Lexus czy ryczący Ford? Rezonans silnika występuje zazwyczaj w starszych terenówkach.',
    labItem: 'Kawałek przetartego przewodu od EGR znaleziony na ulicy.',
    labCost: 60,
    labResult: 'Część pochodzi na 100% z Forda Mavericka z lat 2001-2004.',
    suspects: [
      { name: 'Kierowca Lexusa (Kamil)', motive: 'Uciekał przed kontrolą skarbową Jeżyce.' },
      { name: 'Właściciel Mavericka (Krzysztof)', motive: 'Urzędnik tuż przed śmiercią złośliwie odrzucił wniosek o TBS dla niego i jego narzeczonej.' },
      { name: 'Przechodzień', motive: 'Był w złym miejscu o złym czasie.' }
    ],
    answerKeywords: ['krzysztof', 'maverick', 'właściciel mavericka'],
    solvedMessage: 'W punkt! Kierowca Mavericka wpadł w furię po odrzuceniu TBS-u. Rezonans między 1400 a 2300 RPM wydał go całkowicie.'
  },
  {
    id: 'case_7', title: 'ARCHIWUM X: Złoty Bootloop', type: 'Sprawa Beznadziejna', difficulty: 'Niemożliwa', reward: 1200, minRankLevel: 4,
    intro: 'Teczka ze statusem ŚCIŚLE TAJNE. Od lat nierozwiązana sprawa wielkiej kradzieży. Śledczy zabezpieczyli u pasera jeden stary dowód – zablokowany telefon ze wskazówkami.',
    clues: [
      'Telefon to iPhone 7 działający na starym systemie iOS 15.8.8.',
      'Telefon jest uszkodzony, wpadł w tzw. bootloop (nieskończone resetowanie na logo Apple).',
      'Policyjni informatycy poddali się. Hasło zna tylko jeden geniusz, który ratuje takie modele starym chińskim oprogramowaniem 3uTools.'
    ],
    hint: 'Zwykły złodziej nie naprawi bootloopa w starym iOS 15. Kto używa 3uTools na Windowsie?',
    labItem: 'Płyta główna iPhone 7 wysłana do Cupertino.',
    labCost: 100,
    labResult: 'Apple stwierdza, że logi wgrania systemu pochodzą z komputera o nazwie "C:/Users/Krzysztof" używającego programu 3uTools.',
    suspects: [
      { name: 'Szef Szajki Hakerów', motive: 'Bogacz, używa wyłącznie najnowszego iPhone 15 Pro, nie dotyka starego sprzętu.' },
      { name: 'Krzysztof z Poznania', motive: 'Pasjonat, który niedawno samodzielnie walczył z bootloopem w iPhonie 7 na iOS 15.8.8 i wyciągnął zdjęcia.' },
      { name: 'Lokalny Paser', motive: 'Skupuje kradzione telefony, ale nie potrafi ich nawet włączyć.' }
    ],
    answerKeywords: ['krzysztof', 'poznania'],
    solvedMessage: 'NIEPRAWDOPODOBNE! Rozwiązałaś sprawę z Archiwum X! Tylko Krzysztof wiedział, jak opanować bootloop na iOS 15.8.8 używając 3uTools. Nikt inny by tego nie zrobił.'
  }
];


export default function CrimeMysteries() {
  const { width, height } = useWindowSize();
  
  // Auth State
  const [currentUser, setCurrentUser] = useState(null);
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState('');
  
  // Game State
  const [balance, setBalance] = useState(0);
  const [solvedCases, setSolvedCases] = useState([]);
  const [purchasedHints, setPurchasedHints] = useState([]);
  const [purchasedLabs, setPurchasedLabs] = useState([]);
  
  const [selectedCase, setSelectedCase] = useState(null);
  const [arrestTarget, setArrestTarget] = useState(null); 
  
  const [caseStatus, setCaseStatus] = useState('open'); 
  const [showConfetti, setShowConfetti] = useState(false);

  // --- POŁĄCZENIE Z FIREBASE ---
  useEffect(() => {
    if (!currentUser) return;
    const fetchUser = async () => {
      const uRef = doc(db, 'casino_users', currentUser);
      const snap = await getDoc(uRef);
      if (snap.exists()) {
        const d = snap.data();
        setBalance(d.balance || 0);
        setSolvedCases(d.solvedCases || []);
        setPurchasedHints(d.purchasedHints || []);
        setPurchasedLabs(d.purchasedLabs || []);
      }
    };
    fetchUser();
  }, [currentUser]);

  // --- LOGOWANIE ---
  const handleAuth = async (isRegister) => {
    if (usernameInput.length < 3 || passwordInput.length < 3) return setAuthError('Minimum 3 znaki!');
    const uRef = doc(db, 'casino_users', usernameInput);
    const snap = await getDoc(uRef);

    if (isRegister) {
      if (snap.exists()) return setAuthError('Nazwa zajęta!');
      await setDoc(uRef, { password: passwordInput, balance: 100, solvedCases: [], purchasedHints: [], purchasedLabs: [] });
      setCurrentUser(usernameInput); setBalance(100); setSolvedCases([]); setPurchasedHints([]); setPurchasedLabs([]); setAuthError('');
    } else {
      if (!snap.exists() || snap.data().password !== passwordInput) return setAuthError('Błędne dane!');
      const d = snap.data();
      setCurrentUser(usernameInput); 
      setBalance(d.balance || 0); 
      setSolvedCases(d.solvedCases || []); 
      setPurchasedHints(d.purchasedHints || []);
      setPurchasedLabs(d.purchasedLabs || []);
      setAuthError('');
    }
  };

  // --- LOGIKA ŚLEDZTWA (NAKAZ ARESZTOWANIA) ---
  const confirmArrest = async () => {
    if (!arrestTarget) return;
    
    const uRef = doc(db, 'casino_users', currentUser);
    const isCorrect = selectedCase.answerKeywords.some(kw => arrestTarget.name.toLowerCase().includes(kw));

    if (isCorrect) {
      setCaseStatus('solved');
      setShowConfetti(true);
      const audio = new Audio('https://cdn.pixabay.com/audio/2021/08/04/audio_c6ccf3232f.mp3');
      audio.volume = 0.5; audio.play().catch(()=>{});

      const newBalance = balance + selectedCase.reward;
      const newSolvedCases = [...solvedCases, selectedCase.id];
      
      await updateDoc(uRef, { balance: newBalance, solvedCases: newSolvedCases });
      setBalance(newBalance); setSolvedCases(newSolvedCases);
      setArrestTarget(null);
    } else {
      // KARA -50 ZŁ ZA ARESZTOWANIE NIEWINNEGO
      const penalty = 50;
      const newBalance = balance - penalty;
      await updateDoc(uRef, { balance: newBalance });
      setBalance(newBalance);
      setArrestTarget(null);
      setCaseStatus('error');
      
      setTimeout(() => setCaseStatus('open'), 4000);
    }
  };

  const buyHint = async () => {
    if (balance < 30) return alert("Brakuje środków na opłacenie informatora!");
    const newBalance = balance - 30;
    const newHints = [...purchasedHints, selectedCase.id];
    
    const uRef = doc(db, 'casino_users', currentUser);
    await updateDoc(uRef, { balance: newBalance, purchasedHints: newHints });
    
    setBalance(newBalance); setPurchasedHints(newHints);
  };

  const buyLab = async () => {
    if (balance < selectedCase.labCost) return alert("Brakuje środków na badania laboratoryjne!");
    const newBalance = balance - selectedCase.labCost;
    const newLabs = [...purchasedLabs, selectedCase.id];
    
    const uRef = doc(db, 'casino_users', currentUser);
    await updateDoc(uRef, { balance: newBalance, purchasedLabs: newLabs });
    
    setBalance(newBalance); setPurchasedLabs(newLabs);
  };

  const closeCase = () => {
    setSelectedCase(null); setArrestTarget(null); setCaseStatus('open'); setShowConfetti(false);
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
        
        {/* Pasek nawigacji detektywa */}
        <div className="w-full max-w-5xl bg-slate-900 border border-slate-700 p-4 rounded-2xl shadow-2xl z-10 flex justify-between items-center mb-8">
          <Link to="/" className="text-slate-400 hover:text-white transition-colors font-bold uppercase tracking-widest text-xs flex items-center gap-2">
            <span className="text-xl">←</span> Główna Centrala
          </Link>
          <div className="flex items-center gap-4 md:gap-8">
            <div className="hidden md:flex flex-col items-end">
              <span className="text-[10px] uppercase tracking-widest text-slate-500 font-bold mb-1">Ranga Operacyjna</span>
              <span className="text-sm font-black text-amber-500 uppercase tracking-wider">{policeRankName}</span>
            </div>
            <div className="flex flex-col items-end">
              <span className="text-[10px] uppercase tracking-widest text-slate-500 font-bold mb-1">Fundusze Operacyjne</span>
              <div className="bg-slate-800 px-4 py-1 rounded-full flex items-center gap-2 border border-slate-700 shadow-inner">
                <span>💼</span><span className={`text-lg font-black ${balance < 0 ? 'text-red-500' : 'text-emerald-500'}`}>{balance} zł</span>
              </div>
            </div>
          </div>
        </div>

        <div className="w-full max-w-5xl z-10 mb-10 text-center">
          <h1 className="text-4xl md:text-6xl font-black text-white uppercase tracking-tighter mb-3 drop-shadow-xl" style={{ fontFamily: 'Georgia, serif' }}>Wydział <span className="text-red-600">Śledczy</span></h1>
          <p className="text-slate-400 font-mono text-sm md:text-base">Wybierz akta. Przeanalizuj dowody. Aresztuj sprawcę.</p>
        </div>

        <div className="w-full max-w-5xl grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 z-10">
          {CASES.map(c => {
            const isSolved = solvedCases.includes(c.id);
            const isLocked = currentRankLevel < c.minRankLevel && !isSolved;
            
            // Styl kart dla Archiwum X
            const isXFiles = c.id === 'case_7';
            
            return (
              <div key={c.id} className={`relative p-5 rounded-xl border-2 transition-all duration-300 flex flex-col justify-between ${
                isLocked ? 'bg-slate-900/80 border-slate-800 opacity-60 grayscale' :
                isSolved ? 'bg-slate-900/50 border-emerald-900/50 opacity-80' : 
                isXFiles ? 'bg-red-950/20 border-red-900 hover:border-red-500 shadow-[0_0_15px_rgba(220,38,38,0.2)]' :
                'bg-slate-800 border-slate-600 hover:border-red-500 hover:shadow-[0_0_20px_rgba(220,38,38,0.15)] transform hover:-translate-y-1'
              }`}>
                
                {isLocked && <div className="absolute inset-0 flex items-center justify-center z-20 bg-slate-950/60 rounded-xl backdrop-blur-[2px]">
                   <div className="text-center">
                     <div className="text-4xl mb-2">🔒</div>
                     <div className="text-slate-400 font-bold uppercase text-xs">Wymagana Ranga:<br/><span className="text-red-400">{getRankName(c.minRankLevel)}</span></div>
                   </div>
                </div>}

                {isSolved && <div className="absolute top-4 right-4 text-emerald-500 font-black uppercase text-2xl opacity-20 rotate-12 border-4 border-emerald-500 p-1 pointer-events-none z-10">ZAMKNIĘTA</div>}
                
                <div>
                  <div className="flex justify-between items-start mb-4 relative z-10">
                    <div className={`${isXFiles ? 'bg-red-600 text-white' : 'bg-red-950/80 text-red-400'} border ${isXFiles ? 'border-red-400' : 'border-red-800/50'} text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded shadow-sm`}>
                      Akta: {c.id.replace('case_', '#00')}
                    </div>
                    <div className="text-emerald-400 font-bold text-sm bg-emerald-950/50 px-3 py-1 rounded-full border border-emerald-800/50">+{c.reward} zł</div>
                  </div>
                  
                  <h3 className={`text-xl font-black mb-2 ${isSolved ? 'text-slate-500' : isXFiles ? 'text-red-500' : 'text-slate-200'}`} style={{ fontFamily: 'Georgia, serif', minHeight: '56px' }}>{c.title}</h3>
                  <p className="text-slate-400 text-xs uppercase font-bold tracking-widest mb-6">{c.type} • Trudność: <span className={c.difficulty === 'Niemożliwa' ? 'text-purple-500' : c.difficulty === 'Ekspert' ? 'text-red-400' : c.difficulty === 'Trudna' || c.difficulty === 'Wysoka' ? 'text-amber-400' : 'text-emerald-400'}>{c.difficulty}</span></p>
                </div>
                
                <button 
                  onClick={() => !isLocked && setSelectedCase(c)}
                  disabled={isLocked}
                  className={`w-full py-3 rounded-lg font-bold uppercase tracking-widest text-xs transition-all mt-auto z-10 ${
                    isLocked ? 'bg-slate-800 text-slate-600 border border-slate-700 cursor-not-allowed' :
                    isSolved ? 'bg-slate-800 text-slate-500 border border-slate-700 hover:bg-slate-700' : 
                    isXFiles ? 'bg-red-600 hover:bg-red-500 text-white shadow-[0_0_15px_rgba(220,38,38,0.5)] border border-red-400' :
                    'bg-gradient-to-r from-slate-700 to-slate-800 hover:from-slate-600 hover:to-slate-700 text-white shadow-lg border border-slate-500'
                  }`}
                >
                  {isLocked ? 'Zablokowane' : isSolved ? 'Przejrzyj Raport' : 'Otwórz Akta'}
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
  const hasHint = purchasedHints.includes(selectedCase.id);
  const hasLab = purchasedLabs.includes(selectedCase.id);

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center relative font-sans p-4 md:p-8">
      {showConfetti && <Confetti width={width} height={height} recycle={false} numberOfPieces={500} colors={['#ef4444', '#f59e0b', '#10b981']} />}
      
      {/* Tło policyjna taśma */}
      <div className="fixed top-20 -left-10 w-[120%] h-8 bg-yellow-400/20 rotate-3 z-0 pointer-events-none flex items-center justify-around overflow-hidden border-y border-yellow-500/30">
        {[...Array(10)].map((_,i) => <span key={i} className="text-black font-black uppercase text-xs tracking-[0.5em] opacity-30">CRIME SCENE DO NOT CROSS</span>)}
      </div>

      <div className="w-full max-w-3xl bg-[#eef0f2] rounded-sm shadow-[0_20px_50px_rgba(0,0,0,0.6)] p-6 md:p-12 relative mt-4 z-10 border-l-8 border-slate-800">
        <style>{`.bg-dossier { background-image: radial-gradient(#cbd5e1 1.5px, transparent 1.5px); background-size: 24px 24px; }`}</style>
        <div className="absolute inset-0 bg-dossier opacity-40 pointer-events-none"></div>

        <div className="flex justify-between items-center mb-8 relative z-10 border-b-2 border-slate-300 pb-4">
           <button onClick={closeCase} className="text-slate-500 hover:text-black font-bold uppercase tracking-widest text-[10px] border border-slate-400 px-3 py-1 rounded transition-colors bg-white/50">Zamknij Akta</button>
           <div className="text-slate-500 font-mono text-[10px] uppercase font-bold text-right">Departament Spraw<br/>Trudnych i Niewyjaśnionych</div>
        </div>

        <div className="text-center mb-10 relative z-10">
          <div className="inline-block border-y-[3px] border-black py-3 mb-4 px-8">
            <h2 className="text-3xl md:text-4xl font-black text-black uppercase tracking-tighter" style={{ fontFamily: 'Georgia, serif' }}>{selectedCase.title}</h2>
          </div>
          <div className="text-slate-600 font-mono text-xs uppercase tracking-widest font-bold">Sygnatura akt: {selectedCase.id.toUpperCase()} • POUFNE</div>
        </div>

        <div className="space-y-10 font-mono text-sm text-slate-800 leading-relaxed relative z-10">
          
          <section>
            <h4 className="font-black uppercase border-b-2 border-slate-800 mb-3 text-white bg-slate-800 inline-block px-3 py-1 text-xs tracking-widest shadow-sm">Notatka Służbowa / Wstęp</h4>
            <p className="text-justify font-medium bg-white/60 p-4 border-l-4 border-slate-400">{selectedCase.intro}</p>
          </section>
          
          <section>
            <h4 className="font-black uppercase border-b-2 border-slate-800 mb-3 text-white bg-slate-800 inline-block px-3 py-1 text-xs tracking-widest shadow-sm">Zabezpieczone Poszlaki (Wydział Techniczny)</h4>
            <ul className="space-y-3">
              {selectedCase.clues.map((clue, idx) => (
                <li key={idx} className="flex gap-3 bg-white/60 p-3 border border-slate-300 shadow-sm">
                  <span className="text-red-700 font-black">[{idx+1}]</span> <span>{clue}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* SEKACJA INFORMATORA */}
          <section className="bg-amber-50/50 p-4 border border-amber-200 border-dashed rounded">
            <h4 className="font-black uppercase mb-2 text-amber-800 text-xs tracking-widest">Wskazówka z Czarnego Rynku</h4>
            {hasHint || isCurrentlySolved ? (
               <div className="bg-amber-100 border-l-4 border-amber-500 p-3 text-amber-900 font-bold italic">
                 "Posłuchaj detektywie... {selectedCase.hint}"
               </div>
            ) : (
               <div className="flex flex-col sm:flex-row justify-between items-center gap-4 bg-white/50 p-4 border border-amber-200 shadow-sm">
                 <span className="text-slate-600 text-xs text-center sm:text-left">Utknąłeś? Zapłać lokalnemu informatorowi. Środki zostaną pobrane z funduszu operacyjnego.</span>
                 <button onClick={buyHint} className="whitespace-nowrap bg-amber-600 hover:bg-amber-500 text-white font-black uppercase text-[10px] tracking-widest px-4 py-2 rounded shadow-md transition-colors">
                   Opłać Informatora (-30 zł)
                 </button>
               </div>
            )}
          </section>

          {/* SEKCJA LABORATORIUM */}
          <section className="bg-blue-50/50 p-4 border border-blue-200 border-dashed rounded">
            <h4 className="font-black uppercase mb-2 text-blue-800 text-xs tracking-widest">Laboratorium Kryminalistyczne</h4>
            <div className="bg-white/60 p-3 border border-slate-300 shadow-sm mb-3">
              <span className="font-bold">Zabezpieczony materiał:</span> {selectedCase.labItem}
            </div>
            {hasLab || isCurrentlySolved ? (
               <div className="bg-blue-100 border-l-4 border-blue-500 p-3 text-blue-900 font-bold font-mono text-xs">
                 [WYNIK EKSPERTYZY]: {selectedCase.labResult}
               </div>
            ) : (
               <div className="flex flex-col sm:flex-row justify-between items-center gap-4 bg-white/50 p-4 border border-blue-200 shadow-sm">
                 <span className="text-slate-600 text-xs text-center sm:text-left">Zleć pilne badanie w laboratorium. Odpowiedź otrzymasz natychmiastowo.</span>
                 <button onClick={buyLab} className="whitespace-nowrap bg-blue-700 hover:bg-blue-600 text-white font-black uppercase text-[10px] tracking-widest px-4 py-2 rounded shadow-md transition-colors">
                   Zleć Badania (-{selectedCase.labCost} zł)
                 </button>
               </div>
            )}
          </section>

          {/* PODEJRZANI & NAKAZ ARESZTOWANIA */}
          <section>
            <h4 className="font-black uppercase border-b-2 border-slate-800 mb-4 text-white bg-slate-800 inline-block px-3 py-1 text-xs tracking-widest shadow-sm">Lista Podejrzanych</h4>
            <div className="grid grid-cols-1 gap-4">
              {selectedCase.suspects.map((suspect, idx) => (
                <div key={idx} className="border border-slate-400 p-4 bg-white shadow-sm flex flex-col md:flex-row items-start md:items-center gap-4">
                  <div className="w-12 h-12 bg-slate-200 border border-slate-400 flex items-center justify-center text-2xl shadow-inner grayscale shrink-0">👤</div>
                  <div className="flex-1">
                    <div className="font-black text-black uppercase border-b border-slate-200 pb-1 mb-1">{suspect.name}</div>
                    <div className="text-xs text-slate-700 leading-tight"><span className="font-bold text-red-700">MOTYW/ALIBI:</span> {suspect.motive}</div>
                  </div>
                  
                  {!isCurrentlySolved && caseStatus !== 'solved' && (
                    <button 
                      onClick={() => setArrestTarget(suspect)}
                      className="mt-2 md:mt-0 w-full md:w-auto bg-slate-800 hover:bg-red-700 text-white font-bold uppercase text-[10px] tracking-widest px-4 py-2 shadow transition-colors shrink-0"
                    >
                      Aresztuj
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* MODAL NAKAZU ARESZTOWANIA */}
        {arrestTarget && (
          <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
             <div className="bg-slate-200 border-4 border-slate-800 p-6 max-w-sm w-full rounded shadow-2xl relative">
                <div className="absolute top-0 left-0 w-full h-2 bg-red-600"></div>
                <h3 className="font-black text-2xl uppercase text-center mb-2" style={{ fontFamily: 'Georgia, serif' }}>Wniosek o areszt</h3>
                <p className="text-center font-mono text-sm mb-6 border-b border-slate-400 pb-4">
                  Czy na pewno chcesz wystawić nakaz aresztowania dla:<br/>
                  <strong className="text-red-700 text-lg">{arrestTarget.name}</strong>?
                </p>
                
                <div className="bg-red-100 border border-red-300 p-3 mb-6 text-xs text-red-900 font-bold text-center">
                  ⚠️ UWAGA: Jeśli aresztujesz niewinną osobę, wydział zapłaci odszkodowanie (-50 zł)!
                </div>

                <div className="flex gap-3">
                  <button onClick={() => setArrestTarget(null)} className="flex-1 bg-slate-400 hover:bg-slate-500 text-white font-bold py-3 uppercase text-xs tracking-widest">Anuluj</button>
                  <button onClick={confirmArrest} className="flex-1 bg-red-700 hover:bg-red-800 text-white font-bold py-3 uppercase text-xs tracking-widest shadow-lg">Zatwierdź</button>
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
          ) : caseStatus === 'error' ? (
             <div className="bg-red-100 border-2 border-red-600 p-6 rounded-lg text-center shadow-lg animate-shake">
                <h3 className="text-red-800 font-black text-xl uppercase tracking-widest mb-2" style={{ fontFamily: 'Georgia, serif' }}>POZEW O ZNIESŁAWIENIE</h3>
                <p className="text-red-900 font-mono text-sm font-bold">Aresztowano niewinną osobę! Prokurator odrzucił wniosek.</p>
                <div className="mt-3 inline-block bg-red-700 text-white px-4 py-1 rounded font-black text-xs tracking-widest">
                  KARA FINANSOWA: -50 zł
                </div>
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