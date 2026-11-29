import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import Confetti from 'react-confetti';
import { useWindowSize } from 'react-use';
import ScratchCard from 'react-scratchcard-v2';
import Snowfall from 'react-snowfall';

// Baza dostępnych zdrapek
const SCRATCH_CARDS = [
  { 
    id: 'c1', 
    name: 'Świąteczny Grosz', 
    price: 1, 
    topPrize: 50, 
    color: 'from-emerald-500 to-emerald-800', 
    type: 'match3',
    foil: 'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?auto=format&fit=crop&w=400&q=80', // Srebrna folia
    desc: 'Znajdź 3 identyczne kwoty, aby wygrać!'
  },
  { 
    id: 'c2', 
    name: 'Szczęśliwa Gwiazdka', 
    price: 5, 
    topPrize: 500, 
    color: 'from-blue-500 to-blue-900', 
    type: 'match3',
    foil: 'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?auto=format&fit=crop&w=400&q=80',
    desc: 'Znajdź 3 identyczne kwoty, aby wygrać!'
  },
  { 
    id: 'c3', 
    name: 'Złoty Renifer', 
    price: 20, 
    topPrize: 5000, 
    color: 'from-red-500 to-red-900', 
    type: 'numbers',
    foil: 'https://images.unsplash.com/photo-1618424181497-157f25b64623?q=80&w=400&auto=format&fit=crop', // Złota folia
    desc: 'Złota liczba wygrywa przypisaną kwotę!'
  },
  { 
    id: 'c4', 
    name: 'DIAMENTOWY MIKOŁAJ (VIP)', 
    price: 100, 
    topPrize: 50000, 
    color: 'from-slate-800 to-black', 
    type: 'numbers',
    foil: 'https://images.unsplash.com/photo-1618424181497-157f25b64623?q=80&w=400&auto=format&fit=crop',
    desc: 'Wygrywasz, jeśli trafisz zwycięskie liczby!'
  }
];

// Generator wyników (RTP ~60-70% dla zabawy, ale z gwarancją emocji)
const generateGameData = (card) => {
  const isWin = Math.random() < 0.35; // 35% szans na wygraną
  let winAmount = 0;

  if (isWin) {
    const multipliers = [1, 1, 2, 2, 5, 10, 20, 50, 100];
    const m = multipliers[Math.floor(Math.pow(Math.random(), 2.5) * multipliers.length)];
    winAmount = card.price * m;
    if (winAmount > card.topPrize) winAmount = card.topPrize;
  }

  const result = { winAmount, cardId: card.id };

  if (card.type === 'match3') {
    // Generowanie 6 pól (3 takie same jeśli wygrana)
    let amounts = [];
    const dummies = [card.price, card.price * 2, card.price * 5, card.price * 10, card.topPrize];
    
    if (winAmount > 0) {
      amounts = [winAmount, winAmount, winAmount];
      while (amounts.length < 6) {
        const dummy = dummies[Math.floor(Math.random() * dummies.length)];
        if (dummy !== winAmount) amounts.push(dummy);
      }
    } else {
      while (amounts.length < 6) {
        const dummy = dummies[Math.floor(Math.random() * dummies.length)];
        if (amounts.filter(a => a === dummy).length < 2) amounts.push(dummy); // Max 2 takie same
      }
    }
    // Mieszanie tablicy
    result.fields = amounts.sort(() => Math.random() - 0.5);
  } 
  else if (card.type === 'numbers') {
    // Generowanie "Wygrywających liczb" i "Twoich liczb"
    const winningNums = [Math.floor(Math.random() * 40) + 1, Math.floor(Math.random() * 40) + 1];
    let yourNums = [];
    
    if (winAmount > 0) {
      // Wrzucamy jedną wygrywającą
      yourNums.push({ num: winningNums[0], prize: winAmount });
      while (yourNums.length < 6) {
        const rNum = Math.floor(Math.random() * 40) + 1;
        if (!winningNums.includes(rNum)) {
          yourNums.push({ num: rNum, prize: dummiesRandom(card) });
        }
      }
    } else {
      while (yourNums.length < 6) {
        const rNum = Math.floor(Math.random() * 40) + 1;
        if (!winningNums.includes(rNum)) {
          yourNums.push({ num: rNum, prize: dummiesRandom(card) });
        }
      }
    }
    result.winningNums = winningNums;
    result.yourNums = yourNums.sort(() => Math.random() - 0.5);
  }

  return result;
};

