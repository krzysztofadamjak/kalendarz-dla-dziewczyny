import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import Snowfall from 'react-snowfall';

const formatYears = (y) => {
  if (y === 1) return 'rok';
  if ([2, 3, 4].includes(y % 10) && ![12, 13, 14].includes(y % 100)) return 'lata';
  return 'lat';
};
const formatMonths = (m) => {
  if (m === 1) return 'miesiąc';
  if ([2, 3, 4].includes(m % 10) && ![12, 13, 14].includes(m % 100)) return 'miesiące';
  return 'miesięcy';
};
const formatDays = (d) => {
  if (d === 1) return 'dzień';
  return 'dni';
};

// Dokładne odwzorowanie nieregularnej siatki
const CALENDAR_DATA = [
  // Rząd 1
  { day: 12, span: 2, icon: '🍪', pattern: 'stripes', iconPos: '-left-3 -top-3 text-[3.5rem]' },
  { day: 2, span: 1, icon: '', pattern: 'stripes', iconPos: '' },
  { day: 20, span: 1, icon: '✨', pattern: 'dots', iconPos: 'left-1 top-1 text-3xl text-white opacity-80' },
  // Rząd 2
  { day: 7, span: 1, icon: '', pattern: 'dots', iconPos: '' },
  { day: 17, span: 2, icon: '✨', pattern: 'stripes', iconPos: 'left-4 top-2 text-4xl text-white opacity-90' },
  { day: 6, span: 1, icon: '🎄', pattern: 'stripes', iconPos: '-left-2 -bottom-2 text-5xl' },
  // Rząd 3
  { day: 8, span: 1, icon: '🪩', pattern: 'dots', iconPos: '-left-4 -top-3 text-[4rem] drop-shadow-xl' },
  { day: 3, span: 1, icon: '', pattern: 'stripes', iconPos: '' },
  { day: 15, span: 1, icon: '🎁', pattern: 'dots', iconPos: 'left-1 top-1 text-3xl' },
  { day: 9, span: 1, icon: '', pattern: 'dots', iconPos: '' },
  // Rząd 4
  { day: 24, span: 2, icon: '🔮', pattern: 'stripes', iconPos: '-left-5 -top-2 text-[4rem] drop-shadow-2xl' },
  { day: 13, span: 1, icon: '', pattern: 'stripes', iconPos: '' },
  { day: 5, span: 1, icon: '⭐', pattern: 'dots', iconPos: 'left-0 top-0 text-5xl drop-shadow-lg' },
  // Rząd 5
  { day: 1, span: 1, icon: '🌟', pattern: 'dots', iconPos: '-left-3 top-0 text-5xl drop-shadow-lg' },
  { day: 19, span: 1, icon: '🫧', pattern: 'stripes', iconPos: 'left-0 top-0 text-4xl opacity-50' },
  { day: 4, span: 1, icon: '', pattern: 'dots', iconPos: '' },
  { day: 14, span: 1, icon: '✨', pattern: 'dots', iconPos: 'left-1 top-2 text-4xl text-white opacity-80' },
  // Rząd 6
  { day: 21, span: 2, icon: '🦌', pattern: 'stripes', iconPos: 'left-2 top-0 text-5xl' },
  { day: 11, span: 1, icon: '', pattern: 'dots', iconPos: '' },
  { day: 16, span: 1, icon: '🕯️', pattern: 'dots', iconPos: 'left-1 top-1 text-4xl' },
  // Rząd 7
  { day: 22, span: 1, icon: '', pattern: 'stripes', iconPos: '' },
  { day: 18, span: 2, icon: '🎅', pattern: 'dots', iconPos: 'left-4 top-0 text-5xl' },
  { day: 10, span: 1, icon: '❄️', pattern: 'stripes', iconPos: 'left-1 top-1 text-4xl text-white opacity-80' },
  // Rząd 8
  { day: 23, span: 4, icon: '🎀', pattern: 'stripes', iconPos: 'left-1/2 -translate-x-1/2 -top-4 text-6xl drop-shadow-lg' },
];

