import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  detectSpecialties,
  detectSpecialtiesAi,
  fetchDoctors,
  fetchSpecialties,
  fetchSpecialtyFeatures,
} from '../api.js';
import { DEFAULT_CITY, useApp } from '../context/AppContext.jsx';
import { buildDirectionsUrl } from '../constants.js';
import SearchBar from '../components/SearchBar.jsx';
import AccessibilityFilter from '../components/AccessibilityFilter.jsx';

export default function DoctorResults() {
  const { t } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const navState = location.state || {};

  const [specialty, setSpecialty] = useState(
    navState.detectedSpecialty || searchParams.get('specialty') || 'Cardiology'
  );
  const [lat, setLat] = useState(Number(searchParams.get('lat')) || DEFAULT_CITY.lat);
  const [lng, setLng] = useState(Number(searchParams.get('lng')) || DEFAULT_CITY.lng);
  const [radius, setRadius] = useState(Number(searchParams.get('radius')) || 25);
  const [day, setDay] = useState(searchParams.get('day') || 'any');
  const [time, setTime] = useState(searchParams.get('time') || 'any');
  const [hospType, setHospType] = useState(searchParams.get('type') || 'all');
  const [accessibility, setAccessibility] = useState([]);
  const [query, setQuery] = useState('');

  // Transient in-memory prescription context (never persisted or sent as file)
  const [fromPrescription, setFromPrescription] = useState(Boolean(navState.fromPrescription));
  const [extractedText, setExtractedText] = useState(navState.extractedText || '');
  const [detectReason, setDetectReason] = useState(navState.reason || '');
  const [defaultedToGeneral, setDefaultedToGeneral] = useState(
    Boolean(navState.defaultedToGeneral)
  );
  const [showWhy, setShowWhy] = useState(false);
  const [showChangeSelect, setShowChangeSelect] = useState(false);
  const [showExtractedText, setShowExtractedText] = useState(false);
  const [detectBusy, setDetectBusy] = useState(false);
  const [aiEnabled, setAiEnabled] = useState(false);
  const [showAiConsent, setShowAiConsent] = useState(false);

  const [specialties, setSpecialties] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [suggestedHospitals, setSuggestedHospitals] = useState([]);
  const [autoExpandNotice, setAutoExpandNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Tracks (specialty, lat, lng) so radius auto-expands to 25 km at most ONCE
  const autoExpandedKeyRef = useRef('');

  useEffect(() => {
    fetchSpecialties()
      .then((res) => setSpecialties(res.specialties || []))
      .catch(() => {});
    fetchSpecialtyFeatures()
      .then((res) => setAiEnabled(Boolean(res?.aiEnhanceEnabled)))
      .catch(() => {});
  }, []);

  // Clear sensitive text on unmount
  useEffect(() => {
    return () => {
      setExtractedText('');
      setDetectReason('');
    };
  }, []);

  const loadDoctors = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchDoctors({
        specialty,
        lat,
        lng,
        radius,
        day,
        time,
        type: hospType,
        accessibility: accessibility.join(','),
      });
      const list = res.doctors || [];
      const expandKey = `${specialty}|${lat}|${lng}`;

      if (list.length === 0 && radius < 25 && autoExpandedKeyRef.current !== expandKey) {
        autoExpandedKeyRef.current = expandKey;
        setAutoExpandNotice(
          `No ${specialty || 'matching'} doctors found within ${radius} km. Automatically expanded search to 25 km.`
        );
        setRadius(25);
        return;
      }

      setDoctors(list);
      setSuggestedHospitals(res.suggestedHospitals || []);
    } catch (err) {
      setError(err.message || 'Failed to load doctor listings.');
    } finally {
      setLoading(false);
    }
  }, [specialty, lat, lng, radius, day, time, hospType, accessibility]);

  useEffect(() => {
    const next = new URLSearchParams({
      specialty,
      lat: String(lat),
      lng: String(lng),
      radius: String(radius),
      day,
      time,
      type: hospType,
    });
    setSearchParams(next, { replace: true });
    loadDoctors();
  }, [specialty, lat, lng, radius, day, time, hospType, accessibility, loadDoctors, setSearchParams]);

  const handleSpecialtyChange = (nextSpec) => {
    setSpecialty(nextSpec);
    setDefaultedToGeneral(false);
    setAutoExpandNotice('');
    setShowChangeSelect(false);
    if (nextSpec) {
      setDetectReason(`Manually selected ${nextSpec}`);
    }
  };

  const applyDetectionResult = (res, sourceText) => {
    const top = res.candidates?.[0];
    setAutoExpandNotice('');
    setExtractedText(sourceText);
    if (top?.specialty) {
      setSpecialty(top.specialty);
      setDetectReason(top.reason || '');
      setDefaultedToGeneral(false);
    } else {
      setSpecialty('General Medicine');
      setDetectReason('');
      setDefaultedToGeneral(true);
    }
    setFromPrescription(true);
  };

  const handleSearchAgainFromText = async () => {
    if (!extractedText.trim()) {
      handleSpecialtyChange('General Medicine');
      setDefaultedToGeneral(true);
      return;
    }
    setDetectBusy(true);
    setError('');
    try {
      const res = await detectSpecialties(extractedText);
      applyDetectionResult(res, extractedText);
    } catch (err) {
      setError(err.message || 'Could not re-analyze text.');
    } finally {
      setDetectBusy(false);
    }
  };

  const handleAiImprove = async () => {
    setShowAiConsent(false);
    setDetectBusy(true);
    try {
      const res = await detectSpecialtiesAi(extractedText);
      applyDetectionResult(res, extractedText);
    } catch (err) {
      setError(err.message || 'Optional AI enhancement unavailable.');
    } finally {
      setDetectBusy(false);
    }
  };

  const handleClearPrescription = () => {
    setFromPrescription(false);
    setExtractedText('');
    setDetectReason('');
    setDefaultedToGeneral(false);
    setShowExtractedText(false);
    setShowWhy(false);
    setShowChangeSelect(false);
    setShowAiConsent(false);
    navigate(`/doctors?specialty=${encodeURIComponent(specialty)}&lat=${lat}&lng=${lng}&radius=${radius}`, {
      replace: true,
      state: null,
    });
  };

  const toggleAccess = (feat) => {
    setAccessibility((prev) =>
      prev.includes(feat) ? prev.filter((x) => x !== feat) : [...prev, feat]
    );
  };

  const formatSlots = (slots) => {
    if (!slots || slots.length === 0) return t.notListedCall || 'Not listed, please call';
    return slots
      .map((s) =>
        s.start_time && s.end_time
          ? `${s.day_name} ${s.start_time}–${s.end_time} (${s.mode})`
          : `${s.day_name} (${s.notes || s.mode})`
      )
      .join(', ');
  };

  return (
    <div className="container main-content">
      {/* Top Prescription Detected Chip & Collapsible Extracted Text */}
      {(fromPrescription || specialty) && (
        <div className="card" style={{ marginBottom: 14, padding: 14, background: 'var(--surface-alt)' }}>
          {defaultedToGeneral && (
            <div className="alert alert-warning" role="status" style={{ marginBottom: 10 }}>
              We couldn&apos;t find a specialty in this prescription. Showing <strong>General Medicine</strong>.{' '}
              <button
                type="button"
                className="preset-link"
                onClick={() => setShowChangeSelect(true)}
              >
                Change specialty
              </button>
            </div>
          )}

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
              <span
                className="status-badge status-accepting"
                style={{ fontSize: '0.92rem', padding: '6px 12px' }}
              >
                <span>
                  Detected: <strong>{specialty || 'All Specialties'}</strong>
                </span>
              </span>

              {detectReason && (
                <button
                  type="button"
                  className="preset-link"
                  aria-expanded={showWhy}
                  onClick={() => setShowWhy((v) => !v)}
                >
                  (why?)
                </button>
              )}

              <button
                type="button"
                className="btn btn-secondary btn-sm"
                aria-expanded={showChangeSelect}
                onClick={() => setShowChangeSelect((v) => !v)}
              >
                [Change]
              </button>

              {(fromPrescription || extractedText) && (
                <>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    aria-expanded={showExtractedText}
                    onClick={() => setShowExtractedText((v) => !v)}
                  >
                    {showExtractedText ? 'Hide extracted text' : 'Show extracted text'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={handleClearPrescription}
                  >
                    🧹 Clear
                  </button>
                </>
              )}
            </div>

            <Link to="/" className="btn btn-secondary btn-sm">
              📄 Upload / Type Another Prescription
            </Link>
          </div>

          {showWhy && detectReason && (
            <div className="alert alert-info" role="note" style={{ marginTop: 10 }}>
              <strong>Why {specialty}:</strong> {detectReason}
              {aiEnabled && extractedText.trim() && (
                <div style={{ marginTop: 8 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={detectBusy}
                    onClick={() => setShowAiConsent(true)}
                  >
                    ✨ Improve with AI (Text Only)
                  </button>
                </div>
              )}
            </div>
          )}

          {showAiConsent && (
            <div className="alert alert-info" role="dialog" aria-label="AI enhancement consent" style={{ marginTop: 10 }}>
              <p style={{ margin: '0 0 8px' }}>
                <strong>Confirm Optional AI Text Analysis:</strong> Only the edited text (never your uploaded file) will be sent to suggest a medical specialty.
              </p>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn btn-primary btn-sm" onClick={handleAiImprove}>
                  I Consent — Send Text Only
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowAiConsent(false)}>
                  Cancel
                </button>
              </div>
            </div>
          )}

          {showChangeSelect && (
            <div style={{ marginTop: 10, display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              <label htmlFor="detected-specialty-select" style={{ fontWeight: 600, fontSize: '0.88rem' }}>
                Choose specialty:
              </label>
              <select
                id="detected-specialty-select"
                aria-label="Change detected specialty"
                className="select"
                style={{ maxWidth: 320 }}
                value={specialty}
                onChange={(e) => handleSpecialtyChange(e.target.value)}
              >
                <option value="">All Specialties</option>
                {specialties.map((sp) => (
                  <option key={sp.id} value={sp.name}>
                    {sp.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {showExtractedText && (
            <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
              <div className="alert alert-warning" role="note" style={{ marginBottom: 8 }}>
                ✍️ {t.handwritingWarning || 'Handwriting may not be read correctly. Please check the text.'}
              </div>
              <label htmlFor="doctor-ocr-editor" style={{ display: 'block', fontWeight: 600, fontSize: '0.88rem', marginBottom: 4 }}>
                Extracted Prescription Text (fix OCR mistakes, then Search again)
              </label>
              <textarea
                id="doctor-ocr-editor"
                className="textarea"
                rows={4}
                value={extractedText}
                onChange={(e) => setExtractedText(e.target.value)}
              />
              <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={detectBusy}
                  onClick={handleSearchAgainFromText}
                >
                  {detectBusy ? 'Re-analyzing...' : 'Search again'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Location & Quick Filter Controls */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 10 }}>
          <h1 style={{ margin: 0, fontSize: '1.4rem' }}>
            🩺 Doctors &amp; Verified OPD Timings
          </h1>
          <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            Sorted nearest first • Official websites only
          </span>
        </div>

        <SearchBar
          query={query}
          onQueryChange={setQuery}
          lat={lat}
          lng={lng}
          onLocationChange={(nextLat, nextLng) => {
            autoExpandedKeyRef.current = '';
            setAutoExpandNotice('');
            setLat(nextLat);
            setLng(nextLng);
          }}
          radius={radius}
          onRadiusChange={(r) => {
            setAutoExpandNotice('');
            setRadius(r);
          }}
          onSubmit={loadDoctors}
        />

        {/* Quick Filter Chips (Available now, Today, Tomorrow, Morning/Afternoon/Evening, Govt/Private) */}
        <div className="chips-grid" style={{ marginTop: 12, marginBottom: 0 }} role="group" aria-label="Quick doctor filters">
          <button
            type="button"
            className="toggle-btn"
            aria-pressed={time === 'now'}
            onClick={() => setTime((v) => (v === 'now' ? 'any' : 'now'))}
          >
            ● Available now
          </button>
          <button
            type="button"
            className="toggle-btn"
            aria-pressed={day === 'today'}
            onClick={() => setDay((v) => (v === 'today' ? 'any' : 'today'))}
          >
            Today
          </button>
          <button
            type="button"
            className="toggle-btn"
            aria-pressed={day === 'tomorrow'}
            onClick={() => setDay((v) => (v === 'tomorrow' ? 'any' : 'tomorrow'))}
          >
            Tomorrow
          </button>
          <button
            type="button"
            className="toggle-btn"
            aria-pressed={time === 'morning'}
            onClick={() => setTime((v) => (v === 'morning' ? 'any' : 'morning'))}
          >
            Morning
          </button>
          <button
            type="button"
            className="toggle-btn"
            aria-pressed={time === 'afternoon'}
            onClick={() => setTime((v) => (v === 'afternoon' ? 'any' : 'afternoon'))}
          >
            Afternoon
          </button>
          <button
            type="button"
            className="toggle-btn"
            aria-pressed={time === 'evening'}
            onClick={() => setTime((v) => (v === 'evening' ? 'any' : 'evening'))}
          >
            Evening
          </button>
          <button
            type="button"
            className="toggle-btn"
            aria-pressed={hospType === 'government'}
            onClick={() => setHospType((v) => (v === 'government' ? 'all' : 'government'))}
          >
            Government
          </button>
          <button
            type="button"
            className="toggle-btn"
            aria-pressed={hospType === 'private'}
            onClick={() => setHospType((v) => (v === 'private' ? 'all' : 'private'))}
          >
            Private
          </button>
        </div>
      </div>

      {autoExpandNotice && (
        <div className="alert alert-info" role="status" style={{ marginBottom: 14 }}>
          ℹ️ {autoExpandNotice}
        </div>
      )}

      <div className="results-layout">
        <aside className="card filter-panel" aria-label="Doctor filters">
          <div className="filter-group">
            <h3>Specialty</h3>
            <select
              aria-label="Filter by specialty"
              className="select"
              value={specialty}
              onChange={(e) => handleSpecialtyChange(e.target.value)}
            >
              <option value="">All Specialties</option>
              {specialties.map((sp) => (
                <option key={sp.id} value={sp.name}>
                  {sp.name}
                </option>
              ))}
            </select>
          </div>

          <div className="filter-group">
            <h3>Day of Week</h3>
            <select
              aria-label="Filter by day"
              className="select"
              value={day}
              onChange={(e) => setDay(e.target.value)}
            >
              <option value="any">Any day</option>
              <option value="today">Today (IST)</option>
              <option value="tomorrow">Tomorrow (IST)</option>
              <option value="1">Monday</option>
              <option value="2">Tuesday</option>
              <option value="3">Wednesday</option>
              <option value="4">Thursday</option>
              <option value="5">Friday</option>
              <option value="6">Saturday</option>
              <option value="0">Sunday</option>
            </select>
          </div>

          <div className="filter-group">
            <h3>Time of Day</h3>
            <select
              aria-label="Filter by time window"
              className="select"
              value={time}
              onChange={(e) => setTime(e.target.value)}
            >
              <option value="any">Any time</option>
              <option value="now">Listed as available now</option>
              <option value="morning">Morning (06:00–12:00)</option>
              <option value="afternoon">Afternoon (12:00–17:00)</option>
              <option value="evening">Evening (17:00+)</option>
            </select>
          </div>

          <div className="filter-group">
            <h3>Hospital Type</h3>
            <select
              aria-label="Filter by hospital type"
              className="select"
              value={hospType}
              onChange={(e) => setHospType(e.target.value)}
            >
              <option value="all">All (Govt, Trust, Private)</option>
              <option value="government">Government</option>
              <option value="trust">Trust / Charitable</option>
              <option value="private">Private</option>
            </select>
          </div>

          <div className="filter-group">
            <h3>Hospital Accessibility</h3>
            <AccessibilityFilter selected={accessibility} onToggle={toggleAccess} />
          </div>
        </aside>

        <section aria-label="Doctor results">
          <div style={{ marginBottom: 12, fontWeight: 600 }} aria-live="polite">
            {loading
              ? 'Searching doctors...'
              : `${doctors.length} doctor(s) found${specialty ? ` for ${specialty}` : ''} within ${radius} km`}
          </div>

          {error && <div className="alert alert-danger">{error}</div>}

          {loading ? (
            <div className="hospital-list">
              <div className="skeleton" />
              <div className="skeleton" />
            </div>
          ) : doctors.length === 0 ? (
            <div className="card" style={{ padding: 24 }}>
              <h3 style={{ marginTop: 0 }}>
                No listed {specialty ? `${specialty} ` : ''}doctors matched within {radius} km
              </h3>
              <p style={{ color: 'var(--text-muted)' }}>
                Some official hospital pages omit individual doctor rosters or exact OPD hours. Try clearing day/time filters or calling nearby hospitals with matching departments below.
              </p>

              {suggestedHospitals.length > 0 && (
                <div style={{ marginTop: 14, marginBottom: 14 }}>
                  <h4 style={{ margin: '0 0 8px' }}>
                    Nearby hospitals with {specialty || 'matching department'}:
                  </h4>
                  <div className="hospital-list">
                    {suggestedHospitals.map((sh) => (
                      <div key={sh.id} className="card" style={{ padding: 12, background: 'var(--surface-alt)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                          <div>
                            <Link to={`/hospital/${sh.id}`}>
                              <strong>{sh.name}</strong>
                            </Link>{' '}
                            ({sh.type}) — 📍 <strong>{sh.distance_km} km</strong> away
                          </div>
                          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                            {sh.phone ? (
                              <a href={`tel:${sh.phone}`} className="btn btn-primary btn-sm">
                                📞 Call ({sh.phone})
                              </a>
                            ) : (
                              <span className="btn btn-secondary btn-sm">
                                📞 {t.notListedCall || 'Not listed, please call'}
                              </span>
                            )}
                            <a
                              href={buildDirectionsUrl(sh.lat, sh.lng, 'osm')}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn btn-secondary btn-sm"
                            >
                              🧭 Directions
                            </a>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setDay('any');
                  setTime('any');
                  setHospType('all');
                  setRadius(50);
                }}
              >
                Show All {specialty || ''} Doctors (50 km)
              </button>
            </div>
          ) : (
            <div className="hospital-list">
              {doctors.map((doc) => (
                <article key={doc.id} className="card hospital-card">
                  <div className="hospital-card-header">
                    <div>
                      <h2 className="hospital-card-title" style={{ marginBottom: 4 }}>
                        {doc.name}
                      </h2>
                      <div className="hospital-meta">
                        <span>
                          <strong>{doc.specialty}</strong>
                          {doc.department ? ` • ${doc.department}` : ''}
                        </span>
                        {doc.qualification && <span>🎓 {doc.qualification}</span>}
                      </div>
                      <div style={{ marginTop: 6, fontSize: '0.92rem' }}>
                        🏥 <Link to={`/hospital/${doc.hospital.id}`}><strong>{doc.hospital.name}</strong></Link>{' '}
                        ({doc.hospital.type}) — 📍 <strong>{doc.hospital.distance_km} km</strong> away
                      </div>
                    </div>

                    <div className="status-wrap">
                      {doc.listed_available_now ? (
                        <span className="status-badge status-accepting">
                          ● {t.listedAvailableNow || 'Listed as available now'}
                        </span>
                      ) : (
                        <span className="status-badge status-busy">
                          ○ Timings on file
                        </span>
                      )}
                      <span className="updated-time">
                        Timings as listed on {doc.verified_on}. Call to confirm.
                      </span>
                    </div>
                  </div>

                  <div style={{ fontSize: '0.9rem', background: 'var(--surface-alt)', padding: 10, borderRadius: 8 }}>
                    {doc.today_timings?.length > 0 ? (
                      <div>
                        <strong>Today&apos;s OPD Timings:</strong>{' '}
                        <span>{formatSlots(doc.today_timings)}</span>
                      </div>
                    ) : doc.next_available_day ? (
                      <div>
                        <strong>Next listed day:</strong>{' '}
                        <span>
                          {doc.next_available_day.day_name}{' '}
                          {doc.next_available_day.start_time && doc.next_available_day.end_time
                            ? `${doc.next_available_day.start_time}–${doc.next_available_day.end_time}`
                            : ''}
                        </span>
                      </div>
                    ) : (
                      <div>
                        <strong>OPD Timings:</strong>{' '}
                        <span>{formatSlots(doc.timings)}</span>
                      </div>
                    )}
                    {doc.source_url && (
                      <div style={{ marginTop: 4, fontSize: '0.82rem' }}>
                        <a href={doc.source_url} target="_blank" rel="noopener noreferrer">
                          Official source ↗
                        </a>
                      </div>
                    )}
                  </div>

                  <div className="card-actions">
                    {doc.hospital.phone ? (
                      <a href={`tel:${doc.hospital.phone}`} className="btn btn-primary btn-sm">
                        📞 {t.callNow} ({doc.hospital.phone})
                      </a>
                    ) : (
                      <span className="btn btn-secondary btn-sm">
                        📞 {t.notListedCall || 'Not listed, please call'}
                      </span>
                    )}
                    <a
                      href={buildDirectionsUrl(doc.hospital.lat, doc.hospital.lng, 'osm')}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-secondary btn-sm"
                    >
                      🧭 {t.directions}
                    </a>
                    <Link to={`/hospital/${doc.hospital.id}`} className="btn btn-secondary btn-sm">
                      Hospital Profile →
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
