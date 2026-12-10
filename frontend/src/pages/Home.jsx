import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DEFAULT_CITY, useApp } from '../context/AppContext.jsx';
import { RESOURCE_META } from '../constants.js';
import SearchBar from '../components/SearchBar.jsx';
import ServiceChips from '../components/ServiceChips.jsx';
import EmergencyToggle from '../components/EmergencyToggle.jsx';
import PrescriptionBox from '../components/PrescriptionBox.jsx';

export default function Home() {
  const { t } = useApp();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [lat, setLat] = useState(DEFAULT_CITY.lat);
  const [lng, setLng] = useState(DEFAULT_CITY.lng);
  const [radius, setRadius] = useState(25);
  const [selectedServices, setSelectedServices] = useState([]);

  const toggleService = (cat) => {
    setSelectedServices((prev) =>
      prev.includes(cat) ? prev.filter((item) => item !== cat) : [...prev, cat]
    );
  };

  const navigateToResults = (emergency = false) => {
    const params = new URLSearchParams({
      lat: String(lat),
      lng: String(lng),
      radius: String(radius),
    });
    if (query.trim()) params.set('q', query.trim());
    if (selectedServices.length > 0 && !emergency) {
      params.set('services', selectedServices.join(','));
    }
    if (emergency) {
      params.set('emergency', 'true');
    }
    navigate(`/results?${params.toString()}`);
  };

  return (
    <div className="container main-content">
      <section className="hero" aria-labelledby="hero-heading">
        <span className="hero-badge">{t.heroBadge}</span>
        <h1 id="hero-heading">{t.heroTitle}</h1>
        <p>{t.heroSubtitle}</p>

        <div className="steps-strip">
          <div className="step-pill">📍 {t.step1Title}</div>
          <div className="step-pill">🏥 {t.step2Title}</div>
          <div className="step-pill">📋 {t.step3Title}</div>
        </div>

        <div className="grid-2" style={{ alignItems: 'stretch' }}>
          <div className="card">
            <h2 style={{ marginTop: 0, fontSize: '1.15rem' }}>
              Search Hospitals by Location &amp; Resources
            </h2>
            <SearchBar
              query={query}
              onQueryChange={setQuery}
              lat={lat}
              lng={lng}
              onLocationChange={(nextLat, nextLng) => {
                setLat(nextLat);
                setLng(nextLng);
              }}
              radius={radius}
              onRadiusChange={setRadius}
              onSubmit={() => navigateToResults(false)}
            />

            <div style={{ marginTop: 14 }}>
              <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>
                Select required resources (optional):
              </div>
              <ServiceChips selected={selectedServices} onToggle={toggleService} />
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 12 }}>
              <EmergencyToggle
                active={false}
                onToggle={() => navigateToResults(true)}
              />
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => navigateToResults(false)}
              >
                Show Matching Hospitals →
              </button>
            </div>
          </div>

          <PrescriptionBox lat={lat} lng={lng} radius={radius} />
        </div>
      </section>

      <section style={{ marginTop: 26 }} aria-labelledby="categories-heading">
        <h2 id="categories-heading" style={{ fontSize: '1.3rem', marginBottom: 12 }}>
          Resource Categories Tracked
        </h2>
        <div className="grid-3">
          {RESOURCE_META.map((cat) => (
            <div key={cat.key} className="card">
              <div style={{ fontSize: '1.6rem', marginBottom: 6 }}>{cat.icon}</div>
              <h3 style={{ margin: '0 0 6px', fontSize: '1.05rem' }}>
                {t.services?.[cat.key] || cat.key}
              </h3>
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                {cat.key === 'Emergency Department' &&
                  'Casualty/Emergency availability sourced from official hospital pages or updated by hospital admins.'}
                {cat.key === 'ICU' &&
                  'Intensive care availability and free/total bed counts where published or admin-updated.'}
                {cat.key === 'Ambulance Services' &&
                  'On-standby ambulance availability and emergency helpline contacts.'}
                {cat.key === 'Blood Bank' &&
                  'In-house blood bank status with group-wise stock where updated by hospital staff.'}
                {cat.key === 'Pharmacy' &&
                  'Hospital pharmacy availability including 24x7 dispensing flags where listed.'}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
