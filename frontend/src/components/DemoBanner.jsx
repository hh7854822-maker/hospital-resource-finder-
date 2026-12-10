import React from 'react';
import { useApp } from '../context/AppContext.jsx';

export default function DemoBanner() {
  const { t, isOffline, verifiedDate } = useApp();
  const bannerText = (t.sourceBanner || '').replace('{date}', verifiedDate || '2026-12-03');

  return (
    <header>
      <div className="demo-banner" role="region" aria-label="Official source notice and emergency helplines">
        <div className="demo-banner-inner">
          <div>
            <span className="demo-pill">PUBLIC SOURCES</span>
            <span>{bannerText}</span>
          </div>
          <div className="helpline-links">
            <span>{t.helplineNote}</span>
            <a href="tel:112" aria-label="Call National Emergency 112">
              Call 112
            </a>
            <a href="tel:108" aria-label="Call Karnataka Ambulance 108">
              Call 108
            </a>
            <a href="tel:102" aria-label="Call Patient Transport 102">
              Call 102
            </a>
          </div>
        </div>
      </div>
      <div className="medical-disclaimer-bar" role="note">
        ⚠️ {t.emergencyDisclaimer} This portal lists facility availability only and does not provide medical advice.
      </div>
      {isOffline && (
        <div className="alert alert-warning" role="status" style={{ margin: 0, borderRadius: 0, textAlign: 'center' }}>
          📡 {t.offlineBanner}
        </div>
      )}
    </header>
  );
}
