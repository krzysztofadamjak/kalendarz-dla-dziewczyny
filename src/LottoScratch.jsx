import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import Confetti from 'react-confetti';
import { useWindowSize } from 'react-use';
import ScratchCard from 'react-scratchcard-v2';
import Snowfall from 'react-snowfall';

// Importy bazy danych
import { db } from './firebase';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';

// --- BAZA ZDRAPEK ---
const SCRATCH_CARDS = [
  { 
    id: 'c1', name: 'Świąteczny Grosz', price: 1, topPrize: 50, 
    color: 'from-emerald-600 to-emerald-900', type: 'match3', 
    foil: 'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?auto=format&fit=crop&w=400&q=80',
    desc: 'Znajdź 3 identyczne kwoty!'
  },
  { 
    id: 'c2', name: 'Trzy Akiry', price: 2, topPrize: 150, 
    color: 'from-amber-500 to-orange-700', type: 'match3_symbol', symbol: '🐕',
    foil: 'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?auto=format&fit=crop&w=400&q=80',
    desc: 'Znajdź 3 psy rasy Shiba (Akira), aby wygrać!'
  },
  { 
    id: 'c3', name: 'Gdzie jest Veluś?', price: 5, topPrize: 300, 
    color: 'from-slate-400 to-slate-700', type: 'find_symbol', symbol: '🐺',
    foil: 'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?auto=format&fit=crop&w=400&q=80',
    desc: 'Znajdź Husky (Velusia), aby zgarnąć nagrodę pod nim!'
  },
  { 
    id: 'c4', name: 'Worek Prezentów', price: 10, topPrize: 1000, 
    color: 'from-red-600 to-red-900', type: 'match3', 
    foil: 'https://images.unsplash.com/photo-1618424181497-157f25b64623?q=80&w=400&auto=format&fit=crop',
    desc: 'Znajdź 3 identyczne kwoty!'
  },
  { 
    id: 'c5', name: 'Złota Chojna', price: 20, topPrize: 5000, 
    color: 'from-green-600 to-green-950', type: 'numbers', 
    foil: 'https://images.unsplash.com/photo-1618424181497-157f25b64623?q=80&w=400&auto=format&fit=crop',
    desc: 'Złota liczba wygrywa przypisaną kwotę!'
  },
  { 
    id: 'c6', name: 'Wielka Bombka', price: 50, topPrize: 20000, 
    color: 'from-purple-600 to-purple-900', type: 'match3', 
    foil: 'https://images.unsplash.com/photo-1618424181497-157f25b64623?q=80&w=400&auto=format&fit=crop',
    desc: 'Tylko wysokie wygrane! Znajdź 3 kwoty.'
  },
  { 
    id: 'c7', name: 'DIAMENTOWY MIKOŁAJ', price: 100, topPrize: 100000, 
    color: 'from-slate-900 to-black', type: 'numbers', 
    foil: 'https://images.unsplash.com/photo-1618424181497-157f25b64623?q=80&w=400&auto=format&fit=crop',
    desc: 'Zagraj o wszystko! Traf liczby Mikołaja.'
  }
];

