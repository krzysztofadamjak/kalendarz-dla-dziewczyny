import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Snowfall from 'react-snowfall';
import Confetti from 'react-confetti';
import { useWindowSize } from 'react-use';
import { db } from './firebase';
import { doc, getDoc, updateDoc, setDoc } from 'firebase/firestore';

// --- ROZBUDOWANA BAZA SPRAW KRYMINALNYCH ---
const CASES = [
  {
    id: 'case_1', title: 'Czerwony Śnieg pod Giewontem', type: 'Górski Thriller', difficulty: 'Średnia', reward: 150,
    intro: 'W mroźny, grudniowy poranek TOPR odnajduje na szlaku ciało znanego zakopiańskiego dewelopera. Został przywiązany do skały, a w jego ustach morderca zostawił starą, rzymską monetę.',
    clues: [
      'Moneta w ustach ofiary to symbol zdrady (judaszowe srebrniki).',
      'Żona ofiary twierdzi, że mąż wyjechał do Warszawy. Jej telefon logował się jednak w nocy przy wejściu do Tatrzańskiego Parku Narodowego.',
      'Na śniegu obok ofiary zabezpieczono płytkie, małe ślady butów w rozmiarze 38. Ofiara nosiła rozmiar 45.'
    ],
    hint: 'Zwróć uwagę na motyw zdrady i rozmiar butów. Wspólnik na pewno nosi większe niż 38.',
    suspects: [
      { name: 'Katarzyna (Żona)', motive: 'Zdrada męża i widmo utraty majątku przed rozwodem. Nosi buty w rozmiarze 38.' },
      { name: 'Wspólnik z firmy', motive: 'Kłócili się o budowę kontrowersyjnego hotelu pod samymi Tatrami.' },
      { name: 'Górski Kłusownik', motive: 'Notowany za agresję, widziany z bronią w okolicy.' }
    ],
    question: 'Kto dopuścił się zbrodni na szlaku?',
    answerKeywords: ['katarzyna', 'żona', 'zona', 'kaska'],
    solvedMessage: 'Dokładnie. Ślady butów i logowanie telefonu jednoznacznie wskazały na Katarzynę. Rzymska moneta była zemstą za zdradę.'
  },
  {
    id: 'case_2', title: 'Zapis w Testamencie', type: 'Dramat Prawniczy', difficulty: 'Wysoka', reward: 350,
    intro: 'W prestiżowej warszawskiej kancelarii prawnej umiera starszy partner. Oficjalnie to zawał, ale toksykologia wykazuje obecność rzadkiej trucizny. Odkryto, że dzień wcześniej ofiara zmieniła testament.',
    clues: [
      'Truciznę podano w ulubionej kawie z ekspresu w gabinecie ofiary.',
      'Asystentka parzy kawę codziennie, ale tego dnia wzięła nagły urlop na żądanie.',
      'Zmieniony testament wydziedziczał syna ofiary, przekazując udziały w kancelarii fundacji charytatywnej.',
      'Syn ofiary był widziany w budynku kancelarii o 7:00 rano, mimo że oficjalnie miał być na Malediwach.'
    ],
    hint: 'Asystentka nie wiedziała jeszcze o zwolnieniu, więc nie miała motywu tego poranka. Kto stracił miliony?',
    suspects: [
      { name: 'Asystentka Monika', motive: 'Zwolniona dyscyplinarnie dzień przed śmiercią prawnika (choć jeszcze o tym nie wiedziała).' },
      { name: 'Syn ofiary (Piotr)', motive: 'Utrata wielomilionowego spadku. Pilnie potrzebował gotówki na spłatę długów u lichwiarzy z miasta.' },
      { name: 'Konkurencyjny Mecenas', motive: 'Chciał przejąć najważniejszych klientów zmarłego.' }
    ],
    question: 'Kto dolał trucizny do kawy w gabinecie?',
    answerKeywords: ['syn', 'piotr', 'piotrek'],
    solvedMessage: 'Znakomita dedukcja! Piotr wiedział o zmianie testamentu. Zakradł się rano, gdy asystentki jeszcze nie było, i dolał trucizny, by stary testament pozostał w mocy.'
  },
  {
    id: 'case_3', title: 'Morderstwo na Jeżycach', type: 'Spisek Deweloperski', difficulty: 'Ekspert', reward: 500,
    intro: 'Pod urzędem skarbowym Poznań-Jeżyce znaleziono ciało naczelnika wydziału budownictwa. Morderca zostawił na biurku ofiary podarte wnioski o przydział mieszkań TBS. Śledczy zabezpieczyli na ulicy Fieldorfa bardzo specyficzne ślady ucieczki.',
    clues: [
      'Z monitoringu wynika, że z miejsca zbrodni z piskiem opon odjechał w nocy hybrydowy Lexus GS 450h.',
      'Biegły zbadał ślady opon Lexusa – były napompowane równo do 2.7 bar, a komputer pokładowy musiał wskazywać spalanie 7.9 l/100 km (choć śledczy wiedzą, że z dystrybutora wychodzi 8.2 l/100 km).',
      'Drugim pojazdem ukrywającym się w ciemnym zaułku był starszy Ford Maverick 3.0 V6 z automatyczną skrzynią biegów.',
      'Technicy odnotowali zeznanie świadka: "Z silnika tego Forda dobiegał dziwny rezonans przy obrotach między 1400 a 2300 RPM".',
      'Naczelnik tuż przed śmiercią złośliwie odrzucił wniosek o TBS dla młodej pary.'
    ],
    hint: 'Zwróć uwagę na rezonans w silniku auta z automatyczną skrzynią biegów. Kierowca Lexusa ma mocne alibi, bo liczył w tym czasie różnicę spalania przy dystrybutorze.',
    suspects: [
      { name: 'Kierowca Lexusa (Kamil)', motive: 'Chciał uniknąć kontroli podatkowej ze skarbówki Jeżyce.' },
      { name: 'Właściciel Mavericka (Krzysztof)', motive: 'Urzędnik zablokował jego wniosek o TBS dla narzeczonej, a on wpadł w furię.' },
      { name: 'Deweloper z Podolan (Zdzisław)', motive: 'Urzędnik nie chciał przyjąć łapówki za działkę budowlaną.' }
    ],
    question: 'Kto wściekł się z powodu odrzuconego wniosku o TBS i użył auta z rezonującym silnikiem V6 do ucieczki?',
    answerKeywords: ['krzysztof', 'właściciel mavericka', 'maverick', 'krzysiek', 'stary'],
    solvedMessage: 'W punkt! Właściciel Forda Mavericka nie mógł znieść, że zrujnowano mu szansę na wymarzony TBS. Specyficzny rezonans V6 w automacie wydał go w ręce sprawiedliwości.'
  },
  {
    id: 'case_4', title: 'Tajemnica Domków nad Morzem', type: 'Zbrodnia Zuchwała', difficulty: 'Trudna', reward: 450,
    intro: 'Poza sezonem, w letniskowych domkach nad morzem z dala od zgiełku, doszło do zuchwałej kradzieży cennych dokumentów majątkowych. Złodziej uciekł w stronę Żydowa. Zostawił jednak dziwny ślad na miejscu zbrodni.',
    clues: [
      'Okno, przez które wszedł sprawca, było niezwykle wąskie. Technicy oszacowali, że złodziej nie mógł ważyć więcej niż 86 kg, aby się przez nie przecisnąć.',
      'Znaleziono porzucony plan dietetyczny, z którego wynikało, że właściciel planu od dłuższego czasu próbuje zrzucić wagę z 98 kg na docelowe 85 kg.',
      'Na miejscu unosił się intensywny zapach odżywki białkowej.'
    ],
    hint: 'Ktoś musiał bardzo ciężko trenować w ostatnich miesiącach, żeby w końcu zmieścić się przez to wąskie okienko...',
    suspects: [
      { name: 'Krystian (Drobny Złodziejaszek)', motive: 'Seryjny włamywacz. Waży 70 kg, nie używa odżywek.' },
      { name: 'Lokalny Bywalec Siłowni (Krzysztof)', motive: 'Zdeterminowany, by osiągnąć cel 85 kg. Od listopada na ostrej redukcji z 98 kg. Bardzo zależało mu na aktach własności tych domków.' },
      { name: 'Konkurencyjny Inwestor', motive: 'Zależy mu na przejęciu nadmorskich gruntów. Nosi rozmiar XXL, waży 120 kg.' }
    ],
    question: 'Kto przecisnął się przez wąskie okno w domku letniskowym?',
    answerKeywords: ['krzysztof', 'bywalec siłowni', 'krzysiek', 'stary', 'kulturysta'],
    solvedMessage: 'Świetna robota! Ambicja zrzucenia wagi z 98 kg na 85 kg w końcu przyniosła efekt – i to dosłownie, bo dzięki temu podejrzany przecisnął się przez okno! Cel uświęca środki.'
  }
];

