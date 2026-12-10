import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { fetchHospitals } from '../api.js';
import { DEFAULT_CITY } from '../context/AppContext.jsx';
import { buildDirectionsUrl } from '../constants.js';
import StatusBadge from '../components/StatusBadge.jsx';

const STATUS_COLORS = {
  'Accepting emergencies': '#166534',
  Busy: '#b45309',
  Diverting: '#c81e1e',
  Closed: '#4b5563',
};

function createPinIcon(color, label = '') {
  return L.divIcon({
    className: 'custom-map-pin',
    html: `<div style="width:26px;height:26px;border-radius:50%;background:${color};border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;color:#fff;font-size:11px;font-weight:700;">${label}</div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
    popupAnchor: [0, -12],
  });
}

const USER_ICON = createPinIcon('#0f5ea8', 'U');

export default function MapView() {
  const [searchParams] = useSearchParams();
  const lat = Number(searchParams.get('lat')) || DEFAULT_CITY.lat;
  const lng = Number(searchParams.get('lng')) || DEFAULT_CITY.lng;
  const radius = Number(searchParams.get('radius')) || 25;
  const emergency = searchParams.get('emergency') === 'true';
  const services = searchParams.get('services') || '';

  const [hospitals, setHospitals] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchHospitals({ lat, lng, radius, emergency, services })
      .then((res) => {
        if (!active) return;
        setHospitals(res.hospitals || []);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Unable to load map data');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [lat, lng, radius, emergency, services]);

  return (
    <div className="container main-content">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 10,
          marginBottom: 14,
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: '1.45rem' }}>
            Interactive Bengaluru Hospital Map
          </h1>
          <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
            OpenStreetMap • Verified Source Pins &amp; Admin Live Status Pins • Blue (U): Search Origin
          </div>
        </div>
        <Link to={`/results?${searchParams.toString()}`} className="btn btn-secondary">
          ← Back to List View
        </Link>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="results-layout">
        <div className="card" style={{ maxHeight: 540, overflowY: 'auto' }}>
          <h2 style={{ marginTop: 0, fontSize: '1.05rem' }}>
            Hospitals ({hospitals.length})
          </h2>
          {loading ? (
            <p>Loading map pins...</p>
          ) : (
            <div style={{ display: 'grid', gap: 8 }}>
              {hospitals.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => setSelectedId(h.id)}
                  style={{
                    textAlign: 'left',
                    padding: 10,
                    borderRadius: 8,
                    border:
                      selectedId === h.id
                        ? '2px solid var(--primary)'
                        : '1px solid var(--border)',
                    background:
                      selectedId === h.id ? 'var(--primary-soft)' : 'var(--surface)',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>{h.name}</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    {h.area} • {h.distance_km} km • {h.status || h.data_quality}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="map-container">
          <MapContainer
            center={[lat, lng]}
            zoom={12}
            style={{ height: '100%', width: '100%' }}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <Marker position={[lat, lng]} icon={USER_ICON}>
              <Popup>
                <strong>Search Origin</strong>
                <br />
                {lat.toFixed(4)}, {lng.toFixed(4)}
              </Popup>
            </Marker>

            {hospitals.map((h) => {
              const color = h.status
                ? STATUS_COLORS[h.status] || '#0f5ea8'
                : h.data_quality === 'verified'
                ? '#0f5ea8'
                : '#64748b';
              return (
                <Marker
                  key={h.id}
                  position={[h.lat, h.lng]}
                  icon={createPinIcon(color, 'H')}
                >
                  <Popup>
                    <div style={{ minWidth: 210 }}>
                      <strong>{h.name}</strong>
                      <div style={{ fontSize: '0.82rem', margin: '4px 0' }}>
                        {h.area} • {h.distance_km} km
                      </div>
                      <StatusBadge
                        status={h.status}
                        updatedAt={h.status_updated_at}
                        isStale={h.is_stale}
                        verifiedOn={h.verified_on}
                        dataQuality={h.data_quality}
                        dataSource={h.data_source}
                      />
                      <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
                        {h.phone && (
                          <a href={`tel:${h.phone}`} className="btn btn-primary btn-sm">
                            Call
                          </a>
                        )}
                        <a
                          href={buildDirectionsUrl(h.lat, h.lng, 'osm')}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-secondary btn-sm"
                        >
                          Directions
                        </a>
                        <Link to={`/hospital/${h.id}`} className="btn btn-secondary btn-sm">
                          Profile
                        </Link>
                      </div>
                    </div>
                  </Popup>
                </Marker>
              );
            })}
          </MapContainer>
        </div>
      </div>
    </div>
  );
}
