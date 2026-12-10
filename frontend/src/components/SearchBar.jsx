import React, { useState } from 'react';
import { BENGALURU_AREAS, DEFAULT_CITY, useApp } from '../context/AppContext.jsx';

export default function SearchBar({
  query,
  onQueryChange,
  lat,
  lng,
  onLocationChange,
  radius,
  onRadiusChange,
  onSubmit,
}) {
  const { t } = useApp();
  const [locating, setLocating] = useState(false);
  const [geoNotice, setGeoNotice] = useState('');

  const handleUseLocation = () => {
    setGeoNotice('');
    if (!navigator.geolocation) {
      onLocationChange(DEFAULT_CITY.lat, DEFAULT_CITY.lng, DEFAULT_CITY.label);
      setGeoNotice(t.locationDeniedFallback);
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const nextLat = Number(pos.coords.latitude.toFixed(4));
        const nextLng = Number(pos.coords.longitude.toFixed(4));
        onLocationChange(nextLat, nextLng, 'My current location');
        setGeoNotice(`Using GPS location (${nextLat}, ${nextLng}).`);
      },
      () => {
        setLocating(false);
        onLocationChange(DEFAULT_CITY.lat, DEFAULT_CITY.lng, DEFAULT_CITY.label);
        setGeoNotice(t.locationDeniedFallback);
      },
      { enableHighAccuracy: false, timeout: 6000, maximumAge: 60000 }
    );
  };

  const handlePreset = (area) => {
    setGeoNotice(`Location centered on ${area.label} (${area.lat}, ${area.lng}).`);
    onLocationChange(area.lat, area.lng, area.label);
  };

  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
      >
        <div className="search-box">
          <div>
            <label htmlFor="location-search-input" className="sr-only">
              {t.locationPlaceholder}
            </label>
            <input
              id="location-search-input"
              type="text"
              className="input"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder={t.locationPlaceholder}
            />
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleUseLocation}
            disabled={locating}
          >
            📍 {locating ? t.locating : t.useMyLocation}
          </button>
          <button type="submit" className="btn btn-primary">
            🔍 {t.searchButton}
          </button>
        </div>

        <div style={{ marginTop: 12, display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center' }}>
          <label htmlFor="radius-slider" style={{ fontWeight: 600, fontSize: '0.9rem' }}>
            {t.radiusLabel}: <strong>{radius} km</strong>
          </label>
          <input
            id="radius-slider"
            type="range"
            min="1"
            max="50"
            value={radius}
            onChange={(e) => onRadiusChange(Number(e.target.value))}
            style={{ width: 200, accentColor: 'var(--primary)' }}
          />
          <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            Origin: {lat.toFixed(4)}, {lng.toFixed(4)}
          </span>
        </div>
      </form>

      <div className="area-presets" aria-label="Quick Bengaluru area presets">
        <span>Quick areas:</span>
        {BENGALURU_AREAS.map((area) => (
          <button
            key={area.label}
            type="button"
            className="preset-link"
            onClick={() => handlePreset(area)}
          >
            {area.label}
          </button>
        ))}
      </div>

      {geoNotice && (
        <div className="alert alert-info" role="status" style={{ marginTop: 10, marginBottom: 0 }}>
          {geoNotice}
        </div>
      )}
    </div>
  );
}