// Wyliczanie Stopnia Policyjnego
const getPoliceRank = (solvedCount) => {
  if (solvedCount === 0) return 'Krawężnik (Stażysta)';
  if (solvedCount === 1) return 'Posterunkowy';
  if (solvedCount === 2) return 'Sierżant Sztabowy';
  if (solvedCount === 3) return 'Komisarz';
  return 'Główny Inspektor';
};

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
  
  const [selectedCase, setSelectedCase] = useState(null);
  const [answerInput, setAnswerInput] = useState('');
  const [caseStatus, setCaseStatus] = useState('open'); 
  const [showConfetti, setShowConfetti] = useState(false);

  // --- POŁĄCZENIE Z FIREBASE ---
  useEffect(() => {
    if (!currentUser) return;
    const fetchUser = async () => {
      const uRef = doc(db, 'casino_users', currentUser);
      const snap = await getDoc(uRef);
      if (snap.exists()) {
        setBalance(snap.data().balance || 0);
        setSolvedCases(snap.data().solvedCases || []);
        setPurchasedHints(snap.data().purchasedHints || []);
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
      await setDoc(uRef, { password: passwordInput, balance: 100, solvedCases: [], purchasedHints: [] });
      setCurrentUser(usernameInput); setBalance(100); setSolvedCases([]); setPurchasedHints([]); setAuthError('');
    } else {
      if (!snap.exists() || snap.data().password !== passwordInput) return setAuthError('Błędne dane!');
      setCurrentUser(usernameInput); 
      setBalance(snap.data().balance || 0); 
      setSolvedCases(snap.data().solvedCases || []); 
      setPurchasedHints(snap.data().purchasedHints || []); 
      setAuthError('');
    }
  };

  // --- LOGIKA ŚLEDZTWA ---
  const handleSolve = async () => {
    if (!answerInput.trim()) return;
    const answerLower = answerInput.toLowerCase();
    const isCorrect = selectedCase.answerKeywords.some(keyword => answerLower.includes(keyword));
    const uRef = doc(db, 'casino_users', currentUser);

    if (isCorrect) {
      setCaseStatus('solved');
      setShowConfetti(true);
      const audio = new Audio('https://cdn.pixabay.com/audio/2021/08/04/audio_c6ccf3232f.mp3');
      audio.volume = 0.5; audio.play().catch(()=>{});

      const newBalance = balance + selectedCase.reward;
      const newSolvedCases = [...solvedCases, selectedCase.id];
      
      await updateDoc(uRef, { balance: newBalance, solvedCases: newSolvedCases });
      setBalance(newBalance); setSolvedCases(newSolvedCases);
    } else {
      // KARA FINANSOWA ZA ZŁY STRZAŁ (-15 zł)
      const penalty = 15;
      const newBalance = balance - penalty;
      await updateDoc(uRef, { balance: newBalance });
      setBalance(newBalance);

      setCaseStatus('error');
      setTimeout(() => setCaseStatus('open'), 4000);
    }
  };

  const buyHint = async () => {
    if (balance < 50) return alert("Brakuje środków na opłacenie informatora!");
    
    const newBalance = balance - 50;
    const newHints = [...purchasedHints, selectedCase.id];
    
    const uRef = doc(db, 'casino_users', currentUser);
    await updateDoc(uRef, { balance: newBalance, purchasedHints: newHints });
    
    setBalance(newBalance);
    setPurchasedHints(newHints);
  };

  const closeCase = () => {
    setSelectedCase(null); setAnswerInput(''); setCaseStatus('open'); setShowConfetti(false);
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
  if (!selectedCase) {
    const policeRank = getPoliceRank(solvedCases.length);
    
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center relative overflow-x-hidden font-sans p-4 md:p-8">
        <Snowfall color="#475569" snowflakeCount={20} style={{ opacity: 0.5, zIndex: 0 }} />
        
        {/* Pasek nawigacji detektywa */}
        <div className="w-full max-w-5xl bg-slate-900 border border-slate-700 p-4 rounded-2xl shadow-2xl z-10 flex justify-between items-center mb-8">
          <Link to="/" className="text-slate-400 hover:text-white transition-colors font-bold uppercase tracking-widest text-xs flex items-center gap-2">
            <span className="text-xl">←</span> Główna Centrala
          </Link>
          <div className="flex items-center gap-6">
            <div className="hidden md:flex flex-col items-end">
              <span className="text-[10px] uppercase tracking-widest text-slate-500 font-bold mb-1">Ranga Operacyjna</span>
              <span className="text-sm font-black text-slate-300 uppercase tracking-wider">{policeRank}</span>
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
          <p className="text-slate-400 font-mono text-sm md:text-base">Wybierz akta. Przeanalizuj dowody. Zarabiaj na rozwiązywaniu spraw.</p>
        </div>

        <div className="w-full max-w-5xl grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-6 z-10">
          {CASES.map(c => {
            const isSolved = solvedCases.includes(c.id);
            return (
              <div key={c.id} className={`relative p-6 rounded-xl border-2 transition-all duration-300 ${isSolved ? 'bg-slate-900/50 border-emerald-900/50 opacity-80' : 'bg-slate-800 border-slate-600 hover:border-red-500 hover:shadow-[0_0_30px_rgba(220,38,38,0.15)] transform hover:-translate-y-1'}`}>
                {isSolved && <div className="absolute top-4 right-4 text-emerald-500 font-black uppercase text-2xl opacity-20 rotate-12 border-4 border-emerald-500 p-1 pointer-events-none">ZAMKNIĘTA</div>}
                <div className="flex justify-between items-start mb-4">
                  <div className="bg-red-950/80 border border-red-800/50 text-red-400 text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded">Akta: {c.id.replace('case_', '#00')}</div>
                  <div className="text-emerald-400 font-bold text-sm bg-emerald-950/50 px-3 py-1 rounded-full border border-emerald-800/50">Premia: +{c.reward} zł</div>
                </div>
                <h3 className={`text-2xl font-black mb-2 ${isSolved ? 'text-slate-500' : 'text-slate-200'}`} style={{ fontFamily: 'Georgia, serif' }}>{c.title}</h3>
                <p className="text-slate-400 text-xs uppercase font-bold tracking-widest mb-6">{c.type} • Trudność: <span className={c.difficulty === 'Ekspert' ? 'text-red-400' : c.difficulty === 'Wysoka' ? 'text-amber-400' : 'text-slate-300'}>{c.difficulty}</span></p>
                <button onClick={() => setSelectedCase(c)} className={`w-full py-3 rounded-lg font-bold uppercase tracking-widest text-sm transition-all ${isSolved ? 'bg-slate-800 text-slate-500 border border-slate-700 hover:bg-slate-700' : 'bg-gradient-to-r from-red-800 to-red-900 hover:from-red-700 hover:to-red-800 text-white shadow-lg border border-red-600'}`}>
                  {isSolved ? 'Przejrzyj Raport' : 'Otwórz Akta'}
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

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center relative font-sans p-4 md:p-8">
      {showConfetti && <Confetti width={width} height={height} recycle={false} numberOfPieces={500} colors={['#ef4444', '#f59e0b', '#10b981']} />}
      
      {/* Tło policyjna taśma */}
      <div className="fixed top-20 -left-10 w-[120%] h-8 bg-yellow-400/20 rotate-3 z-0 pointer-events-none flex items-center justify-around overflow-hidden border-y border-yellow-500/30">
        {[...Array(10)].map((_,i) => <span key={i} className="text-black font-black uppercase text-xs tracking-[0.5em] opacity-30">CRIME SCENE DO NOT CROSS</span>)}
      </div>

      <div className="w-full max-w-3xl bg-[#eef0f2] rounded-sm shadow-[0_20px_50px_rgba(0,0,0,0.6)] p-6 md:p-12 relative mt-4 z-10 border-l-8 border-yellow-600">
        <style>{`.bg-dossier { background-image: radial-gradient(#cbd5e1 1.5px, transparent 1.5px); background-size: 24px 24px; }`}</style>
        <div className="absolute inset-0 bg-dossier opacity-40 pointer-events-none"></div>

        <div className="flex justify-between items-center mb-8 relative z-10 border-b-2 border-slate-300 pb-4">
           <button onClick={closeCase} className="text-slate-500 hover:text-black font-bold uppercase tracking-widest text-[10px] border border-slate-400 px-3 py-1 rounded transition-colors bg-white/50">Zamknij Akta</button>
           <div className="text-slate-500 font-mono text-[10px] uppercase font-bold text-right">Departament Spraw<br/>Trudnych i Niewyjaśnionych</div>
        </div>

        <div className="text-center mb-10 relative z-10">
          <div className="inline-block border-y-[3px] border-black py-3 mb-4 px-8">
            <h2 className="text-4xl font-black text-black uppercase tracking-tighter" style={{ fontFamily: 'Georgia, serif' }}>{selectedCase.title}</h2>
          </div>
          <div className="text-slate-600 font-mono text-xs uppercase tracking-widest font-bold">Sygnatura akt: {selectedCase.id.toUpperCase()} • POUFNE</div>
        </div>

        <div className="space-y-10 font-mono text-sm text-slate-800 leading-relaxed relative z-10">
          
          <section>
            <h4 className="font-black uppercase border-b-2 border-slate-800 mb-3 text-white bg-slate-800 inline-block px-3 py-1 text-xs tracking-widest shadow-sm">Notatka Służbowa / Wstęp</h4>
            <p className="text-justify font-medium bg-white/60 p-4 border-l-4 border-slate-400">{selectedCase.intro}</p>
          </section>
          
          <section>
            <h4 className="font-black uppercase border-b-2 border-slate-800 mb-3 text-white bg-slate-800 inline-block px-3 py-1 text-xs tracking-widest shadow-sm">Zabezpieczone Poszlaki (Technicy)</h4>
            <ul className="space-y-3">
              {selectedCase.clues.map((clue, idx) => (
                <li key={idx} className="flex gap-3 bg-white/60 p-3 border border-slate-300 shadow-sm">
                  <span className="text-red-700 font-black">[{idx+1}]</span> <span>{clue}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* SEKACJA INFORMATORA (WSKAZÓWKA) */}
          <section className="bg-slate-200/50 p-4 border border-slate-300 border-dashed">
            <h4 className="font-black uppercase mb-2 text-slate-700 text-xs tracking-widest">Informacje z Czarnego Rynku</h4>
            {hasHint || isCurrentlySolved ? (
               <div className="bg-amber-100 border-l-4 border-amber-500 p-3 text-amber-900 font-bold italic">
                 "Posłuchaj detektywie... {selectedCase.hint}"
               </div>
            ) : (
               <div className="flex flex-col sm:flex-row justify-between items-center gap-4 bg-white/50 p-4 border border-slate-300 shadow-sm">
                 <span className="text-slate-600 text-xs text-center sm:text-left">Utknąłeś? Zapłać lokalnemu informatorowi za cenną wskazówkę. Środki zostaną pobrane z funduszu operacyjnego.</span>
                 <button onClick={buyHint} className="whitespace-nowrap bg-amber-600 hover:bg-amber-500 text-white font-black uppercase text-[10px] tracking-widest px-4 py-2 rounded shadow-md transition-colors">
                   Kup Wskazówkę (-50 zł)
                 </button>
               </div>
            )}
          </section>

          <section>
            <h4 className="font-black uppercase border-b-2 border-slate-800 mb-4 text-white bg-slate-800 inline-block px-3 py-1 text-xs tracking-widest shadow-sm">Lista Podejrzanych</h4>
            <div className="grid grid-cols-1 gap-4">
              {selectedCase.suspects.map((suspect, idx) => (
                <div key={idx} className="border border-slate-400 p-4 bg-white shadow-sm flex items-start gap-4">
                  <div className="w-12 h-12 bg-slate-200 border border-slate-400 flex items-center justify-center text-2xl shadow-inner grayscale">👤</div>
                  <div className="flex-1">
                    <div className="font-black text-black uppercase border-b border-slate-200 pb-1 mb-1">{suspect.name}</div>
                    <div className="text-xs text-slate-700 leading-tight"><span className="font-bold text-red-700">MOTYW/ALIBI:</span> {suspect.motive}</div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* INTERFEJS ZGADYWANIA */}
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
          ) : (
            <div className="bg-slate-800 p-6 rounded-lg border-2 border-slate-600 shadow-2xl relative overflow-hidden">
              <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-10 pointer-events-none"></div>
              
              <h4 className="font-black text-white uppercase mb-6 text-center tracking-wide relative z-10">{selectedCase.question}</h4>
              
              <div className="flex flex-col gap-4 relative z-10">
                <input 
                  type="text" 
                  value={answerInput}
                  onChange={(e) => setAnswerInput(e.target.value)}
                  placeholder="Kto jest winny?" 
                  className="w-full bg-slate-900 border border-slate-600 focus:border-red-500 outline-none text-white p-4 text-center font-mono font-bold uppercase shadow-inner text-lg transition-colors"
                  onKeyDown={(e) => e.key === 'Enter' && handleSolve()}
                />
                
                {caseStatus === 'error' && (
                  <div className="bg-red-900/50 border border-red-500 p-3 rounded text-center animate-pulse">
                    <p className="text-red-200 font-bold text-xs uppercase tracking-widest">
                      Odrzucono raport! Złe wnioski, detektywie.
                    </p>
                    <p className="text-red-400 font-black text-[10px] mt-1 uppercase">
                      Koszty operacyjne (paliwo, czas): -15 zł
                    </p>
                  </div>
                )}

                <button 
                  onClick={handleSolve}
                  className="w-full bg-red-700 hover:bg-red-600 text-white font-black uppercase py-4 shadow-[0_5px_15px_rgba(220,38,38,0.4)] tracking-widest transition-all hover:scale-[1.01]"
                >
                  Zatwierdź Akt Oskarżenia
                </button>
              </div>
            </div>
          )}
        </div>
        
        {/* Naklejka "ŚCIŚLE TAJNE" */}
        <div className="absolute top-12 right-6 text-red-600/20 font-black uppercase text-5xl rotate-12 pointer-events-none border-[6px] border-red-600/20 px-3 py-1" style={{ fontFamily: 'Georgia, serif' }}>
          TAJNE
        </div>
      </div>
    </div>
  );
}