// Styl okienek dopasowany do mrocznej (czerwono-szmaragdowej) kolorystyki
const getDoorStyle = (day) => {
  const isGold = day === 24;
  const bgColors = [
    'from-red-800/80 to-red-950/90 border-red-500/50 text-amber-100',
    'from-emerald-800/80 to-emerald-950/90 border-emerald-500/50 text-amber-100',
    'from-amber-700/80 to-amber-900/90 border-amber-500/50 text-amber-100',
    'from-slate-700/80 to-slate-900/90 border-slate-500/50 text-amber-100'
  ];
  
  const bg = isGold 
    ? 'from-amber-400 to-amber-600 border-amber-300 text-red-950 shadow-[0_0_30px_rgba(251,191,36,0.6)]' 
    : bgColors[(day * 7) % bgColors.length];
    
  const rotates = ['rotate-1', '-rotate-2', 'rotate-2', '-rotate-1', 'rotate-0'];
  const rot = isGold ? 'rotate-0 scale-[1.03]' : rotates[(day * 3) % rotates.length];
  
  return { bg, rot, isGold };
};

export default function Home() {
  const location = useLocation();
  const isTestMode = location.pathname.startsWith('/test');

  // --- LOGIKA HASŁA ---
  const [isAuthenticated, setIsAuthenticated] = useState(localStorage.getItem('auth_main_2026') === 'true');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const [timeLeft, setTimeLeft] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 });
  const [countdownMessage, setCountdownMessage] = useState("");
  const [allUnlocked, setAllUnlocked] = useState(false);
  const [together, setTogether] = useState({ years: 0, months: 0, days: 0 });

  const initialDate = new Date();
  const realMonth = initialDate.getMonth();
  const realDate = initialDate.getDate();

  useEffect(() => {
    if (!isAuthenticated) return;

    // Obliczanie czasu bycia razem (tylko raz)
    const calculateRelationship = () => {
      const start = new Date(2015, 0, 10); 
      const currentNow = new Date();
      let y = currentNow.getFullYear() - start.getFullYear();
      let m = currentNow.getMonth() - start.getMonth();
      let d = currentNow.getDate() - start.getDate();
      if (d < 0) {
        m -= 1;
        const prevMonth = new Date(currentNow.getFullYear(), currentNow.getMonth(), 0);
        d += prevMonth.getDate();
      }
      if (m < 0) {
        y -= 1;
        m += 12;
      }
      setTogether({ years: y, months: m, days: d });
    };
    calculateRelationship();

    // Funkcja aktualizująca odliczanie
    const updateCountdown = () => {
      const currentNow = new Date();
      let targetDate = null;
      let message = "";
      
      if (currentNow.getMonth() < 11) {
        // Jeśli jest przed Grudniem
        targetDate = new Date(currentNow.getFullYear(), 11, 1, 0, 0, 0);
        message = "Pierwsze okienko odblokuje się za:";
      } else if (currentNow.getMonth() === 11 && currentNow.getDate() < 24) {
        // Jeśli jest Grudzień, odliczamy do północy kolejnego dnia
        targetDate = new Date(currentNow.getFullYear(), 11, currentNow.getDate() + 1, 0, 0, 0);
        message = "Następne okienko odblokuje się za:";
      } else {
        // Po 24 Grudnia
        targetDate = null;
        message = "Do zobaczenia za rok! 🎅";
        setAllUnlocked(true);
      }

      if (targetDate) {
        const diff = targetDate.getTime() - currentNow.getTime();
        if (diff > 0) {
          setTimeLeft({
            days: Math.floor(diff / (1000 * 60 * 60 * 24)),
            hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
            minutes: Math.floor((diff / 1000 / 60) % 60),
            seconds: Math.floor((diff / 1000) % 60)
          });
          setCountdownMessage(message);
          setAllUnlocked(false);
        }
      } else {
        setCountdownMessage(message);
      }
    };

    updateCountdown(); // Wywołujemy od razu, żeby nie było mignięcia "Obliczanie..."
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, [isAuthenticated]); 

  const handleLogin = () => {
    if (password === 'stary2026') {
      localStorage.setItem('auth_main_2026', 'true');
      setIsAuthenticated(true);
      setError('');
    } else {
      setError('Nieprawidłowe hasło!');
      setPassword('');
    }
  };

  // EKRAN LOGOWANIA (Mroczna kolorystyka)
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-red-900 via-red-950 to-emerald-950 flex flex-col items-center justify-center p-4 relative overflow-hidden font-sans">
        <Snowfall color="#fde047" snowflakeCount={40} style={{ opacity: 0.3, zIndex: 0 }} />
        <div className="z-10 bg-black/40 backdrop-blur-2xl p-8 md:p-12 rounded-3xl text-center max-w-sm w-full border border-white/10 shadow-[0_8px_32px_rgba(0,0,0,0.5)]">
          <h2 className="text-6xl mb-6">🔒</h2>
          <h2 className="text-2xl font-bold text-amber-400 mb-2 font-serif">Prywatny Kalendarz</h2>
          <p className="text-amber-100/60 text-sm mb-8 italic">Podaj hasło dostępu, aby wejść.</p>
          
          <input 
            type="password" 
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
            className="w-full bg-black/50 border border-white/20 text-white text-center rounded-xl p-4 mb-4 text-xl tracking-widest focus:outline-none focus:border-amber-400 transition-colors"
            placeholder="••••••••"
          />
          {error && <p className="text-red-400 text-sm mb-4 animate-pulse font-bold">{error}</p>}
          
          <button 
            onClick={handleLogin}
            className="w-full bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 text-white border border-amber-500/50 font-bold py-4 rounded-xl transition-all shadow-lg text-lg tracking-wide"
          >
            Otwórz drzwi
          </button>
        </div>
      </div>
    );
  }

  // GŁÓWNA APLIKACJA
  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-red-900 via-red-950 to-emerald-950 p-6 md:p-12 flex flex-col items-center relative overflow-x-hidden font-sans pb-12">
      <Snowfall color="#fde047" snowflakeCount={120} radius={[0.5, 2.5]} speed={[0.5, 1.5]} wind={[-0.5, 0.5]} style={{ opacity: 0.6, zIndex: 0 }} />
      
      {/* WZORY CSS DLA PAPIERU NA CIEMNYM TLE */}
      <style>{`
        .pattern-stripes {
          background-image: repeating-linear-gradient(45deg, transparent, transparent 15px, rgba(255,255,255,0.06) 15px, rgba(255,255,255,0.06) 30px);
        }
        .pattern-dots {
          background-image: radial-gradient(rgba(255,255,255,0.1) 3px, transparent 3px);
          background-size: 20px 20px;
        }
      `}</style>

      <div className="z-10 flex flex-col items-center w-full max-w-5xl">
        
        {isTestMode && (
          <div className="bg-red-500/20 text-red-300 border border-red-500/50 px-6 py-1.5 rounded-full font-bold mb-2 text-sm tracking-widest backdrop-blur-sm shadow-[0_0_15px_rgba(239,68,68,0.4)]">
            🚀 TRYB TESTOWY
          </div>
        )}

        <h1 className="text-4xl md:text-6xl text-transparent bg-clip-text bg-gradient-to-b from-amber-200 to-amber-500 font-extrabold mb-8 text-center drop-shadow-[0_5px_15px_rgba(251,191,36,0.3)] font-serif tracking-tight mt-6 px-4">
          Kalendarz adwentowy Starej
        </h1>
        
        {/* LICZNIK ODCZEKIWANIA */}
        <div className="flex flex-col items-center mb-10 bg-white/5 backdrop-blur-xl p-6 rounded-3xl border border-white/10 shadow-[0_8px_32px_0_rgba(0,0,0,0.4)] w-full max-w-lg transition-transform hover:scale-[1.02] duration-500">
          <div className="text-amber-400/80 text-xs md:text-sm mb-4 font-bold tracking-widest uppercase text-center">
            {countdownMessage}
          </div>
          
          {!allUnlocked && (
            <div className="flex gap-4 md:gap-6 text-amber-100 font-serif">
              {/* Sekcja pokazująca DNI, tylko gdy są > 0 */}
              {timeLeft.days > 0 && (
                <>
                  <div className="text-center flex flex-col items-center">
                    <span className="text-4xl md:text-5xl font-bold drop-shadow-lg">{timeLeft.days}</span>
                    <span className="text-[10px] md:text-xs uppercase tracking-wider text-amber-400/60 mt-1">Dni</span>
                  </div>
                  <div className="text-3xl font-bold opacity-30 mt-2">:</div>
                </>
              )}
              
              <div className="text-center flex flex-col items-center">
                <span className="text-4xl md:text-5xl font-bold drop-shadow-lg">{timeLeft.hours.toString().padStart(2, '0')}</span>
                <span className="text-[10px] md:text-xs uppercase tracking-wider text-amber-400/60 mt-1">Godz</span>
              </div>
              <div className="text-3xl font-bold opacity-30 mt-2">:</div>
              
              <div className="text-center flex flex-col items-center">
                <span className="text-4xl md:text-5xl font-bold drop-shadow-lg">{timeLeft.minutes.toString().padStart(2, '0')}</span>
                <span className="text-[10px] md:text-xs uppercase tracking-wider text-amber-400/60 mt-1">Min</span>
              </div>
              <div className="text-3xl font-bold opacity-30 mt-2">:</div>
              
              <div className="text-center flex flex-col items-center">
                <span className="text-4xl md:text-5xl font-bold drop-shadow-lg">{timeLeft.seconds.toString().padStart(2, '0')}</span>
                <span className="text-[10px] md:text-xs uppercase tracking-wider text-amber-400/60 mt-1">Sek</span>
              </div>
            </div>
          )}
        </div>
        
        {/* SIATKA KALENDARZA ADWENTOWEGO (Drzwiczki) */}
        <div className="w-full max-w-lg px-2 z-10 mb-8">
          <div className="grid grid-cols-4 gap-3 w-full">
            {CALENDAR_DATA.map((item) => {
              const { bg, rot, isGold } = getDoorStyle(item.day);
              const isLocked = !isTestMode && (realMonth < 11 || (realMonth === 11 && realDate < item.day));
              const targetUrl = isTestMode ? `/test/dzien/${item.day}` : `/dzien/${item.day}`;
              
              const aspectClass = item.span === 1 ? 'aspect-square' : item.span === 2 ? 'aspect-[2.1/1]' : 'aspect-[4.3/1]';
              const colSpanClass = item.span === 1 ? 'col-span-1' : item.span === 2 ? 'col-span-2' : 'col-span-4';

              return (
                <Link 
                  key={item.day} 
                  to={targetUrl} 
                  className={`relative group bg-gradient-to-br ${bg} ${rot} backdrop-blur-md rounded-xl shadow-[0_4px_20px_rgba(0,0,0,0.3)] hover:shadow-[0_8px_30px_rgba(251,191,36,0.3)] hover:z-20 transition-all overflow-hidden border-2 border-dashed ${colSpanClass} ${aspectClass}`}
                >
                  {/* Wzór papieru pakowego */}
                  <div className={`absolute inset-0 ${item.pattern === 'stripes' ? 'pattern-stripes' : 'pattern-dots'}`}></div>
                  <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cardboard-flat.png')] opacity-20 mix-blend-overlay pointer-events-none"></div>
                  
                  {/* Ozdobna Ikona 3D */}
                  {item.icon && (
                    <div className={`absolute ${item.iconPos} z-10 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3`}>
                      {item.icon}
                    </div>
                  )}
                  
                  {/* Numer dnia */}
                  <span className={`absolute bottom-2 right-3 text-lg font-bold z-20 ${isGold ? 'text-red-950' : 'text-amber-300/90'}`}>
                    {item.day}
                  </span>

                  {/* Ikonka statusu w rogu */}
                  <span className={`absolute top-2 right-2 text-[10px] opacity-0 group-hover:opacity-100 transition-all duration-300 transform translate-y-1 group-hover:translate-y-0 ${isGold ? 'text-red-950' : 'text-amber-200'}`}>
                    {isLocked ? '🔒' : '🎁'}
                  </span>

                  {/* Nakładka blokady */}
                  {isLocked && (
                    <div className="absolute inset-0 bg-black/30 backdrop-blur-[1px] flex items-center justify-center z-30">
                    </div>
                  )}
                </Link>
              )
            })}
          </div>
        </div>

        {/* NASZA WSPÓLNA HISTORIA */}
        <div className="mt-6 mb-4 bg-black/30 backdrop-blur-xl border border-red-500/30 p-6 md:p-8 rounded-3xl shadow-[0_0_30px_rgba(220,38,38,0.15)] text-center w-full max-w-2xl transition-transform hover:scale-[1.02] duration-300">
          <p className="text-amber-200/60 text-xs md:text-sm font-bold tracking-widest uppercase mb-4 flex items-center justify-center gap-3"><span>✨</span> Nasza wspólna historia <span>✨</span></p>
          <p className="text-lg md:text-2xl text-amber-100 font-serif leading-relaxed">
            Jesteśmy razem już <br className="md:hidden" />
            <span className="font-bold text-white text-3xl md:text-4xl drop-shadow-[0_0_10px_rgba(255,255,255,0.3)] mx-2">{together.years}</span> {formatYears(together.years)}, 
            <span className="font-bold text-white text-3xl md:text-4xl drop-shadow-[0_0_10px_rgba(255,255,255,0.3)] ml-3 mr-2">{together.months}</span> {formatMonths(together.months)} i 
            <span className="font-bold text-white text-3xl md:text-4xl drop-shadow-[0_0_10px_rgba(255,255,255,0.3)] ml-3 mr-2">{together.days}</span> {formatDays(together.days)} <span className="text-red-500 animate-pulse inline-block ml-1">❤️</span>
          </p>
        </div>
        
        {/* PRZYCISKI AKCJI */}
        <div className="mt-6 flex flex-col gap-4 items-center w-full">
          <Link to={isTestMode ? "/test/portfel" : "/portfel"} state={{ isTest: isTestMode }} className="w-full max-w-md group bg-gradient-to-r from-emerald-600/30 to-emerald-800/30 hover:from-emerald-500/40 hover:to-emerald-700/40 border border-emerald-500/50 text-emerald-300 px-8 py-4 rounded-full font-bold text-lg tracking-wide transition-all transform hover:scale-105 flex items-center justify-center gap-4 shadow-[0_0_20px_rgba(16,185,129,0.2)] backdrop-blur-md">
            <span className="text-2xl group-hover:scale-110 transition-transform">🪪</span> Otwórz Portfel Kuponów
          </Link>
          
          <Link to="/gra" className="w-full max-w-md group bg-gradient-to-r from-blue-600/30 to-purple-800/30 hover:from-blue-500/40 hover:to-purple-700/40 border border-blue-500/50 text-blue-300 px-8 py-4 rounded-full font-bold text-lg tracking-wide transition-all transform hover:scale-105 flex items-center justify-center gap-4 shadow-[0_0_20px_rgba(59,130,246,0.2)] backdrop-blur-md">
            <span className="text-2xl group-hover:scale-110 group-hover:rotate-12 transition-transform">🕹️</span> Fabryka Mikołaja
          </Link>

          <Link to="/zdrapki" className="w-full max-w-md group bg-gradient-to-r from-amber-600/30 to-emerald-800/30 hover:from-amber-500/40 hover:to-emerald-700/40 border border-amber-400/50 text-amber-200 px-8 py-4 rounded-full font-bold text-lg tracking-wide transition-all transform hover:scale-105 flex items-center justify-center gap-4 shadow-[0_0_20px_rgba(251,191,36,0.2)] backdrop-blur-md">
            <span className="text-2xl group-hover:scale-110 transition-transform">🎰</span> Świąteczne Kasyno
          </Link>

          {/* NOWY PRZYCISK: WYDZIAŁ ŚLEDCZY */}
          <Link to="/sledztwa" className="w-full max-w-md group bg-gradient-to-r from-red-800/30 to-slate-900/30 hover:from-red-700/40 hover:to-slate-800/40 border border-red-500/50 text-red-200 px-8 py-4 rounded-full font-bold text-lg tracking-wide transition-all transform hover:scale-105 flex items-center justify-center gap-4 shadow-[0_0_20px_rgba(220,38,38,0.2)] backdrop-blur-md">
            <span className="text-2xl group-hover:scale-110 group-hover:-rotate-12 transition-transform">🕵️‍♂️</span> Wydział Śledczy
          </Link>
        </div>

        <div className="mt-8 flex flex-col md:flex-row gap-8 items-center border-t border-white/10 pt-8 w-full justify-center">
          <Link to="/regulamin" className="text-amber-400/70 hover:text-amber-300 font-bold text-sm tracking-wide transition-colors flex items-center gap-2"><span>📜</span> Przeczytaj Regulamin</Link>
          <Link to="/admin" className="text-white/20 hover:text-white/50 text-xs tracking-widest uppercase transition-colors">Panel Admina</Link>
        </div>
      </div>
    </div>
  );
}