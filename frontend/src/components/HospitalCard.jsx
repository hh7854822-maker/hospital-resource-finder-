import React from 'react';
import { Link } from 'react-router-dom';
import { RESOURCE_META, buildDirectionsUrl } from '../constants.js';
import { useApp } from '../context/AppContext.jsx';
import StatusBadge from './StatusBadge.jsx';

export default function HospitalCard({ hospital }) {
  const { t } = useApp();

  const serviceSummary = (catKey) => {
    const svc = hospital.services?.find((s) => s.category === catKey);
    if (!svc || svc.available === null || svc.available === undefined) {
      return { state: 'unknown', label: `${catKey}: Not listed` };
    }
    if (!svc.available) {
      return { state: 'unavailable', label: `${catKey}: Unavailable` };
    }
    if ((catKey === 'ICU' || catKey === 'Ambulance Services') && svc.total !== null && svc.free !== null) {
      return {
        state: 'available',
        label: `${catKey === 'ICU' ? 'ICU' : 'Ambulance'}: ${svc.free}/${svc.total} free`,
      };
    }
    return {
      state: 'available',
      label: `${catKey}: Listed`,
    };
  };

  return (
    <article className="card hospital-card" aria-label={hospital.name}>
      <div className="hospital-card-header">
        <div>
          <h3 className="hospital-card-title">
            <Link to={`/hospital/${hospital.id}`}>{hospital.name}</Link>
          </h3>
          <div className="hospital-meta">
            <span>
              <strong>{hospital.area}</strong> • {hospital.type}
            </span>
            {hospital.distance_km !== null && hospital.distance_km !== undefined && (
              <span>
                📍 <strong>{hospital.distance_km} km</strong> away
              </span>
            )}
            <span>
              👨‍⚕️ {hospital.doctor_count || 0} listed doctor(s)
            </span>
            <span>
              {hospital.open_24x7 === true
                ? '🕒 24x7 listed'
                : hospital.open_now === true
                ? '🕒 Open now'
                : hospital.open_now === false
                ? '🕒 Closed now'
                : '🕒 Hours not listed'}
            </span>
          </div>
          <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginTop: 4 }}>
            {hospital.address}
          </div>
        </div>

        <StatusBadge
          status={hospital.status}
          updatedAt={hospital.status_updated_at || hospital.last_updated}
          isStale={hospital.is_stale}
          verifiedOn={hospital.verified_on}
          dataQuality={hospital.data_quality}
          dataSource={hospital.data_source}
        />
      </div>

      <div className="service-badges">
        {RESOURCE_META.map((meta) => {
          const info = serviceSummary(meta.key);
          return (
            <span key={meta.key} className={`svc-badge ${info.state}`}>
              <span aria-hidden="true">{meta.icon}</span>
              <span>{info.label}</span>
            </span>
          );
        })}
      </div>

      <div className="card-actions">
        {hospital.phone ? (
          <a
            className="btn btn-primary btn-sm"
            href={`tel:${hospital.phone}`}
            aria-label={`Call ${hospital.name} at ${hospital.phone}`}
          >
            📞 {t.callNow} ({hospital.phone})
          </a>
        ) : (
          <span className="btn btn-secondary btn-sm" aria-label="Phone not listed">
            📞 {t.notListedCall || 'Not listed, please call'}
          </span>
        )}
        <a
          className="btn btn-secondary btn-sm"
          href={buildDirectionsUrl(hospital.lat, hospital.lng, 'osm')}
          target="_blank"
          rel="noopener noreferrer"
        >
          🧭 {t.directions} (OSM)
        </a>
        <Link className="btn btn-secondary btn-sm" to={`/hospital/${hospital.id}`}>
          {t.viewDetails} →
        </Link>
      </div>
    </article>
  );
}
