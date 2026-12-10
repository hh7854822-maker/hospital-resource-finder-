import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { fetchHospitals } from '../api.js';
import { DEFAULT_CITY, useApp } from '../context/AppContext.jsx';
import SearchBar from '../components/SearchBar.jsx';
import ServiceChips from '../components/ServiceChips.jsx';
import EmergencyToggle from '../components/EmergencyToggle.jsx';
import AccessibilityFilter from '../components/AccessibilityFilter.jsx';
import HospitalCard from '../components/HospitalCard.jsx';

export default function Results() {
  const { t } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();

  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [lat, setLat] = useState(
    Number(searchParams.get('lat')) || DEFAULT_CITY.lat
  );
  const [lng, setLng] = useState(
    Number(searchParams.get('lng')) || DEFAULT_CITY.lng
  );
  const [radius, setRadius] = useState(Number(searchParams.get('radius')) || 25);
  const [services, setServices] = useState(() =>
    searchParams.get('services')
      ? searchParams.get('services').split(',').filter(Boolean)
      : []
  );
  const [accessibility, setAccessibility] = useState(() =>
    searchParams.get('accessibility')
      ? searchParams.get('accessibility').split(',').filter(Boolean)
      : []
  );
  const [emergency, setEmergency] = useState(
    searchParams.get('emergency') === 'true'
  );
  const [openNow, setOpenNow] = useState(searchParams.get('open_now') === 'true');
  const [open24x7, setOpen24x7] = useState(
    searchParams.get('open_24x7') === 'true'
  );
  const [sort, setSort] = useState(searchParams.get('sort') || 'nearest');

  const [hospitals, setHospitals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [fromCache, setFromCache] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState('');

  const syncUrlParams = useCallback(() => {
    const next = new URLSearchParams({
      lat: String(lat),
      lng: String(lng),
      radius: String(radius),
      sort,
    });
    if (query.trim()) next.set('q', query.trim());
    if (services.length) next.set('services', services.join(','));
    if (accessibility.length) next.set('accessibility', accessibility.join(','));
    if (emergency) next.set('emergency', 'true');
    if (openNow) next.set('open_now', 'true');
    if (open24x7) next.set('open_24x7', 'true');
    setSearchParams(next, { replace: true });
  }, [
    lat,
    lng,
    radius,
    sort,
    query,
    services,
    accessibility,
    emergency,
    openNow,
    open24x7,
    setSearchParams,
  ]);

  const loadHospitals = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      setError('');
      try {
        const res = await fetchHospitals({
          lat,
          lng,
          radius,
          q: query.trim(),
          services: services.join(','),
          accessibility: accessibility.join(','),
          emergency,
          open_now: openNow,
          open_24x7: open24x7,
          sort: emergency ? 'nearest' : sort,
        });
        setHospitals(res.hospitals || []);
        setFromCache(Boolean(res.fromCache));
        setLastSyncedAt(new Date().toLocaleTimeString());
      } catch (err) {
        setError(err.message || 'Failed to load hospital resources.');
      } finally {
        setLoading(false);
      }
    },
    [lat, lng, radius, query, services, accessibility, emergency, openNow, open24x7, sort]
  );

  useEffect(() => {
    syncUrlParams();
    loadHospitals(false);
  }, [syncUrlParams, loadHospitals]);

  // Poll every 30 seconds for real-time hospital status updates
  useEffect(() => {
    const id = setInterval(() => {
      loadHospitals(true);
    }, 30000);
    return () => clearInterval(id);
  }, [loadHospitals]);

  const toggleItem = (setter, value) => {
    setter((prev) =>
      prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value]
    );
  };

  const resetFilters = () => {
    setQuery('');
    setServices([]);
    setAccessibility([]);
    setEmergency(false);
    setOpenNow(false);
    setOpen24x7(false);
    setRadius(25);
    setSort('nearest');
  };

  const mapQueryString = searchParams.toString();

  return (
    <div className="container main-content">
      <div className="card" style={{ marginBottom: 16 }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            marginBottom: 12,
          }}
        >
          <h1 style={{ margin: 0, fontSize: '1.45rem' }}>
            {emergency ? '🚨 Emergency Hospitals Nearby' : 'Search Hospitals & Resources'}
          </h1>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <EmergencyToggle
              active={emergency}
              onToggle={() => setEmergency((v) => !v)}
            />
            <Link to={`/map?${mapQueryString}`} className="btn btn-secondary">
              🗺️ View on Map
            </Link>
          </div>
        </div>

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
          onSubmit={() => loadHospitals(false)}
        />
      </div>

      {fromCache && (
        <div className="alert alert-warning" role="status">
          📡 {t.offlineBanner}
        </div>
      )}

      <div className="results-layout">
        <aside className="card filter-panel" aria-label="Search filters">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>Filters</h2>
            <button type="button" className="btn btn-secondary btn-sm" onClick={resetFilters}>
              Reset
            </button>
          </div>

          <div className="filter-group">
            <h3>Sort By</h3>
            <label htmlFor="sort-select" className="sr-only">
              Sort results
            </label>
            <select
              id="sort-select"
              className="select"
              value={emergency ? 'nearest' : sort}
              disabled={emergency}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="nearest">{t.sortNearest}</option>
              <option value="updated">{t.sortUpdated}</option>
              <option value="rating">{t.sortRating}</option>
            </select>
          </div>

          <div className="filter-group">
            <h3>Availability</h3>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={openNow}
                onChange={() => setOpenNow((v) => !v)}
              />
              <span>{t.openNow}</span>
            </label>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={open24x7}
                onChange={() => setOpen24x7((v) => !v)}
              />
              <span>{t.open24x7}</span>
            </label>
          </div>

          <div className="filter-group">
            <h3>Required Services</h3>
            <ServiceChips
              selected={services}
              onToggle={(cat) => toggleItem(setServices, cat)}
            />
          </div>

          <div className="filter-group">
            <h3>Accessibility</h3>
            <AccessibilityFilter
              selected={accessibility}
              onToggle={(feat) => toggleItem(setAccessibility, feat)}
            />
          </div>
        </aside>

        <section aria-label="Hospital results">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 12,
              flexWrap: 'wrap',
              gap: 8,
            }}
          >
            <div aria-live="polite" style={{ fontWeight: 600 }}>
              {loading ? 'Searching...' : `${hospitals.length} hospital(s) found`}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              {lastSyncedAt && <span>Auto-refreshes every 30s • Last check {lastSyncedAt}</span>}
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => loadHospitals(false)}
              >
                ↻ Refresh
              </button>
            </div>
          </div>

          {error && (
            <div className="alert alert-danger" role="alert">
              <p style={{ marginTop: 0 }}>{error}</p>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => loadHospitals(false)}
              >
                Retry
              </button>
            </div>
          )}

          {loading ? (
            <div className="hospital-list">
              <div className="skeleton" />
              <div className="skeleton" />
              <div className="skeleton" />
            </div>
          ) : hospitals.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: 32 }}>
              <h3 style={{ marginTop: 0 }}>No hospitals matched your filters</h3>
              <p style={{ color: 'var(--text-muted)' }}>
                Try expanding your search radius up to 50 km or clearing optional filters.
              </p>
              <button type="button" className="btn btn-primary" onClick={resetFilters}>
                Clear All Filters
              </button>
            </div>
          ) : (
            <div className="hospital-list">
              {hospitals.map((hospital) => (
                <HospitalCard key={hospital.id} hospital={hospital} />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
