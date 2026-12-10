import React, { createContext, useContext, useEffect, useState } from 'react';
import { fetchHealth } from '../api.js';
import en from '../locales/en.json';
import kn from '../locales/kn.json';
import hi from '../locales/hi.json';

const TRANSLATIONS = { en, kn, hi };

export const DEFAULT_CITY = {
  lat: 12.9716,
  lng: 77.5946,
  label: 'Bengaluru City Centre',
};

export const BENGALURU_AREAS = [
  { label: 'City Centre', lat: 12.9716, lng: 77.5946 },
  { label: 'Indiranagar', lat: 12.9784, lng: 77.6408 },
  { label: 'Koramangala', lat: 12.9352, lng: 77.6245 },
  { label: 'Jayanagar', lat: 12.9279, lng: 77.5937 },
  { label: 'Whitefield', lat: 12.9698, lng: 77.7499 },
  { label: 'Hebbal', lat: 13.0358, lng: 77.597 },
  { label: 'Electronic City', lat: 12.8452, lng: 77.6602 },
];

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [lang, setLang] = useState(() => localStorage.getItem('hrf_lang') || 'en');
  const [highContrast, setHighContrast] = useState(
    () => localStorage.getItem('hrf_contrast') === 'high'
  );
  const [largeText, setLargeText] = useState(
    () => localStorage.getItem('hrf_text_size') === 'large'
  );
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [verifiedDate, setVerifiedDate] = useState('2026-12-03');
  const [auth, setAuth] = useState(() => {
    try {
      const raw = localStorage.getItem('hrf_auth');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    localStorage.setItem('hrf_lang', lang);
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    localStorage.setItem('hrf_contrast', highContrast ? 'high' : 'normal');
    document.documentElement.setAttribute(
      'data-contrast',
      highContrast ? 'high' : 'normal'
    );
  }, [highContrast]);

  useEffect(() => {
    localStorage.setItem('hrf_text_size', largeText ? 'large' : 'normal');
    document.documentElement.setAttribute(
      'data-text-size',
      largeText ? 'large' : 'normal'
    );
  }, [largeText]);

  useEffect(() => {
    fetchHealth()
      .then((res) => {
        if (res?.latestVerifiedOn) setVerifiedDate(res.latestVerifiedOn);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const goOnline = () => setIsOffline(false);
    const goOffline = () => setIsOffline(true);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  const saveAuth = (nextAuth) => {
    setAuth(nextAuth);
    if (nextAuth) {
      localStorage.setItem('hrf_auth', JSON.stringify(nextAuth));
    } else {
      localStorage.removeItem('hrf_auth');
    }
  };

  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;

  return (
    <AppContext.Provider
      value={{
        lang,
        setLang,
        t,
        highContrast,
        setHighContrast,
        largeText,
        setLargeText,
        isOffline,
        verifiedDate,
        auth,
        saveAuth,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    return {
      lang: 'en',
      setLang: () => {},
      t: en,
      highContrast: false,
      setHighContrast: () => {},
      largeText: false,
      setLargeText: () => {},
      isOffline: false,
      verifiedDate: '2026-12-03',
      auth: null,
      saveAuth: () => {},
    };
  }
  return ctx;
}
