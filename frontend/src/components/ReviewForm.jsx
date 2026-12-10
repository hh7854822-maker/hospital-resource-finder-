import React, { useState } from 'react';
import { postReview } from '../api.js';
import { useApp } from '../context/AppContext.jsx';

export default function ReviewForm({ hospitalId, onReviewAdded }) {
  const { auth } = useApp();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      const res = await postReview(
        hospitalId,
        { rating, comment },
        auth?.token || null
      );
      setComment('');
      setSuccess('Thank you! Your review has been posted.');
      if (onReviewAdded) onReviewAdded(res.review);
    } catch (err) {
      setError(err.message || 'Could not submit review.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="card" aria-label="Submit hospital review">
      <h3 style={{ marginTop: 0 }}>Leave Feedback</h3>
      <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: 0 }}>
        One review per device per hospital per day. No personal details are collected.
      </p>

      {error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}
      {success && (
        <div className="alert alert-info" role="status">
          {success}
        </div>
      )}

      <div style={{ marginBottom: 12 }}>
        <label htmlFor="review-rating" style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>
          Rating
        </label>
        <select
          id="review-rating"
          className="select"
          value={rating}
          onChange={(e) => setRating(Number(e.target.value))}
          style={{ maxWidth: 220 }}
        >
          <option value={5}>5 Stars — Very Helpful</option>
          <option value={4}>4 Stars — Good</option>
          <option value={3}>3 Stars — Average</option>
          <option value={2}>2 Stars — Needs Improvement</option>
          <option value={1}>1 Star — Poor</option>
        </select>
      </div>

      <div style={{ marginBottom: 12 }}>
        <label htmlFor="review-comment" style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>
          Comment (optional, max 600 chars)
        </label>
        <textarea
          id="review-comment"
          className="textarea"
          maxLength={600}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Share wait times, signage clarity, or desk responsiveness..."
        />
      </div>

      <button type="submit" className="btn btn-primary" disabled={submitting}>
        {submitting ? 'Submitting...' : 'Submit Review'}
      </button>
    </form>
  );
}
