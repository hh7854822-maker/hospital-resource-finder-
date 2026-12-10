import React, { useState } from 'react';
import { reportReview } from '../api.js';

export default function ReviewList({ reviews, onReported }) {
  const [reportedIds, setReportedIds] = useState(new Set());
  const [message, setMessage] = useState('');

  const handleReport = async (id) => {
    try {
      await reportReview(id);
      setReportedIds((prev) => new Set([...prev, id]));
      setMessage('Review flagged for moderator review.');
      if (onReported) onReported(id);
    } catch {
      setMessage('Unable to report review right now.');
    }
  };

  if (!reviews || reviews.length === 0) {
    return (
      <div className="card">
        <p style={{ margin: 0, color: 'var(--text-muted)' }}>
          No reviews yet for this hospital.
        </p>
      </div>
    );
  }

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {message && (
        <div className="alert alert-info" role="status" style={{ marginBottom: 0 }}>
          {message}
        </div>
      )}
      {reviews.map((rev) => {
        const isReported = rev.reported || reportedIds.has(rev.id);
        return (
          <div key={rev.id} className="card" style={{ padding: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <strong>
                {'★'.repeat(rev.rating)}
                {'☆'.repeat(5 - rev.rating)} ({rev.rating}/5)
              </strong>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                {new Date(rev.created_at).toLocaleDateString()}
              </span>
            </div>
            {rev.comment && <p style={{ margin: '8px 0' }}>{rev.comment}</p>}
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={isReported}
                onClick={() => handleReport(rev.id)}
              >
                {isReported ? '⚑ Reported' : '⚑ Report review'}
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