// --- GENERATOR LOGIKI GIER ---
const generateGameData = (card) => {
  const isWin = Math.random() < 0.35; // 35% szans na wygraną
  let winAmount = 0;

  if (isWin) {
    const multipliers = [1, 1, 2, 2, 3, 5, 10, 20, 50, 100];
    const m = multipliers[Math.floor(Math.pow(Math.random(), 2) * multipliers.length)];
    winAmount = card.price * m;
    if (winAmount > card.topPrize) winAmount = card.topPrize;
  }

  const result = { winAmount, cardId: card.id };
  const dummiesPrize = [card.price, card.price * 2, card.price * 5, card.price * 10, card.topPrize];

  if (card.type === 'match3') {
    let amounts = [];
    if (winAmount > 0) {
      amounts = [winAmount, winAmount, winAmount];
      while (amounts.length < 6) {
        const dummy = dummiesPrize[Math.floor(Math.random() * dummiesPrize.length)];
        if (dummy !== winAmount) amounts.push(dummy);
      }
    } else {
      while (amounts.length < 6) {
        const dummy = dummiesPrize[Math.floor(Math.random() * dummiesPrize.length)];
        if (amounts.filter(a => a === dummy).length < 2) amounts.push(dummy);
      }
    }
    result.fields = amounts.sort(() => Math.random() - 0.5);
  } 
  else if (card.type === 'match3_symbol') {
    const animalDummies = ['🐈', '🐩', '🦊', '🐻', '🐰', '🐼'];
    let fields = [];
    if (winAmount > 0) {
      fields = [card.symbol, card.symbol, card.symbol];
      while (fields.length < 6) fields.push(animalDummies[Math.floor(Math.random() * animalDummies.length)]);
    } else {
      let symCount = 0;
      while (fields.length < 6) {
        const dummy = animalDummies[Math.floor(Math.random() * animalDummies.length)];
        if (symCount < 2 && Math.random() < 0.2) {
          fields.push(card.symbol);
          symCount++;
        } else {
          fields.push(dummy);
        }
      }
    }
    result.fields = fields.sort(() => Math.random() - 0.5);
  }
  else if (card.type === 'find_symbol') {
    const xmasDummies = ['⛄', '🦌', '🐧', '🛷', '❄️', '🎄'];
    let fields = [];
    if (winAmount > 0) {
      fields.push({ symbol: card.symbol, prize: winAmount });
      while (fields.length < 6) {
        fields.push({ 
          symbol: xmasDummies[Math.floor(Math.random() * xmasDummies.length)], 
          prize: dummiesPrize[Math.floor(Math.random() * dummiesPrize.length)] 
        });
      }
    } else {
      while (fields.length < 6) {
        fields.push({ 
          symbol: xmasDummies[Math.floor(Math.random() * xmasDummies.length)], 
          prize: dummiesPrize[Math.floor(Math.random() * dummiesPrize.length)] 
        });
      }
    }
    result.fields = fields.sort(() => Math.random() - 0.5);
  }
  else if (card.type === 'numbers') {
    const winningNums = [Math.floor(Math.random() * 40) + 1, Math.floor(Math.random() * 40) + 1];
    let yourNums = [];
    if (winAmount > 0) {
      yourNums.push({ num: winningNums[0], prize: winAmount });
      while (yourNums.length < 6) {
        const rNum = Math.floor(Math.random() * 40) + 1;
        if (!winningNums.includes(rNum)) yourNums.push({ num: rNum, prize: dummiesPrize[Math.floor(Math.random() * dummiesPrize.length)] });
      }
    } else {
      while (yourNums.length < 6) {
        const rNum = Math.floor(Math.random() * 40) + 1;
        if (!winningNums.includes(rNum)) yourNums.push({ num: rNum, prize: dummiesPrize[Math.floor(Math.random() * dummiesPrize.length)] });
      }
    }
    result.winningNums = winningNums;
    result.yourNums = yourNums.sort(() => Math.random() - 0.5);
  }

  return result;
};


