import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Snowfall from 'react-snowfall';
import Confetti from 'react-confetti';
import { useWindowSize } from 'react-use';
import { db } from './firebase';
import { doc, getDoc, updateDoc, setDoc } from 'firebase/firestore';

// --- BAZA SPRAW KRYMINALNYCH (Klimat Remigiusza Mroza) ---
const CASES = [
  {
    id: 'case_1', title: 'Czerwony Śnieg pod Giewontem', type: 'Górski Thriller', difficulty: 'Średnia', reward: 150,
    intro: 'W mroźny, grudniowy poranek TOPR odnajduje na szlaku ciało znanego zakopiańskiego dewelopera. Został przywiązany do skały, a w jego ustach morderca zostawił starą, rzymską monetę. Śledztwo prowadzi komisarz z przeszłością, ale utknął w martwym punkcie.',
    clues: [
      'Moneta w ustach ofiary to symbol zdrady (judaszowe srebrniki).',
      'Żona ofiary twierdzi, że mąż wyjechał do Warszawy. Jej telefon logował się jednak w nocy przy wejściu do Tatrzańskiego Parku Narodowego.',
      'Na śniegu obok ofiary zabezpieczono płytkie, małe ślady butów w rozmiarze 38. Ofiara nosiła rozmiar 45.'
    ],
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
    intro: 'W prestiżowej warszawskiej kancelarii prawnej umiera starszy partner. Oficjalnie to zawał, ale toksykologia wykazuje obecność rzadkiej trucizny. Bezkompromisowa mecenas (znana z ciętego języka i miłości do mięsa) odkrywa, że dzień wcześniej ofiara zmieniła testament.',
    clues: [
      'Truciznę podano w ulubionej kawie z ekspresu w gabinecie ofiary.',
      'Asystentka parzy kawę codziennie, ale tego dnia wzięła nagły urlop na żądanie.',
      'Zmieniony testament wydziedziczał syna ofiary, przekazując udziały w kancelarii fundacji charytatywnej.',
      'Syn ofiary był widziany w budynku kancelarii o 7:00 rano, mimo że oficjalnie miał być na Malediwach.'
    ],
    suspects: [
      { name: 'Asystentka Monika', motive: 'Zwolniona dyscyplinarnie dzień przed śmiercią prawnika (choć jeszcze o tym nie wiedziała).' },
      { name: 'Syn ofiary (Piotr)', motive: 'Utrata wielomilionowego spadku. Pilnie potrzebował gotówki na spłatę długów u lichwiarzy z miasta.' },
      { name: 'Konkurencyjny Mecenas', motive: 'Chciał przejąć najważniejszych klientów zmarłego.' }
    ],
    question: 'Kto dolał trucizny do kawy w gabinecie?',
    answerKeywords: ['syn', 'piotr', 'piotrek'],
    solvedMessage: 'Znakomita dedukcja! Piotr wiedział o zmianie testamentu. Zakradł się rano, gdy asystentki jeszcze nie było, i dolał trucizny, by stary testament pozostał w mocy.'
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
  const [selectedCase, setSelectedCase] = useState(null);
  const [answerInput, setAnswerInput] = useState('');
  const [caseStatus, setCaseStatus] = useState('open'); 
  const [showConfetti, setShowConfetti] = useState(false);

  // --- LOGOWANIE (Identyczne jak w kasynie, żeby dopisywało kasę do tego samego konta) ---
  const handleAuth = async (isRegister) => {
    if (usernameInput.length < 3 || passwordInput.length < 3) return setAuthError('Minimum 3 znaki!');
    const uRef = doc(db, 'casino_users', usernameInput);
    const snap = await getDoc(uRef);

    if (isRegister) {
      if (snap.exists()) return setAuthError('Nazwa zajęta!');
      await setDoc(uRef, { password: passwordInput, balance: 100, solvedCases: [] });
      setCurrentUser(usernameInput); setBalance(100); setSolvedCases([]); setAuthError('');
    } else {
      if (!snap.exists() || snap.data().password !== passwordInput) return setAuthError('Błędne dane!');
      setCurrentUser(usernameInput); 
      setBalance(snap.data().balance || 0); 
      setSolvedCases(snap.data().solvedCases || []); 
      setAuthError('');
    }
  };

  const handleSolve = async () => {
    if (!answerInput.trim()) return;
    const answerLower = answerInput.toLowerCase();
    const isCorrect = selectedCase.answerKeywords.some(keyword => answerLower.includes(keyword));

    if (isCorrect) {
      setCaseStatus('solved');
      setShowConfetti(true);
      const audio = new Audio('https://cdn.pixabay.com/audio/2021/08/04/audio_c6ccf3232f.mp3');
      audio.volume = 0.5; audio.play().catch(()=>{});

      const uRef = doc(db, 'casino_users', currentUser);
      const newBalance = balance + selectedCase.reward;
      const newSolvedCases = [...solvedCases, selectedCase.id];
      
      await updateDoc(uRef, { balance: newBalance, solvedCases: newSolvedCases });
      setBalance(newBalance); setSolvedCases(newSolvedCases);
    } else {
      setCaseStatus('error');
      setTimeout(() => setCaseStatus('open'), 3000);
    }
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
        <div className="bg-black/60 backdrop-blur-md p-8 rounded-3xl w-full max-w-sm border border-slate-600 text-center shadow-2xl">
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
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center relative overflow-x-hidden font-sans p-4 md:p-8">
        <Snowfall color="#475569" snowflakeCount={20} style={{ opacity: 0.5, zIndex: 0 }} />
        
        <div className="w-full max-w-4xl bg-slate-900 border border-slate-700 p-4 rounded-2xl shadow-2xl z-10 flex justify-between items-center mb-8">
          <Link to="/" className="text-slate-400 hover:text-white transition-colors font-bold uppercase tracking-widest text-xs flex items-center gap-2">
            <span>←</span> Menu Główne
          </Link>
          <div className="flex flex-col items-end">
            <span className="text-[10px] uppercase tracking-widest text-slate-500 font-bold mb-1">Detektyw: {currentUser}</span>
            <div className="bg-slate-800 px-4 py-1 rounded-full flex items-center gap-2 border border-slate-700">
              <span>💼</span><span className="text-lg font-black text-emerald-500">{balance} zł</span>
            </div>
          </div>
        </div>

        <div className="w-full max-w-4xl z-10 mb-12 text-center">
          <h1 className="text-4xl md:text-5xl font-black text-white uppercase tracking-tighter mb-2" style={{ fontFamily: 'Georgia, serif' }}>Wydział <span className="text-red-600">Śledczy</span></h1>
          <p className="text-slate-400 font-mono text-sm">Przeglądaj akta. Wytypuj sprawcę. Zdobądź fundusze.</p>
        </div>

        <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-2 gap-6 z-10">
          {CASES.map(c => {
            const isSolved = solvedCases.includes(c.id);
            return (
              <div key={c.id} className={`relative p-6 rounded-xl border-2 transition-all ${isSolved ? 'bg-slate-900/50 border-emerald-900/50' : 'bg-slate-800 border-slate-600 hover:border-red-500'}`}>
                {isSolved && <div className="absolute top-4 right-4 text-emerald-500 font-black uppercase text-2xl opacity-20 rotate-12 border-4 border-emerald-500 p-1">ZAMKNIĘTA</div>}
                <div className="flex justify-between items-start mb-4">
                  <div className="bg-red-950 text-red-400 text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded">Akta: {c.id.replace('case_', '#00')}</div>
                  <div className="text-emerald-400 font-bold text-sm">Premia: {c.reward} zł</div>
                </div>
                <h3 className={`text-2xl font-black mb-2 ${isSolved ? 'text-slate-500' : 'text-slate-200'}`} style={{ fontFamily: 'Georgia, serif' }}>{c.title}</h3>
                <p className="text-slate-400 text-xs uppercase font-bold tracking-widest mb-6">{c.type} • Trudność: {c.difficulty}</p>
                <button onClick={() => setSelectedCase(c)} className={`w-full py-3 rounded-lg font-bold uppercase tracking-widest text-sm transition-colors ${isSolved ? 'bg-slate-800 text-slate-500 border border-slate-700' : 'bg-red-800 hover:bg-red-700 text-white shadow-lg'}`}>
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

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center relative font-sans p-4 md:p-8">
      {showConfetti && <Confetti width={width} height={height} recycle={false} numberOfPieces={500} colors={['#ef4444', '#f59e0b', '#10b981']} />}
      
      <div className="w-full max-w-3xl bg-[#e5e5f7] rounded-sm shadow-[0_20px_50px_rgba(0,0,0,0.5)] p-6 md:p-10 relative mt-4">
        <style>{`.bg-dossier { background-image: radial-gradient(#cbd5e1 1px, transparent 1px); background-size: 20px 20px; }`}</style>
        <div className="absolute inset-0 bg-dossier opacity-30 pointer-events-none"></div>

        <button onClick={closeCase} className="absolute top-4 left-4 text-slate-500 hover:text-black font-bold uppercase tracking-widest text-[10px] border border-slate-400 px-3 py-1 rounded z-20">Zamknij Akta</button>

        <div className="text-center mb-10 mt-8 relative z-10">
          <div className="inline-block border-y-2 border-black py-2 mb-4">
            <h2 className="text-4xl font-black text-black uppercase tracking-tighter" style={{ fontFamily: 'Georgia, serif' }}>{selectedCase.title}</h2>
          </div>
          <div className="text-slate-600 font-mono text-xs uppercase tracking-widest">Zlecenie z Wydziału Kryminalnego • Sygnatura: {selectedCase.id.toUpperCase()}</div>
        </div>

        <div className="space-y-8 font-mono text-sm text-slate-800 leading-relaxed relative z-10">
          <section>
            <h4 className="font-black uppercase border-b border-slate-400 mb-2 text-black bg-slate-200 inline-block px-2">Opis zdarzenia</h4>
            <p className="text-justify">{selectedCase.intro}</p>
          </section>
          <section>
            <h4 className="font-black uppercase border-b border-slate-400 mb-2 text-black bg-slate-200 inline-block px-2">Zabezpieczone Ślady</h4>
            <ul className="list-disc pl-5 space-y-2">{selectedCase.clues.map((clue, idx) => <li key={idx}>{clue}</li>)}</ul>
          </section>
          <section>
            <h4 className="font-black uppercase border-b border-slate-400 mb-2 text-black bg-slate-200 inline-block px-2">Podejrzani</h4>
            <div className="grid grid-cols-1 gap-4">
              {selectedCase.suspects.map((suspect, idx) => (
                <div key={idx} className="border border-slate-400 p-3 bg-white/50 shadow-sm flex items-start gap-3">
                  <div className="text-2xl mt-1">👤</div>
                  <div>
                    <div className="font-bold text-black uppercase">{suspect.name}</div>
                    <div className="text-xs text-slate-600 mt-1"><span className="font-bold">Motyw:</span> {suspect.motive}</div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="mt-12 border-t-4 border-double border-slate-400 pt-8 relative z-10">
          {isCurrentlySolved || caseStatus === 'solved' ? (
            <div className="bg-emerald-100 border border-emerald-400 p-6 rounded text-center">
              <h3 className="text-emerald-700 font-black text-2xl uppercase tracking-widest mb-2" style={{ fontFamily: 'Georgia, serif' }}>SPRAWA ZAMKNIĘTA</h3>
              <p className="text-emerald-900 font-mono text-sm">{selectedCase.solvedMessage}</p>
              <div className="mt-4 inline-block bg-emerald-500 text-white px-4 py-1 rounded-full font-bold text-xs">Wypłacono premię: +{selectedCase.reward} zł</div>
            </div>
          ) : (
            <div className="bg-slate-200 p-6 rounded border border-slate-300 shadow-inner">
              <h4 className="font-black text-black uppercase mb-4 text-center">{selectedCase.question}</h4>
              <div className="flex flex-col gap-3">
                <input type="text" value={answerInput} onChange={(e) => setAnswerInput(e.target.value)} placeholder="Wpisz imię sprawcy..." className="w-full bg-white border border-slate-400 text-black p-3 text-center font-mono font-bold uppercase shadow-inner" onKeyDown={(e) => e.key === 'Enter' && handleSolve()} />
                {caseStatus === 'error' && <p className="text-red-600 font-bold text-xs text-center uppercase tracking-widest animate-pulse">Odrzucono raport! Złe wnioski, detektywie.</p>}
                <button onClick={handleSolve} className="w-full bg-red-800 hover:bg-red-700 text-white font-black uppercase py-4 shadow-lg tracking-widest transition-colors">Podbij pieczątkę (Złóż raport)</button>
              </div>
            </div>
          )}
        </div>
        
        <div className="absolute top-8 right-8 text-red-600/30 font-black uppercase text-5xl rotate-12 pointer-events-none" style={{ fontFamily: 'Georgia, serif', border: '6px solid rgba(220, 38, 38, 0.3)', padding: '4px 12px' }}>TAJNE</div>
      </div>
    </div>
  );
}