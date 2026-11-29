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

// Dokładne odwzorowanie nieregularnej siatki z referencji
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

export default function Home() {
  const location = useLocation();
  const isTestMode = location.pathname.startsWith('/test');

  const [isAuthenticated, setIsAuthenticated] = useState(localStorage.getItem('auth_main_2026') === 'true');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [together, setTogether] = useState({ years: 0, months: 0, days: 0 });
  const [daysToChristmas, setDaysToChristmas] = useState(0);

  const now = new Date();
  const realMonth = now.getMonth();
  const realDate = now.getDate();

  useEffect(() => {
    if (!isAuthenticated) return;

    // Kalkulacja dni do Świąt
    const targetDate = new Date(now.getFullYear(), 11, 24);
    const diffTime = targetDate - now;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    setDaysToChristmas(diffDays > 0 ? diffDays : 0);

    const calculateRelationship = () => {
      const start = new Date(2015, 0, 10); 
      let y = now.getFullYear() - start.getFullYear();
      let m = now.getMonth() - start.getMonth();
      let d = now.getDate() - start.getDate();
      if (d < 0) {
        m -= 1;
        const prevMonth = new Date(now.getFullYear(), now.getMonth(), 0);
        d += prevMonth.getDate();
      }
      if (m < 0) {
        y -= 1;
        m += 12;
      }
      setTogether({ years: y, months: m, days: d });
    };
    calculateRelationship();
  }, [isAuthenticated, now]);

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

  // EKRAN LOGOWANIA (Dostosowany do nowej kolorystyki szałwiowej)
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#96a99e] flex flex-col items-center justify-center p-4 relative overflow-hidden font-sans">
        <Snowfall color="#ffffff" snowflakeCount={40} style={{ opacity: 0.4, zIndex: 0 }} />
        <div className="z-10 bg-white/20 backdrop-blur-2xl p-8 md:p-12 rounded-3xl text-center max-w-sm w-full border border-white/30 shadow-xl">
          <h2 className="text-6xl mb-6">🔒</h2>
          <h2 className="text-2xl font-bold text-slate-800 mb-2 font-sans tracking-wide">Prywatny Kalendarz</h2>
          <p className="text-slate-700 text-sm mb-8 italic">Podaj hasło dostępu, aby wejść.</p>
          
          <input 
            type="password" 
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
            className="w-full bg-white/40 border border-white/50 text-slate-900 placeholder-slate-600 text-center rounded-xl p-4 mb-4 text-xl tracking-widest focus:outline-none focus:border-white transition-colors shadow-inner"
            placeholder="••••••••"
          />
          {error && <p className="text-red-700 text-sm mb-4 animate-pulse font-bold">{error}</p>}
          
          <button 
            onClick={handleLogin}
            className="w-full bg-[#d7a87e] hover:bg-[#c99a70] text-slate-900 border border-[#c99a70] font-bold py-4 rounded-xl transition-all shadow-lg text-lg tracking-wide uppercase"
          >
            Otwórz drzwi
          </button>
        </div>
      </div>
    );
  }

  // GŁÓWNA APLIKACJA (Nowy layout)
  return (
    <div className="min-h-screen bg-[#96a99e] flex flex-col items-center relative overflow-x-hidden font-sans pb-12">
      <Snowfall color="#ffffff" snowflakeCount={60} style={{ opacity: 0.3, zIndex: 0 }} />
      
      {/* WZORY CSS DLA PAPIERU */}
      <style>{`
        .pattern-stripes {
          background-image: repeating-linear-gradient(45deg, transparent, transparent 15px, rgba(255,255,255,0.15) 15px, rgba(255,255,255,0.15) 30px);
        }
        .pattern-dots {
          background-image: radial-gradient(rgba(255,255,255,0.25) 3px, transparent 3px);
          background-size: 20px 20px;
        }
      `}</style>

      {/* NAGŁÓWEK BEŻOWY */}
      <div className="relative bg-[#e3d1be] w-full pt-10 pb-16 px-7 rounded-bl-[45px] shadow-md z-10">
        
        {isTestMode && (
          <div className="absolute top-4 left-4 bg-red-600/80 text-white px-3 py-1 rounded-full font-bold text-[10px] tracking-widest backdrop-blur-sm z-20">
            TRYB TESTOWY
          </div>
        )}

        <Link to="/admin" className="absolute top-5 left-5 text-2xl text-slate-700 hover:scale-110 transition-transform">
          ←
        </Link>

        {/* Bąbelek odliczania */}
        <div className="absolute top-6 right-6 bg-white/30 backdrop-blur-md border border-white/50 rounded-full w-[85px] h-[85px] flex flex-col items-center justify-center shadow-lg">
          <span className="text-3xl font-black text-slate-800 leading-none">{daysToChristmas}</span>
          <span className="text-[8px] uppercase tracking-widest text-slate-700 mt-1">dni do Świąt!</span>
          <span className="absolute -top-3 -left-3 text-2xl drop-shadow-md">✨</span>
          <span className="absolute -top-2 -right-3 text-2xl drop-shadow-md">🎁</span>
        </div>

        <h1 className="text-[2.1rem] font-sans font-medium text-slate-800 leading-[1.1] mt-12 w-[70%]">
          Odkryj radość <br/> z otwierania <br/> prezentów!
        </h1>
      </div>

      {/* TEKST INSTRUKCYJNY SZAŁWIOWY */}
      <div className="w-full px-7 pt-6 pb-4 z-10">
        <p className="text-white/90 text-sm font-light leading-relaxed max-w-[80%]">
          Kliknij, zerwij papier i sprawdź, co się kryje w środku!
        </p>
      </div>
      
      {/* SIATKA KALENDARZA ADWENTOWEGO */}
      <div className="w-full max-w-lg px-5 z-10">
        <div className="grid grid-cols-4 gap-3 w-full">
          {CALENDAR_DATA.map((item) => {
            const isLocked = !isTestMode && (realMonth < 11 || (realMonth === 11 && realDate < item.day));
            const targetUrl = isTestMode ? `/test/dzien/${item.day}` : `/dzien/${item.day}`;
            
            // Logika proporcji (Kwadrat dla span-1, prostokąt dla span-2)
            const aspectClass = item.span === 1 ? 'aspect-square' : item.span === 2 ? 'aspect-[2.1/1]' : 'aspect-[4.3/1]';
            const colSpanClass = item.span === 1 ? 'col-span-1' : item.span === 2 ? 'col-span-2' : 'col-span-4';

            return (
              <Link 
                key={item.day} 
                to={targetUrl} 
                className={`relative group bg-gradient-to-br from-[#f0d4b5] to-[#dbab80] rounded-xl shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all overflow-hidden ${colSpanClass} ${aspectClass}`}
              >
                {/* Wzór papieru pakowego */}
                <div className={`absolute inset-0 ${item.pattern === 'stripes' ? 'pattern-stripes' : 'pattern-dots'}`}></div>
                
                {/* Ozdobna Ikona 3D */}
                {item.icon && (
                  <div className={`absolute ${item.iconPos} z-10 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3`}>
                    {item.icon}
                  </div>
                )}
                
                {/* Numer dnia */}
                <span className="absolute bottom-2 right-3 text-lg font-bold text-[#865939] z-20">
                  {item.day}
                </span>

                {/* Nakładka blokady */}
                {isLocked && (
                  <div className="absolute inset-0 bg-slate-900/10 backdrop-blur-[1px] flex items-center justify-center z-30">
                     <span className="text-slate-800/40 text-lg">🔒</span>
                  </div>
                )}
              </Link>
            )
          })}
        </div>
      </div>

      {/* NASZA WSPÓLNA HISTORIA */}
      <div className="mt-12 mb-6 bg-[#e3d1be] p-7 rounded-3xl shadow-lg text-center w-[90%] max-w-lg z-10">
        <p className="text-[#865939] text-xs font-bold tracking-widest uppercase mb-3 flex items-center justify-center gap-2">
          <span>✨</span> Nasza wspólna historia <span>✨</span>
        </p>
        <p className="text-lg text-slate-800 font-serif leading-relaxed">
          Jesteśmy razem już <br />
          <span className="font-bold text-[#b46d32] text-2xl mx-1">{together.years}</span> {formatYears(together.years)}, 
          <span className="font-bold text-[#b46d32] text-2xl ml-2 mr-1">{together.months}</span> {formatMonths(together.months)} i 
          <span className="font-bold text-[#b46d32] text-2xl ml-2 mr-1">{together.days}</span> {formatDays(together.days)} <span className="text-red-600 animate-pulse inline-block ml-1">❤️</span>
        </p>
      </div>
      
      {/* PRZYCISKI MODUŁÓW (Dopasowane kolorystycznie) */}
      <div className="mt-2 flex flex-col gap-3 items-center w-[90%] max-w-lg z-10">
        <Link to={isTestMode ? "/test/portfel" : "/portfel"} state={{ isTest: isTestMode }} className="w-full group bg-white/20 hover:bg-white/30 border border-white/40 text-white backdrop-blur-md px-6 py-4 rounded-2xl font-bold text-sm tracking-wide transition-all flex items-center justify-center gap-3 shadow-md">
          <span className="text-xl group-hover:scale-110 transition-transform">🪪</span> Otwórz Portfel Kuponów
        </Link>
        
        <Link to="/gra" className="w-full group bg-white/20 hover:bg-white/30 border border-white/40 text-white backdrop-blur-md px-6 py-4 rounded-2xl font-bold text-sm tracking-wide transition-all flex items-center justify-center gap-3 shadow-md">
          <span className="text-xl group-hover:scale-110 transition-transform">🏭</span> Fabryka Mikołaja
        </Link>

        <Link to="/zdrapki" className="w-full group bg-white/20 hover:bg-white/30 border border-white/40 text-white backdrop-blur-md px-6 py-4 rounded-2xl font-bold text-sm tracking-wide transition-all flex items-center justify-center gap-3 shadow-md">
          <span className="text-xl group-hover:scale-110 transition-transform">🎰</span> Świąteczne Kasyno
        </Link>
      </div>

      {/* STOPKA */}
      <div className="mt-8 flex gap-6 items-center border-t border-white/20 pt-6 z-10">
        <Link to="/regulamin" className="text-white/80 hover:text-white font-medium text-xs tracking-wide transition-colors flex items-center gap-2">
          <span>📜</span> Regulamin
        </Link>
        <span className="text-white/20">|</span>
        <Link to="/admin" className="text-white/50 hover:text-white text-xs tracking-widest uppercase transition-colors">
          Panel Admina
        </Link>
      </div>
    </div>
  );
}