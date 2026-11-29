import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import Confetti from 'react-confetti';
import { useWindowSize } from 'react-use';
import Snowfall from 'react-snowfall';
import Barcode from 'react-barcode';

import { db } from './firebase';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';

// --- NIEZAWODNY KOMPONENT ZDRAPKI (100% KRYJĄCY + PŁYNNE ŚCIERANIE MYSZĄ I DOTYKIEM) ---
function RealScratchCanvas({
  width,
  height,
  foilTheme = 'silver', // 'silver' | 'gold' | 'dark'
  brushSize = 30,
  finishPercent = 50,
  onComplete,
  children,
}) {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const isDownRef = useRef(false);
  const lastPosRef = useRef(null);
  const doneRef = useRef(false);

  const drawFoil = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    canvas.width = width;
    canvas.height = height;

    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;

    let bg = '#9ca3af';
    let stripe = '#cbd5e1';
    let dot = '#64748b';
    let labelColor = '#1e293b';

    if (foilTheme === 'gold') {
      bg = '#eab308';
      stripe = '#fef08a';
      dot = '#ca8a04';
      labelColor = '#451a03';
    } else if (foilTheme === 'dark') {
      bg = '#334155';
      stripe = '#64748b';
      dot = '#0f172a';
      labelColor = '#f8fafc';
    }

    // 100% kryjące tło folii
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // Gęste ukośne pasy folii
    ctx.fillStyle = stripe;
    for (let x = -height; x < width + height; x += 22) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 9, 0);
      ctx.lineTo(x - height + 9, height);
      ctx.lineTo(x - height, height);
      ctx.closePath();
      ctx.fill();
    }

    // Drobna ziarnistość
    ctx.fillStyle = dot;
    for (let y = 6; y < height; y += 14) {
      for (let x = 6; x < width; x += 14) {
        ctx.fillRect(x, y, 2, 2);
      }
    }

    // Wyraźne oznaczenia "ZDRAP TUTAJ"
    ctx.fillStyle = labelColor;
    ctx.font = '900 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let y = 34; y < height; y += 64) {
      for (let x = 75; x < width; x += 155) {
        ctx.fillText('ZDRAP TUTAJ', x, y);
      }
    }

    doneRef.current = false;
    lastPosRef.current = null;
  };

  useEffect(() => {
    drawFoil();
  }, [width, height, foilTheme]);

  const getCoordsFromClient = (clientX, clientY) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * width,
      y: ((clientY - rect.top) / rect.height) * height,
    };
  };

  const checkProgress = () => {
    if (doneRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const data = ctx.getImageData(0, 0, width, height).data;
    let cleared = 0;
    let sampled = 0;
    const step = 8;

    for (let y = 0; y < height; y += step) {
      for (let x = 0; x < width; x += step) {
        const alpha = data[(y * width + x) * 4 + 3];
        sampled++;
        if (alpha < 128) cleared++;
      }
    }

    const pct = sampled > 0 ? (cleared / sampled) * 100 : 0;
    if (pct >= finishPercent) {
      doneRef.current = true;
      ctx.clearRect(0, 0, width, height);
      if (onComplete) onComplete();
    }
  };

  const eraseAt = (clientX, clientY) => {
    if (doneRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const pt = getCoordsFromClient(clientX, clientY);
    if (!pt) return;

    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = brushSize;

    ctx.beginPath();
    if (lastPosRef.current) {
      ctx.moveTo(lastPosRef.current.x, lastPosRef.current.y);
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
    } else {
      ctx.arc(pt.x, pt.y, brushSize * 0.65, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    lastPosRef.current = pt;
    checkProgress();
  };

  useEffect(() => {
    const onWindowMouseMove = (e) => {
      if (!isDownRef.current || doneRef.current) return;
      eraseAt(e.clientX, e.clientY);
    };

    const onWindowMouseUp = () => {
      isDownRef.current = false;
      lastPosRef.current = null;
    };

    const onWindowTouchMove = (e) => {
      if (!isDownRef.current || doneRef.current) return;
      const touch = e.touches[0];
      if (!touch) return;
      e.preventDefault();
      eraseAt(touch.clientX, touch.clientY);
    };

    const onWindowTouchEnd = () => {
      isDownRef.current = false;
      lastPosRef.current = null;
    };

    window.addEventListener('mousemove', onWindowMouseMove);
    window.addEventListener('mouseup', onWindowMouseUp);
    window.addEventListener('touchmove', onWindowTouchMove, { passive: false });
    window.addEventListener('touchend', onWindowTouchEnd);
    window.addEventListener('touchcancel', onWindowTouchEnd);

    return () => {
      window.removeEventListener('mousemove', onWindowMouseMove);
      window.removeEventListener('mouseup', onWindowMouseUp);
      window.removeEventListener('touchmove', onWindowTouchMove);
      window.removeEventListener('touchend', onWindowTouchEnd);
      window.removeEventListener('touchcancel', onWindowTouchEnd);
    };
  }, [width, height, brushSize]);

  const handleMouseDown = (e) => {
    if (e.button !== 0 || doneRef.current) return;
    e.preventDefault();
    isDownRef.current = true;
    lastPosRef.current = null;
    eraseAt(e.clientX, e.clientY);
  };

  const handleTouchStart = (e) => {
    if (doneRef.current) return;
    e.preventDefault();
    const touch = e.touches[0];
    if (!touch) return;
    isDownRef.current = true;
    lastPosRef.current = null;
    eraseAt(touch.clientX, touch.clientY);
  };

  return (
    <div
      ref={containerRef}
      className="relative select-none"
      style={{ width: `${width}px`, height: `${height}px`, touchAction: 'none' }}
    >
      {/* Warstwa wyników pod spodem */}
      <div className="w-full h-full pointer-events-none">{children}</div>

      {/* Warstwa ścieralna na wierzchu */}
      <canvas
        ref={canvasRef}
        onMouseDown={handleMouseDown}
        onTouchStart={handleTouchStart}
        className="absolute top-0 left-0 z-20 cursor-pointer block"
        style={{ width: `${width}px`, height: `${height}px`, touchAction: 'none' }}
      />
    </div>
  );
}

const SCRATCH_CARDS = [
  {
    id: 'c1',
    name: 'ŚWIĄTECZNY GROSZ',
    price: 1,
    topPrize: 50,
    color: 'from-emerald-400 to-emerald-600',
    type: 'match3',
    bgPattern: 'bg-emerald-50',
    titleColor: 'text-white',
    bannerColor: 'bg-emerald-900',
    foilTheme: 'silver',
    desc: 'Znajdź 3 identyczne kwoty pod warstwą ścieralną.',
  },
  {
    id: 'c2',
    name: 'TRZY AKIRY',
    price: 2,
    topPrize: 150,
    color: 'from-orange-400 to-red-500',
    type: 'match3_symbol',
    symbol: '🐕',
    bgPattern: 'bg-orange-50',
    titleColor: 'text-yellow-300',
    bannerColor: 'bg-red-900',
    foilTheme: 'silver',
    desc: 'Zdejmij warstwę, skompletuj 3 Akiry i odbierz nagrodę!',
  },
  {
    id: 'c3',
    name: 'GDZIE JEST VELUŚ?',
    price: 5,
    topPrize: 300,
    color: 'from-slate-200 to-slate-400',
    type: 'find_symbol',
    symbol: '🐺',
    bgPattern: 'bg-white',
    titleColor: 'text-white',
    bannerColor: 'bg-indigo-800',
    foilTheme: 'silver',
    desc: 'Znajdź Husky (Velusia), by wygrać kwotę przypisaną do pola.',
  },
  {
    id: 'c4',
    name: 'WOREK PREZENTÓW',
    price: 10,
    topPrize: 1000,
    color: 'from-red-500 to-red-700',
    type: 'match3',
    bgPattern: 'bg-red-50',
    titleColor: 'text-yellow-400',
    bannerColor: 'bg-black',
    foilTheme: 'silver',
    desc: 'Znajdź 3 identyczne kwoty.',
  },
  {
    id: 'c5',
    name: 'ZŁOTA CHOJNA',
    price: 20,
    topPrize: 5000,
    color: 'from-green-500 to-green-700',
    type: 'numbers',
    bgPattern: 'bg-[#eef5cd]',
    titleColor: 'text-yellow-300',
    bannerColor: 'bg-emerald-900',
    foilTheme: 'gold',
    desc: 'Jeżeli "TWOJE LICZBY" są takie same jak "LICZBY MIKOŁAJA" wygrywasz!',
  },
  {
    id: 'c6',
    name: 'WIELKA BOMBKA',
    price: 50,
    topPrize: 20000,
    color: 'from-fuchsia-500 to-purple-700',
    type: 'match3',
    bgPattern: 'bg-pink-50',
    titleColor: 'text-white',
    bannerColor: 'bg-fuchsia-950',
    foilTheme: 'gold',
    desc: 'Znajdź 3 identyczne wysokie kwoty.',
  },
  {
    id: 'c7',
    name: 'DIAMENTOWY MIKOŁAJ',
    price: 100,
    topPrize: 100000,
    color: 'from-slate-700 to-slate-900',
    type: 'numbers',
    bgPattern: 'bg-slate-100',
    titleColor: 'text-cyan-300',
    bannerColor: 'bg-slate-800',
    foilTheme: 'dark',
    desc: 'Zagraj o wszystko. Traf wygrywające liczby.',
  },
];

const numberToWord = (num) => {
  const words = {
    1: 'JEDEN',
    2: 'DWA',
    5: 'PIĘĆ',
    10: 'DZIESIĘĆ',
    20: 'DWADZIEŚCIA',
    50: 'PIĘĆDZIES.',
    100: 'STO',
    150: 'STO PIĘĆDZIES.',
    300: 'TRZYSTA',
    500: 'PIĘĆSET',
    1000: 'JEDEN TYS.',
    5000: 'PIĘĆ TYS.',
    20000: 'DWADZ. TYS.',
    100000: 'STO TYS.',
  };
  return words[num] || num.toString();
};

const generateGameData = (card) => {
  const isWin = Math.random() < 0.35;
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
        if (amounts.filter((a) => a === dummy).length < 2) amounts.push(dummy);
      }
    }
    result.fields = amounts.sort(() => Math.random() - 0.5);
  } else if (card.type === 'match3_symbol') {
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
  } else if (card.type === 'find_symbol') {
    const xmasDummies = ['⛄', '🦌', '🐧', '🛷', '❄️', '🎄'];
    let fields = [];
    if (winAmount > 0) {
      fields.push({ symbol: card.symbol, prize: winAmount });
      while (fields.length < 6) {
        fields.push({
          symbol: xmasDummies[Math.floor(Math.random() * xmasDummies.length)],
          prize: dummiesPrize[Math.floor(Math.random() * dummiesPrize.length)],
        });
      }
    } else {
      while (fields.length < 6) {
        fields.push({
          symbol: xmasDummies[Math.floor(Math.random() * xmasDummies.length)],
          prize: dummiesPrize[Math.floor(Math.random() * dummiesPrize.length)],
        });
      }
    }
    result.fields = fields.sort(() => Math.random() - 0.5);
  } else if (card.type === 'numbers') {
    const winningNums = [Math.floor(Math.random() * 40) + 1, Math.floor(Math.random() * 40) + 1];
    let yourNums = [];
    if (winAmount > 0) {
      yourNums.push({ num: winningNums[0], prize: winAmount });
      while (yourNums.length < 9) {
        const rNum = Math.floor(Math.random() * 40) + 1;
        if (!winningNums.includes(rNum)) {
          yourNums.push({
            num: rNum,
            prize: dummiesPrize[Math.floor(Math.random() * dummiesPrize.length)],
          });
        }
      }
    } else {
      while (yourNums.length < 9) {
        const rNum = Math.floor(Math.random() * 40) + 1;
        if (!winningNums.includes(rNum)) {
          yourNums.push({
            num: rNum,
            prize: dummiesPrize[Math.floor(Math.random() * dummiesPrize.length)],
          });
        }
      }
    }
    result.winningNums = winningNums;
    result.yourNums = yourNums.sort(() => Math.random() - 0.5);
  }

  return result;
};

