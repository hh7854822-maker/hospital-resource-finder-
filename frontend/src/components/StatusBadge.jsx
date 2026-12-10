import React from 'react';
import { formatTimeAgo } from '../constants.js';
import { useApp } from '../context/AppContext.jsx';

const STATUS_CLASS = {
  'Accepting emergencies': 'status-accepting',
  Busy: 'status-busy',
  Diverting: 'status-diverting',
  Closed: 'status-closed',
};

const STATUS_ICON = {
  'Accepting emergencies': '●',
  Busy: '▲',
  Diverting: '◆',
  Closed: '■',
};

export default function StatusBadge({
  status,
  updatedAt,
  isStale,
  verifiedOn,
  dataQuality,
  dataSource,
}) {
  const { t } = useApp();
  const isAdminLive = dataSource === 'hospital admin' && Boolean(status);

  if (!isAdminLive) {
    const label = status || (dataQuality === 'verified' ? 'Website Verified' : 'Partial Listing');
    const cls = dataQuality === 'verified' ? 'status-accepting' : 'status-busy';
    const asListed = (t.timingsAsListed || 'Timings as listed on the hospital website on {date}').replace(
      '{date}',
      verifiedOn || '2026-12-03'
    );
    return (
      <div className="status-wrap" aria-live="polite">
        <span className={`status-badge ${cls}`}>
          <span aria-hidden="true">{dataQuality === 'verified' ? '✓' : '○'}</span>
          <span>{label}</span>
        </span>
        <span className="updated-time">{asListed}</span>
      </div>
    );
  }

  const cls = STATUS_CLASS[status] || 'status-busy';
  const icon = STATUS_ICON[status] || '●';

  return (
    <div className="status-wrap" aria-live="polite">
      <span className={`status-badge ${cls}`}>
        <span aria-hidden="true">{icon}</span>
        <span>{status}</span>
      </span>
      <span className="updated-time">
        {formatTimeAgo(updatedAt)} (by hospital admin)
      </span>
      {isStale && <span className="stale-tag">⚠ {t.staleWarning}</span>}
    </div>
  );
}
