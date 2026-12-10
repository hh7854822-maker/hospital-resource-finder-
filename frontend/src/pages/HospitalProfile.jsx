import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  fetchHospitalById,
  fetchHospitalDoctors,
  fetchReviews,
} from '../api.js';
import {
  ACCESSIBILITY_META,
  RESOURCE_META,
  buildDirectionsUrl,
} from '../constants.js';
import StatusBadge from '../components/StatusBadge.jsx';
import ReviewForm from '../components/ReviewForm.jsx';
import ReviewList from '../components/ReviewList.jsx';

const PIN_ICON = L.divIcon({
  className: 'custom-profile-pin',
  html: '<div style="width:28px;height:28px;border-radius:50%;background:#0f5ea8;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:800;">+</div>',
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

export default function HospitalProfile() {
  const { id } = useParams();
  const [hospital, setHospital] = useState(null);
  const [doctors, setDoctors] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [hRes, dRes, rRes] = await Promise.all([
        fetchHospitalById(id),
        fetchHospitalDoctors(id).catch(() => ({ doctors: [] })),
        fetchReviews(id).catch(() => ({ reviews: [] })),
      ]);
      setHospital(hRes.hospital);
      setDoctors(dRes.doctors || []);
      setReviews(rRes.reviews || []);
      setError('');
    } catch (err) {
      setError(err.message || 'Hospital profile could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
    const timer = setInterval(loadData, 30000);
    return () => clearInterval(timer);
  }, [loadData]);

  if (loading) {
    return (
      <div className="container main-content">
        <div className="skeleton" />
      </div>
    );
  }

  if (error || !hospital) {
    return (
      <div className="container main-content">
        <div className="alert alert-danger">{error || 'Hospital not found'}</div>
        <Link to="/results" className="btn btn-secondary">
          ← Back to Hospitals
        </Link>
      </div>
    );
  }

  const iconFor = (cat) =>
    RESOURCE_META.find((r) => r.key === cat)?.icon || '🏥';

  const formatDocTimings = (doc) => {
    if (!doc.timings || doc.timings.length === 0) {
      return 'Not listed on public directory, please call';
    }
    return doc.timings
      .map((s) =>
        s.start_time && s.end_time
          ? `${s.day_name} ${s.start_time}–${s.end_time}`
          : `${s.day_name} (${s.notes || s.mode})`
      )
      .join(' | ');
  };

  return (
    <div className="container main-content">
      <div style={{ marginBottom: 12 }}>
        <Link to="/results" className="btn btn-secondary btn-sm">
          ← Back to Results
        </Link>
      </div>

      <section className="card" style={{ marginBottom: 18 }}>
        <div className="hospital-card-header">
          <div>
            <span className="hero-badge" style={{ marginBottom: 6 }}>
              {hospital.type.toUpperCase()} • {hospital.data_quality?.toUpperCase()} SOURCE
            </span>
            <h1 style={{ margin: '0 0 6px', fontSize: '1.6rem' }}>
              {hospital.name}
            </h1>
            <p style={{ margin: '0 0 8px', color: 'var(--text-muted)' }}>
              {hospital.address} ({hospital.area}, {hospital.city})
            </p>
            <div className="hospital-meta">
              <span>📞 {hospital.phone || 'Not listed, please call'}</span>
              {hospital.email && <span>✉️ {hospital.email}</span>}
              <span>
                ⭐ {hospital.avg_rating ? hospital.avg_rating.toFixed(1) : 'No ratings yet'} (
                {hospital.review_count} reviews)
              </span>
              <span>
                {hospital.open_24x7 === true
                  ? '🕒 24x7 listed'
                  : hospital.open_now === true
                  ? '🕒 Open Now'
                  : hospital.open_now === false
                  ? '🕒 Closed Now'
                  : '🕒 Hours not listed — call'}
              </span>
            </div>
            <div style={{ marginTop: 6, fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              Official source:{' '}
              <a href={hospital.source_url} target="_blank" rel="noopener noreferrer">
                {hospital.source_url}
              </a>{' '}
              • Verified on {hospital.verified_on}
            </div>
          </div>

          <StatusBadge
            status={hospital.status}
            updatedAt={hospital.status_updated_at}
            isStale={hospital.is_stale}
            verifiedOn={hospital.verified_on}
            dataQuality={hospital.data_quality}
            dataSource={hospital.data_source}
          />
        </div>

        <div className="card-actions" style={{ marginTop: 14 }}>
          {hospital.phone ? (
            <a href={`tel:${hospital.phone}`} className="btn btn-primary">
              📞 Call Front Desk ({hospital.phone})
            </a>
          ) : (
            <span className="btn btn-secondary">📞 Not listed, please call</span>
          )}
          <a
            href={buildDirectionsUrl(hospital.lat, hospital.lng, 'osm')}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-secondary"
          >
            🧭 OpenStreetMap Directions
          </a>
          <a
            href={buildDirectionsUrl(hospital.lat, hospital.lng, 'google')}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-secondary"
          >
            🗺️ Google Maps Directions
          </a>
        </div>
      </section>

      <div className="grid-2" style={{ marginBottom: 18 }}>
        <section className="card">
          <h2 style={{ marginTop: 0, fontSize: '1.2rem' }}>
            Resource Availability
          </h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Status</th>
                  <th>Free / Total</th>
                  <th>Notes</th>
                </tr>
              </thead>
              <tbody>
                {hospital.services.map((svc) => (
                  <tr key={svc.category}>
                    <td>
                      {iconFor(svc.category)} <strong>{svc.category}</strong>
                    </td>
                    <td>
                      <span
                        className={`svc-badge ${
                          svc.available === null
                            ? 'unknown'
                            : svc.available
                            ? 'available'
                            : 'unavailable'
                        }`}
                      >
                        {svc.available === null
                          ? 'Not listed'
                          : svc.available
                          ? 'Listed available'
                          : 'Unavailable'}
                      </span>
                    </td>
                    <td>
                      {svc.total !== null && svc.free !== null
                        ? `${svc.free} / ${svc.total}`
                        : 'Not listed, please call'}
                    </td>
                    <td>{svc.notes || 'Not listed, please call'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card">
          <h2 style={{ marginTop: 0, fontSize: '1.2rem' }}>
            Blood Bank Stock (Units)
          </h2>
          <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: 0 }}>
            Real-time blood units are not publicly published by most hospitals; values appear when updated directly by hospital admins.
          </p>
          <div className="blood-grid">
            {hospital.blood_stock.map((b) => (
              <div key={b.blood_group} className="blood-cell">
                <div style={{ fontWeight: 800, fontSize: '1.1rem', color: 'var(--emergency)' }}>
                  {b.blood_group}
                </div>
                <div style={{ fontSize: '0.85rem', fontWeight: 600 }}>
                  {b.units !== null && b.units !== undefined ? `${b.units} units` : 'Not listed'}
                </div>
              </div>
            ))}
          </div>

          <h3 style={{ marginTop: 18, marginBottom: 8, fontSize: '1.05rem' }}>
            Operating Hours
          </h3>
          {hospital.open_24x7 === true ? (
            <p style={{ margin: 0 }}>24 hours a day listed on official source.</p>
          ) : Object.keys(hospital.opening_hours || {}).length > 0 ? (
            <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
              {Object.entries(hospital.opening_hours).map(([day, slot]) => (
                <div key={day}>
                  <strong style={{ textTransform: 'uppercase' }}>{day}:</strong>{' '}
                  {slot.closed ? 'Closed' : `${slot.open} – ${slot.close}`}
                </div>
              ))}
            </div>
          ) : (
            <p style={{ margin: 0, color: 'var(--text-muted)' }}>
              Not listed on official page, please call.
            </p>
          )}
        </section>
      </div>

      {/* Doctors & OPD Timings section */}
      <section className="card" style={{ marginBottom: 18 }}>
        <h2 style={{ marginTop: 0, fontSize: '1.2rem' }}>
          🩺 Doctors &amp; OPD Timings ({doctors.length})
        </h2>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: 0 }}>
          Timings as listed on the hospital website on {hospital.verified_on} (not live). Call to confirm before travelling.
        </p>
        {doctors.length === 0 ? (
          <p style={{ margin: 0, color: 'var(--text-muted)' }}>
            Doctor directory not listed on the scraped official page — please call the hospital desk.
          </p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Doctor</th>
                  <th>Specialty / Department</th>
                  <th>Qualification</th>
                  <th>Listed OPD Timings</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {doctors.map((doc) => (
                  <tr key={doc.id}>
                    <td>
                      <strong>{doc.name}</strong>
                      {doc.designation && (
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                          {doc.designation}
                        </div>
                      )}
                    </td>
                    <td>
                      {doc.specialty}
                      {doc.department && doc.department !== doc.specialty && (
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                          {doc.department}
                        </div>
                      )}
                    </td>
                    <td>{doc.qualification || 'Not listed'}</td>
                    <td>{formatDocTimings(doc)}</td>
                    <td>
                      {doc.listed_available_now ? (
                        <span className="status-badge status-accepting">
                          Listed as available now
                        </span>
                      ) : (
                        <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                          Verified {doc.verified_on}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="grid-2" style={{ marginBottom: 18 }}>
        <section className="card">
          <h2 style={{ marginTop: 0, fontSize: '1.2rem' }}>
            Accessibility Features
          </h2>
          <div style={{ display: 'grid', gap: 8 }}>
            {ACCESSIBILITY_META.map((feat) => {
              const raw = hospital.accessibility?.[feat.key];
              const label =
                raw === true ? '✓ Listed' : raw === false ? '✕ Not listed' : '○ Not listed publicly';
              return (
                <div
                  key={feat.key}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    padding: '6px 10px',
                    borderRadius: 8,
                    background: raw === true ? 'var(--success-bg)' : 'var(--surface-alt)',
                    color: raw === true ? 'var(--success)' : 'var(--text-muted)',
                    fontWeight: 600,
                  }}
                >
                  <span>{feat.label}</span>
                  <span>{label}</span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="card">
          <h2 style={{ marginTop: 0, fontSize: '1.2rem' }}>Location Map</h2>
          <div className="mini-map">
            <MapContainer
              center={[hospital.lat, hospital.lng]}
              zoom={14}
              style={{ height: '100%', width: '100%' }}
            >
              <TileLayer
                attribution="&copy; OpenStreetMap contributors"
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <Marker position={[hospital.lat, hospital.lng]} icon={PIN_ICON}>
                <Popup>{hospital.name}</Popup>
              </Marker>
            </MapContainer>
          </div>
        </section>
      </div>

      <section className="grid-2">
        <ReviewForm
          hospitalId={hospital.id}
          onReviewAdded={() => loadData()}
        />
        <div>
          <h2 style={{ marginTop: 0, fontSize: '1.2rem' }}>
            Patient &amp; Attendant Reviews ({reviews.length})
          </h2>
          <ReviewList reviews={reviews} onReported={() => loadData()} />
        </div>
      </section>
    </div>
  );
}