export default function LottoScratch() {
  const { width, height } = useWindowSize();

  const [authMode, setAuthMode] = useState('select_profile');
  const [currentUser, setCurrentUser] = useState(null);
  const [displayName, setDisplayName] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [loginError, setLoginError] = useState('');

  const [balance, setBalance] = useState(0);
  const [view, setView] = useState('store');
  const [activeCard, setActiveCard] = useState(null);
  const [gameData, setGameData] = useState(null);
  const [isScratched, setIsScratched] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const [serialNumber, setSerialNumber] = useState('');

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
      setLoginError('Błąd bazy danych.');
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
      await setDoc(doc(db, 'casino_users', currentUser), { password: passwordInput, balance: 100 });
      setBalance(100);
      setLoginError('');
      setAuthMode('app');
    } catch (e) {
      setLoginError('Błąd zapisu.');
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
      setLoginError('Błąd logowania.');
      setAuthMode('login');
    }
  };

  const updateBalance = async (amount) => {
    const newBal = balance + amount;
    setBalance(newBal);
    try {
      await updateDoc(doc(db, 'casino_users', currentUser), { balance: newBal });
    } catch (e) {}
  };

  const buyCard = (card) => {
    if (balance < card.price) return;
    updateBalance(-card.price);

    const randomSerial = Math.floor(10000000000 + Math.random() * 90000000000).toString();
    setSerialNumber(randomSerial);

    setGameData(generateGameData(card));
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
        audio.play().catch(() => {});
        setShowConfetti(true);
        updateBalance(gameData.winAmount);
      }, 300);
    } else {
      setTimeout(() => {
        const audio = new Audio('https://cdn.pixabay.com/audio/2021/08/04/audio_c6ccf3232f.mp3');
        audio.volume = 0.5;
        audio.play().catch(() => {});
      }, 300);
    }
  };

  const closeCard = () => {
    setView('store');
    setActiveCard(null);
    setGameData(null);
    setShowConfetti(false);
  };

  if (authMode === 'loading') {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center p-4">
        <div className="text-amber-400 font-bold animate-pulse">Łączenie z bazą Mikołaja...</div>
      </div>
    );
  }

  if (authMode === 'select_profile') {
    return (
      <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-red-900 via-red-950 to-black flex flex-col items-center justify-center p-4 relative">
        <Link to="/" className="absolute top-6 left-6 text-2xl text-amber-500 hover:scale-110 transition-transform">
          ← Wróć
        </Link>
        <Snowfall color="#fde047" snowflakeCount={40} style={{ opacity: 0.3 }} />
        <div className="bg-black/60 backdrop-blur-md p-8 rounded-3xl w-full max-w-sm border border-amber-500/30 text-center shadow-2xl">
          <h2 className="text-3xl font-black text-amber-400 mb-6 font-serif italic">Kto gra?</h2>
          <div className="flex gap-4">
            <button
              onClick={() => checkProfile('Stary', 'Młody mężczyzna')}
              className="flex-1 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white p-4 rounded-2xl flex flex-col items-center gap-2 transition-all"
            >
              <span className="text-4xl">🧔‍♂️</span>
              <span className="font-bold tracking-widest uppercase text-[10px] text-amber-200">Młody mężczyzna</span>
            </button>
            <button
              onClick={() => checkProfile('Stara', 'Staruszka')}
              className="flex-1 bg-red-900/50 hover:bg-red-800/50 border border-red-700/50 text-white p-4 rounded-2xl flex flex-col items-center gap-2 transition-all"
            >
              <span className="text-4xl">👩</span>
              <span className="font-bold tracking-widest uppercase text-[10px] text-amber-200">Staruszka</span>
            </button>
          </div>
          {loginError && <p className="text-red-400 text-sm mt-4 font-bold">{loginError}</p>}
        </div>
      </div>
    );
  }

  if (authMode === 'setup_password' || authMode === 'login') {
    return (
      <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-red-900 via-red-950 to-black flex flex-col items-center justify-center p-4">
        <Snowfall color="#fde047" snowflakeCount={40} style={{ opacity: 0.3 }} />
        <div className="bg-black/60 backdrop-blur-md p-8 rounded-3xl w-full max-w-sm border border-amber-500/30 text-center shadow-2xl">
          <button
            onClick={() => {
              setAuthMode('select_profile');
              setLoginError('');
              setPasswordInput('');
            }}
            className="text-amber-400/50 text-xs uppercase font-bold tracking-widest mb-4 hover:text-amber-300"
          >
            ← Zmień osobę
          </button>
          <h2 className="text-2xl font-black text-amber-400 mb-2 font-serif italic">Witaj, {displayName}!</h2>
          <p className="text-amber-100/70 text-sm mb-6">
            {authMode === 'setup_password' ? 'Utwórz tajne hasło dostępu.' : 'Podaj hasło do portfela.'}
          </p>
          <input
            type="password"
            value={passwordInput}
            onChange={(e) => setPasswordInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && (authMode === 'setup_password' ? handleSetupPassword() : handleLogin())}
            className="w-full bg-black/50 border border-white/20 text-white rounded-xl p-3 mb-6 text-center focus:border-amber-400 text-xl tracking-widest"
            placeholder="••••••••"
          />
          {loginError && <p className="text-red-400 text-sm mb-4 font-bold">{loginError}</p>}
          <button
            onClick={authMode === 'setup_password' ? handleSetupPassword : handleLogin}
            className="w-full bg-amber-600 hover:bg-amber-500 text-white font-bold py-3 rounded-xl uppercase tracking-widest transition-colors shadow-lg"
          >
            {authMode === 'setup_password' ? 'Zapisz i Graj' : 'Wejdź do gry'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#001738] flex flex-col items-center relative overflow-x-hidden font-sans pb-12">
      <Snowfall color="#ffffff" snowflakeCount={30} style={{ opacity: 0.2, zIndex: 0 }} />
      {showConfetti && (
        <Confetti
          width={width}
          height={height}
          recycle={false}
          numberOfPieces={800}
          gravity={0.2}
          colors={['#fde047', '#10b981', '#ef4444', '#ffffff']}
        />
      )}

      <style>{`
        .bg-stars {
          background-image: radial-gradient(white, rgba(255,255,255,.2) 2px, transparent 4px), radial-gradient(white, rgba(255,255,255,.15) 1px, transparent 3px), radial-gradient(white, rgba(255,255,255,.1) 2px, transparent 4px);
          background-size: 550px 550px, 350px 350px, 250px 250px; 
          background-position: 0 0, 40px 60px, 130px 270px;
        }
      `}</style>

      {/* TOP BAR */}
      <div className="w-full bg-blue-950/90 backdrop-blur-md pt-8 pb-4 px-6 rounded-b-[30px] shadow-[0_5px_30px_rgba(0,0,0,0.8)] z-10 sticky top-0 flex justify-between items-center border-b-[3px] border-yellow-500/70">
        <Link to="/" className="text-3xl drop-shadow-[0_0_10px_rgba(234,179,8,0.5)]">
          🏠
        </Link>
        <div className="flex flex-col items-end">
          <span className="text-[9px] uppercase tracking-widest text-blue-200/70 font-bold mb-1">{displayName}</span>
          <div className="bg-gradient-to-r from-yellow-400 to-yellow-600 px-4 py-1 rounded-full flex items-center gap-2 shadow-[inset_0_0_10px_rgba(0,0,0,0.5)] border border-yellow-300">
            <span className="text-xl">💸</span>
            <span className="text-xl font-black text-blue-950">{balance} zł</span>
          </div>
        </div>
      </div>

      {view === 'store' ? (
        <div className="w-full max-w-2xl px-4 mt-6 z-10 flex flex-col items-center">
          <div className="relative mb-6 text-center">
            <div className="absolute inset-0 bg-yellow-400 blur-[40px] opacity-20 rounded-full"></div>
            <h1
              className="text-[2.8rem] font-lotto-title text-transparent bg-clip-text bg-gradient-to-b from-white to-yellow-400 drop-shadow-xl italic tracking-tight leading-none text-stroke-3d"
            >
              ŚWIĄTECZNE <br />
              <span className="text-[3.8rem] bg-gradient-to-b from-yellow-300 to-orange-500 bg-clip-text text-transparent">
                LOTTO
              </span>
            </h1>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 w-full">
            {SCRATCH_CARDS.map((card) => (
              <div
                key={card.id}
                className="bg-white p-1 rounded-2xl shadow-[0_10px_20px_rgba(0,0,0,0.5)] transform transition-transform hover:scale-[1.02]"
              >
                <div
                  className={`bg-gradient-to-b ${card.color} h-full rounded-xl border-2 border-white/20 relative overflow-hidden group`}
                >
                  <div className="absolute top-2 left-2 bg-yellow-400 text-black font-black px-2 py-1 rounded-full text-sm z-20 shadow-md border-2 border-black">
                    {card.price} zł
                  </div>

                  <div className="p-4 pt-10 text-center relative z-10">
                    <h3 className={`font-lotto-title text-[1.7rem] uppercase italic leading-none mb-3 text-stroke-3d ${card.titleColor}`}>
                      {card.name}
                    </h3>
                    <div
                      className={`w-full ${card.bannerColor} text-yellow-300 text-xs font-black uppercase tracking-widest py-1.5 border-y-2 border-yellow-500 mb-4 shadow-lg`}
                    >
                      WYGRAJ {card.topPrize} ZŁ
                    </div>

                    <button
                      onClick={() => buyCard(card)}
                      disabled={balance < card.price}
                      className={`w-[80%] mx-auto py-3 rounded-full font-black text-sm uppercase tracking-widest transition-all border-2 ${
                        balance >= card.price
                          ? 'bg-yellow-400 text-black border-yellow-300 hover:bg-yellow-300 shadow-[0_0_15px_rgba(250,204,21,0.4)]'
                          : 'bg-black/50 text-white/30 border-white/10 cursor-not-allowed'
                      }`}
                    >
                      Kup Los
                    </button>
                  </div>
                  <div className="absolute inset-0 bg-stars opacity-40 pointer-events-none mix-blend-screen"></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* --- EKRAN ZDRAPYWANIA --- */
        <div className="w-full px-2 mt-4 z-10 flex flex-col items-center animate-fade-in">
          <button
            onClick={closeCard}
            className="mb-3 bg-white/10 hover:bg-white/20 text-white/80 px-6 py-2 rounded-full font-bold uppercase tracking-widest text-[10px] transition-colors border border-white/20"
          >
            Wyrzuć zdrapkę
          </button>

          <div className="bg-white p-1 rounded-sm w-full max-w-[340px] shadow-[0_20px_50px_rgba(0,0,0,0.8)] relative">
            <div className="absolute -right-3 top-1/2 -translate-y-1/2 origin-right -rotate-90 text-[7px] font-black uppercase tracking-widest text-slate-800 z-30">
              <span className="text-yellow-500 mr-1">▲</span> ZDRAP TYLKO DO WYPŁATY
            </div>

            <div className={`w-full bg-gradient-to-b ${activeCard.color} relative overflow-hidden border border-slate-300 rounded-sm`}>
              <div className="absolute inset-0 bg-stars opacity-50 mix-blend-screen pointer-events-none"></div>

              <div className="relative z-10 flex flex-col pt-4">
                <div className="flex flex-col items-center text-center px-4 mb-2">
                  <div className="absolute top-2 left-2 bg-yellow-400 text-black font-black w-8 h-8 rounded-full flex items-center justify-center text-sm shadow-md border-2 border-black z-20">
                    {activeCard.price}zł
                  </div>
                  <div className="absolute top-2 right-2 bg-white rounded-full p-1 border-2 border-blue-600 z-20">
                    <div className="text-[7px] font-black text-blue-700 italic leading-none">LOTTO</div>
                  </div>

                  <h2
                    className={`font-lotto-title text-4xl italic uppercase leading-[0.9] mt-2 mb-2 text-stroke-3d ${activeCard.titleColor}`}
                  >
                    {activeCard.name.split(' ').map((w, i) => (
                      <span key={i} className="block">
                        {w}
                      </span>
                    ))}
                  </h2>
                </div>

                <div className="px-4 mb-3">
                  <div
                    className={`w-full ${activeCard.bannerColor} border-[3px] border-yellow-500 rounded-[50%] py-1.5 flex justify-center items-center shadow-lg transform -skew-x-6`}
                  >
                    <span className="text-yellow-300 font-black text-xl uppercase italic drop-shadow-md">
                      WYGRAJ <span className="text-3xl text-white mx-1">{activeCard.topPrize}</span> ZŁ
                    </span>
                  </div>
                </div>

                <div className="px-5 mb-2">
                  <p
                    className="text-white text-[9px] text-center font-bold tracking-wide uppercase leading-tight drop-shadow-md"
                    style={{ textShadow: '1px 1px 2px black' }}
                  >
                    {activeCard.desc} Wygrane sumują się.
                  </p>
                </div>

                {/* POLE DO ZDRAPYWANIA */}
                <div className="px-2 pb-3 w-full flex justify-center">
                  <div
                    className={`relative rounded-sm overflow-hidden border-2 border-slate-700 shadow-inner ${activeCard.bgPattern}`}
                    style={{ touchAction: 'none', width: '320px' }}
                  >
                    <RealScratchCanvas
                      width={320}
                      height={activeCard.type === 'numbers' ? 260 : 180}
                      foilTheme={activeCard.foilTheme}
                      finishPercent={50}
                      brushSize={30}
                      onComplete={handleComplete}
                    >
                      <div className="w-full h-full p-1 flex flex-col justify-center items-center font-sans relative">
                        <div className="absolute inset-0 opacity-10 flex flex-wrap justify-center items-center gap-4 text-4xl pointer-events-none">
                          XMAS XMAS XMAS XMAS
                        </div>

                        {activeCard.type === 'match3' && (
                          <div className="grid grid-cols-3 gap-[2px] w-full h-full">
                            {gameData.fields.map((amount, i) => (
                              <div
                                key={i}
                                className="flex flex-col items-center justify-center border-b border-r border-slate-300/60 last:border-0 p-1 relative z-10"
                              >
                                <span
                                  className={`font-black text-2xl ${
                                    isScratched && gameData.winAmount > 0 && amount === gameData.winAmount
                                      ? 'text-red-600 drop-shadow-sm'
                                      : 'text-slate-800'
                                  }`}
                                >
                                  {amount} <span className="text-sm">zł</span>
                                </span>
                                <span className="text-[7px] text-slate-500 font-bold uppercase tracking-widest -mt-1">
                                  {numberToWord(amount)}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}

                        {activeCard.type === 'match3_symbol' && (
                          <div className="flex flex-col w-full h-full relative z-10">
                            <div className="text-center text-[10px] uppercase font-bold text-slate-600 mb-1 border-b-2 border-slate-300 border-dashed pb-1">
                              Wygrana:{' '}
                              <span className="text-red-700 font-black">
                                {gameData.winAmount > 0 ? gameData.winAmount : activeCard.id === 'c2' ? '150' : '50'} zł
                              </span>
                            </div>
                            <div className="grid grid-cols-3 gap-1 flex-1">
                              {gameData.fields.map((sym, i) => (
                                <div key={i} className="flex items-center justify-center text-4xl border-b border-r border-slate-300/60 p-2">
                                  <span
                                    className={
                                      isScratched && gameData.winAmount > 0 && sym === activeCard.symbol
                                        ? 'drop-shadow-[0_0_10px_rgba(220,38,38,0.5)] scale-110'
                                        : ''
                                    }
                                  >
                                    {sym}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {activeCard.type === 'find_symbol' && (
                          <div className="grid grid-cols-3 gap-1 w-full h-full relative z-10">
                            {gameData.fields.map((item, i) => {
                              const isWinCell = item.symbol === activeCard.symbol;
                              return (
                                <div key={i} className="flex flex-col items-center justify-center border-b border-r border-slate-300/60 p-1">
                                  <span className={`text-4xl mb-1 ${isScratched && isWinCell ? 'drop-shadow-[0_0_10px_rgba(37,99,235,0.5)] scale-110' : ''}`}>
                                    {item.symbol}
                                  </span>
                                  <span className={`text-[12px] font-black ${isScratched && isWinCell ? 'text-red-600' : 'text-slate-800'}`}>
                                    {item.prize} zł
                                  </span>
                                  <span className="text-[6px] text-slate-500 font-bold uppercase">{numberToWord(item.prize)}</span>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {activeCard.type === 'numbers' && (
                          <div className="w-full h-full flex flex-col relative z-10">
                            <div className="flex flex-col items-center border-b-2 border-slate-400 border-dashed pb-2 mb-2 pt-1">
                              <span className="text-[7px] uppercase font-black tracking-widest text-slate-500 mb-1">LICZBY MIKOŁAJA</span>
                              <div className="flex gap-6">
                                {gameData.winningNums.map((n, i) => (
                                  <span key={i} className="font-black text-2xl text-slate-800">
                                    {n}
                                  </span>
                                ))}
                              </div>
                            </div>

                            <div className="grid grid-cols-3 grid-rows-3 flex-1">
                              {gameData.yourNums.map((item, i) => {
                                const isWinningNumber = gameData.winningNums.includes(item.num);
                                return (
                                  <div key={i} className="flex flex-col items-center justify-center border-b border-r border-slate-300/50 p-1">
                                    <span className={`font-black text-[1.4rem] leading-none ${isScratched && isWinningNumber ? 'text-red-600' : 'text-slate-700'}`}>
                                      {item.num}
                                    </span>
                                    <span className={`text-[10px] font-black mt-1 leading-none ${isScratched && isWinningNumber ? 'text-red-600' : 'text-slate-800'}`}>
                                      {item.prize} zł
                                    </span>
                                    <span className="text-[5px] uppercase font-bold text-slate-500">{numberToWord(item.prize)}</span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    </RealScratchCanvas>
                  </div>
                </div>

                <div className="px-3 pb-2 opacity-90 flex flex-col w-full bg-white/90 pt-1">
                  <div className="flex justify-between items-center px-1">
                    <span className="text-black font-lotto-serial text-[9px] font-bold">
                      0627-{activeCard.price.toString().padStart(5, '0')}-038
                    </span>
                    <div className="flex flex-col items-center flex-1 mx-2">
                      <Barcode value={serialNumber} width={1} height={20} displayValue={false} background="transparent" />
                      <span className="text-black text-[10px] font-lotto-serial font-bold mt-0.5">{serialNumber}</span>
                    </div>
                    <div className="bg-blue-600 px-1 py-0.5 rounded text-white text-[7px] font-black uppercase">Zdrapki</div>
                  </div>
                  <p className="text-[6px] text-slate-500 font-bold leading-tight mt-1 text-center">
                    Zdrap całe pole gry. Wygrana wypłacana natychmiastowo na wirtualne saldo gracza. Prawdopodobieństwo wygranej to wyłącznie kwestia szczęścia.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {!isScratched && (
            <div className="mt-4 flex items-center justify-center gap-2 text-white animate-pulse bg-blue-900/50 px-4 py-2 rounded-full border border-blue-400/50 backdrop-blur-sm shadow-lg">
              <span className="text-xl">🪙</span>
              <span className="font-bold tracking-widest text-xs uppercase">Zdrap pole gry!</span>
            </div>
          )}

          {isScratched && (
            <div className="mt-4 w-full max-w-[340px] animate-fade-in pb-12">
              {gameData.winAmount > 0 ? (
                <div className="bg-yellow-400 rounded-2xl p-4 text-center shadow-[0_0_30px_rgba(250,204,21,0.4)] border-2 border-yellow-200">
                  <h3 className="text-black font-black text-xl uppercase tracking-widest mb-1">WYGRYWASZ</h3>
                  <p className="text-4xl font-black text-black drop-shadow-sm">{gameData.winAmount} zł</p>
                </div>
              ) : (
                <div className="bg-black/30 backdrop-blur-md border border-white/20 rounded-2xl p-4 text-center">
                  <h3 className="text-white/90 font-black text-lg mb-1 uppercase tracking-widest">Brak wygranej</h3>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
}