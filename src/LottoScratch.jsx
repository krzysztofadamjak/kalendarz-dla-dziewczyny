import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import Confetti from 'react-confetti';
import { useWindowSize } from 'react-use';
import Snowfall from 'react-snowfall';
import Barcode from 'react-barcode';

import { db } from './firebase';
import { 
  doc, getDoc, setDoc, updateDoc, collection, onSnapshot, 
  query, addDoc, getDocs, deleteDoc, where 
} from 'firebase/firestore';

// --- KONFIGURACJA KENO (LOSOWANIA CO 1:30 MIN, STAWKI 2 ZŁ - 1000 ZŁ) ---
const KENO_DRAW_INTERVAL_MS = 90 * 1000; // 1:30 min = 90 000 ms
const KENO_POOL_SIZE = 70; // Liczby 1..70
const KENO_DRAW_COUNT = 20; // Losowane 20 liczb w każdej rundzie
const KENO_MAX_PICKS = 10; // Maksymalnie 10 typowanych liczb na kuponie
const KENO_MIN_STAKE = 2;
const KENO_MAX_STAKE = 1000;
const KENO_STAKES = [2, 5, 10, 20, 50, 100, 250, 500, 1000];

// --- KONFIGURACJA RULETKI (STAWKI 2 ZŁ - 1000 ZŁ) ---
const ROULETTE_MIN_STAKE = 2;
const ROULETTE_MAX_STAKE = 1000;
const ROULETTE_STAKES = [2, 5, 10, 20, 50, 100, 250, 500, 1000];
const ROULETTE_RED_NUMBERS = new Set([
  1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36,
]);

// --- KONFIGURACJA JEDNORĘKIEGO BANDYTY (STAWKI 2 ZŁ - 1000 ZŁ) ---
const SLOTS_MIN_STAKE = 2;
const SLOTS_MAX_STAKE = 1000;
const SLOTS_STAKES = [2, 5, 10, 20, 50, 100, 250, 500, 1000];
const SLOT_SYMBOLS = [
  { id: 'seven', icon: '7️⃣', label: 'Potrójne 7', mult3: 50, accent: 'from-red-500/30 to-amber-500/30 border-amber-400/60' },
  { id: 'diamond', icon: '💎', label: 'Diamenty', mult3: 25, accent: 'from-cyan-500/25 to-blue-600/25 border-cyan-300/50' },
  { id: 'bell', icon: '🔔', label: 'Dzwonki', mult3: 12, accent: 'from-yellow-500/25 to-amber-600/25 border-yellow-300/50' },
  { id: 'gift', icon: '🎁', label: 'Prezenty', mult3: 8, accent: 'from-rose-500/25 to-red-700/25 border-rose-300/50' },
  { id: 'tree', icon: '🎄', label: 'Choinki', mult3: 5, accent: 'from-emerald-500/25 to-green-700/25 border-emerald-300/50' },
  { id: 'santa', icon: '🎅', label: 'Mikołaje', mult3: 3, accent: 'from-red-600/25 to-slate-800/40 border-red-400/50' },
  { id: 'star', icon: '⭐', label: 'Gwiazdki', mult3: 15, starSingleMult: 0.5, starDoubleMult: 2, accent: 'from-amber-400/30 to-yellow-600/30 border-yellow-200/70' },
];

// --- KONFIGURACJA SEJFU / ZŁAMANIA SZYFRU (STAWKI 2 ZŁ - 1000 ZŁ) ---
const SAFE_MIN_STAKE = 2;
const SAFE_MAX_STAKE = 1000;
const SAFE_STAKES = [2, 5, 10, 20, 50, 100, 250, 500, 1000];
const SAFE_CODE_LENGTH = 4;
const SAFE_MAX_ATTEMPTS = 6;
const SAFE_DIGITS = [1, 2, 3, 4, 5, 6];
const SAFE_MULTIPLIERS_BY_ATTEMPT = {
  1: 10,
  2: 6,
  3: 4,
  4: 3,
  5: 2.2,
  6: 1.5,
};

// --- KONFIGURACJA GRY LITERALNIE (STAWKI 2 ZŁ - 1000 ZŁ) ---
const LITERALNIE_MIN_STAKE = 2;
const LITERALNIE_MAX_STAKE = 1000;
const LITERALNIE_STAKES = [2, 5, 10, 20, 50, 100, 250, 500, 1000];
const LITERALNIE_WORD_LENGTH = 5;
const LITERALNIE_MAX_ATTEMPTS = 6;
const LITERALNIE_MULTIPLIERS = {
  1: 12,
  2: 7,
  3: 4.5,
  4: 3,
  5: 2,
  6: 1.5,
};
const LITERALNIE_WORDS = [
  'KWIAT', 'SKARB', 'ZIMOW', 'PERŁA', 'LASER', 'KRAINA', 'DROGA', 'NOCNY',
  'ŚWIAT', 'SŁOWO', 'ZAMEK', 'MOSTY', 'WODA', 'OGIEŃ', 'GWIAZ', 'CHMURA',
  'BURZA', 'ISKIER', 'WIATR', 'MROZY', 'SZRON', 'KUBEK', 'KLUCZ', 'SERCE',
  'PIÓRO', 'KARTY', 'ŻETON', 'FORTU', 'SZANSA', 'AKCJA', 'TAJNE', 'ŚLEDZ',
].filter((w) => w.length === LITERALNIE_WORD_LENGTH);

const LITERALNIE_KEY_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'Ł'],
  ['Z', 'X', 'C', 'V', 'B', 'N', 'M', 'Ą', 'Ę', 'Ś'],
  ['Ć', 'Ń', 'Ó', 'Ź', 'Ż'],
];

const pickSecretLiteralnieWord = () => {
  const pool = LITERALNIE_WORDS.length > 0 ? LITERALNIE_WORDS : ['SKARB', 'ZAMEK', 'KLUCZ', 'SERCE', 'WIATR'];
  return pool[Math.floor(Math.random() * pool.length)];
};

// Zwraca tablicę statusów ['correct' | 'present' | 'absent'] z poprawnym obsługiwaniem powtórzeń liter
const evaluateLiteralnieGuess = (secret, guess) => {
  const res = Array(LITERALNIE_WORD_LENGTH).fill('absent');
  const remainingCounts = {};

  for (let i = 0; i < LITERALNIE_WORD_LENGTH; i++) {
    if (guess[i] === secret[i]) {
      res[i] = 'correct';
    } else {
      const ch = secret[i];
      remainingCounts[ch] = (remainingCounts[ch] || 0) + 1;
    }
  }

  for (let i = 0; i < LITERALNIE_WORD_LENGTH; i++) {
    if (res[i] !== 'correct') {
      const ch = guess[i];
      if (remainingCounts[ch] > 0) {
        res[i] = 'present';
        remainingCounts[ch] -= 1;
      }
    }
  }

  return res;
};

const generateSecretSafeCode = () => {
  const pool = [...SAFE_DIGITS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, SAFE_CODE_LENGTH);
};

const evaluateSafeGuess = (secret, guess) => {
  let exact = 0;
  let misplaced = 0;

  for (let i = 0; i < SAFE_CODE_LENGTH; i++) {
    if (guess[i] === secret[i]) {
      exact += 1;
    } else if (secret.includes(guess[i])) {
      misplaced += 1;
    }
  }

  return { exact, misplaced };
};

const pickRandomSlotSymbol = () => {
  const weights = [
    { sym: SLOT_SYMBOLS[0], w: 4 },
    { sym: SLOT_SYMBOLS[1], w: 8 },
    { sym: SLOT_SYMBOLS[2], w: 14 },
    { sym: SLOT_SYMBOLS[3], w: 18 },
    { sym: SLOT_SYMBOLS[4], w: 22 },
    { sym: SLOT_SYMBOLS[5], w: 22 },
    { sym: SLOT_SYMBOLS[6], w: 12 },
  ];
  const total = weights.reduce((acc, item) => acc + item.w, 0);
  let r = Math.random() * total;
  for (const item of weights) {
    r -= item.w;
    if (r <= 0) return item.sym;
  }
  return SLOT_SYMBOLS[5];
};

const generateSlotGrid = () => [
  [pickRandomSlotSymbol(), pickRandomSlotSymbol(), pickRandomSlotSymbol()],
  [pickRandomSlotSymbol(), pickRandomSlotSymbol(), pickRandomSlotSymbol()],
  [pickRandomSlotSymbol(), pickRandomSlotSymbol(), pickRandomSlotSymbol()],
];

const evaluateSlotPayline = (middleRow, stake) => {
  const [c0, c1, c2] = middleRow;

  if (c0.id === c1.id && c1.id === c2.id) {
    return {
      won: true,
      payout: Math.round(stake * c0.mult3),
      reason: `3x ${c0.icon} na linii wypłat (${c0.mult3}x)`,
    };
  }

  const starsCount = middleRow.filter((s) => s.id === 'star').length;
  const starSym = SLOT_SYMBOLS.find((s) => s.id === 'star');
  if (starsCount === 2 && starSym?.starDoubleMult) {
    return {
      won: true,
      payout: Math.round(stake * starSym.starDoubleMult),
      reason: `2x ⭐ na linii wypłat (${starSym.starDoubleMult}x)`,
    };
  }
  if (starsCount === 1 && starSym?.starSingleMult) {
    const payout = Math.max(1, Math.round(stake * starSym.starSingleMult));
    return {
      won: true,
      payout,
      reason: `1x ⭐ na linii wypłat (${starSym.starSingleMult}x)`,
    };
  }

  return {
    won: false,
    payout: 0,
    reason: 'Brak zwycięskiej kombinacji na środkowej linii',
  };
};

const getRouletteColor = (num) => {
  if (num === 0) return 'green';
  return ROULETTE_RED_NUMBERS.has(num) ? 'red' : 'black';
};

const getRouletteColorLabel = (num) => {
  const c = getRouletteColor(num);
  if (c === 'green') return 'Zielone (0)';
  if (c === 'red') return 'Czerwone';
  return 'Czarne';
};

const evaluateRouletteBet = (betType, betNumber, drawnNum, stake) => {
  const color = getRouletteColor(drawnNum);
  if (betType === 'red') {
    return color === 'red' ? { won: true, payout: stake * 2, label: 'Czerwone (2x)' } : { won: false, payout: 0, label: 'Czerwone (2x)' };
  }
  if (betType === 'black') {
    return color === 'black' ? { won: true, payout: stake * 2, label: 'Czarne (2x)' } : { won: false, payout: 0, label: 'Czarne (2x)' };
  }
  if (betType === 'even') {
    return drawnNum !== 0 && drawnNum % 2 === 0 ? { won: true, payout: stake * 2, label: 'Parzyste (2x)' } : { won: false, payout: 0, label: 'Parzyste (2x)' };
  }
  if (betType === 'odd') {
    return drawnNum !== 0 && drawnNum % 2 === 1 ? { won: true, payout: stake * 2, label: 'Nieparzyste (2x)' } : { won: false, payout: 0, label: 'Nieparzyste (2x)' };
  }
  if (betType === 'low') {
    return drawnNum >= 1 && drawnNum <= 18 ? { won: true, payout: stake * 2, label: '1–18 (2x)' } : { won: false, payout: 0, label: '1–18 (2x)' };
  }
  if (betType === 'high') {
    return drawnNum >= 19 && drawnNum <= 36 ? { won: true, payout: stake * 2, label: '19–36 (2x)' } : { won: false, payout: 0, label: '19–36 (2x)' };
  }
  if (betType === 'number' && typeof betNumber === 'number') {
    return drawnNum === betNumber
      ? { won: true, payout: stake * 36, label: `Numer ${betNumber} (36x)` }
      : { won: false, payout: 0, label: `Numer ${betNumber} (36x)` };
  }
  return { won: false, payout: 0, label: 'Nieznany zakład' };
};

// Mnożniki wygranej: [liczba_typowanych][liczba_trafień]
const KENO_PAYOUT_TABLE = {
  1: { 0: 0, 1: 2.5 },
  2: { 0: 0, 1: 1, 2: 6 },
  3: { 0: 0, 1: 0, 2: 2.5, 3: 18 },
  4: { 0: 0, 1: 0, 2: 1.5, 3: 6, 4: 45 },
  5: { 0: 0, 1: 0, 2: 1, 3: 3, 4: 15, 5: 120 },
  6: { 0: 0, 1: 0, 2: 0.5, 3: 2, 4: 7, 5: 35, 6: 300 },
  7: { 0: 0, 1: 0, 2: 0.5, 3: 1.5, 4: 4, 5: 16, 6: 80, 7: 700 },
  8: { 0: 0, 1: 0, 2: 0, 3: 1, 4: 3, 5: 10, 6: 40, 7: 180, 8: 1500 },
  9: { 0: 0, 1: 0, 2: 0, 3: 1, 4: 2, 5: 6, 6: 20, 7: 75, 8: 400, 9: 3000 },
  10: { 0: 0, 1: 0, 2: 0, 3: 0.5, 4: 1.5, 5: 4, 6: 12, 7: 40, 8: 150, 9: 800, 10: 10000 },
};

const getKenoRoundInfo = (nowMs = Date.now()) => {
  const roundId = Math.floor(nowMs / KENO_DRAW_INTERVAL_MS);
  const nextDrawAt = (roundId + 1) * KENO_DRAW_INTERVAL_MS;
  const remainingMs = Math.max(0, nextDrawAt - nowMs);
  return { roundId, nextDrawAt, remainingMs };
};

const formatCountdown = (ms) => {
  const totalSec = Math.ceil(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
};

// Deterministyczne losowanie 20 liczb (1..70) dla danego numeru rundy
const drawKenoNumbersForRound = (roundId) => {
  let seed = (roundId * 2654435761 + 1013904223) >>> 0;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const pool = Array.from({ length: KENO_POOL_SIZE }, (_, i) => i + 1);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }

  return pool.slice(0, KENO_DRAW_COUNT).sort((a, b) => a - b);
};

const calculateKenoPayout = (pickedCount, hitsCount, stake) => {
  const row = KENO_PAYOUT_TABLE[pickedCount];
  if (!row) return 0;
  const multiplier = row[hitsCount] || 0;
  return Math.round(stake * multiplier);
};