const dummiesRandom = (card) => {
  const d = [card.price, card.price * 5, card.price * 10, card.topPrize];
  return d[Math.floor(Math.random() * d.length)];
};

export default function LottoScratch() {
  const { width, height } = useWindowSize();
  const [balance, setBalance] = useState(0);
  
  const [view, setView] = useState('store'); // 'store' | 'play'
  const [activeCard, setActiveCard] = useState(null);
  const [gameData, setGameData] = useState(null);
  const [isScratched, setIsScratched] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);

  // Ładowanie portfela
  useEffect(() => {
    const savedBalance = localStorage.getItem('wallet_balance_2026');
    if (savedBalance) {
      setBalance(parseInt(savedBalance, 10));
    } else {
      // Dajemy bonus startowy jeśli portfel jest pusty!
      localStorage.setItem('wallet_balance_2026', '50');
      setBalance(50);
    }
  }, []);

  const updateBalance = (amount) => {
    const newBal = balance + amount;
    setBalance(newBal);
    localStorage.setItem('wallet_balance_2026', newBal.toString());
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
        const audio = new Audio('https://cdn.pixabay.com/audio/2021/08/04/audio_c6ccf3232f.mp3'); // smutny dzwiek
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

  return (
    <div className="min-h-screen bg-[#96a99e] flex flex-col items-center relative overflow-x-hidden font-sans pb-12">
      <Snowfall color="#ffffff" snowflakeCount={40} style={{ opacity: 0.3, zIndex: 0 }} />
      {showConfetti && <Confetti width={width} height={height} recycle={false} numberOfPieces={800} gravity={0.2} />}

      {/* NAGŁÓWEK KIOSKU */}
      <div className="w-full bg-[#e3d1be] pt-8 pb-6 px-6 rounded-bl-[40px] rounded-br-[40px] shadow-lg z-10 sticky top-0 flex justify-between items-center border-b-4 border-[#b46d32]">
        <Link to="/" className="text-3xl text-slate-800 hover:scale-110 transition-transform drop-shadow-md">
          🏠
        </Link>
        <div className="flex flex-col items-end">
          <span className="text-[10px] uppercase tracking-widest text-[#865939] font-bold">Twój Portfel</span>
          <div className="bg-white/50 border-2 border-[#b46d32] px-4 py-1 rounded-full flex items-center gap-2 shadow-inner">
            <span className="text-xl">💰</span>
            <span className="text-2xl font-black text-slate-800">{balance} zł</span>
          </div>
        </div>
      </div>

      {view === 'store' ? (
        <div className="w-full max-w-2xl px-4 mt-8 z-10 flex flex-col items-center">
          <h1 className="text-4xl font-black text-white drop-shadow-[0_4px_10px_rgba(0,0,0,0.3)] mb-2 text-center italic tracking-wider">
            ŚWIĄTECZNE LOTTO
          </h1>
          <p className="text-slate-800 font-bold mb-8 uppercase tracking-widest text-sm bg-white/40 px-4 py-1 rounded-full">
            Wybierz zdrapkę dla siebie
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full">
            {SCRATCH_CARDS.map((card) => (
              <div key={card.id} className={`bg-gradient-to-br ${card.color} rounded-2xl p-1 shadow-xl transform transition-transform hover:scale-[1.03] hover:shadow-2xl relative overflow-hidden group`}>
                {/* Cena w narożniku */}
                <div className="absolute top-0 right-0 bg-yellow-400 text-black font-black px-4 py-2 rounded-bl-xl text-xl z-20 shadow-md">
                  {card.price} zł
                </div>
                
                {/* Wnętrze karty w sklepie */}
                <div className="bg-black/20 h-full w-full rounded-xl p-5 border border-white/20 relative z-10 flex flex-col justify-between">
                  <div>
                    <h3 className="text-white font-black text-2xl uppercase italic drop-shadow-md pr-12 leading-tight mb-1">{card.name}</h3>
                    <p className="text-white/80 text-xs font-bold uppercase tracking-wider">Główna wygrana:</p>
                    <p className="text-yellow-400 font-black text-3xl drop-shadow-[0_2px_5px_rgba(0,0,0,0.5)] mb-4">{card.topPrize} zł</p>
                  </div>
                  
                  <button 
                    onClick={() => buyCard(card)}
                    disabled={balance < card.price}
                    className={`w-full py-3 rounded-xl font-black text-lg shadow-lg uppercase tracking-wide transition-all ${
                      balance >= card.price 
                        ? 'bg-white text-slate-900 hover:bg-yellow-300' 
                        : 'bg-black/40 text-white/40 cursor-not-allowed'
                    }`}
                  >
                    {balance >= card.price ? 'Kupuję' : 'Brak środków'}
                  </button>
                </div>
                {/* Ozdobny wzór */}
                <div className="absolute inset-0 opacity-10 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] pointer-events-none"></div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* WIDOK ZDRAPYWANIA */
        <div className="w-full max-w-md px-4 mt-8 z-10 flex flex-col items-center animate-fade-in">
          <button onClick={closeCard} className="mb-6 bg-white/20 hover:bg-white/40 border border-white/40 text-white px-6 py-2 rounded-full font-bold uppercase tracking-widest text-xs transition-colors shadow-md">
            ← Wróć do kiosku
          </button>

          {/* FIZYCZNA KARTA */}
          <div className={`bg-gradient-to-br ${activeCard.color} w-[340px] rounded-3xl p-2 shadow-[0_20px_50px_rgba(0,0,0,0.5)] relative overflow-hidden border-2 border-white/10`}>
            <div className="absolute inset-0 opacity-10 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] pointer-events-none"></div>
            
            <div className="bg-black/30 border border-white/20 rounded-2xl p-4 flex flex-col items-center relative z-10">
              
              {/* BRANDING KARTY */}
              <div className="flex justify-between w-full items-start mb-4">
                <div className="bg-white px-3 py-1 rounded-md shadow-inner">
                  <span className="text-black font-black text-lg italic">{activeCard.price} zł</span>
                </div>
                <h2 className="text-white font-black text-xl italic text-right uppercase leading-none drop-shadow-md">
                  {activeCard.name.split(' ').map((w,i)=><div key={i}>{w}</div>)}
                </h2>
              </div>
              
              <div className="w-full bg-black/40 text-white/90 text-[10px] text-center uppercase tracking-widest py-1 mb-4 rounded border border-white/10">
                {activeCard.desc}
              </div>

              {/* OBSZAR ZDRAPKI */}
              <div className="relative rounded-xl overflow-hidden shadow-[0_0_20px_rgba(0,0,0,0.6)] border-4 border-slate-300/30 bg-white">
                <ScratchCard
                  width={300}
                  height={activeCard.type === 'match3' ? 200 : 250}
                  image={activeCard.foil}
                  finishPercent={65}
                  onComplete={handleComplete}
                  brushSize={25}
                >
                  {/* WNĘTRZE POD FOLIĄ */}
                  <div className="w-full h-full p-2 bg-[url('https://www.transparenttextures.com/patterns/cream-paper.png')] flex flex-col justify-center items-center">
                    
                    {activeCard.type === 'match3' && (
                      <div className="grid grid-cols-3 gap-2 w-full h-full">
                        {gameData.fields.map((amount, i) => (
                          <div key={i} className={`flex items-center justify-center font-black text-2xl border-2 border-dashed rounded-lg ${
                            isScratched && gameData.winAmount > 0 && amount === gameData.winAmount 
                              ? 'text-green-600 border-green-500 bg-green-50' 
                              : 'text-slate-800 border-slate-300'
                          }`}>
                            {amount}
                          </div>
                        ))}
                      </div>
                    )}

                    {activeCard.type === 'numbers' && (
                      <div className="w-full h-full flex flex-col gap-2">
                        {/* Wygrywające liczby */}
                        <div className="bg-yellow-100 border-2 border-yellow-400 rounded-lg p-1 flex flex-col items-center">
                          <span className="text-[9px] uppercase font-bold text-yellow-800">Wygrywające liczby</span>
                          <div className="flex gap-4">
                            {gameData.winningNums.map((n, i) => (
                              <span key={i} className="font-black text-xl text-black border border-black rounded-full w-8 h-8 flex items-center justify-center bg-white">{n}</span>
                            ))}
                          </div>
                        </div>
                        {/* Twoje liczby */}
                        <div className="grid grid-cols-3 gap-1 flex-1">
                          {gameData.yourNums.map((item, i) => {
                            const isWinningNumber = gameData.winningNums.includes(item.num);
                            return (
                              <div key={i} className={`flex flex-col items-center justify-center border-2 border-dashed rounded-lg ${
                                isScratched && isWinningNumber
                                  ? 'border-green-500 bg-green-100'
                                  : 'border-slate-300'
                              }`}>
                                <span className="font-black text-lg text-slate-800">{item.num}</span>
                                <span className={`text-[10px] font-bold ${isScratched && isWinningNumber ? 'text-green-600 text-sm' : 'text-slate-500'}`}>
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

              {/* BARCODE NA DOLE DLA REALIZMU */}
              <div className="mt-4 opacity-50 flex flex-col items-center">
                <div className="h-6 w-48 flex gap-[2px]">
                  {[...Array(40)].map((_, i) => (
                    <div key={i} className="bg-white h-full" style={{ width: `${Math.random() * 3 + 1}px` }}></div>
                  ))}
                </div>
                <span className="text-white text-[8px] font-mono mt-1 tracking-widest">LOTTO-2026-{activeCard.id.toUpperCase()}-{Math.floor(Math.random()*9000+1000)}</span>
              </div>

            </div>
          </div>

          {/* KOMUNIKAT PO ZDRAPANIU */}
          {isScratched && (
            <div className="mt-6 w-full animate-fade-in">
              {gameData.winAmount > 0 ? (
                <div className="bg-white border-4 border-green-500 rounded-3xl p-6 text-center shadow-[0_10px_30px_rgba(34,197,94,0.4)]">
                  <h3 className="text-green-600 font-black text-2xl uppercase tracking-widest mb-1">Wygrana!</h3>
                  <p className="text-5xl font-black text-slate-800 mb-4">{gameData.winAmount} zł</p>
                  <p className="text-sm font-bold text-slate-500">Dodano do Twojego portfela.</p>
                </div>
              ) : (
                <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-3xl p-6 text-center shadow-lg">
                  <h3 className="text-white font-bold text-xl mb-2">Brak wygranej 😢</h3>
                  <p className="text-sm text-white/70">Spróbuj szczęścia w kolejnej zdrapce!</p>
                </div>
              )}
            </div>
          )}

          {!isScratched && (
             <div className="mt-6 flex items-center gap-2 text-white/80 animate-pulse">
               <span className="text-2xl">👆</span>
               <span className="font-bold tracking-widest text-sm uppercase">Zdrap sreberko!</span>
             </div>
          )}
        </div>
      )}
    </div>
  );
}