export default function LottoScratch() {
  const { width, height } = useWindowSize();
  
  // LOGOWANIE I STANY UŻYTKOWNIKA
  const [authMode, setAuthMode] = useState('select_profile'); // 'select_profile'|'loading'|'setup_password'|'login'|'app'
  const [currentUser, setCurrentUser] = useState(null); // 'Stary' | 'Stara'
  const [displayName, setDisplayName] = useState(''); // 'Młody mężczyzna' | 'Staruszka'
  
  const [passwordInput, setPasswordInput] = useState('');
  const [loginError, setLoginError] = useState('');

  const [balance, setBalance] = useState(0);
  const [view, setView] = useState('store'); // 'store' | 'play'
  const [activeCard, setActiveCard] = useState(null);
  const [gameData, setGameData] = useState(null);
  const [isScratched, setIsScratched] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);

  // --- LOGIKA BAZY DANYCH DLA PROFILI ---
  const checkProfile = async (profileId, name) => {
    setAuthMode('loading');
    setCurrentUser(profileId);
    setDisplayName(name);
    try {
      const docRef = doc(db, 'casino_users', profileId);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists() && docSnap.data().password) {
        setAuthMode('login');
      } else {
        setAuthMode('setup_password');
      }
    } catch (e) {
      console.error(e);
      setLoginError("Błąd połączenia z bazą danych.");
      setAuthMode('select_profile');
    }
  };

  const handleSetupPassword = async () => {
    if (passwordInput.length < 3) {
      setLoginError('Hasło musi mieć minimum 3 znaki!');
      return;
    }
    setAuthMode('loading');
    try {
      await setDoc(doc(db, 'casino_users', currentUser), {
        password: passwordInput,
        balance: 100 // Prezent na start!
      });
      setBalance(100);
      setLoginError('');
      setAuthMode('app');
    } catch (e) {
      console.error(e);
      setLoginError("Nie udało się zapisać hasła.");
      setAuthMode('setup_password');
    }
  };

  const handleLogin = async () => {
    setAuthMode('loading');
    try {
      const docSnap = await getDoc(doc(db, 'casino_users', currentUser));
      if (docSnap.exists() && docSnap.data().password === passwordInput) {
        setBalance(docSnap.data().balance || 0);
        setLoginError('');
        setAuthMode('app');
      } else {
        setLoginError('Nieprawidłowe hasło!');
        setPasswordInput('');
        setAuthMode('login');
      }
    } catch (e) {
      console.error(e);
      setLoginError("Błąd weryfikacji hasła.");
      setAuthMode('login');
    }
  };

  // --- LOGIKA GRY I ZAPISU SALDA DO BAZY ---
  const updateBalance = async (amount) => {
    const newBal = balance + amount;
    setBalance(newBal); // Natychmiastowa aktualizacja w UI
    try {
      await updateDoc(doc(db, 'casino_users', currentUser), {
        balance: newBal
      });
    } catch (e) {
      console.error("Błąd zapisu salda:", e);
    }
  };

  const buyCard = (card) => {
    if (balance < card.price) {
      alert("Brak środków w portfelu! Spróbuj tańszej zdrapki.");
      return;
    }
    updateBalance(-card.price);
    const data = generateGameData(card);
    setGameData(data);
    setActiveCard(card);
    setIsScratched(false);
    setShowConfetti(false);
    setView('play');
  };

  const handleComplete = () => {
    if (isScratched) return;
    setIsScratched(true);
    
    if (gameData.winAmount > 0) {
      setTimeout(() => {
        const audio = new Audio('https://cdn.pixabay.com/audio/2021/08/09/audio_417ca36b2b.mp3');
        audio.volume = 0.5;
        audio.play().catch(()=>{});
        
        setShowConfetti(true);
        updateBalance(gameData.winAmount);
      }, 500);
    } else {
      setTimeout(() => {
        const audio = new Audio('https://cdn.pixabay.com/audio/2021/08/04/audio_c6ccf3232f.mp3');
        audio.volume = 0.5;
        audio.play().catch(()=>{});
      }, 500);
    }
  };

  const closeCard = () => {
    setView('store');
    setActiveCard(null);
    setGameData(null);
    setShowConfetti(false);
  };

  // --- RENDERY AUTORYZACJI ---
  if (authMode === 'loading') {
    return (
      <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-red-900 via-red-950 to-black flex items-center justify-center p-4">
        <div className="text-amber-400 font-bold text-xl animate-pulse">Łączenie z bazą Mikołaja...</div>
      </div>
    );
  }

  if (authMode === 'select_profile') {
    return (
      <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-red-900 via-red-950 to-black flex flex-col items-center justify-center p-4 relative">
        <Link to="/" className="absolute top-6 left-6 text-2xl text-amber-500 hover:scale-110 transition-transform">← Wróć</Link>
        <Snowfall color="#fde047" snowflakeCount={40} style={{ opacity: 0.3 }} />
        <div className="bg-black/60 backdrop-blur-md p-8 rounded-3xl w-full max-w-sm border border-amber-500/30 text-center shadow-2xl">
          <h2 className="text-3xl font-black text-amber-400 mb-6 font-serif italic">Kto gra?</h2>
          <div className="flex gap-4">
            <button onClick={() => checkProfile('Stary', 'Młody mężczyzna')} className="flex-1 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white p-4 rounded-2xl flex flex-col items-center gap-2 transition-all">
              <span className="text-4xl">🧔‍♂️</span>
              <span className="font-bold tracking-widest uppercase text-[10px] text-amber-200">Młody mężczyzna</span>
            </button>
            <button onClick={() => checkProfile('Stara', 'Staruszka')} className="flex-1 bg-red-900/50 hover:bg-red-800/50 border border-red-700/50 text-white p-4 rounded-2xl flex flex-col items-center gap-2 transition-all">
              <span className="text-4xl">👩</span>
              <span className="font-bold tracking-widest uppercase text-[10px] text-amber-200">Staruszka</span>
            </button>
          </div>
          {loginError && <p className="text-red-400 text-sm mt-4 font-bold">{loginError}</p>}
        </div>
      </div>
    );
  }

  if (authMode === 'setup_password') {
    return (
      <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-red-900 via-red-950 to-black flex flex-col items-center justify-center p-4">
        <Snowfall color="#fde047" snowflakeCount={40} style={{ opacity: 0.3 }} />
        <div className="bg-black/60 backdrop-blur-md p-8 rounded-3xl w-full max-w-sm border border-amber-500/30 text-center shadow-[0_0_40px_rgba(251,191,36,0.2)]">
          <button onClick={() => { setAuthMode('select_profile'); setLoginError(''); setPasswordInput(''); }} className="text-amber-400/50 text-xs uppercase font-bold tracking-widest mb-4 hover:text-amber-300">← Zmień osobę</button>
          <h2 className="text-2xl font-black text-amber-400 mb-2 font-serif italic">Witaj, {displayName}!</h2>
          <p className="text-amber-100/70 text-sm mb-6">To Twoje pierwsze wejście. Utwórz tajne hasło dostępu do swojego portfela.</p>
          
          <input type="password" value={passwordInput} onChange={(e) => setPasswordInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleSetupPassword()} className="w-full bg-black/50 border border-white/20 text-white rounded-xl p-3 mb-6 text-center focus:border-amber-400 text-xl tracking-widest" placeholder="••••••••" />
          
          {loginError && <p className="text-red-400 text-sm mb-4 font-bold">{loginError}</p>}
          <button onClick={handleSetupPassword} className="w-full bg-amber-600 hover:bg-amber-500 text-white font-bold py-3 rounded-xl uppercase tracking-widest transition-colors shadow-lg">Zapisz i Graj</button>
        </div>
      </div>
    );
  }

  if (authMode === 'login') {
    return (
      <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-red-900 via-red-950 to-black flex flex-col items-center justify-center p-4">
        <Snowfall color="#fde047" snowflakeCount={40} style={{ opacity: 0.3 }} />
        <div className="bg-black/60 backdrop-blur-md p-8 rounded-3xl w-full max-w-sm border border-amber-500/30 text-center shadow-2xl">
          <button onClick={() => { setAuthMode('select_profile'); setLoginError(''); setPasswordInput(''); }} className="text-amber-400/50 text-xs uppercase font-bold tracking-widest mb-4 hover:text-amber-300">← Zmień osobę</button>
          <h2 className="text-2xl font-black text-amber-400 mb-2 font-serif italic">Witaj, {displayName}!</h2>
          <p className="text-amber-100/70 text-sm mb-6">Podaj swoje hasło do portfela.</p>
          
          <input type="password" value={passwordInput} onChange={(e) => setPasswordInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleLogin()} className="w-full bg-black/50 border border-white/20 text-white rounded-xl p-3 mb-6 text-center text-xl tracking-widest focus:border-amber-400" placeholder="••••••••" />
          
          {loginError && <p className="text-red-400 text-sm mb-4 font-bold">{loginError}</p>}
          <button onClick={handleLogin} className="w-full bg-amber-600 hover:bg-amber-500 text-white font-bold py-3 rounded-xl uppercase tracking-widest transition-colors shadow-lg">Wejdź do gry</button>
        </div>
      </div>
    );
  }

  // --- RENDER GŁÓWNEJ APLIKACJI KASYNA ---
  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-red-950 via-black to-emerald-950 flex flex-col items-center relative overflow-x-hidden font-sans pb-12">
      <Snowfall color="#fde047" snowflakeCount={40} style={{ opacity: 0.2, zIndex: 0 }} />
      {showConfetti && <Confetti width={width} height={height} recycle={false} numberOfPieces={800} gravity={0.2} colors={['#fde047', '#10b981', '#ef4444', '#ffffff']} />}

      {/* NAGŁÓWEK KIOSKU */}
      <div className="w-full bg-black/50 backdrop-blur-xl pt-10 pb-6 px-6 rounded-bl-[40px] rounded-br-[40px] shadow-[0_10px_30px_rgba(0,0,0,0.8)] z-10 sticky top-0 flex justify-between items-center border-b border-amber-500/30">
        <Link to="/" className="text-3xl text-amber-400 hover:scale-110 transition-transform drop-shadow-md">🏠</Link>
        <div className="flex flex-col items-end">
          <span className="text-[10px] uppercase tracking-widest text-amber-200/50 font-bold mb-1">Portfel ({displayName})</span>
          <div className="bg-gradient-to-r from-amber-600 to-amber-800 border border-amber-400/50 px-4 py-1 rounded-full flex items-center gap-2 shadow-inner">
            <span className="text-xl">💰</span>
            <span className="text-xl font-black text-white">{balance} zł</span>
          </div>
        </div>
      </div>

      {view === 'store' ? (
        <div className="w-full max-w-2xl px-4 mt-8 z-10 flex flex-col items-center">
          <h1 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-b from-amber-200 to-amber-600 drop-shadow-[0_4px_10px_rgba(251,191,36,0.3)] mb-2 text-center font-serif italic tracking-wider">
            ŚWIĄTECZNE LOTTO
          </h1>
          <p className="text-amber-100/60 font-bold mb-8 uppercase tracking-widest text-xs">Wybierz zdrapkę i spróbuj szczęścia</p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full">
            {SCRATCH_CARDS.map((card) => (
              <div key={card.id} className={`bg-gradient-to-br ${card.color} rounded-2xl p-1 shadow-xl transform transition-transform hover:scale-[1.03] hover:shadow-[0_0_30px_rgba(251,191,36,0.2)] relative overflow-hidden group border border-white/10`}>
                <div className="absolute top-0 right-0 bg-gradient-to-br from-amber-300 to-amber-500 text-red-950 font-black px-4 py-2 rounded-bl-xl text-xl z-20 shadow-md">
                  {card.price} zł
                </div>
                
                <div className="bg-black/30 h-full w-full rounded-xl p-5 relative z-10 flex flex-col justify-between backdrop-blur-sm">
                  <div>
                    <h3 className="text-white font-black text-2xl uppercase italic drop-shadow-md pr-12 leading-tight mb-1">{card.name}</h3>
                    <p className="text-white/60 text-[10px] font-bold uppercase tracking-widest">Główna wygrana:</p>
                    <p className="text-amber-400 font-black text-3xl drop-shadow-[0_2px_5px_rgba(0,0,0,0.5)] mb-4">{card.topPrize} zł</p>
                  </div>
                  
                  <button 
                    onClick={() => buyCard(card)}
                    disabled={balance < card.price}
                    className={`w-full py-3 rounded-xl font-black text-sm uppercase tracking-widest transition-all ${
                      balance >= card.price 
                        ? 'bg-white/10 text-white border border-white/30 hover:bg-amber-400 hover:text-black hover:border-amber-400' 
                        : 'bg-black/40 text-white/20 border border-white/5 cursor-not-allowed'
                    }`}
                  >
                    {balance >= card.price ? 'Kupuję Zdrapkę' : 'Brak Środków'}
                  </button>
                </div>
                <div className="absolute inset-0 opacity-[0.03] bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] pointer-events-none"></div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* WIDOK ZDRAPYWANIA */
        <div className="w-full max-w-md px-4 mt-8 z-10 flex flex-col items-center animate-fade-in">
          <button onClick={closeCard} className="mb-6 bg-white/5 hover:bg-white/10 border border-white/20 text-amber-100/70 px-6 py-2 rounded-full font-bold uppercase tracking-widest text-[10px] transition-colors shadow-md backdrop-blur-md">
            ← Wrzuć do kosza i wróć
          </button>

          <div className={`bg-gradient-to-br ${activeCard.color} w-[340px] rounded-3xl p-2 shadow-[0_20px_50px_rgba(0,0,0,0.8)] relative overflow-hidden border border-white/20`}>
            <div className="absolute inset-0 opacity-10 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] pointer-events-none"></div>
            
            <div className="bg-black/40 border border-white/10 rounded-2xl p-4 flex flex-col items-center relative z-10 backdrop-blur-md">
              
              <div className="flex justify-between w-full items-start mb-4">
                <div className="bg-gradient-to-b from-amber-200 to-amber-400 px-3 py-1 rounded-md shadow-inner border border-amber-600">
                  <span className="text-red-950 font-black text-lg italic">{activeCard.price} zł</span>
                </div>
                <h2 className="text-white font-black text-xl italic text-right uppercase leading-none drop-shadow-md font-serif">
                  {activeCard.name.split(' ').map((w,i)=><div key={i}>{w}</div>)}
                </h2>
              </div>
              
              <div className="w-full bg-black/60 text-amber-200/80 text-[9px] text-center uppercase tracking-widest py-1.5 px-2 mb-4 rounded border border-white/5 font-bold">
                {activeCard.desc}
              </div>

              {/* OBSZAR ZDRAPKI */}
              <div className="relative rounded-xl overflow-hidden shadow-[0_0_30px_rgba(0,0,0,0.8)] border-4 border-slate-300/20 bg-[#e3d1be]">
                <ScratchCard
                  width={300}
                  height={activeCard.type.includes('match') || activeCard.type === 'find_symbol' ? 200 : 250}
                  image={activeCard.foil}
                  finishPercent={60}
                  onComplete={handleComplete}
                  brushSize={25}
                >
                  <div className="w-full h-full p-2 bg-[url('https://www.transparenttextures.com/patterns/cream-paper.png')] flex flex-col justify-center items-center">
                    
                    {/* MECHANIKA MATCH 3 KWOTY */}
                    {activeCard.type === 'match3' && (
                      <div className="grid grid-cols-3 gap-2 w-full h-full">
                        {gameData.fields.map((amount, i) => (
                          <div key={i} className={`flex items-center justify-center font-black text-xl md:text-2xl border border-dashed rounded-lg ${
                            isScratched && gameData.winAmount > 0 && amount === gameData.winAmount 
                              ? 'text-red-700 border-red-500 bg-red-50 shadow-inner' 
                              : 'text-slate-700 border-slate-400/50'
                          }`}>
                            {amount}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* MECHANIKA MATCH 3 SYMBOLE (AKIRA) */}
                    {activeCard.type === 'match3_symbol' && (
                      <div className="flex flex-col w-full h-full">
                         <div className="text-center text-[10px] uppercase font-bold text-slate-500 mb-1 border-b border-slate-300 pb-1">Wygrana: <span className="text-red-700">{gameData.winAmount > 0 ? gameData.winAmount : gameData.cardId === 'c2' ? '150' : '50'} zł</span></div>
                         <div className="grid grid-cols-3 gap-2 flex-1">
                          {gameData.fields.map((sym, i) => (
                            <div key={i} className={`flex items-center justify-center text-4xl border border-dashed rounded-lg ${
                              isScratched && gameData.winAmount > 0 && sym === activeCard.symbol
                                ? 'bg-amber-100 border-amber-500 shadow-inner scale-105 transition-transform'
                                : 'border-slate-400/50'
                            }`}>
                              {sym}
                            </div>
                          ))}
                         </div>
                      </div>
                    )}

                    {/* MECHANIKA ZNAJDŹ SYMBOL (VELUŚ) */}
                    {activeCard.type === 'find_symbol' && (
                      <div className="grid grid-cols-3 gap-2 w-full h-full">
                        {gameData.fields.map((item, i) => {
                          const isWinCell = item.symbol === activeCard.symbol;
                          return (
                            <div key={i} className={`flex flex-col items-center justify-center border border-dashed rounded-lg ${
                              isScratched && isWinCell
                                ? 'bg-blue-50 border-blue-500 shadow-inner scale-105 transition-transform'
                                : 'border-slate-400/50'
                            }`}>
                              <span className="text-3xl drop-shadow-sm">{item.symbol}</span>
                              <span className={`text-[10px] font-black ${isScratched && isWinCell ? 'text-blue-700' : 'text-slate-500'}`}>{item.prize} zł</span>
                            </div>
                          )
                        })}
                      </div>
                    )}

                    {/* MECHANIKA ZŁOTE LICZBY */}
                    {activeCard.type === 'numbers' && (
                      <div className="w-full h-full flex flex-col gap-2">
                        <div className="bg-amber-100 border border-amber-400 rounded-lg p-1 flex flex-col items-center shadow-inner">
                          <span className="text-[8px] uppercase font-black tracking-widest text-amber-800">Liczby Mikołaja</span>
                          <div className="flex gap-4">
                            {gameData.winningNums.map((n, i) => (
                              <span key={i} className="font-black text-xl text-slate-800 border border-slate-400 rounded-full w-8 h-8 flex items-center justify-center bg-white shadow-sm">{n}</span>
                            ))}
                          </div>
                        </div>
                        <div className="grid grid-cols-3 gap-1 flex-1">
                          {gameData.yourNums.map((item, i) => {
                            const isWinningNumber = gameData.winningNums.includes(item.num);
                            return (
                              <div key={i} className={`flex flex-col items-center justify-center border border-dashed rounded-lg ${
                                isScratched && isWinningNumber
                                  ? 'border-emerald-500 bg-emerald-50 shadow-inner scale-105 transition-transform'
                                  : 'border-slate-400/50'
                              }`}>
                                <span className="font-black text-lg text-slate-800">{item.num}</span>
                                <span className={`text-[9px] font-black uppercase ${isScratched && isWinningNumber ? 'text-emerald-700' : 'text-slate-500'}`}>
                                  {item.prize} zł
                                </span>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </ScratchCard>
              </div>

              <div className="mt-4 opacity-30 flex flex-col items-center">
                <div className="h-6 w-48 flex gap-[2px]">
                  {[...Array(40)].map((_, i) => (
                    <div key={i} className="bg-white h-full" style={{ width: `${Math.random() * 3 + 1}px` }}></div>
                  ))}
                </div>
                <span className="text-white text-[8px] font-mono mt-1 tracking-widest">XMAS-26-{activeCard.id.toUpperCase()}-{Math.floor(Math.random()*9000+1000)}</span>
              </div>

            </div>
          </div>

          {/* KOMUNIKATY */}
          {isScratched && (
            <div className="mt-6 w-full animate-fade-in">
              {gameData.winAmount > 0 ? (
                <div className="bg-black/40 backdrop-blur-md border border-amber-400/50 rounded-3xl p-6 text-center shadow-[0_0_40px_rgba(251,191,36,0.3)]">
                  <h3 className="text-amber-400 font-black text-2xl uppercase tracking-widest mb-1 font-serif">Wygrana!</h3>
                  <p className="text-5xl font-black text-white mb-4 drop-shadow-[0_2px_10px_rgba(251,191,36,0.5)]">{gameData.winAmount} zł</p>
                  <p className="text-xs font-bold text-amber-200/50 uppercase tracking-widest">Kasa leci do portfela</p>
                </div>
              ) : (
                <div className="bg-black/30 backdrop-blur-md border border-white/10 rounded-3xl p-6 text-center shadow-lg">
                  <h3 className="text-white/80 font-bold text-xl mb-2 font-serif">Brak wygranej 😢</h3>
                  <p className="text-xs text-white/40 uppercase tracking-widest">Spróbuj szczęścia w kolejnej!</p>
                </div>
              )}
            </div>
          )}

          {!isScratched && (
             <div className="mt-8 flex items-center justify-center gap-3 text-amber-200/80 animate-pulse bg-black/40 px-6 py-2 rounded-full border border-amber-500/30 backdrop-blur-sm">
               <span className="text-xl">👆</span>
               <span className="font-bold tracking-widest text-xs uppercase">Zdrap sreberko palcem!</span>
             </div>
          )}
        </div>
      )}
    </div>
  );
}