// --- NIEZAWODNY KOMPONENT ZDRAPKI (100% KRYJĄCY + PŁYNNE ŚCIERANIE) ---
function RealScratchCanvas({
  width, height, foilTheme = 'silver', brushSize = 30, finishPercent = 50, onComplete, children
}) {
  const canvasRef = useRef(null);
  const isDrawingRef = useRef(false);
  const isCompletedRef = useRef(false);
  const lastPosRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;

    let bg = '#9ca3af', stripe = '#cbd5e1', dot = '#64748b', labelColor = '#1e293b';

    if (foilTheme === 'gold') {
      bg = '#eab308'; stripe = '#fef08a'; dot = '#ca8a04'; labelColor = '#451a03';
    } else if (foilTheme === 'dark') {
      bg = '#334155'; stripe = '#64748b'; dot = '#0f172a'; labelColor = '#f8fafc';
    }

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = stripe;
    for (let x = -height; x < width + height; x += 22) {
      ctx.beginPath();
      ctx.moveTo(x, 0); ctx.lineTo(x + 9, 0); ctx.lineTo(x - height + 9, height); ctx.lineTo(x - height, height);
      ctx.closePath(); ctx.fill();
    }

    ctx.fillStyle = dot;
    for (let y = 6; y < height; y += 14) {
      for (let x = 6; x < width; x += 14) {
        ctx.fillRect(x, y, 2, 2);
      }
    }

    ctx.fillStyle = labelColor;
    ctx.font = '900 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let y = 34; y < height; y += 64) {
      for (let x = 75; x < width; x += 155) {
        ctx.fillText('ZDRAP TUTAJ', x, y);
      }
    }

    ctx.restore();
    isCompletedRef.current = false;
    lastPosRef.current = null;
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
    if (isCompletedRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const { width: cw, height: ch } = canvas;
    const data = ctx.getImageData(0, 0, cw, ch).data;
    let cleared = 0, sampled = 0;
    const step = 12;

    for (let y = 0; y < ch; y += step) {
      for (let x = 0; x < cw; x += step) {
        const alpha = data[(y * cw + x) * 4 + 3];
        sampled++;
        if (alpha < 128) cleared++;
      }
    }

    const pct = sampled > 0 ? (cleared / sampled) * 100 : 0;
    if (pct >= finishPercent) {
      isCompletedRef.current = true;
      ctx.clearRect(0, 0, cw, ch);
      if (onComplete) onComplete();
    }
  };

  const eraseAt = (clientX, clientY) => {
    if (isCompletedRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const pt = getCoordsFromClient(clientX, clientY);
    if (!pt) return;

    const dpr = window.devicePixelRatio || 1;
    ctx.save();
    ctx.scale(dpr, dpr);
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

  const handlePointerDown = (e) => {
    if (e.button !== 0 && e.type !== 'touchstart') return;
    if (isCompletedRef.current) return;
    e.preventDefault();
    isDrawingRef.current = true;
    lastPosRef.current = null;
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    eraseAt(clientX, clientY);
  };

  const handlePointerMove = (e) => {
    if (!isDrawingRef.current || isCompletedRef.current) return;
    e.preventDefault();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    eraseAt(clientX, clientY);
  };

  const handlePointerUp = () => {
    isDrawingRef.current = false;
    lastPosRef.current = null;
  };

  return (
    <div className="relative select-none" style={{ width: `${width}px`, height: `${height}px`, touchAction: 'none' }}>
      <div className="w-full h-full pointer-events-none">{children}</div>
      <canvas 
        ref={canvasRef} 
        onMouseDown={handlePointerDown} onMouseMove={handlePointerMove} onMouseUp={handlePointerUp} onMouseLeave={handlePointerUp}
        onTouchStart={handlePointerDown} onTouchMove={handlePointerMove} onTouchEnd={handlePointerUp} onTouchCancel={handlePointerUp}
        className="absolute top-0 left-0 z-20 cursor-pointer block" 
        style={{ width: `${width}px`, height: `${height}px`, touchAction: 'none' }} 
      />
    </div>
  );
}

// --- LOGIKA ZDRAPEK ---
const SCRATCH_CARDS = [
  { id: 'c1', name: 'ŚWIĄTECZNY GROSZ', price: 1, topPrize: 50, color: 'from-emerald-400 to-emerald-600', type: 'match3', bgPattern: 'bg-emerald-50', titleColor: 'text-white', bannerColor: 'bg-emerald-900', foilTheme: 'silver', desc: 'Znajdź 3 identyczne kwoty pod warstwą ścieralną.' },
  { id: 'c2', name: 'TRZY AKIRY', price: 2, topPrize: 150, color: 'from-orange-400 to-red-500', type: 'match3_symbol', symbol: '🐕', bgPattern: 'bg-orange-50', titleColor: 'text-yellow-300', bannerColor: 'bg-red-900', foilTheme: 'silver', desc: 'Zdejmij warstwę, skompletuj 3 Akiry i odbierz nagrodę!' },
  { id: 'c3', name: 'GDZIE JEST VELUŚ?', price: 5, topPrize: 300, color: 'from-slate-200 to-slate-400', type: 'find_symbol', symbol: '🐺', bgPattern: 'bg-white', titleColor: 'text-white', bannerColor: 'bg-indigo-800', foilTheme: 'silver', desc: 'Znajdź Husky (Velusia), by wygrać kwotę przypisaną do pola.' },
  { id: 'c4', name: 'WOREK PREZENTÓW', price: 10, topPrize: 1000, color: 'from-red-500 to-red-700', type: 'match3', bgPattern: 'bg-red-50', titleColor: 'text-yellow-400', bannerColor: 'bg-black', foilTheme: 'silver', desc: 'Znajdź 3 identyczne kwoty.' },
  { id: 'c5', name: 'ZŁOTA CHOJNA', price: 20, topPrize: 5000, color: 'from-green-500 to-green-700', type: 'numbers', bgPattern: 'bg-[#eef5cd]', titleColor: 'text-yellow-300', bannerColor: 'bg-emerald-900', foilTheme: 'gold', desc: 'Jeżeli "TWOJE LICZBY" są takie same jak "LICZBY MIKOŁAJA" wygrywasz!' },
  { id: 'c6', name: 'WIELKA BOMBKA', price: 50, topPrize: 20000, color: 'from-fuchsia-500 to-purple-700', type: 'match3', bgPattern: 'bg-pink-50', titleColor: 'text-white', bannerColor: 'bg-fuchsia-950', foilTheme: 'gold', desc: 'Znajdź 3 identyczne wysokie kwoty.' },
  { id: 'c7', name: 'DIAMENTOWY MIKOŁAJ', price: 100, topPrize: 100000, color: 'from-slate-700 to-slate-900', type: 'numbers', bgPattern: 'bg-slate-100', titleColor: 'text-cyan-300', bannerColor: 'bg-slate-800', foilTheme: 'dark', desc: 'Zagraj o wszystko. Traf wygrywające liczby.' }
];

const numberToWord = (num) => {
  const words = { 1: 'JEDEN', 2: 'DWA', 5: 'PIĘĆ', 10: 'DZIESIĘĆ', 20: 'DWADZIEŚCIA', 50: 'PIĘĆDZIES.', 100: 'STO', 150: 'STO PIĘĆDZIES.', 300: 'TRZYSTA', 500: 'PIĘĆSET', 1000: 'JEDEN TYS.', 5000: 'PIĘĆ TYS.', 20000: 'DWADZ. TYS.', 100000: 'STO TYS.' };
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
        if (symCount < 2 && Math.random() < 0.2) { fields.push(card.symbol); symCount++; } else { fields.push(dummy); }
      }
    }
    result.fields = fields.sort(() => Math.random() - 0.5);
  } else if (card.type === 'find_symbol') {
    const xmasDummies = ['⛄', '🦌', '🐧', '🛷', '❄️', '🎄'];
    let fields = [];
    if (winAmount > 0) {
      fields.push({ symbol: card.symbol, prize: winAmount });
      while (fields.length < 6) fields.push({ symbol: xmasDummies[Math.floor(Math.random() * xmasDummies.length)], prize: dummiesPrize[Math.floor(Math.random() * dummiesPrize.length)] });
    } else {
      while (fields.length < 6) fields.push({ symbol: xmasDummies[Math.floor(Math.random() * xmasDummies.length)], prize: dummiesPrize[Math.floor(Math.random() * dummiesPrize.length)] });
    }
    result.fields = fields.sort(() => Math.random() - 0.5);
  } else if (card.type === 'numbers') {
    const winningNums = [Math.floor(Math.random() * 40) + 1, Math.floor(Math.random() * 40) + 1];
    let yourNums = [];
    if (winAmount > 0) {
      yourNums.push({ num: winningNums[0], prize: winAmount });
      while (yourNums.length < 9) {
        const rNum = Math.floor(Math.random() * 40) + 1;
        if (!winningNums.includes(rNum)) yourNums.push({ num: rNum, prize: dummiesPrize[Math.floor(Math.random() * dummiesPrize.length)] });
      }
    } else {
      while (yourNums.length < 9) {
        const rNum = Math.floor(Math.random() * 40) + 1;
        if (!winningNums.includes(rNum)) yourNums.push({ num: rNum, prize: dummiesPrize[Math.floor(Math.random() * dummiesPrize.length)] });
      }
    }
    result.winningNums = winningNums;
    result.yourNums = yourNums.sort(() => Math.random() - 0.5);
  }

  return result;
};

