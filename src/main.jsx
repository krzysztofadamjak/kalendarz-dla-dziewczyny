import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import App from './App.jsx'
import Admin from './admin.jsx' 
import Home from './Home.jsx'
import Test from './Test.jsx'
import Regulamin from './Regulamin.jsx'
import Wallet from './Wallet.jsx'
import LottoScratch from './LottoScratch.jsx'
import Game from './Game.jsx' // IMPORT GRY
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        
        {/* Ścieżki dla okienek */}
        <Route path="/dzien/:dayId" element={<App />} />
        
        {/* Ścieżki testowe */}
        <Route path="/test" element={<Test />} />
        <Route path="/test/dzien/:dayId" element={<App />} /> {/* <-- TUTAJ BYŁ BŁĄD */}
        <Route path="/test/portfel" element={<Wallet />} /> {/* Dodane dla testowego portfela */}
        
        {/* Pozostałe moduły */}
        <Route path="/zdrapki" element={<LottoScratch />} />
        <Route path="/regulamin" element={<Regulamin />} />
        <Route path="/portfel" element={<Wallet />} />
        <Route path="/gra" element={<Game />} />
        <Route path="/admin" element={<Admin />} />
        
        {/* W razie błędnego linku wraca do Home */}
        <Route path="*" element={<Home />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>,
)