import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource-variable/montserrat';
import '@fontsource-variable/plus-jakarta-sans';
import App from './App.jsx';
import BackToTop from './components/effects/BackToTop.jsx';
import CursorTrail from './components/effects/CursorTrail.jsx';
import Preloader from './components/effects/Preloader.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import './styles.css';
import './effects.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <App />
          <BackToTop />
          <CursorTrail />
          <Preloader />
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