// --- GŁÓWNY KOMPONENT KASYNA ---
export default function LottoScratch() {
  const { width, height } = useWindowSize();
  const rouletteTimerRef = useRef(null);
  const slotsTimerRef = useRef(null);

  // STANY
  const [view, setView] = useState('auth'); // auth, dashboard, store, play, keno, roulette, slots, safe, literalnie
  
  // Auth
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState('');
  
  // Dane Usług Kasyna
  const [currentUser, setCurrentUser] = useState(null);
  const [balance, setBalance] = useState(0);
  const [allUsers, setAllUsers] = useState([]);
  const [activeLoans, setActiveLoans] = useState([]);
  
  // Gra - Zdrapki
  const [activeCard, setActiveCard] = useState(null);
  const [gameData, setGameData] = useState(null);
  const [isScratched, setIsScratched] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const [serialNumber, setSerialNumber] = useState('');

  // Gra - KENO (losowania co 1:30 min, stawki 2 zł - 1000 zł)
  const initialKeno = getKenoRoundInfo();
  const [kenoRoundId, setKenoRoundId] = useState(initialKeno.roundId);
  const [kenoRemainingMs, setKenoRemainingMs] = useState(initialKeno.remainingMs);
  const [kenoLastDrawnNumbers, setKenoLastDrawnNumbers] = useState(() => drawKenoNumbersForRound(initialKeno.roundId - 1));
  const [kenoSelectedNumbers, setKenoSelectedNumbers] = useState([]);
  const [kenoStake, setKenoStake] = useState(10);
  const [kenoStakeInput, setKenoStakeInput] = useState('10');
  const [kenoActiveTicket, setKenoActiveTicket] = useState(null);
  const [kenoLastResult, setKenoLastResult] = useState(null);
  const [kenoStatusMsg, setKenoStatusMsg] = useState('');

  // Gra - RULETKA (stawki 2 zł - 1000 zł)
  const [rouletteBetType, setRouletteBetType] = useState('red');
  const [rouletteBetNumber, setRouletteBetNumber] = useState(7);
  const [rouletteStake, setRouletteStake] = useState(10);
  const [rouletteStakeInput, setRouletteStakeInput] = useState('10');
  const [rouletteSpinning, setRouletteSpinning] = useState(false);
  const [roulettePreviewNum, setRoulettePreviewNum] = useState(null);
  const [rouletteLastSpin, setRouletteLastSpin] = useState(null);
  const [rouletteHistory, setRouletteHistory] = useState([]);
  const [rouletteStatusMsg, setRouletteStatusMsg] = useState('');

  // Gra - JEDNORĘKI BANDYTA (stawki 2 zł - 1000 zł)
  const [slotsGrid, setSlotsGrid] = useState(() => generateSlotGrid());
  const [slotsStake, setSlotsStake] = useState(10);
  const [slotsStakeInput, setSlotsStakeInput] = useState('10');
  const [slotsSpinning, setSlotsSpinning] = useState(false);
  const [slotsLastResult, setSlotsLastResult] = useState(null);
  const [slotsStatusMsg, setSlotsStatusMsg] = useState('');

  // Gra - SEJF / ZŁAMANIE SZYFRU (stawki 2 zł - 1000 zł)
  const [safeStake, setSafeStake] = useState(10);
  const [safeStakeInput, setSafeStakeInput] = useState('10');
  const [safeActiveSession, setSafeActiveSession] = useState(null);
  const [safeCurrentGuess, setSafeCurrentGuess] = useState([]);
  const [safeLastOutcome, setSafeLastOutcome] = useState(null);
  const [safeStatusMsg, setSafeStatusMsg] = useState('');

  // Gra - LITERALNIE (stawki 2 zł - 1000 zł)
  const [litStake, setLitStake] = useState(10);
  const [litStakeInput, setLitStakeInput] = useState('10');
  const [litActiveSession, setLitActiveSession] = useState(null); // { secret, stake, rows: [{ word, statuses }] }
  const [litCurrentWord, setLitCurrentWord] = useState('');
  const [litLastOutcome, setLitLastOutcome] = useState(null);
  const [litStatusMsg, setLitStatusMsg] = useState('');

  // Modale
  const [transferTarget, setTransferTarget] = useState(null); 
  const [transferAmount, setTransferAmount] = useState('');
  const [loanTarget, setLoanTarget] = useState(null);
  const [loanData, setLoanData] = useState({ amount: '', interest: 10, installments: 5, interval: 2 });

  useEffect(() => {
    return () => {
      if (rouletteTimerRef.current) {
        clearInterval(rouletteTimerRef.current);
      }
      if (slotsTimerRef.current) {
        clearInterval(slotsTimerRef.current);
      }
    };
  }, []);

  // 1. POŁĄCZENIE Z BAZĄ DANYCH DLA UŻYTKOWNIKÓW
  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'casino_users'), (snapshot) => {
      const users = [];
      snapshot.forEach(d => {
        users.push({ id: d.id, ...d.data() });
        if (currentUser && d.id === currentUser) setBalance(d.data().balance);
      });
      setAllUsers(users);
    });
    return () => unsub();
  }, [currentUser]);

  // 2. NASŁUCHIWANIE POŻYCZEK 
  useEffect(() => {
    if (!currentUser) return;
    const unsub = onSnapshot(collection(db, 'casino_loans'), (snapshot) => {
      const loans = [];
      snapshot.forEach(d => loans.push({ id: d.id, ...d.data() }));
      setActiveLoans(loans.filter(l => l.borrower === currentUser || l.lender === currentUser));
    });
    return () => unsub();
  }, [currentUser]);

  // 3. SILNIK SPŁACANIA POŻYCZEK W TLE
  useEffect(() => {
    if (!currentUser || view === 'auth') return;
    const timer = setInterval(async () => {
      try {
        const q = query(collection(db, 'casino_loans'), where('borrower', '==', currentUser));
        const snap = await getDocs(q);
        const now = Date.now();

        snap.forEach(async (d) => {
          const loan = { id: d.id, ...d.data() };
          if (loan.nextPaymentAt <= now && loan.paidInstallments < loan.totalInstallments) {
             const bRef = doc(db, 'casino_users', loan.borrower);
             const lRef = doc(db, 'casino_users', loan.lender);
             const bSnap = await getDoc(bRef);
             const lSnap = await getDoc(lRef);

             if (bSnap.exists() && lSnap.exists()) {
               await updateDoc(bRef, { balance: bSnap.data().balance - loan.installmentAmount });
               await updateDoc(lRef, { balance: lSnap.data().balance + loan.installmentAmount });
             }

             const nextPaid = loan.paidInstallments + 1;
             if (nextPaid >= loan.totalInstallments) {
               await deleteDoc(doc(db, 'casino_loans', loan.id));
             } else {
               await updateDoc(doc(db, 'casino_loans', loan.id), {
                 paidInstallments: nextPaid,
                 nextPaymentAt: loan.nextPaymentAt + loan.intervalMs
               });
             }
          }
        });
      } catch (e) { console.error("Błąd silnika pożyczek:", e); }
    }, 5000); 
    return () => clearInterval(timer);
  }, [currentUser, view]);

  // 4. ZEGAR LOSOWAŃ KENO CO 1:30 MIN + ROZLICZANIE KUPONÓW
  useEffect(() => {
    const tickKeno = async () => {
      const info = getKenoRoundInfo();
      setKenoRemainingMs(info.remainingMs);

      if (info.roundId !== kenoRoundId) {
        const completedRound = kenoRoundId;
        const drawnSet = drawKenoNumbersForRound(completedRound);
        setKenoRoundId(info.roundId);
        setKenoLastDrawnNumbers(drawnSet);

        if (kenoActiveTicket && kenoActiveTicket.roundId === completedRound) {
          const hits = kenoActiveTicket.picked.filter((n) => drawnSet.includes(n));
          const payout = calculateKenoPayout(kenoActiveTicket.picked.length, hits.length, kenoActiveTicket.stake);

          setKenoLastResult({
            roundId: completedRound,
            picked: kenoActiveTicket.picked,
            drawn: drawnSet,
            hits,
            stake: kenoActiveTicket.stake,
            payout,
          });
          setKenoActiveTicket(null);

          if (payout > 0 && currentUser) {
            const audio = new Audio('https://cdn.pixabay.com/audio/2021/08/09/audio_417ca36b2b.mp3');
            audio.volume = 0.5;
            audio.play().catch(() => {});
            setShowConfetti(true);
            try {
              const myRef = doc(db, 'casino_users', currentUser);
              const mSnap = await getDoc(myRef);
              if (mSnap.exists()) {
                await updateDoc(myRef, { balance: mSnap.data().balance + payout });
              }
            } catch (e) {
              console.error("Błąd wypłaty wygranej KENO:", e);
            }
          } else {
            const audio = new Audio('https://cdn.pixabay.com/audio/2021/08/04/audio_c6ccf3232f.mp3');
            audio.volume = 0.4;
            audio.play().catch(() => {});
          }
        }
      }
    };

    tickKeno();
    const interval = setInterval(tickKeno, 1000);
    return () => clearInterval(interval);
  }, [kenoRoundId, kenoActiveTicket, currentUser]);

  // --- FUNKCJE OBSŁUGI ---
  const handleAuth = async (isRegister) => {
    if (usernameInput.length < 3 || passwordInput.length < 3) return setAuthError('Minimum 3 znaki!');
    const uRef = doc(db, 'casino_users', usernameInput);
    const snap = await getDoc(uRef);

    if (isRegister) {
      if (snap.exists()) return setAuthError('Nazwa zajęta!');
      await setDoc(uRef, { password: passwordInput, balance: 100 });
      setCurrentUser(usernameInput); setView('dashboard'); setAuthError('');
    } else {
      if (!snap.exists() || snap.data().password !== passwordInput) return setAuthError('Błędne dane!');
      setCurrentUser(usernameInput); setView('dashboard'); setAuthError('');
    }
  };

  const executeTransfer = async () => {
    const amt = parseInt(transferAmount);
    if (isNaN(amt) || amt <= 0 || amt > balance) return alert('Błędna kwota lub brak środków!');
    
    const targetRef = doc(db, 'casino_users', transferTarget);
    const myRef = doc(db, 'casino_users', currentUser);
    const tSnap = await getDoc(targetRef);
    const mSnap = await getDoc(myRef);

    if (tSnap.exists() && mSnap.exists()) {
      await updateDoc(myRef, { balance: mSnap.data().balance - amt });
      await updateDoc(targetRef, { balance: tSnap.data().balance + amt });
      setTransferTarget(null); setTransferAmount('');
      alert(`Przelano ${amt} zł!`);
    }
  };

  const grantLoan = async () => {
    const amt = parseInt(loanData.amount);
    if (isNaN(amt) || amt <= 0 || amt > balance) return alert('Brak środków na udzielenie takiej pożyczki!');
    
    const myRef = doc(db, 'casino_users', currentUser);
    const targetRef = doc(db, 'casino_users', loanTarget);
    const tSnap = await getDoc(targetRef);
    const mSnap = await getDoc(myRef);

    if (tSnap.exists() && mSnap.exists()) {
      await updateDoc(myRef, { balance: mSnap.data().balance - amt });
      await updateDoc(targetRef, { balance: tSnap.data().balance + amt });

      const totalToRepay = Math.ceil(amt * (1 + loanData.interest / 100));
      const installmentAmount = Math.ceil(totalToRepay / loanData.installments);
      const intervalMs = loanData.interval * 60 * 1000;

      await addDoc(collection(db, 'casino_loans'), {
        lender: currentUser,
        borrower: loanTarget,
        amount: amt,
        interestRate: loanData.interest,
        totalToRepay: totalToRepay,
        installmentAmount: installmentAmount,
        totalInstallments: parseInt(loanData.installments),
        paidInstallments: 0,
        intervalMs: intervalMs,
        nextPaymentAt: Date.now() + intervalMs,
        createdAt: Date.now()
      });

      setLoanTarget(null); setLoanData({ amount: '', interest: 10, installments: 5, interval: 2 });
      alert(`Udzielono pożyczki na ${amt} zł!`);
    }
  };

  const buyCard = async (card) => {
    if (balance < card.price) return alert("Brak Środków!");
    const myRef = doc(db, 'casino_users', currentUser);
    const mSnap = await getDoc(myRef);
    await updateDoc(myRef, { balance: mSnap.data().balance - card.price });

    setSerialNumber(Math.floor(10000000000 + Math.random() * 90000000000).toString());
    setGameData(generateGameData(card));
    setActiveCard(card);
    setIsScratched(false); setShowConfetti(false);
    setView('play');
  };

  const closeCard = () => {
    setView('store');
    setActiveCard(null);
    setGameData(null);
    setShowConfetti(false);
  };

  const handleComplete = async () => {
    if (isScratched) return;
    setIsScratched(true);
    if (gameData.winAmount > 0) {
      setTimeout(async () => {
        const audio = new Audio('https://cdn.pixabay.com/audio/2021/08/09/audio_417ca36b2b.mp3'); audio.volume = 0.5; audio.play().catch(()=>{});
        setShowConfetti(true);
        const myRef = doc(db, 'casino_users', currentUser);
        const mSnap = await getDoc(myRef);
        await updateDoc(myRef, { balance: mSnap.data().balance + gameData.winAmount });
      }, 300);
    } else {
      setTimeout(() => {
        const audio = new Audio('https://cdn.pixabay.com/audio/2021/08/04/audio_c6ccf3232f.mp3'); audio.volume = 0.5; audio.play().catch(()=>{});
      }, 300);
    }
  };

  // --- FUNKCJE GRY LITERALNIE ---
  const selectLitPresetStake = (amt) => {
    setLitStatusMsg('');
    setLitStake(amt);
    setLitStakeInput(String(amt));
  };

  const handleLitStakeInputChange = (val) => {
    setLitStatusMsg('');
    setLitStakeInput(val);
    const parsed = parseInt(val, 10);
    if (!Number.isNaN(parsed)) {
      setLitStake(parsed);
    }
  };

  const startLiteralnieSession = async () => {
    setLitStatusMsg('');
    if (litActiveSession) return;

    const stakeValue = parseInt(litStakeInput, 10);
    if (Number.isNaN(stakeValue) || stakeValue < LITERALNIE_MIN_STAKE || stakeValue > LITERALNIE_MAX_STAKE) {
      setLitStatusMsg(`Stawka w Literalnie musi wynosić od ${LITERALNIE_MIN_STAKE} zł do ${LITERALNIE_MAX_STAKE} zł.`);
      return;
    }
    setLitStake(stakeValue);

    if (balance < stakeValue) {
      setLitStatusMsg('Brak wystarczających środków na wspólnym koncie!');
      return;
    }

    try {
      const myRef = doc(db, 'casino_users', currentUser);
      const mSnap = await getDoc(myRef);
      if (!mSnap.exists() || mSnap.data().balance < stakeValue) {
        setLitStatusMsg('Brak wystarczających środków na koncie!');
        return;
      }

      await updateDoc(myRef, { balance: mSnap.data().balance - stakeValue });
      setShowConfetti(false);
      setLitLastOutcome(null);
      setLitCurrentWord('');
      setLitActiveSession({
        secret: pickSecretLiteralnieWord(),
        stake: stakeValue,
        rows: [],
      });
      setLitStatusMsg(`Runda rozpoczęta za ${stakeValue} zł! Wpisz 5-literowe słowo (6 prób).`);
    } catch (e) {
      setLitStatusMsg('Błąd podczas uruchamiania gry Literalnie.');
    }
  };

  const appendLitLetter = (letter) => {
    setLitStatusMsg('');
    if (!litActiveSession) return;
    if (litCurrentWord.length >= LITERALNIE_WORD_LENGTH) return;
    setLitCurrentWord((prev) => prev + letter);
  };

  const removeLitLetter = () => {
    setLitStatusMsg('');
    setLitCurrentWord((prev) => prev.slice(0, -1));
  };

  const submitLiteralnieWord = async () => {
    setLitStatusMsg('');
    if (!litActiveSession) return;

    const normalized = litCurrentWord.trim().toUpperCase();
    if (normalized.length !== LITERALNIE_WORD_LENGTH) {
      setLitStatusMsg(`Słowo musi składać się dokładnie z ${LITERALNIE_WORD_LENGTH} liter.`);
      return;
    }

    const attemptNumber = litActiveSession.rows.length + 1;
    const statuses = evaluateLiteralnieGuess(litActiveSession.secret, normalized);
    const nextRows = [
      ...litActiveSession.rows,
      { word: normalized, statuses },
    ];

    setLitCurrentWord('');

    if (normalized === litActiveSession.secret) {
      const mult = LITERALNIE_MULTIPLIERS[attemptNumber] || 1.5;
      const payout = Math.round(litActiveSession.stake * mult);
      setLitActiveSession(null);
      setLitLastOutcome({
        won: true,
        secret: litActiveSession.secret,
        attemptsUsed: attemptNumber,
        mult,
        stake: litActiveSession.stake,
        payout,
      });

      const audio = new Audio('https://cdn.pixabay.com/audio/2021/08/09/audio_417ca36b2b.mp3');
      audio.volume = 0.5;
      audio.play().catch(() => {});
      setShowConfetti(true);

      try {
        const myRef = doc(db, 'casino_users', currentUser);
        const mSnap = await getDoc(myRef);
        if (mSnap.exists()) {
          await updateDoc(myRef, { balance: mSnap.data().balance + payout });
        }
      } catch (e) {
        console.error('Błąd dopisania wygranej w Literalnie:', e);
      }
      setLitStatusMsg(`Brawo! Odgadnięto "${litActiveSession.secret}" w ${attemptNumber}. próbie (${mult}x) — +${payout} zł!`);
      return;
    }

    if (attemptNumber >= LITERALNIE_MAX_ATTEMPTS) {
      setLitActiveSession(null);
      setLitLastOutcome({
        won: false,
        secret: litActiveSession.secret,
        attemptsUsed: attemptNumber,
        mult: 0,
        stake: litActiveSession.stake,
        payout: 0,
      });

      const audio = new Audio('https://cdn.pixabay.com/audio/2021/08/04/audio_c6ccf3232f.mp3');
      audio.volume = 0.4;
      audio.play().catch(() => {});
      setLitStatusMsg(`Koniec prób! Tajne słowo to: ${litActiveSession.secret}.`);
      return;
    }

    setLitActiveSession({
      ...litActiveSession,
      rows: nextRows,
    });
    setLitStatusMsg(`Próba ${attemptNumber}/${LITERALNIE_MAX_ATTEMPTS}: sprawdź kolory liter i spróbuj dalej.`);
  };

  // --- FUNKCJE SEJFU / ZŁAMANIA SZYFRU ---
  const selectSafePresetStake = (amt) => {
    setSafeStatusMsg('');
    setSafeStake(amt);
    setSafeStakeInput(String(amt));
  };

  const handleSafeStakeInputChange = (val) => {
    setSafeStatusMsg('');
    setSafeStakeInput(val);
    const parsed = parseInt(val, 10);
    if (!Number.isNaN(parsed)) {
      setSafeStake(parsed);
    }
  };

  const startSafeSession = async () => {
    setSafeStatusMsg('');
    if (safeActiveSession) return;

    const stakeValue = parseInt(safeStakeInput, 10);
    if (Number.isNaN(stakeValue) || stakeValue < SAFE_MIN_STAKE || stakeValue > SAFE_MAX_STAKE) {
      setSafeStatusMsg(`Stawka otwarcia sejfu musi wynosić od ${SAFE_MIN_STAKE} zł do ${SAFE_MAX_STAKE} zł.`);
      return;
    }
    setSafeStake(stakeValue);

    if (balance < stakeValue) {
      setSafeStatusMsg('Brak wystarczających środków na wspólnym koncie!');
      return;
    }

    try {
      const myRef = doc(db, 'casino_users', currentUser);
      const mSnap = await getDoc(myRef);
      if (!mSnap.exists() || mSnap.data().balance < stakeValue) {
        setSafeStatusMsg('Brak wystarczających środków na koncie!');
        return;
      }

      await updateDoc(myRef, { balance: mSnap.data().balance - stakeValue });
      setShowConfetti(false);
      setSafeLastOutcome(null);
      setSafeCurrentGuess([]);
      setSafeActiveSession({
        secret: generateSecretSafeCode(),
        stake: stakeValue,
        guesses: [],
      });
      setSafeStatusMsg(`Sejf uzbrojony za ${stakeValue} zł! Wpisz 4 różne cyfry (1–6) i zatwierdź próbę.`);
    } catch (e) {
      setSafeStatusMsg('Błąd podczas otwierania sesji sejfu.');
    }
  };

  const appendSafeDigit = (digit) => {
    setSafeStatusMsg('');
    if (!safeActiveSession) return;
    if (safeCurrentGuess.length >= SAFE_CODE_LENGTH) return;
    if (safeCurrentGuess.includes(digit)) {
      setSafeStatusMsg('Każda cyfra w szyfrze (1–6) występuje tylko raz.');
      return;
    }
    setSafeCurrentGuess((prev) => [...prev, digit]);
  };

  const removeLastSafeDigit = () => {
    setSafeStatusMsg('');
    setSafeCurrentGuess((prev) => prev.slice(0, -1));
  };

  const submitSafeGuess = async () => {
    setSafeStatusMsg('');
    if (!safeActiveSession) return;
    if (safeCurrentGuess.length !== SAFE_CODE_LENGTH) {
      setSafeStatusMsg(`Wpisz pełny ${SAFE_CODE_LENGTH}-cyfrowy kod przed sprawdzeniem.`);
      return;
    }

    const attemptNumber = safeActiveSession.guesses.length + 1;
    const { exact, misplaced } = evaluateSafeGuess(safeActiveSession.secret, safeCurrentGuess);
    const nextGuesses = [
      ...safeActiveSession.guesses,
      { code: [...safeCurrentGuess], exact, misplaced, attempt: attemptNumber },
    ];

    setSafeCurrentGuess([]);

    if (exact === SAFE_CODE_LENGTH) {
      const mult = SAFE_MULTIPLIERS_BY_ATTEMPT[attemptNumber] || 1.5;
      const payout = Math.round(safeActiveSession.stake * mult);
      setSafeActiveSession(null);
      setSafeLastOutcome({
        cracked: true,
        secret: safeActiveSession.secret,
        attemptsUsed: attemptNumber,
        mult,
        stake: safeActiveSession.stake,
        payout,
      });

      const audio = new Audio('https://cdn.pixabay.com/audio/2021/08/09/audio_417ca36b2b.mp3');
      audio.volume = 0.5;
      audio.play().catch(() => {});
      setShowConfetti(true);

      try {
        const myRef = doc(db, 'casino_users', currentUser);
        const mSnap = await getDoc(myRef);
        if (mSnap.exists()) {
          await updateDoc(myRef, { balance: mSnap.data().balance + payout });
        }
      } catch (e) {
        console.error('Błąd wypłaty za złamanie sejfu:', e);
      }
      setSafeStatusMsg(`Zamek puścił w ${attemptNumber}. próbie (${mult}x)! Wypłacono +${payout} zł!`);
      return;
    }

    if (attemptNumber >= SAFE_MAX_ATTEMPTS) {
      setSafeActiveSession(null);
      setSafeLastOutcome({
        cracked: false,
        secret: safeActiveSession.secret,
        attemptsUsed: attemptNumber,
        mult: 0,
        stake: safeActiveSession.stake,
        payout: 0,
      });

      const audio = new Audio('https://cdn.pixabay.com/audio/2021/08/04/audio_c6ccf3232f.mp3');
      audio.volume = 0.4;
      audio.play().catch(() => {});
      setSafeStatusMsg(`Alarm zablokował sejf po ${SAFE_MAX_ATTEMPTS} próbach. Kod to: ${safeActiveSession.secret.join(' ')}.`);
      return;
    }

    setSafeActiveSession({
      ...safeActiveSession,
      guesses: nextGuesses,
    });
    setSafeStatusMsg(
      `Próba ${attemptNumber}/${SAFE_MAX_ATTEMPTS}: na miejscu ${exact}, w szyfrze (inne miejsce) ${misplaced}.`
    );
  };

  // --- FUNKCJE JEDNORĘKIEGO BANDYTY ---
  const selectSlotsPresetStake = (amt) => {
    setSlotsStatusMsg('');
    setSlotsStake(amt);
    setSlotsStakeInput(String(amt));
  };

  const handleSlotsStakeInputChange = (val) => {
    setSlotsStatusMsg('');
    setSlotsStakeInput(val);
    const parsed = parseInt(val, 10);
    if (!Number.isNaN(parsed)) {
      setSlotsStake(parsed);
    }
  };

  const spinSlotMachine = async () => {
    setSlotsStatusMsg('');
    if (slotsSpinning) return;

    const stakeValue = parseInt(slotsStakeInput, 10);
    if (Number.isNaN(stakeValue) || stakeValue < SLOTS_MIN_STAKE || stakeValue > SLOTS_MAX_STAKE) {
      setSlotsStatusMsg(`Stawka na automacie musi wynosić od ${SLOTS_MIN_STAKE} zł do ${SLOTS_MAX_STAKE} zł.`);
      return;
    }
    setSlotsStake(stakeValue);

    if (balance < stakeValue) {
      setSlotsStatusMsg('Brak wystarczających środków na wspólnym koncie!');
      return;
    }

    setSlotsSpinning(true);
    setShowConfetti(false);

    try {
      const myRef = doc(db, 'casino_users', currentUser);
      const mSnap = await getDoc(myRef);
      if (!mSnap.exists() || mSnap.data().balance < stakeValue) {
        setSlotsStatusMsg('Brak wystarczających środków na koncie!');
        setSlotsSpinning(false);
        return;
      }

      const balanceAfterStake = mSnap.data().balance - stakeValue;
      await updateDoc(myRef, { balance: balanceAfterStake });

      const finalGrid = generateSlotGrid();
      let step = 0;

      if (slotsTimerRef.current) clearInterval(slotsTimerRef.current);

      slotsTimerRef.current = setInterval(async () => {
        step += 1;
        setSlotsGrid((prev) => {
          const live = generateSlotGrid();
          return [0, 1, 2].map((r) => [
            step >= 10 ? finalGrid[r][0] : live[r][0],
            step >= 15 ? finalGrid[r][1] : live[r][1],
            step >= 20 ? finalGrid[r][2] : prev[r][2] ? live[r][2] : live[r][2],
          ]);
        });

        if (step >= 20) {
          clearInterval(slotsTimerRef.current);
          slotsTimerRef.current = null;
          setSlotsGrid(finalGrid);

          const middleRow = [finalGrid[0][1], finalGrid[1][1], finalGrid[2][1]];
          const outcome = evaluateSlotPayline(middleRow, stakeValue);

          setSlotsLastResult({
            middleRow,
            stake: stakeValue,
            won: outcome.won,
            payout: outcome.payout,
            reason: outcome.reason,
          });

          if (outcome.won && outcome.payout > 0) {
            const audio = new Audio('https://cdn.pixabay.com/audio/2021/08/09/audio_417ca36b2b.mp3');
            audio.volume = 0.5;
            audio.play().catch(() => {});
            setShowConfetti(true);
            try {
              const latestSnap = await getDoc(myRef);
              const currentBal = latestSnap.exists() ? latestSnap.data().balance : balanceAfterStake;
              await updateDoc(myRef, { balance: currentBal + outcome.payout });
            } catch (e) {
              console.error('Błąd dopisania wygranej na automacie:', e);
            }
            setSlotsStatusMsg(`${outcome.reason} — Wygrywasz +${outcome.payout} zł!`);
          } else {
            const audio = new Audio('https://cdn.pixabay.com/audio/2021/08/04/audio_c6ccf3232f.mp3');
            audio.volume = 0.4;
            audio.play().catch(() => {});
            setSlotsStatusMsg(`${outcome.reason} (stawka: ${stakeValue} zł).`);
          }

          setSlotsSpinning(false);
        }
      }, 75);
    } catch (e) {
      setSlotsSpinning(false);
      setSlotsStatusMsg('Błąd podczas uruchamiania automatu.');
    }
  };

  // --- FUNKCJE RULETKI ---
  const selectRoulettePresetStake = (amt) => {
    setRouletteStatusMsg('');
    setRouletteStake(amt);
    setRouletteStakeInput(String(amt));
  };

  const handleRouletteStakeInputChange = (val) => {
    setRouletteStatusMsg('');
    setRouletteStakeInput(val);
    const parsed = parseInt(val, 10);
    if (!Number.isNaN(parsed)) {
      setRouletteStake(parsed);
    }
  };

  const spinRoulette = async () => {
    setRouletteStatusMsg('');
    if (rouletteSpinning) return;

    const stakeValue = parseInt(rouletteStakeInput, 10);
    if (Number.isNaN(stakeValue) || stakeValue < ROULETTE_MIN_STAKE || stakeValue > ROULETTE_MAX_STAKE) {
      setRouletteStatusMsg(`Stawka w ruletce musi wynosić od ${ROULETTE_MIN_STAKE} zł do ${ROULETTE_MAX_STAKE} zł.`);
      return;
    }
    setRouletteStake(stakeValue);

    if (balance < stakeValue) {
      setRouletteStatusMsg('Brak wystarczających środków na wspólnym koncie!');
      return;
    }

    setRouletteSpinning(true);
    setShowConfetti(false);

    try {
      const myRef = doc(db, 'casino_users', currentUser);
      const mSnap = await getDoc(myRef);
      if (!mSnap.exists() || mSnap.data().balance < stakeValue) {
        setRouletteStatusMsg('Brak wystarczających środków na koncie!');
        setRouletteSpinning(false);
        return;
      }

      const balanceAfterStake = mSnap.data().balance - stakeValue;
      await updateDoc(myRef, { balance: balanceAfterStake });

      const finalNum = Math.floor(Math.random() * 37);
      let step = 0;

      if (rouletteTimerRef.current) clearInterval(rouletteTimerRef.current);

      rouletteTimerRef.current = setInterval(async () => {
        step += 1;
        setRoulettePreviewNum(Math.floor(Math.random() * 37));

        if (step >= 18) {
          clearInterval(rouletteTimerRef.current);
          rouletteTimerRef.current = null;
          setRoulettePreviewNum(finalNum);

          const outcome = evaluateRouletteBet(rouletteBetType, rouletteBetNumber, finalNum, stakeValue);
          const resultObj = {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            drawnNum: finalNum,
            color: getRouletteColor(finalNum),
            colorLabel: getRouletteColorLabel(finalNum),
            betLabel: outcome.label,
            stake: stakeValue,
            won: outcome.won,
            payout: outcome.payout,
          };

          setRouletteLastSpin(resultObj);
          setRouletteHistory((prev) => [resultObj, ...prev.slice(0, 9)]);

          if (outcome.won && outcome.payout > 0) {
            const audio = new Audio('https://cdn.pixabay.com/audio/2021/08/09/audio_417ca36b2b.mp3');
            audio.volume = 0.5;
            audio.play().catch(() => {});
            setShowConfetti(true);
            try {
              const latestSnap = await getDoc(myRef);
              const currentBal = latestSnap.exists() ? latestSnap.data().balance : balanceAfterStake;
              await updateDoc(myRef, { balance: currentBal + outcome.payout });
            } catch (e) {
              console.error('Błąd dopisania wygranej w Ruletce:', e);
            }
            setRouletteStatusMsg(`Wylosowano ${finalNum} (${resultObj.colorLabel})! Wygrywasz +${outcome.payout} zł!`);
          } else {
            const audio = new Audio('https://cdn.pixabay.com/audio/2021/08/04/audio_c6ccf3232f.mp3');
            audio.volume = 0.4;
            audio.play().catch(() => {});
            setRouletteStatusMsg(`Wylosowano ${finalNum} (${resultObj.colorLabel}). Tym razem bez trafienia (${stakeValue} zł).`);
          }

          setRouletteSpinning(false);
        }
      }, 90);
    } catch (e) {
      setRouletteSpinning(false);
      setRouletteStatusMsg('Błąd podczas uruchamiania ruletki.');
    }
  };

  // --- FUNKCJE KENO ---
  const selectKenoPresetStake = (amt) => {
    setKenoStatusMsg('');
    setKenoStake(amt);
    setKenoStakeInput(String(amt));
  };

  const handleKenoStakeInputChange = (val) => {
    setKenoStatusMsg('');
    setKenoStakeInput(val);
    const parsed = parseInt(val, 10);
    if (!Number.isNaN(parsed)) {
      setKenoStake(parsed);
    }
  };

  const toggleKenoNumber = (num) => {
    setKenoStatusMsg('');
    if (kenoActiveTicket) {
      setKenoStatusMsg('Masz już aktywny kupon na bieżące losowanie! Poczekaj na wynik.');
      return;
    }
    setKenoSelectedNumbers((prev) => {
      if (prev.includes(num)) return prev.filter((n) => n !== num);
      if (prev.length >= KENO_MAX_PICKS) {
        setKenoStatusMsg(`Możesz wybrać maksymalnie ${KENO_MAX_PICKS} liczb.`);
        return prev;
      }
      return [...prev, num].sort((a, b) => a - b);
    });
  };

  const pickRandomKenoNumbers = () => {
    setKenoStatusMsg('');
    if (kenoActiveTicket) return;
    const count = kenoSelectedNumbers.length > 0 ? kenoSelectedNumbers.length : 6;
    const pool = Array.from({ length: KENO_POOL_SIZE }, (_, i) => i + 1);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    setKenoSelectedNumbers(pool.slice(0, count).sort((a, b) => a - b));
  };

  const submitKenoTicket = async () => {
    setKenoStatusMsg('');
    if (kenoActiveTicket) {
      setKenoStatusMsg('Kupon na tę rundę został już przyjęty.');
      return;
    }
    if (kenoSelectedNumbers.length < 1 || kenoSelectedNumbers.length > KENO_MAX_PICKS) {
      setKenoStatusMsg(`Wybierz od 1 do ${KENO_MAX_PICKS} liczb.`);
      return;
    }
    const stakeValue = parseInt(kenoStakeInput, 10);
    if (Number.isNaN(stakeValue) || stakeValue < KENO_MIN_STAKE || stakeValue > KENO_MAX_STAKE) {
      setKenoStatusMsg(`Stawka musi mieścić się w przedziale od ${KENO_MIN_STAKE} zł do ${KENO_MAX_STAKE} zł.`);
      return;
    }
    setKenoStake(stakeValue);

    if (balance < stakeValue) {
      setKenoStatusMsg('Brak wystarczających środków na koncie (wspólnym ze śledztwami)!');
      return;
    }

    try {
      const myRef = doc(db, 'casino_users', currentUser);
      const mSnap = await getDoc(myRef);
      if (!mSnap.exists() || mSnap.data().balance < stakeValue) {
        setKenoStatusMsg('Brak wystarczających środków na koncie!');
        return;
      }

      await updateDoc(myRef, { balance: mSnap.data().balance - stakeValue });
      const currentRound = getKenoRoundInfo().roundId;
      setKenoRoundId(currentRound);
      setKenoLastResult(null);
      setShowConfetti(false);
      setKenoActiveTicket({
        roundId: currentRound,
        picked: [...kenoSelectedNumbers],
        stake: stakeValue,
      });
      setKenoStatusMsg(`Kupon przyjęty za ${stakeValue} zł na losowanie #${currentRound}! Czekaj na koniec odliczania (co 1:30 min).`);
    } catch (e) {
      setKenoStatusMsg('Błąd podczas rejestrowania kuponu.');
    }
  };

  // --- WIDOKI ---

  if (view === 'auth') {
    return (
      <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-900 via-blue-950 to-black flex flex-col items-center justify-center p-4">
        <Link to="/" className="absolute top-6 left-6 text-2xl text-blue-400 hover:scale-110 transition-transform">← Wróć</Link>
        <Snowfall color="#fde047" snowflakeCount={40} style={{ opacity: 0.3 }} />
        <div className="bg-black/60 backdrop-blur-md p-8 rounded-3xl w-full max-w-sm border border-blue-500/30 text-center shadow-2xl">
          <h2 className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-b from-yellow-300 to-yellow-600 mb-6 font-serif italic">Kasyno Mikołaja</h2>
          <input type="text" value={usernameInput} onChange={e => setUsernameInput(e.target.value)} className="w-full bg-black/50 border border-blue-400/30 text-white rounded-xl p-3 mb-4 text-center font-bold" placeholder="Twój Nick" />
          <input type="password" value={passwordInput} onChange={e => setPasswordInput(e.target.value)} className="w-full bg-black/50 border border-blue-400/30 text-white rounded-xl p-3 mb-6 text-center font-bold" placeholder="Hasło" />
          {authError && <p className="text-red-400 text-sm mb-4 font-bold">{authError}</p>}
          <div className="flex gap-4">
            <button onClick={() => handleAuth(false)} className="flex-1 bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 rounded-xl shadow-lg transition-colors">Logowanie</button>
            <button onClick={() => handleAuth(true)} className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3 rounded-xl shadow-lg transition-colors">Rejestracja</button>
          </div>
        </div>
      </div>
    );
  }

  const validStakeForPreview = (() => {
    const parsed = parseInt(kenoStakeInput, 10);
    if (Number.isNaN(parsed)) return KENO_MIN_STAKE;
    return Math.min(KENO_MAX_STAKE, Math.max(KENO_MIN_STAKE, parsed));
  })();
  const selectedPayoutRow = KENO_PAYOUT_TABLE[kenoSelectedNumbers.length] || {};

  const validRouletteStakeForPreview = (() => {
    const parsed = parseInt(rouletteStakeInput, 10);
    if (Number.isNaN(parsed)) return ROULETTE_MIN_STAKE;
    return Math.min(ROULETTE_MAX_STAKE, Math.max(ROULETTE_MIN_STAKE, parsed));
  })();

  const validSlotsStakeForPreview = (() => {
    const parsed = parseInt(slotsStakeInput, 10);
    if (Number.isNaN(parsed)) return SLOTS_MIN_STAKE;
    return Math.min(SLOTS_MAX_STAKE, Math.max(SLOTS_MIN_STAKE, parsed));
  })();

  const validSafeStakeForPreview = (() => {
    const parsed = parseInt(safeStakeInput, 10);
    if (Number.isNaN(parsed)) return SAFE_MIN_STAKE;
    return Math.min(SAFE_MAX_STAKE, Math.max(SAFE_MIN_STAKE, parsed));
  })();

  const validLitStakeForPreview = (() => {
    const parsed = parseInt(litStakeInput, 10);
    if (Number.isNaN(parsed)) return LITERALNIE_MIN_STAKE;
    return Math.min(LITERALNIE_MAX_STAKE, Math.max(LITERALNIE_MIN_STAKE, parsed));
  })();

  const displayedRouletteNum = rouletteSpinning
    ? roulettePreviewNum ?? 0
    : rouletteLastSpin
      ? rouletteLastSpin.drawnNum
      : roulettePreviewNum;

  const displayedRouletteColor =
    typeof displayedRouletteNum === 'number' ? getRouletteColor(displayedRouletteNum) : null;

  const rouletteQuickBets = [
    { id: 'red', label: 'Czerwone (2x)', activeClass: 'bg-red-600 text-white border-red-300 shadow-[0_0_12px_rgba(220,38,38,0.5)]' },
    { id: 'black', label: 'Czarne (2x)', activeClass: 'bg-slate-800 text-white border-slate-300 shadow-[0_0_12px_rgba(148,163,184,0.4)]' },
    { id: 'even', label: 'Parzyste (2x)', activeClass: 'bg-yellow-400 text-blue-950 border-yellow-200' },
    { id: 'odd', label: 'Nieparzyste (2x)', activeClass: 'bg-yellow-400 text-blue-950 border-yellow-200' },
    { id: 'low', label: '1–18 (2x)', activeClass: 'bg-emerald-500 text-blue-950 border-emerald-200' },
    { id: 'high', label: '19–36 (2x)', activeClass: 'bg-emerald-500 text-blue-950 border-emerald-200' },
  ];

  const activeSafeStake = safeActiveSession ? safeActiveSession.stake : validSafeStakeForPreview;
  const nextSafeAttemptNumber = safeActiveSession ? safeActiveSession.guesses.length + 1 : 1;
  const nextSafeMultiplier = SAFE_MULTIPLIERS_BY_ATTEMPT[nextSafeAttemptNumber] || 1.5;

  const activeLitStake = litActiveSession ? litActiveSession.stake : validLitStakeForPreview;
  const nextLitAttemptNumber = litActiveSession ? litActiveSession.rows.length + 1 : 1;
  const nextLitMultiplier = LITERALNIE_MULTIPLIERS[nextLitAttemptNumber] || 1.5;

  // Mapa najlepszych statusów liter na klawiaturze ekranowej
  const litKeyStatusMap = {};
  if (litActiveSession) {
    const rank = { absent: 1, present: 2, correct: 3 };
    litActiveSession.rows.forEach((r) => {
      r.word.split('').forEach((ch, idx) => {
        const st = r.statuses[idx];
        if (!litKeyStatusMap[ch] || rank[st] > rank[litKeyStatusMap[ch]]) {
          litKeyStatusMap[ch] = st;
        }
      });
    });
  }

  return (
    <div className="min-h-screen bg-[#001738] flex flex-col items-center relative overflow-x-hidden font-sans pb-12">
      <Snowfall color="#ffffff" snowflakeCount={30} style={{ opacity: 0.2, zIndex: 0 }} />
      {showConfetti && <Confetti width={width} height={height} recycle={false} numberOfPieces={800} gravity={0.2} colors={['#fde047', '#10b981', '#ef4444', '#ffffff']} />}

      <style>{`
        .bg-stars { background-image: radial-gradient(white, rgba(255,255,255,.2) 2px, transparent 4px), radial-gradient(white, rgba(255,255,255,.15) 1px, transparent 3px); background-size: 550px 550px, 350px 350px; }
      `}</style>

      {/* TOP BAR */}
      <div className="w-full bg-blue-950/90 backdrop-blur-md pt-8 pb-4 px-6 rounded-b-[30px] shadow-[0_5px_30px_rgba(0,0,0,0.8)] z-10 sticky top-0 flex justify-between items-center border-b-[3px] border-yellow-500/70">
        <Link to="/" className="text-3xl drop-shadow-[0_0_10px_rgba(234,179,8,0.5)]">🏠</Link>
        <div className="flex flex-col items-end">
          <span className="text-[9px] uppercase tracking-widest text-blue-200/70 font-bold mb-1">Gracz: {currentUser} (Konto wspólne ze śledztwami)</span>
          <div className="bg-gradient-to-r from-yellow-400 to-yellow-600 px-4 py-1 rounded-full flex items-center gap-2 shadow-inner border border-yellow-300">
            <span className="text-xl">💸</span>
            <span className={`text-xl font-black ${balance < 0 ? 'text-red-900' : 'text-blue-950'}`}>{balance} zł</span>
          </div>
        </div>
      </div>

      {view === 'dashboard' && (
        <div className="w-full max-w-5xl px-4 mt-6 z-10 flex flex-col items-center animate-fade-in">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 w-full mb-8">
            <button onClick={() => setView('store')} className="w-full bg-gradient-to-r from-emerald-500 to-emerald-700 text-white font-black text-sm sm:text-base py-5 px-3 rounded-3xl shadow-[0_10px_30px_rgba(16,185,129,0.4)] border border-emerald-400 transform transition-transform hover:scale-[1.02] flex flex-col items-center">
              <span>🎰 ZDRAPKI</span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-100/90 mt-1">Lotto</span>
            </button>
            <button onClick={() => { setShowConfetti(false); setView('keno'); }} className="w-full bg-gradient-to-r from-amber-500 to-orange-600 text-blue-950 font-black text-sm sm:text-base py-5 px-3 rounded-3xl shadow-[0_10px_30px_rgba(245,158,11,0.4)] border border-yellow-300 transform transition-transform hover:scale-[1.02] flex flex-col items-center">
              <span>🎱 KENO</span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-950/90 mt-1">
                Za {formatCountdown(kenoRemainingMs)}
              </span>
            </button>
            <button onClick={() => { setShowConfetti(false); setView('roulette'); }} className="w-full bg-gradient-to-r from-red-600 to-rose-800 text-yellow-200 font-black text-sm sm:text-base py-5 px-3 rounded-3xl shadow-[0_10px_30px_rgba(225,29,72,0.4)] border border-red-400 transform transition-transform hover:scale-[1.02] flex flex-col items-center">
              <span>🎡 RULETKA</span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-yellow-200/90 mt-1">
                {ROULETTE_MIN_STAKE}–{ROULETTE_MAX_STAKE} zł
              </span>
            </button>
            <button onClick={() => { setShowConfetti(false); setView('slots'); }} className="w-full bg-gradient-to-r from-yellow-400 via-amber-500 to-yellow-600 text-slate-950 font-black text-sm sm:text-base py-5 px-3 rounded-3xl shadow-[0_10px_30px_rgba(250,204,21,0.45)] border-2 border-yellow-200 transform transition-transform hover:scale-[1.02] flex flex-col items-center">
              <span>🎰 BANDYTA</span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-900 mt-1">
                Slot 3x3 • Do 50x
              </span>
            </button>
            <button onClick={() => { setShowConfetti(false); setView('safe'); }} className="w-full bg-gradient-to-r from-slate-700 via-slate-800 to-zinc-900 text-amber-200 font-black text-sm sm:text-base py-5 px-3 rounded-3xl shadow-[0_10px_30px_rgba(15,23,42,0.7)] border-2 border-amber-500/50 transform transition-transform hover:scale-[1.02] flex flex-col items-center">
              <span>🔐 SEJF</span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300/90 mt-1">
                Kod 4 cyfry • Do 10x
              </span>
            </button>
            <button onClick={() => { setShowConfetti(false); setView('literalnie'); }} className="w-full bg-gradient-to-r from-teal-500 via-emerald-600 to-cyan-700 text-white font-black text-sm sm:text-base py-5 px-3 rounded-3xl shadow-[0_10px_30px_rgba(20,184,166,0.45)] border-2 border-teal-200/70 transform transition-transform hover:scale-[1.02] flex flex-col items-center">
              <span>🔤 LITERALNIE</span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-teal-100 mt-1">
                Słowo 5 liter • Do 12x
              </span>
            </button>
          </div>

          <h3 className="text-yellow-400 font-bold tracking-widest uppercase mb-4 text-sm bg-black/40 px-6 py-1 rounded-full border border-yellow-500/30">Lobby Kasyna (Gracze)</h3>
          
          <div className="w-full flex flex-col gap-3 mb-8">
            {allUsers.filter(u => u.id !== currentUser).map(u => (
              <div key={u.id} className="bg-white/10 backdrop-blur-md border border-white/20 p-4 rounded-2xl flex justify-between items-center shadow-lg">
                <div>
                  <div className="text-white font-bold text-lg">{u.id}</div>
                  <div className={`font-black text-sm ${u.balance < 0 ? 'text-red-400' : 'text-emerald-400'}`}>Konto: {u.balance} zł</div>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => setTransferTarget(u.id)} className="bg-blue-600/80 hover:bg-blue-500 text-white font-bold px-3 py-2 rounded-xl text-xs uppercase shadow-md">💸 Przelew</button>
                  <button onClick={() => setLoanTarget(u.id)} className="bg-red-600/80 hover:bg-red-500 text-white font-bold px-3 py-2 rounded-xl text-xs uppercase shadow-md">🦈 Pożycz</button>
                </div>
              </div>
            ))}
            {allUsers.length <= 1 && <p className="text-slate-400 text-sm text-center">Brak innych graczy.</p>}
          </div>

          <h3 className="text-red-400 font-bold tracking-widest uppercase mb-4 text-sm bg-black/40 px-6 py-1 rounded-full border border-red-500/30">Aktywne Pożyczki</h3>
          <div className="w-full flex flex-col gap-3">
            {activeLoans.map(loan => (
              <div key={loan.id} className="bg-black/50 border border-slate-600 p-4 rounded-xl text-xs text-slate-300 shadow-inner">
                <div className="flex justify-between font-bold mb-2 text-sm border-b border-slate-700 pb-1">
                  <span className="text-red-400">{loan.lender}</span> ➡️ <span className="text-emerald-400">{loan.borrower}</span>
                </div>
                <div className="flex justify-between"><span>Kwota:</span> <span className="text-white font-bold">{loan.amount} zł</span></div>
                <div className="flex justify-between"><span>Do zwrotu:</span> <span className="text-white font-bold">{loan.totalToRepay} zł ({loan.interestRate}%)</span></div>
                <div className="flex justify-between"><span>Raty:</span> <span className="text-white font-bold">{loan.paidInstallments} / {loan.totalInstallments} (po {loan.installmentAmount} zł)</span></div>
                <div className="flex justify-between"><span>Częstotliwość:</span> <span className="text-white font-bold">co {loan.intervalMs / 60000} min</span></div>
              </div>
            ))}
            {activeLoans.length === 0 && <p className="text-slate-500 text-sm text-center">Brak aktywnych pożyczek.</p>}
          </div>
        </div>
      )}

      {/* MODALE PRZELEWU I POŻYCZKI */}
      {transferTarget && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-slate-800 p-6 rounded-3xl w-full max-w-sm border border-slate-600 shadow-2xl">
            <h3 className="text-white font-bold text-xl mb-4 text-center">Przelew do: <span className="text-blue-400">{transferTarget}</span></h3>
            <input type="number" value={transferAmount} onChange={e => setTransferAmount(e.target.value)} placeholder="Kwota zł" className="w-full bg-slate-900 border border-slate-700 text-white text-center rounded-xl p-3 mb-6 text-xl" />
            <div className="flex gap-3">
              <button onClick={() => setTransferTarget(null)} className="flex-1 bg-slate-700 text-white font-bold py-3 rounded-xl">Anuluj</button>
              <button onClick={executeTransfer} className="flex-1 bg-blue-600 text-white font-bold py-3 rounded-xl">Wyślij</button>
            </div>
          </div>
        </div>
      )}

      {loanTarget && (
        <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-slate-800 p-6 rounded-3xl w-full max-w-sm border border-red-500/50 shadow-[0_0_40px_rgba(220,38,38,0.3)]">
            <h3 className="text-white font-bold text-xl mb-1 text-center">Pożyczka dla: <span className="text-emerald-400">{loanTarget}</span></h3>
            <p className="text-slate-400 text-xs text-center mb-6">Pieniądze zostaną pobrane z Twojego konta i automatycznie ściągane od gracza z odsetkami.</p>
            
            <div className="flex flex-col gap-3 mb-6">
              <label className="text-xs text-slate-300 font-bold uppercase">Kwota pożyczki (zł)</label>
              <input type="number" value={loanData.amount} onChange={e => setLoanData({...loanData, amount: e.target.value})} className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl p-3" />
              
              <label className="text-xs text-slate-300 font-bold uppercase">Oprocentowanie (%)</label>
              <select value={loanData.interest} onChange={e => setLoanData({...loanData, interest: parseInt(e.target.value)})} className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl p-3">
                {[5, 10, 15, 20, 25, 30, 35, 40, 45].map(v => <option key={v} value={v}>{v}%</option>)}
              </select>

              <label className="text-xs text-slate-300 font-bold uppercase">Liczba Rat</label>
              <input type="number" value={loanData.installments} onChange={e => setLoanData({...loanData, installments: parseInt(e.target.value)})} className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl p-3" />

              <label className="text-xs text-slate-300 font-bold uppercase">Rata co ile minut?</label>
              <input type="number" value={loanData.interval} onChange={e => setLoanData({...loanData, interval: parseInt(e.target.value)})} className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl p-3" />
            </div>

            <div className="flex gap-3">
              <button onClick={() => setLoanTarget(null)} className="flex-1 bg-slate-700 text-white font-bold py-3 rounded-xl">Anuluj</button>
              <button onClick={grantLoan} className="flex-1 bg-red-600 hover:bg-red-500 text-white font-bold py-3 rounded-xl">Udziel</button>
            </div>
          </div>
        </div>
      )}

      {/* GRA LITERALNIE (STAWKI 2 ZŁ - 1000 ZŁ) */}
      {view === 'literalnie' && (
        <div className="w-full max-w-2xl px-4 mt-6 z-10 flex flex-col items-center animate-fade-in">
          <button
            onClick={() => { setShowConfetti(false); setView('dashboard'); }}
            className="mb-4 bg-white/10 hover:bg-white/20 text-white/80 px-6 py-2 rounded-full font-bold uppercase tracking-widest text-[10px] transition-colors border border-white/20"
          >
            ← Wróć do Lobby
          </button>

          <div className="w-full bg-gradient-to-b from-teal-500 via-emerald-700 to-slate-900 p-1.5 rounded-[34px] shadow-[0_18px_50px_rgba(0,0,0,0.85)] border-2 border-teal-200/70 mb-6">
            <div className="w-full bg-slate-950/95 rounded-[28px] p-5 sm:p-6 border border-white/10">
              <div className="flex flex-col sm:flex-row justify-between items-center gap-3 border-b border-white/10 pb-4 mb-5">
                <div>
                  <div className="inline-flex items-center gap-2 bg-teal-950/90 border border-teal-400/40 text-teal-200 text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full mb-1.5">
                    <span>🔤</span> Słowna Zagadka • {LITERALNIE_MAX_ATTEMPTS} Próby
                  </div>
                  <h1 className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-teal-200 via-emerald-300 to-yellow-300 italic">
                    LITERALNIE
                  </h1>
                  <p className="text-xs text-slate-300/80 font-mono">
                    Hasło z {LITERALNIE_WORD_LENGTH} liter • Stawki {LITERALNIE_MIN_STAKE}–{LITERALNIE_MAX_STAKE} zł • Wspólne konto
                  </p>
                </div>

                <div className="bg-black/60 border-2 border-teal-400/50 px-4 py-2.5 rounded-2xl text-center">
                  <div className="text-[9px] uppercase tracking-widest text-teal-200/80 font-bold">
                    {litActiveSession ? `Próba ${nextLitAttemptNumber}/${LITERALNIE_MAX_ATTEMPTS}` : 'Mnożnik (1. próba)'}
                  </div>
                  <div className="text-xl font-black font-mono text-yellow-300">
                    {litActiveSession
                      ? `${nextLitMultiplier}x (${Math.round(activeLitStake * nextLitMultiplier)} zł)`
                      : `${LITERALNIE_MULTIPLIERS[1]}x (${validLitStakeForPreview * LITERALNIE_MULTIPLIERS[1]} zł)`}
                  </div>
                </div>
              </div>

              {/* Wynik zakończonej rundy */}
              {litLastOutcome && !litActiveSession && (
                <div
                  className={`rounded-2xl p-4 mb-5 border-2 ${
                    litLastOutcome.won
                      ? 'bg-emerald-950/70 border-emerald-400 text-emerald-100'
                      : 'bg-red-950/60 border-red-500/60 text-red-100'
                  }`}
                >
                  <div className="flex flex-wrap justify-between items-center gap-2 mb-1">
                    <span className="text-xs font-black uppercase tracking-widest">
                      {litLastOutcome.won
                        ? `Odgadnięto w ${litLastOutcome.attemptsUsed}. próbie!`
                        : `Nie udało się odgadnąć po ${litLastOutcome.attemptsUsed} próbach`}
                    </span>
                    <span className="text-xs font-mono font-bold">
                      Hasło: {litLastOutcome.secret}
                    </span>
                  </div>
                  {litLastOutcome.won ? (
                    <div className="text-lg font-black text-yellow-300">
                      WYGRANA: +{litLastOutcome.payout} zł ({litLastOutcome.mult}x ze stawki {litLastOutcome.stake} zł)
                    </div>
                  ) : (
                    <div className="text-xs font-bold uppercase tracking-wider text-red-300">
                      Przegrana stawka: {litLastOutcome.stake} zł
                    </div>
                  )}
                </div>
              )}

              {litActiveSession ? (
                <>
                  {/* Plansza 6 prób x 5 liter */}
                  <div className="bg-black/45 border border-white/10 rounded-2xl p-4 mb-4">
                    <div className="flex flex-wrap justify-between items-center gap-2 mb-3 text-[10px] font-mono text-slate-300">
                      <span>
                        <span className="inline-block w-2.5 h-2.5 rounded-sm bg-emerald-500 mr-1"></span>Dobre miejsce
                      </span>
                      <span>
                        <span className="inline-block w-2.5 h-2.5 rounded-sm bg-amber-400 mr-1"></span>Inne miejsce
                      </span>
                      <span>
                        <span className="inline-block w-2.5 h-2.5 rounded-sm bg-slate-700 mr-1"></span>Brak w słowie
                      </span>
                    </div>

                    <div className="flex flex-col gap-2 mb-4">
                      {Array.from({ length: LITERALNIE_MAX_ATTEMPTS }, (_, rIdx) => {
                        const submittedRow = litActiveSession.rows[rIdx];
                        const isCurrentRow = rIdx === litActiveSession.rows.length;

                        return (
                          <div key={rIdx} className="grid grid-cols-5 gap-2 max-w-xs mx-auto w-full">
                            {Array.from({ length: LITERALNIE_WORD_LENGTH }, (_, cIdx) => {
                              if (submittedRow) {
                                const ch = submittedRow.word[cIdx];
                                const st = submittedRow.statuses[cIdx];
                                const boxStyle =
                                  st === 'correct'
                                    ? 'bg-emerald-600 border-emerald-300 text-white'
                                    : st === 'present'
                                      ? 'bg-amber-500 border-amber-200 text-slate-950'
                                      : 'bg-slate-800 border-slate-600 text-slate-300';
                                return (
                                  <div
                                    key={cIdx}
                                    className={`h-11 rounded-xl border-2 flex items-center justify-center font-black text-lg font-mono ${boxStyle}`}
                                  >
                                    {ch}
                                  </div>
                                );
                              }

                              const typingChar = isCurrentRow ? litCurrentWord[cIdx] || '' : '';
                              return (
                                <div
                                  key={cIdx}
                                  className={`h-11 rounded-xl border-2 flex items-center justify-center font-black text-lg font-mono ${
                                    isCurrentRow
                                      ? 'bg-slate-900 border-teal-300/70 text-white'
                                      : 'bg-black/40 border-white/10 text-slate-600'
                                  }`}
                                >
                                  {typingChar}
                                </div>
                              );
                            })}
                          </div>
                        );
                      })}
                    </div>

                    {/* Ręczne wpisanie + klawiatura literowa */}
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2 mb-3">
                      <input
                        type="text"
                        maxLength={LITERALNIE_WORD_LENGTH}
                        value={litCurrentWord}
                        onChange={(e) => {
                          setLitStatusMsg('');
                          setLitCurrentWord(e.target.value.replace(/[^a-zA-ZąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/g, '').toUpperCase());
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') submitLiteralnieWord();
                        }}
                        placeholder="WPISZ 5 LITER"
                        className="bg-slate-900 border border-teal-300/40 rounded-xl px-3 py-2 text-center font-mono font-black tracking-widest text-white uppercase sm:w-44"
                      />
                      <button
                        type="button"
                        onClick={removeLitLetter}
                        disabled={litCurrentWord.length === 0}
                        className="bg-white/10 hover:bg-white/20 disabled:opacity-40 text-slate-200 font-bold px-3 py-2 rounded-xl text-xs uppercase border border-white/15"
                      >
                        ← Cofnij
                      </button>
                      <button
                        type="button"
                        onClick={submitLiteralnieWord}
                        disabled={litCurrentWord.length !== LITERALNIE_WORD_LENGTH}
                        className={`font-black px-4 py-2 rounded-xl text-xs uppercase tracking-wider border-2 transition-all ${
                          litCurrentWord.length === LITERALNIE_WORD_LENGTH
                            ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 border-emerald-200'
                            : 'bg-black/50 text-white/30 border-white/10 cursor-not-allowed'
                        }`}
                      >
                        Sprawdź słowo
                      </button>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      {LITERALNIE_KEY_ROWS.map((rowKeys, rIdx) => (
                        <div key={rIdx} className="flex flex-wrap justify-center gap-1">
                          {rowKeys.map((k) => {
                            const st = litKeyStatusMap[k];
                            const keyColor =
                              st === 'correct'
                                ? 'bg-emerald-600 text-white border-emerald-300'
                                : st === 'present'
                                  ? 'bg-amber-500 text-slate-950 border-amber-200'
                                  : st === 'absent'
                                    ? 'bg-slate-900 text-slate-500 border-slate-700'
                                    : 'bg-slate-800 hover:bg-slate-700 text-white border-white/15';

                            return (
                              <button
                                key={k}
                                type="button"
                                disabled={litCurrentWord.length >= LITERALNIE_WORD_LENGTH}
                                onClick={() => appendLitLetter(k)}
                                className={`w-7 sm:w-8 h-8 rounded-lg font-black text-xs border transition-colors disabled:opacity-40 ${keyColor}`}
                              >
                                {k}
                              </button>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                /* Wybór stawki (2 zł - 1000 zł) i start rundy */
                <div className="flex flex-col gap-4">
                  <div className="bg-black/40 border border-white/10 rounded-2xl p-3.5 text-xs font-mono text-slate-200">
                    <div className="text-[10px] uppercase tracking-widest text-teal-300 font-bold mb-1.5">
                      Mnożniki za odgadnięcie 5-literowego słowa (stawka {validLitStakeForPreview} zł)
                    </div>
                    <div className="flex flex-wrap gap-2 text-[11px]">
                      {Object.entries(LITERALNIE_MULTIPLIERS).map(([att, mult]) => (
                        <span
                          key={att}
                          className="bg-slate-900 border border-white/10 rounded-lg px-2.5 py-1"
                        >
                          {att}. próba: <strong className="text-emerald-400">{Math.round(validLitStakeForPreview * mult)} zł</strong> ({mult}x)
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] uppercase tracking-widest text-slate-300 font-bold mr-1">
                      Stawka ({LITERALNIE_MIN_STAKE}–{LITERALNIE_MAX_STAKE} zł):
                    </span>
                    {LITERALNIE_STAKES.map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => selectLitPresetStake(amt)}
                        className={`px-3 py-1.5 rounded-xl font-black text-xs border transition-colors ${
                          validLitStakeForPreview === amt
                            ? 'bg-emerald-500 text-blue-950 border-emerald-300'
                            : 'bg-black/50 text-white/80 border-white/15 hover:bg-white/10'
                        }`}
                      >
                        {amt} zł
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2 bg-black/50 border border-white/15 rounded-2xl px-3 py-2">
                      <label
                        htmlFor="lit-stake-input"
                        className="text-[10px] uppercase tracking-widest text-slate-300 font-bold whitespace-nowrap"
                      >
                        Własna stawka:
                      </label>
                      <input
                        id="lit-stake-input"
                        type="number"
                        min={LITERALNIE_MIN_STAKE}
                        max={LITERALNIE_MAX_STAKE}
                        value={litStakeInput}
                        onChange={(e) => handleLitStakeInputChange(e.target.value)}
                        className="w-24 bg-slate-900 border border-white/20 rounded-xl px-2.5 py-1.5 text-white font-black text-sm text-center"
                      />
                      <span className="text-xs font-bold text-yellow-300">zł</span>
                    </div>

                    <button
                      type="button"
                      onClick={startLiteralnieSession}
                      disabled={balance < validLitStakeForPreview}
                      className={`py-3.5 px-6 rounded-2xl font-black text-sm uppercase tracking-widest transition-all border-2 ${
                        balance >= validLitStakeForPreview
                          ? 'bg-teal-400 hover:bg-teal-300 text-slate-950 border-teal-100 shadow-[0_0_20px_rgba(45,212,191,0.45)]'
                          : 'bg-black/50 text-white/30 border-white/10 cursor-not-allowed'
                      }`}
                    >
                      Zagraj za {validLitStakeForPreview} zł
                    </button>
                  </div>
                </div>
              )}

              {litStatusMsg && (
                <p className="mt-4 text-center text-xs font-bold text-yellow-300 bg-black/50 border border-yellow-500/30 rounded-xl py-2.5 px-4">
                  {litStatusMsg}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* GRA SEJF / ZŁAMANIE SZYFRU (STAWKI 2 ZŁ - 1000 ZŁ) */}
      {view === 'safe' && (
        <div className="w-full max-w-2xl px-4 mt-6 z-10 flex flex-col items-center animate-fade-in">
          <button
            onClick={() => { setShowConfetti(false); setView('dashboard'); }}
            className="mb-4 bg-white/10 hover:bg-white/20 text-white/80 px-6 py-2 rounded-full font-bold uppercase tracking-widest text-[10px] transition-colors border border-white/20"
          >
            ← Wróć do Lobby
          </button>

          <div className="w-full bg-gradient-to-b from-slate-700 via-slate-800 to-zinc-900 p-1.5 rounded-[34px] shadow-[0_18px_50px_rgba(0,0,0,0.85)] border-2 border-amber-400/60 mb-6">
            <div className="w-full bg-slate-950/95 rounded-[28px] p-5 sm:p-6 border border-white/10">
              <div className="flex flex-col sm:flex-row justify-between items-center gap-3 border-b border-white/10 pb-4 mb-5">
                <div>
                  <div className="inline-flex items-center gap-2 bg-amber-950/80 border border-amber-500/40 text-amber-300 text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full mb-1.5">
                    <span>🔐</span> Logika i Dedukcja • {SAFE_MAX_ATTEMPTS} Próby
                  </div>
                  <h1 className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-yellow-400 to-amber-500 italic">
                    SEJF: ZŁAMANIE SZYFRU
                  </h1>
                  <p className="text-xs text-slate-300/80 font-mono">
                    4 różne cyfry (1–6) • Stawki {SAFE_MIN_STAKE}–{SAFE_MAX_STAKE} zł • Wspólne konto
                  </p>
                </div>

                <div className="bg-black/60 border-2 border-amber-400/50 px-4 py-2.5 rounded-2xl text-center">
                  <div className="text-[9px] uppercase tracking-widest text-amber-300/80 font-bold">
                    {safeActiveSession ? `Próba ${nextSafeAttemptNumber}/${SAFE_MAX_ATTEMPTS}` : 'Mnożnik (1. próba)'}
                  </div>
                  <div className="text-xl font-black font-mono text-emerald-400">
                    {safeActiveSession
                      ? `${nextSafeMultiplier}x (${Math.round(activeSafeStake * nextSafeMultiplier)} zł)`
                      : `${SAFE_MULTIPLIERS_BY_ATTEMPT[1]}x (${validSafeStakeForPreview * SAFE_MULTIPLIERS_BY_ATTEMPT[1]} zł)`}
                  </div>
                </div>
              </div>

              {safeLastOutcome && !safeActiveSession && (
                <div
                  className={`rounded-2xl p-4 mb-5 border-2 ${
                    safeLastOutcome.cracked
                      ? 'bg-emerald-950/70 border-emerald-400 text-emerald-100'
                      : 'bg-red-950/60 border-red-500/60 text-red-100'
                  }`}
                >
                  <div className="flex flex-wrap justify-between items-center gap-2 mb-1">
                    <span className="text-xs font-black uppercase tracking-widest">
                      {safeLastOutcome.cracked
                        ? `Sejf otwarty w ${safeLastOutcome.attemptsUsed}. próbie!`
                        : `Sejf zablokowany po ${safeLastOutcome.attemptsUsed} próbach`}
                    </span>
                    <span className="text-xs font-mono font-bold">
                      Kod: {safeLastOutcome.secret.join(' ')}
                    </span>
                  </div>
                  {safeLastOutcome.cracked ? (
                    <div className="text-lg font-black text-yellow-300">
                      WYGRANA: +{safeLastOutcome.payout} zł ({safeLastOutcome.mult}x ze stawki {safeLastOutcome.stake} zł)
                    </div>
                  ) : (
                    <div className="text-xs font-bold uppercase tracking-wider text-red-300">
                      Nie udało się złamać szyfru (stawka: {safeLastOutcome.stake} zł)
                    </div>
                  )}
                </div>
              )}

              {safeActiveSession ? (
                <>
                  <div className="bg-black/50 border border-amber-400/30 rounded-2xl p-4 mb-4">
                    <div className="flex justify-between items-center mb-3">
                      <span className="text-[10px] uppercase tracking-widest text-amber-300 font-bold">
                        Wpisz 4 różne cyfry (1–6) • Próba {nextSafeAttemptNumber} z {SAFE_MAX_ATTEMPTS}
                      </span>
                      <span className="text-[10px] font-mono text-emerald-300 font-bold">
                        Za ten ruch: {nextSafeMultiplier}x = {Math.round(activeSafeStake * nextSafeMultiplier)} zł
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-2.5 mb-4">
                      {Array.from({ length: SAFE_CODE_LENGTH }, (_, idx) => {
                        const d = safeCurrentGuess[idx];
                        return (
                          <div
                            key={idx}
                            className={`h-14 rounded-xl border-2 flex items-center justify-center text-2xl font-black font-mono ${
                              typeof d === 'number'
                                ? 'bg-amber-400/20 border-amber-300 text-yellow-200 shadow-inner'
                                : 'bg-slate-900/90 border-white/15 text-slate-600'
                            }`}
                          >
                            {typeof d === 'number' ? d : '•'}
                          </div>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-3">
                      {SAFE_DIGITS.map((digit) => {
                        const alreadyUsed = safeCurrentGuess.includes(digit);
                        return (
                          <button
                            key={digit}
                            type="button"
                            disabled={alreadyUsed || safeCurrentGuess.length >= SAFE_CODE_LENGTH}
                            onClick={() => appendSafeDigit(digit)}
                            className={`h-11 rounded-xl font-black text-base border transition-all ${
                              alreadyUsed
                                ? 'bg-amber-500/20 text-amber-200/50 border-amber-400/30 cursor-not-allowed'
                                : 'bg-slate-800 hover:bg-slate-700 text-white border-white/20 disabled:opacity-40'
                            }`}
                          >
                            {digit}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={removeLastSafeDigit}
                        disabled={safeCurrentGuess.length === 0}
                        className="flex-1 bg-white/10 hover:bg-white/20 disabled:opacity-40 text-slate-200 font-bold py-2.5 rounded-xl text-xs uppercase tracking-wider border border-white/15"
                      >
                        ← Cofnij cyfrę
                      </button>
                      <button
                        type="button"
                        onClick={submitSafeGuess}
                        disabled={safeCurrentGuess.length !== SAFE_CODE_LENGTH}
                        className={`flex-[2] font-black py-2.5 rounded-xl text-xs uppercase tracking-widest border-2 transition-all ${
                          safeCurrentGuess.length === SAFE_CODE_LENGTH
                            ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 border-emerald-200 shadow-[0_0_16px_rgba(16,185,129,0.4)]'
                            : 'bg-black/50 text-white/30 border-white/10 cursor-not-allowed'
                        }`}
                      >
                        Sprawdź kod
                      </button>
                    </div>
                  </div>

                  <div className="bg-black/40 border border-white/10 rounded-2xl p-3.5">
                    <div className="text-[10px] uppercase tracking-widest text-slate-300 font-bold mb-2">
                      Dziennik prób ({safeActiveSession.guesses.length}/{SAFE_MAX_ATTEMPTS})
                    </div>
                    {safeActiveSession.guesses.length === 0 ? (
                      <p className="text-xs text-slate-400 font-mono">
                        Brak prób. Po każdej próbie zobaczysz, ile cyfr jest na dobrym miejscu, a ile w szyfrze na złym.
                      </p>
                    ) : (
                      <div className="flex flex-col gap-2">
                        {safeActiveSession.guesses.map((g) => (
                          <div
                            key={g.attempt}
                            className="flex flex-wrap items-center justify-between gap-2 bg-slate-900/90 border border-white/10 rounded-xl px-3 py-2 text-xs font-mono"
                          >
                            <span className="text-slate-400 font-bold">#{g.attempt}</span>
                            <span className="text-base font-black tracking-widest text-yellow-300">
                              {g.code.join(' ')}
                            </span>
                            <span className="text-emerald-300 font-bold">
                              Na miejscu: {g.exact}
                            </span>
                            <span className="text-amber-300 font-bold">
                              W szyfrze: {g.misplaced}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="flex flex-col gap-4">
                  <div className="bg-black/40 border border-white/10 rounded-2xl p-3.5 text-xs font-mono text-slate-200">
                    <div className="text-[10px] uppercase tracking-widest text-amber-300 font-bold mb-1.5">
                      Mnożniki za złamanie szyfru (stawka {validSafeStakeForPreview} zł)
                    </div>
                    <div className="flex flex-wrap gap-2 text-[11px]">
                      {Object.entries(SAFE_MULTIPLIERS_BY_ATTEMPT).map(([att, mult]) => (
                        <span
                          key={att}
                          className="bg-slate-900 border border-white/10 rounded-lg px-2.5 py-1"
                        >
                          {att}. próba: <strong className="text-emerald-400">{Math.round(validSafeStakeForPreview * mult)} zł</strong> ({mult}x)
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] uppercase tracking-widest text-slate-300 font-bold mr-1">
                      Stawka ({SAFE_MIN_STAKE}–{SAFE_MAX_STAKE} zł):
                    </span>
                    {SAFE_STAKES.map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => selectSafePresetStake(amt)}
                        className={`px-3 py-1.5 rounded-xl font-black text-xs border transition-colors ${
                          validSafeStakeForPreview === amt
                            ? 'bg-emerald-500 text-blue-950 border-emerald-300'
                            : 'bg-black/50 text-white/80 border-white/15 hover:bg-white/10'
                        }`}
                      >
                        {amt} zł
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2 bg-black/50 border border-white/15 rounded-2xl px-3 py-2">
                      <label
                        htmlFor="safe-stake-input"
                        className="text-[10px] uppercase tracking-widest text-slate-300 font-bold whitespace-nowrap"
                      >
                        Własna stawka:
                      </label>
                      <input
                        id="safe-stake-input"
                        type="number"
                        min={SAFE_MIN_STAKE}
                        max={SAFE_MAX_STAKE}
                        value={safeStakeInput}
                        onChange={(e) => handleSafeStakeInputChange(e.target.value)}
                        className="w-24 bg-slate-900 border border-white/20 rounded-xl px-2.5 py-1.5 text-white font-black text-sm text-center"
                      />
                      <span className="text-xs font-bold text-yellow-300">zł</span>
                    </div>

                    <button
                      type="button"
                      onClick={startSafeSession}
                      disabled={balance < validSafeStakeForPreview}
                      className={`py-3.5 px-6 rounded-2xl font-black text-sm uppercase tracking-widest transition-all border-2 ${
                        balance >= validSafeStakeForPreview
                          ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 border-amber-200 shadow-[0_0_20px_rgba(251,191,36,0.45)]'
                          : 'bg-black/50 text-white/30 border-white/10 cursor-not-allowed'
                      }`}
                    >
                      Otwórz sejf za {validSafeStakeForPreview} zł
                    </button>
                  </div>
                </div>
              )}

              {safeStatusMsg && (
                <p className="mt-4 text-center text-xs font-bold text-yellow-300 bg-black/50 border border-yellow-500/30 rounded-xl py-2.5 px-4">
                  {safeStatusMsg}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* GRA JEDNORĘKI BANDYTA (STAWKI 2 ZŁ - 1000 ZŁ) */}
      {view === 'slots' && (
        <div className="w-full max-w-2xl px-4 mt-6 z-10 flex flex-col items-center animate-fade-in">
          <button
            onClick={() => { setShowConfetti(false); setView('dashboard'); }}
            className="mb-4 bg-white/10 hover:bg-white/20 text-white/80 px-6 py-2 rounded-full font-bold uppercase tracking-widest text-[10px] transition-colors border border-white/20"
          >
            ← Wróć do Lobby
          </button>

          <div className="w-full bg-gradient-to-b from-amber-500 via-yellow-600 to-amber-800 p-1.5 rounded-[34px] shadow-[0_18px_50px_rgba(0,0,0,0.85)] border-2 border-yellow-200/80 mb-6">
            <div className="w-full bg-slate-950/95 rounded-[28px] p-5 sm:p-6 border border-amber-300/40">
              <div className="flex flex-col sm:flex-row justify-between items-center gap-3 border-b border-amber-400/25 pb-4 mb-5">
                <div>
                  <div className="inline-flex items-center gap-2 bg-red-950/90 border border-red-500/50 text-amber-300 text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full mb-1.5">
                    <span>✨</span> VIP Świąteczny Automat <span>✨</span>
                  </div>
                  <h1 className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-200 via-amber-400 to-yellow-500 italic tracking-tight">
                    JEDNORĘKI BANDYTA
                  </h1>
                  <p className="text-xs text-slate-300/80 font-mono">
                    Środkowa linia wypłat • Stawki {SLOTS_MIN_STAKE}–{SLOTS_MAX_STAKE} zł • Wspólne konto
                  </p>
                </div>
                <div className="bg-gradient-to-b from-slate-900 to-black border-2 border-amber-400/60 px-4 py-2.5 rounded-2xl text-center shadow-inner">
                  <div className="text-[9px] uppercase tracking-widest text-amber-300/80 font-bold">
                    {slotsSpinning ? 'Bębny w ruchu' : 'Max wygrana'}
                  </div>
                  <div className="text-xl font-black font-mono text-emerald-400">
                    {validSlotsStakeForPreview * 50} zł
                  </div>
                </div>
              </div>

              <div className="relative bg-gradient-to-b from-slate-900 via-[#07132b] to-slate-950 border-4 border-amber-500/70 rounded-2xl p-3 sm:p-4 mb-5 shadow-[inset_0_0_30px_rgba(0,0,0,0.9)]">
                <div className="hidden sm:flex items-center justify-between absolute left-1 right-1 top-1/2 -translate-y-1/2 pointer-events-none z-20">
                  <span className="w-3.5 h-3.5 rounded-full bg-yellow-300 border-2 border-red-600 shadow-[0_0_10px_rgba(253,224,71,0.9)]"></span>
                  <div className="flex-1 h-[2px] bg-gradient-to-r from-yellow-400/60 via-amber-300/80 to-yellow-400/60 mx-1"></div>
                  <span className="w-3.5 h-3.5 rounded-full bg-yellow-300 border-2 border-red-600 shadow-[0_0_10px_rgba(253,224,71,0.9)]"></span>
                </div>

                <div className="grid grid-cols-3 gap-2 sm:gap-3 relative z-10">
                  {slotsGrid.map((row, rIdx) =>
                    row.map((sym, cIdx) => {
                      const isPayline = rIdx === 1;
                      const isWinningPayline =
                        isPayline && !slotsSpinning && slotsLastResult?.won;

                      return (
                        <div
                          key={`${rIdx}-${cIdx}`}
                          className={`h-20 sm:h-24 rounded-xl border-2 flex flex-col items-center justify-center transition-all select-none ${
                            isWinningPayline
                              ? 'bg-gradient-to-b from-emerald-500/30 to-amber-500/30 border-yellow-300 shadow-[0_0_18px_rgba(250,204,21,0.55)] scale-[1.02]'
                              : isPayline
                                ? `bg-gradient-to-b ${sym.accent} shadow-md`
                                : 'bg-black/55 border-white/10 opacity-65'
                          }`}
                        >
                          <span
                            className={`text-3xl sm:text-4xl leading-none ${
                              slotsSpinning ? 'animate-bounce' : ''
                            }`}
                          >
                            {sym.icon}
                          </span>
                          {isPayline && (
                            <span className="text-[9px] font-black uppercase tracking-wider text-yellow-200/90 mt-1">
                              {sym.label}
                            </span>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {slotsLastResult && !slotsSpinning && (
                <div
                  className={`rounded-2xl p-4 mb-5 border-2 ${
                    slotsLastResult.won
                      ? 'bg-emerald-950/70 border-emerald-400 text-emerald-100'
                      : 'bg-slate-900/80 border-slate-700 text-slate-300'
                  }`}
                >
                  <div className="flex flex-wrap justify-between items-center gap-2 mb-1">
                    <span className="text-xs font-black uppercase tracking-widest">
                      Linia: {slotsLastResult.middleRow.map((s) => s.icon).join(' ')}
                    </span>
                    <span className="text-xs font-mono font-bold text-slate-300">
                      Stawka: {slotsLastResult.stake} zł
                    </span>
                  </div>
                  {slotsLastResult.won ? (
                    <div className="text-lg font-black text-yellow-300">
                      WYGRANA: +{slotsLastResult.payout} zł (dopisna do wspólnego salda!)
                    </div>
                  ) : (
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      {slotsLastResult.reason}
                    </div>
                  )}
                </div>
              )}

              <div className="bg-black/45 border border-white/10 rounded-2xl p-3.5 mb-5">
                <div className="text-[10px] uppercase tracking-widest text-amber-300/90 font-bold mb-2">
                  Tabela wypłat na środkowej linii (stawka {validSlotsStakeForPreview} zł)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] font-mono">
                  {SLOT_SYMBOLS.map((sym) => (
                    <div
                      key={sym.id}
                      className="bg-slate-900/90 border border-white/10 rounded-xl px-2.5 py-1.5 flex items-center justify-between text-slate-200"
                    >
                      <span>
                        3x {sym.icon} <span className="text-[10px] text-amber-300">({sym.mult3}x)</span>
                      </span>
                      <strong className="text-emerald-400">
                        {Math.round(validSlotsStakeForPreview * sym.mult3)} zł
                      </strong>
                    </div>
                  ))}
                </div>
                <div className="text-[10px] font-mono text-yellow-200/80 mt-2">
                  Bonus ⭐ na środkowej linii: 1x ⭐ ={' '}
                  <strong>{Math.max(1, Math.round(validSlotsStakeForPreview * 0.5))} zł</strong> • 2x ⭐ ={' '}
                  <strong>{validSlotsStakeForPreview * 2} zł</strong>
                </div>
              </div>

              <div className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] uppercase tracking-widest text-slate-300 font-bold mr-1">
                    Stawka ({SLOTS_MIN_STAKE}–{SLOTS_MAX_STAKE} zł):
                  </span>
                  {SLOTS_STAKES.map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      disabled={slotsSpinning}
                      onClick={() => selectSlotsPresetStake(amt)}
                      className={`px-3 py-1.5 rounded-xl font-black text-xs border transition-colors ${
                        validSlotsStakeForPreview === amt
                          ? 'bg-emerald-500 text-blue-950 border-emerald-300'
                          : 'bg-black/50 text-white/80 border-white/15 hover:bg-white/10 disabled:opacity-40'
                      }`}
                    >
                      {amt} zł
                    </button>
                  ))}
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2 bg-black/50 border border-white/15 rounded-2xl px-3 py-2">
                    <label
                      htmlFor="slots-stake-input"
                      className="text-[10px] uppercase tracking-widest text-slate-300 font-bold whitespace-nowrap"
                    >
                      Własna stawka:
                    </label>
                    <input
                      id="slots-stake-input"
                      type="number"
                      min={SLOTS_MIN_STAKE}
                      max={SLOTS_MAX_STAKE}
                      value={slotsStakeInput}
                      disabled={slotsSpinning}
                      onChange={(e) => handleSlotsStakeInputChange(e.target.value)}
                      className="w-24 bg-slate-900 border border-white/20 rounded-xl px-2.5 py-1.5 text-white font-black text-sm text-center"
                    />
                    <span className="text-xs font-bold text-yellow-300">zł</span>
                  </div>

                  <button
                    type="button"
                    onClick={spinSlotMachine}
                    disabled={slotsSpinning || balance < validSlotsStakeForPreview}
                    className={`py-3.5 px-7 rounded-2xl font-black text-sm uppercase tracking-widest transition-all border-2 ${
                      !slotsSpinning && balance >= validSlotsStakeForPreview
                        ? 'bg-gradient-to-r from-yellow-300 via-amber-400 to-yellow-500 hover:brightness-105 text-slate-950 border-yellow-100 shadow-[0_0_24px_rgba(250,204,21,0.5)]'
                        : 'bg-black/50 text-white/30 border-white/10 cursor-not-allowed'
                    }`}
                  >
                    {slotsSpinning ? 'Kręcenie...' : `SPIN za ${validSlotsStakeForPreview} zł`}
                  </button>
                </div>
              </div>

              {slotsStatusMsg && (
                <p className="mt-4 text-center text-xs font-bold text-yellow-300 bg-black/50 border border-yellow-500/30 rounded-xl py-2.5 px-4">
                  {slotsStatusMsg}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* GRA RULETKA (STAWKI 2 ZŁ - 1000 ZŁ) */}
      {view === 'roulette' && (
        <div className="w-full max-w-2xl px-4 mt-6 z-10 flex flex-col items-center animate-fade-in">
          <button
            onClick={() => { setShowConfetti(false); setView('dashboard'); }}
            className="mb-4 bg-white/10 hover:bg-white/20 text-white/80 px-6 py-2 rounded-full font-bold uppercase tracking-widest text-[10px] transition-colors border border-white/20"
          >
            ← Wróć do Lobby
          </button>

          <div className="w-full bg-blue-950/80 backdrop-blur-md border-2 border-yellow-500/60 rounded-3xl p-5 sm:p-6 shadow-2xl mb-6">
            <div className="flex flex-col sm:flex-row justify-between items-center gap-3 border-b border-white/10 pb-4 mb-5">
              <div>
                <h1 className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-red-400 via-yellow-300 to-amber-500 italic">
                  ŚWIĄTECZNA RULETKA
                </h1>
                <p className="text-xs text-blue-200/80 font-mono">
                  Liczby 0–36 • Kolory, Parzyste/Nieparzyste, 1–18/19–36 (2x) lub Numer (36x)
                </p>
              </div>
              <div
                className={`w-16 h-16 rounded-2xl border-2 flex flex-col items-center justify-center font-black shadow-xl ${
                  displayedRouletteColor === 'red'
                    ? 'bg-red-600 border-red-300 text-white'
                    : displayedRouletteColor === 'black'
                      ? 'bg-slate-900 border-slate-400 text-white'
                      : displayedRouletteColor === 'green'
                        ? 'bg-emerald-600 border-emerald-300 text-white'
                        : 'bg-black/50 border-yellow-400/50 text-yellow-300'
                }`}
              >
                <span className="text-[9px] uppercase tracking-wider opacity-80">
                  {rouletteSpinning ? 'LOS...' : 'WYNIK'}
                </span>
                <span className="text-2xl font-mono leading-none">
                  {typeof displayedRouletteNum === 'number' ? displayedRouletteNum : '—'}
                </span>
              </div>
            </div>

            {rouletteLastSpin && !rouletteSpinning && (
              <div
                className={`rounded-2xl p-4 mb-5 border-2 ${
                  rouletteLastSpin.won
                    ? 'bg-emerald-950/70 border-emerald-400 text-emerald-100'
                    : 'bg-slate-900/80 border-slate-600 text-slate-300'
                }`}
              >
                <div className="flex justify-between items-center mb-1">
                  <span className="text-xs font-black uppercase tracking-widest">
                    Wylosowano: {rouletteLastSpin.drawnNum} ({rouletteLastSpin.colorLabel})
                  </span>
                  <span className="text-xs font-mono font-bold">Zakład: {rouletteLastSpin.betLabel}</span>
                </div>
                {rouletteLastSpin.won ? (
                  <div className="text-lg font-black text-yellow-300">
                    WYGRANA: +{rouletteLastSpin.payout} zł (dopisna do wspólnego salda!)
                  </div>
                ) : (
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Przegrana stawka: {rouletteLastSpin.stake} zł
                  </div>
                )}
              </div>
            )}

            <div className="mb-4">
              <div className="text-[10px] uppercase tracking-widest text-blue-200/80 font-bold mb-2">
                Wybierz rodzaj zakładu:
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-3">
                {rouletteQuickBets.map((b) => {
                  const isActive = rouletteBetType === b.id;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      disabled={rouletteSpinning}
                      onClick={() => { setRouletteStatusMsg(''); setRouletteBetType(b.id); }}
                      className={`py-2.5 px-3 rounded-xl font-black text-xs uppercase tracking-wider border transition-all ${
                        isActive
                          ? b.activeClass
                          : 'bg-black/40 text-blue-100 border-white/15 hover:bg-white/10 disabled:opacity-40'
                      }`}
                    >
                      {b.label}
                    </button>
                  );
                })}
              </div>

              <div className="bg-black/35 border border-white/10 rounded-2xl p-3">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-[10px] uppercase tracking-widest text-yellow-300 font-bold">
                    Lub obstaw konkretny numer (36x): {rouletteBetType === 'number' ? `Wybrany: ${rouletteBetNumber}` : 'nieaktywny'}
                  </span>
                  {rouletteBetType === 'number' && (
                    <span className="text-[10px] font-mono text-emerald-300 font-bold">
                      Potencjalna wygrana: {validRouletteStakeForPreview * 36} zł
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-7 sm:grid-cols-10 gap-1">
                  {Array.from({ length: 37 }, (_, n) => n).map((n) => {
                    const color = getRouletteColor(n);
                    const isSelectedNum = rouletteBetType === 'number' && rouletteBetNumber === n;
                    const colorClasses =
                      color === 'green'
                        ? 'bg-emerald-700/80 text-white border-emerald-400/40'
                        : color === 'red'
                          ? 'bg-red-700/80 text-white border-red-400/40'
                          : 'bg-slate-900/90 text-slate-100 border-slate-500/40';

                    return (
                      <button
                        key={n}
                        type="button"
                        disabled={rouletteSpinning}
                        onClick={() => {
                          setRouletteStatusMsg('');
                          setRouletteBetType('number');
                          setRouletteBetNumber(n);
                        }}
                        className={`h-8 rounded-lg font-black text-xs border transition-all ${colorClasses} ${
                          isSelectedNum ? 'ring-2 ring-yellow-300 scale-105 z-10' : 'opacity-85 hover:opacity-100'
                        }`}
                      >
                        {n}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-4 mb-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] uppercase tracking-widest text-blue-200/80 font-bold mr-1">
                  Stawka ({ROULETTE_MIN_STAKE}–{ROULETTE_MAX_STAKE} zł):
                </span>
                {ROULETTE_STAKES.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    disabled={rouletteSpinning}
                    onClick={() => selectRoulettePresetStake(amt)}
                    className={`px-3 py-1.5 rounded-xl font-black text-xs border transition-colors ${
                      validRouletteStakeForPreview === amt
                        ? 'bg-emerald-500 text-blue-950 border-emerald-300'
                        : 'bg-black/40 text-white/80 border-white/15 hover:bg-white/10 disabled:opacity-40'
                    }`}
                  >
                    {amt} zł
                  </button>
                ))}
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2 bg-black/40 border border-white/15 rounded-2xl px-3 py-2">
                  <label htmlFor="roulette-stake-input" className="text-[10px] uppercase tracking-widest text-blue-200/80 font-bold whitespace-nowrap">
                    Własna stawka:
                  </label>
                  <input
                    id="roulette-stake-input"
                    type="number"
                    min={ROULETTE_MIN_STAKE}
                    max={ROULETTE_MAX_STAKE}
                    value={rouletteStakeInput}
                    disabled={rouletteSpinning}
                    onChange={(e) => handleRouletteStakeInputChange(e.target.value)}
                    className="w-24 bg-slate-900 border border-white/20 rounded-xl px-2.5 py-1.5 text-white font-black text-sm text-center"
                  />
                  <span className="text-xs font-bold text-yellow-300">zł</span>
                </div>

                <button
                  type="button"
                  onClick={spinRoulette}
                  disabled={rouletteSpinning || balance < validRouletteStakeForPreview}
                  className={`py-3 px-6 rounded-2xl font-black text-sm uppercase tracking-widest transition-all border-2 ${
                    !rouletteSpinning && balance >= validRouletteStakeForPreview
                      ? 'bg-yellow-400 hover:bg-yellow-300 text-blue-950 border-yellow-200 shadow-[0_0_20px_rgba(250,204,21,0.4)]'
                      : 'bg-black/50 text-white/30 border-white/10 cursor-not-allowed'
                  }`}
                >
                  {rouletteSpinning ? 'Kręcenie...' : `Zakręć za ${validRouletteStakeForPreview} zł`}
                </button>
              </div>
            </div>

            {rouletteStatusMsg && (
              <p className="mt-4 text-center text-xs font-bold text-yellow-300 bg-black/40 border border-yellow-500/30 rounded-xl py-2.5 px-4">
                {rouletteStatusMsg}
              </p>
            )}

            {rouletteHistory.length > 0 && (
              <div className="mt-5 pt-4 border-t border-white/10">
                <div className="text-[10px] uppercase tracking-widest text-blue-200/70 font-bold mb-2">
                  Ostatnie wyniki ruletki
                </div>
                <div className="flex flex-wrap gap-2">
                  {rouletteHistory.map((item) => (
                    <span
                      key={item.id}
                      className={`px-2.5 py-1 rounded-full text-xs font-black font-mono border ${
                        item.color === 'red'
                          ? 'bg-red-700/80 text-white border-red-400/50'
                          : item.color === 'black'
                            ? 'bg-slate-900 text-white border-slate-500/50'
                            : 'bg-emerald-700/80 text-white border-emerald-400/50'
                      }`}
                    >
                      {item.drawnNum} {item.won ? `(+${item.payout} zł)` : ''}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* GRA KENO (LOSOWANIA CO 1:30 MIN, STAWKI 2 ZŁ - 1000 ZŁ) */}
      {view === 'keno' && (
        <div className="w-full max-w-2xl px-4 mt-6 z-10 flex flex-col items-center animate-fade-in">
          <button
            onClick={() => { setShowConfetti(false); setView('dashboard'); }}
            className="mb-4 bg-white/10 hover:bg-white/20 text-white/80 px-6 py-2 rounded-full font-bold uppercase tracking-widest text-[10px] transition-colors border border-white/20"
          >
            ← Wróć do Lobby
          </button>

          <div className="w-full bg-blue-950/80 backdrop-blur-md border-2 border-yellow-500/60 rounded-3xl p-5 sm:p-6 shadow-2xl mb-6">
            <div className="flex flex-col sm:flex-row justify-between items-center gap-3 border-b border-white/10 pb-4 mb-5">
              <div>
                <h1 className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-300 to-amber-500 italic">
                  ŚWIĄTECZNE KENO
                </h1>
                <p className="text-xs text-blue-200/80 font-mono">
                  Runda #{kenoRoundId} • Wybierz 1–{KENO_MAX_PICKS} z {KENO_POOL_SIZE} liczb • Stawki {KENO_MIN_STAKE}–{KENO_MAX_STAKE} zł • Losowanie co 1:30 min
                </p>
              </div>
              <div className="bg-black/50 border border-yellow-400/50 px-4 py-2 rounded-2xl text-center">
                <div className="text-[9px] uppercase tracking-widest text-yellow-300/80 font-bold">Kolejne losowanie za</div>
                <div className="text-2xl font-black font-mono text-yellow-400">{formatCountdown(kenoRemainingMs)}</div>
              </div>
            </div>

            <div className="bg-black/40 border border-white/10 rounded-2xl p-4 mb-5">
              <div className="text-[10px] uppercase tracking-widest text-blue-200/70 font-bold mb-2">
                Ostatnie losowanie (20 liczb z puli 1–70)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {kenoLastDrawnNumbers.map((n) => (
                  <span
                    key={n}
                    className="w-7 h-7 rounded-full bg-gradient-to-br from-yellow-300 to-amber-500 text-blue-950 font-black text-xs flex items-center justify-center shadow"
                  >
                    {n}
                  </span>
                ))}
              </div>
            </div>

            {kenoLastResult && (
              <div
                className={`rounded-2xl p-4 mb-5 border-2 ${
                  kenoLastResult.payout > 0
                    ? 'bg-emerald-950/70 border-emerald-400 text-emerald-100'
                    : 'bg-slate-900/80 border-slate-600 text-slate-300'
                }`}
              >
                <div className="flex justify-between items-center mb-2">
                  <span className="font-black uppercase text-xs tracking-widest">
                    Wynik rundy #{kenoLastResult.roundId}
                  </span>
                  <span className="font-black text-sm">
                    Trafienia: {kenoLastResult.hits.length} / {kenoLastResult.picked.length}
                  </span>
                </div>
                <p className="text-xs font-mono mb-2">
                  Twoje liczby: {kenoLastResult.picked.join(', ')}
                </p>
                <p className="text-xs font-mono mb-3">
                  Trafione: {kenoLastResult.hits.length > 0 ? kenoLastResult.hits.join(', ') : 'brak'}
                </p>
                {kenoLastResult.payout > 0 ? (
                  <div className="text-lg font-black text-yellow-300">
                    WYGRANA: +{kenoLastResult.payout} zł (dopisna do wspólnego salda!)
                  </div>
                ) : (
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Brak wygranej w tej rundzie (stawka: {kenoLastResult.stake} zł)
                  </div>
                )}
              </div>
            )}

            {kenoActiveTicket && (
              <div className="bg-amber-500/15 border-2 border-amber-400 rounded-2xl p-4 mb-5 text-amber-100">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-xs font-black uppercase tracking-widest text-amber-300">
                    Kupon aktywny na rundę #{kenoActiveTicket.roundId}
                  </span>
                  <span className="text-xs font-mono font-bold">Stawka: {kenoActiveTicket.stake} zł</span>
                </div>
                <div className="text-xs font-mono">
                  Wybrane liczby ({kenoActiveTicket.picked.length}): {kenoActiveTicket.picked.join(', ')}
                </div>
              </div>
            )}

            <div className="flex justify-between items-center mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-blue-200">
                Wybrane: {kenoSelectedNumbers.length}/{KENO_MAX_PICKS}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={pickRandomKenoNumbers}
                  disabled={!!kenoActiveTicket}
                  className="bg-white/10 hover:bg-white/20 disabled:opacity-40 text-yellow-300 text-[10px] font-bold uppercase tracking-widest px-3 py-1.5 rounded-lg border border-white/20"
                >
                  🎲 Chybił-Trafił
                </button>
                <button
                  type="button"
                  onClick={() => { setKenoStatusMsg(''); setKenoSelectedNumbers([]); }}
                  disabled={!!kenoActiveTicket}
                  className="bg-white/10 hover:bg-white/20 disabled:opacity-40 text-slate-300 text-[10px] font-bold uppercase tracking-widest px-3 py-1.5 rounded-lg border border-white/20"
                >
                  Wyczyść
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 sm:grid-cols-10 gap-1.5 mb-5">
              {Array.from({ length: KENO_POOL_SIZE }, (_, idx) => idx + 1).map((num) => {
                const isPicked = kenoSelectedNumbers.includes(num);
                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => toggleKenoNumber(num)}
                    disabled={!!kenoActiveTicket}
                    className={`h-9 rounded-lg font-black text-xs transition-all border ${
                      isPicked
                        ? 'bg-yellow-400 text-blue-950 border-yellow-200 shadow-[0_0_12px_rgba(250,204,21,0.5)] scale-105'
                        : 'bg-black/40 hover:bg-blue-900/60 text-blue-100 border-white/15 disabled:opacity-50'
                    }`}
                  >
                    {num}
                  </button>
                );
              })}
            </div>

            {kenoSelectedNumbers.length > 0 && (
              <div className="bg-black/35 border border-white/10 rounded-xl p-3 mb-5">
                <div className="text-[10px] uppercase tracking-widest text-yellow-300/90 font-bold mb-2">
                  Tabela wypłat dla {kenoSelectedNumbers.length} liczb (stawka podglądu {validStakeForPreview} zł)
                </div>
                <div className="flex flex-wrap gap-2 text-[11px] font-mono">
                  {Object.entries(selectedPayoutRow)
                    .filter(([, mult]) => mult > 0)
                    .map(([hits, mult]) => (
                      <span
                        key={hits}
                        className="bg-blue-900/60 border border-blue-400/30 text-blue-100 px-2.5 py-1 rounded-lg"
                      >
                        {hits} traf.: <strong>{Math.round(validStakeForPreview * mult)} zł</strong> ({mult}x)
                      </span>
                    ))}
                </div>
              </div>
            )}

            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] uppercase tracking-widest text-blue-200/80 font-bold mr-1">
                  Stawka ({KENO_MIN_STAKE}–{KENO_MAX_STAKE} zł):
                </span>
                {KENO_STAKES.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => selectKenoPresetStake(amt)}
                    disabled={!!kenoActiveTicket}
                    className={`px-3 py-1.5 rounded-xl font-black text-xs border transition-colors ${
                      validStakeForPreview === amt
                        ? 'bg-emerald-500 text-blue-950 border-emerald-300'
                        : 'bg-black/40 text-white/80 border-white/15 hover:bg-white/10 disabled:opacity-40'
                    }`}
                  >
                    {amt} zł
                  </button>
                ))}
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2 bg-black/40 border border-white/15 rounded-2xl px-3 py-2">
                  <label htmlFor="keno-stake-input" className="text-[10px] uppercase tracking-widest text-blue-200/80 font-bold whitespace-nowrap">
                    Własna stawka:
                  </label>
                  <input
                    id="keno-stake-input"
                    type="number"
                    min={KENO_MIN_STAKE}
                    max={KENO_MAX_STAKE}
                    value={kenoStakeInput}
                    onChange={(e) => handleKenoStakeInputChange(e.target.value)}
                    disabled={!!kenoActiveTicket}
                    className="w-24 bg-slate-900 border border-white/20 rounded-xl px-2.5 py-1.5 text-white font-black text-sm text-center"
                  />
                  <span className="text-xs font-bold text-yellow-300">zł</span>
                </div>

                <button
                  type="button"
                  onClick={submitKenoTicket}
                  disabled={
                    !!kenoActiveTicket ||
                    kenoSelectedNumbers.length === 0 ||
                    balance < validStakeForPreview
                  }
                  className={`py-3 px-6 rounded-2xl font-black text-sm uppercase tracking-widest transition-all border-2 ${
                    !kenoActiveTicket && kenoSelectedNumbers.length > 0 && balance >= validStakeForPreview
                      ? 'bg-yellow-400 hover:bg-yellow-300 text-blue-950 border-yellow-200 shadow-[0_0_20px_rgba(250,204,21,0.4)]'
                      : 'bg-black/50 text-white/30 border-white/10 cursor-not-allowed'
                  }`}
                >
                  {kenoActiveTicket ? 'Kupon w grze' : `Zagraj za ${validStakeForPreview} zł`}
                </button>
              </div>
            </div>

            {kenoStatusMsg && (
              <p className="mt-4 text-center text-xs font-bold text-yellow-300 bg-black/40 border border-yellow-500/30 rounded-xl py-2.5 px-4">
                {kenoStatusMsg}
              </p>
            )}
          </div>
        </div>
      )}

      {/* SKLEP ZDRAPEK */}
      {view === 'store' && (
        <div className="w-full max-w-2xl px-4 mt-6 z-10 flex flex-col items-center animate-fade-in">
          <button onClick={() => setView('dashboard')} className="mb-4 bg-white/10 hover:bg-white/20 text-white/80 px-6 py-2 rounded-full font-bold uppercase tracking-widest text-[10px] transition-colors border border-white/20">← Wróć do Lobby</button>
          
          <div className="relative mb-6 text-center">
            <div className="absolute inset-0 bg-yellow-400 blur-[40px] opacity-20 rounded-full"></div>
            <h1 className="text-[2.8rem] font-lotto-title text-transparent bg-clip-text bg-gradient-to-b from-white to-yellow-400 drop-shadow-xl italic tracking-tight leading-none text-stroke-3d">
              ŚWIĄTECZNE <br /><span className="text-[3.8rem] bg-gradient-to-b from-yellow-300 to-orange-500 bg-clip-text text-transparent">LOTTO</span>
            </h1>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 w-full">
            {SCRATCH_CARDS.map((card) => (
              <div key={card.id} className="bg-white p-1 rounded-2xl shadow-[0_10px_20px_rgba(0,0,0,0.5)] transform transition-transform hover:scale-[1.02]">
                <div className={`bg-gradient-to-b ${card.color} h-full rounded-xl border-2 border-white/20 relative overflow-hidden group`}>
                  <div className="absolute top-2 left-2 bg-yellow-400 text-black font-black px-2 py-1 rounded-full text-sm z-20 shadow-md border-2 border-black">{card.price} zł</div>
                  <div className="p-4 pt-10 text-center relative z-10">
                    <h3 className={`font-lotto-title text-[1.7rem] uppercase italic leading-none mb-3 text-stroke-3d ${card.titleColor}`}>{card.name}</h3>
                    <div className={`w-full ${card.bannerColor} text-yellow-300 text-xs font-black uppercase tracking-widest py-1.5 border-y-2 border-yellow-500 mb-4 shadow-lg`}>WYGRAJ {card.topPrize} ZŁ</div>
                    <button onClick={() => buyCard(card)} disabled={balance < card.price} className={`w-[80%] mx-auto py-3 rounded-full font-black text-sm uppercase tracking-widest transition-all border-2 ${balance >= card.price ? 'bg-yellow-400 text-black border-yellow-300 hover:bg-yellow-300 shadow-[0_0_15px_rgba(250,204,21,0.4)]' : 'bg-black/50 text-white/30 border-white/10 cursor-not-allowed'}`}>Kup Los</button>
                  </div>
                  <div className="absolute inset-0 bg-stars opacity-40 pointer-events-none mix-blend-screen"></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* GRA - WIDOK ZDRAPYWANIA */}
      {view === 'play' && (
        <div className="w-full px-2 mt-4 z-10 flex flex-col items-center animate-fade-in">
          <button onClick={closeCard} className="mb-3 bg-white/10 hover:bg-white/20 text-white/80 px-6 py-2 rounded-full font-bold uppercase tracking-widest text-[10px] transition-colors border border-white/20">Wyrzuć zdrapkę</button>

          <div className="bg-white p-1 rounded-sm w-full max-w-[340px] shadow-[0_20px_50px_rgba(0,0,0,0.8)] relative">
            <div className="absolute -right-3 top-1/2 -translate-y-1/2 origin-right -rotate-90 text-[7px] font-black uppercase tracking-widest text-slate-800 z-30"><span className="text-yellow-500 mr-1">▲</span> ZDRAP TYLKO DO WYPŁATY</div>

            <div className={`w-full bg-gradient-to-b ${activeCard.color} relative overflow-hidden border border-slate-300 rounded-sm`}>
              <div className="absolute inset-0 bg-stars opacity-50 mix-blend-screen pointer-events-none"></div>

              <div className="relative z-10 flex flex-col pt-4">
                <div className="flex flex-col items-center text-center px-4 mb-2">
                  <div className="absolute top-2 left-2 bg-yellow-400 text-black font-black w-8 h-8 rounded-full flex items-center justify-center text-sm shadow-md border-2 border-black z-20">{activeCard.price}zł</div>
                  <div className="absolute top-2 right-2 bg-white rounded-full p-1 border-2 border-blue-600 z-20"><div className="text-[7px] font-black text-blue-700 italic leading-none">LOTTO</div></div>
                  <h2 className={`font-lotto-title text-4xl italic uppercase leading-[0.9] mt-2 mb-2 text-stroke-3d ${activeCard.titleColor}`}>
                    {activeCard.name.split(' ').map((w, i) => <span key={i} className="block">{w}</span>)}
                  </h2>
                </div>

                <div className="px-4 mb-3">
                  <div className={`w-full ${activeCard.bannerColor} border-[3px] border-yellow-500 rounded-[50%] py-1.5 flex justify-center items-center shadow-lg transform -skew-x-6`}>
                    <span className="text-yellow-300 font-black text-xl uppercase italic drop-shadow-md">WYGRAJ <span className="text-3xl text-white mx-1">{activeCard.topPrize}</span> ZŁ</span>
                  </div>
                </div>

                <div className="px-5 mb-2">
                  <p className="text-white text-[9px] text-center font-bold tracking-wide uppercase leading-tight drop-shadow-md" style={{ textShadow: '1px 1px 2px black' }}>{activeCard.desc} Wygrane sumują się.</p>
                </div>

                <div className="px-2 pb-3 w-full flex justify-center">
                  <div className={`relative rounded-sm overflow-hidden border-2 border-slate-700 shadow-inner ${activeCard.bgPattern}`} style={{ touchAction: 'none', width: '320px' }}>
                    <RealScratchCanvas width={320} height={activeCard.type === 'numbers' ? 260 : 180} foilTheme={activeCard.foilTheme} finishPercent={50} brushSize={30} onComplete={handleComplete}>
                      <div className="w-full h-full p-1 flex flex-col justify-center items-center font-sans relative">
                        <div className="absolute inset-0 opacity-10 flex flex-wrap justify-center items-center gap-4 text-4xl pointer-events-none">XMAS XMAS XMAS XMAS</div>
                        
                        {activeCard.type === 'match3' && (
                          <div className="grid grid-cols-3 gap-[2px] w-full h-full">
                            {gameData.fields.map((amount, i) => (
                              <div key={i} className="flex flex-col items-center justify-center border-b border-r border-slate-300/60 last:border-0 p-1 relative z-10">
                                <span className={`font-black text-2xl ${isScratched && gameData.winAmount > 0 && amount === gameData.winAmount ? 'text-red-600 drop-shadow-sm' : 'text-slate-800'}`}>{amount} <span className="text-sm">zł</span></span>
                                <span className="text-[7px] text-slate-500 font-bold uppercase tracking-widest -mt-1">{numberToWord(amount)}</span>
                              </div>
                            ))}
                          </div>
                        )}

                        {activeCard.type === 'match3_symbol' && (
                          <div className="flex flex-col w-full h-full relative z-10">
                            <div className="text-center text-[10px] uppercase font-bold text-slate-600 mb-1 border-b-2 border-slate-300 border-dashed pb-1">Wygrana: <span className="text-red-700 font-black">{gameData.winAmount > 0 ? gameData.winAmount : activeCard.id === 'c2' ? '150' : '50'} zł</span></div>
                            <div className="grid grid-cols-3 gap-1 flex-1">
                              {gameData.fields.map((sym, i) => (
                                <div key={i} className="flex items-center justify-center text-4xl border-b border-r border-slate-300/60 p-2">
                                  <span className={`${isScratched && gameData.winAmount > 0 && sym === activeCard.symbol ? 'drop-shadow-[0_0_10px_rgba(220,38,38,0.5)] scale-110' : ''}`}>{sym}</span>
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
                                  <span className={`text-4xl mb-1 ${isScratched && isWinCell ? 'drop-shadow-[0_0_10px_rgba(37,99,235,0.5)] scale-110' : ''}`}>{item.symbol}</span>
                                  <span className={`text-[12px] font-black ${isScratched && isWinCell ? 'text-red-600' : 'text-slate-800'}`}>{item.prize} zł</span>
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
                                {gameData.winningNums.map((n, i) => <span key={i} className="font-black text-2xl text-slate-800">{n}</span>)}
                              </div>
                            </div>
                            <div className="grid grid-cols-3 grid-rows-3 flex-1">
                              {gameData.yourNums.map((item, i) => {
                                const isWinningNumber = gameData.winningNums.includes(item.num);
                                return (
                                  <div key={i} className="flex flex-col items-center justify-center border-b border-r border-slate-300/50 p-1">
                                    <span className={`font-black text-[1.4rem] leading-none ${isScratched && isWinningNumber ? 'text-red-600' : 'text-slate-700'}`}>{item.num}</span>
                                    <span className={`text-[10px] font-black mt-1 leading-none ${isScratched && isWinningNumber ? 'text-red-600' : 'text-slate-800'}`}>{item.prize} zł</span>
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
                    <span className="text-black font-lotto-serial text-[9px] font-bold">0627-{activeCard.price.toString().padStart(5, '0')}-038</span>
                    <div className="flex flex-col items-center flex-1 mx-2">
                      <Barcode value={serialNumber} width={1} height={20} displayValue={false} background="transparent" />
                      <span className="text-black text-[10px] font-lotto-serial font-bold mt-0.5">{serialNumber}</span>
                    </div>
                    <div className="bg-blue-600 px-1 py-0.5 rounded text-white text-[7px] font-black uppercase">Zdrapki</div>
                  </div>
                  <p className="text-[6px] text-slate-500 font-bold leading-tight mt-1 text-center">Zdrap całe pole gry. Wygrana wypłacana natychmiastowo na wirtualne saldo gracza. Prawdopodobieństwo wygranej to wyłącznie kwestia szczęścia.</p>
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