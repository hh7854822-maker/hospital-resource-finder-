import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { DEFAULT_CITY, useApp } from '../context/AppContext.jsx';

export default function Navbar() {
  const {
    t,
    lang,
    setLang,
    highContrast,
    setHighContrast,
    largeText,
    setLargeText,
    auth,
  } = useApp();
  const navigate = useNavigate();

  const handleEmergencyClick = () => {
    navigate(
      `/results?lat=${DEFAULT_CITY.lat}&lng=${DEFAULT_CITY.lng}&radius=25&emergency=true`
    );
  };

  return (
    <>
      <nav className="navbar" aria-label="Main navigation">
        <div className="navbar-inner">
          <NavLink to="/" className="brand">
            <span className="brand-mark" aria-hidden="true">
              +
            </span>
            <span>{t.appTitle}</span>
          </NavLink>

          <div className="nav-links">
            <NavLink to="/" end>
              {t.navHome}
            </NavLink>
            <NavLink to="/results">{t.navResults}</NavLink>
            <NavLink to="/doctors">{t.navDoctors || 'Doctors'}</NavLink>
            <NavLink to="/map">{t.navMap}</NavLink>
            <NavLink to="/about">{t.navAbout}</NavLink>
            <NavLink to={auth ? '/admin' : '/login'}>{t.navAdmin}</NavLink>
          </div>

          <div className="nav-actions">
            <label htmlFor="lang-select" className="sr-only">
              Language
            </label>
            <select
              id="lang-select"
              className="toggle-btn"
              value={lang}
              onChange={(e) => setLang(e.target.value)}
              aria-label="Language switcher"
            >
              <option value="en">EN</option>
              <option value="kn">ಕನ್ನಡ</option>
              <option value="hi">हिंदी</option>
            </select>

            <button
              type="button"
              className="toggle-btn"
              aria-pressed={highContrast}
              onClick={() => setHighContrast((v) => !v)}
              title="Toggle high contrast theme"
            >
              {t.highContrast}
            </button>

            <button
              type="button"
              className="toggle-btn"
              aria-pressed={largeText}
              onClick={() => setLargeText((v) => !v)}
              title="Toggle larger text size"
            >
              {t.largeText}
            </button>

            <button
              type="button"
              className="btn btn-emergency btn-sm"
              onClick={handleEmergencyClick}
            >
              🚨 {t.emergencyButton}
            </button>
          </div>
        </div>
      </nav>

      <nav className="mobile-bottom-nav" aria-label="Mobile quick navigation">
        <NavLink to="/" end>
          <span>🏠</span>
          <span>{t.navHome}</span>
        </NavLink>
        <NavLink to="/results">
          <span>🏥</span>
          <span>{t.navResults}</span>
        </NavLink>
        <NavLink to="/doctors">
          <span>🩺</span>
          <span>{t.navDoctors || 'Doctors'}</span>
        </NavLink>
        <NavLink to="/map">
          <span>🗺️</span>
          <span>{t.navMap}</span>
        </NavLink>
      </nav>
    </>
  );
}
