import React, { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { detectSpecialties } from '../api.js';
import { DEFAULT_CITY, useApp } from '../context/AppContext.jsx';
import {
  extractTextLocally,
  validatePrescriptionFile,
} from '../utils/prescriptionOcr.js';

/**
 * Single unified Home-screen box: "Upload prescription or type it".
 * Runs offline OCR + deterministic specialty detection immediately and jumps
 * straight to /doctors without an intermediate review or specialty-picker page.
 */
export default function PrescriptionBox({
  lat = DEFAULT_CITY.lat,
  lng = DEFAULT_CITY.lng,
  radius = 25,
}) {
  const { t } = useApp();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [fileName, setFileName] = useState('');
  const [typedText, setTypedText] = useState('');
  const [progress, setProgress] = useState(0);
  const [statusMsg, setStatusMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleClear = () => {
    setFileName('');
    setTypedText('');
    setProgress(0);
    setStatusMsg('');
    setError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const detectAndGo = async (rawText) => {
    const cleanText = String(rawText || '').trim();
    let detectedSpecialty = 'General Medicine';
    let confidence = null;
    let reason = '';
    let defaultedToGeneral = true;

    if (cleanText) {
      setStatusMsg('Matching medical specialty...');
      const res = await detectSpecialties(cleanText);
      const top = res.candidates?.[0];
      if (top?.specialty) {
        detectedSpecialty = top.specialty;
        confidence = top.confidence;
        reason = top.reason;
        defaultedToGeneral = false;
      }
    }

    const params = new URLSearchParams({
      specialty: detectedSpecialty,
      lat: String(lat),
      lng: String(lng),
      radius: String(radius),
    });

    // Clear file handle before leaving page
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }

    navigate(`/doctors?${params.toString()}`, {
      state: {
        fromPrescription: true,
        extractedText: cleanText,
        detectedSpecialty,
        confidence,
        reason,
        defaultedToGeneral,
      },
    });
  };

  const handleFileChange = async (file) => {
    setError('');
    const check = validatePrescriptionFile(file);
    if (!check.valid) {
      setFileName('');
      setError(check.error);
      return;
    }

    setFileName(file.name);
    setBusy(true);
    setProgress(5);
    setStatusMsg('Reading prescription locally in browser...');
    try {
      const text = await extractTextLocally(file, (pct, msg) => {
        setProgress(pct);
        setStatusMsg(msg);
      });
      setTypedText(text);
      await detectAndGo(text);
    } catch (err) {
      console.error('OCR_FAILURE_DETAIL:', err);
      setError(
        (err && (err.message || err.reason)) ||
          (typeof err === 'string'
            ? err
            : err?.type
              ? `Worker error (${err.type})`
              : 'Failed to scan prescription locally.')
      );
    } finally {
      setBusy(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleTextSubmit = async (e) => {
    e.preventDefault();
    if (!typedText.trim()) {
      setError('Please upload a prescription image/PDF or type prescription text first.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      await detectAndGo(typedText);
    } catch (err) {
      setError(err.message || 'Could not detect specialty from text.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="card"
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        background: 'var(--surface-alt)',
      }}
    >
      <div>
        <span className="hero-badge">Runs 100% in Browser • Zero Upload Stored</span>
        <h2 style={{ marginTop: 0, fontSize: '1.2rem' }}>
          📄 {t.uploadOrTypeTitle || 'Upload prescription or type it'}
        </h2>
        <p style={{ margin: '0 0 10px', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
          {t.prescriptionPrivacyShort ||
            'Stays in your browser (JPG, PNG, WEBP, PDF max 10 MB). Matches doctors & OPD timings only — no medical advice.'}
        </p>

        {error && (
          <div className="alert alert-danger" role="alert" style={{ marginBottom: 10 }}>
            {error}
          </div>
        )}

        <div className="dropzone" style={{ padding: 12, marginBottom: 10 }}>
          <label
            htmlFor="prescription-file-input"
            style={{ display: 'block', fontWeight: 700, fontSize: '0.9rem', marginBottom: 6, cursor: 'pointer' }}
          >
            📷 Upload Photo / PDF (Camera or File)
          </label>
          <input
            ref={fileInputRef}
            id="prescription-file-input"
            type="file"
            accept="image/*,application/pdf"
            capture="environment"
            disabled={busy}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFileChange(f);
            }}
          />
          {fileName && (
            <div style={{ marginTop: 6, fontSize: '0.82rem', fontWeight: 600 }}>
              In memory: {fileName}
            </div>
          )}
        </div>

        {(busy || progress > 0) && (
          <div style={{ marginBottom: 10 }} aria-live="polite">
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: 4 }}>
              <span>{statusMsg}</span>
              <strong>{progress}%</strong>
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${progress}%` }} />
            </div>
          </div>
        )}

        <form onSubmit={handleTextSubmit}>
          <label
            htmlFor="prescription-text-input"
            style={{ display: 'block', fontWeight: 600, fontSize: '0.88rem', marginBottom: 4 }}
          >
            Or paste / type prescription text, doctor specialty, or symptoms:
          </label>
          <textarea
            id="prescription-text-input"
            className="textarea"
            rows={3}
            disabled={busy}
            value={typedText}
            onChange={(e) => setTypedText(e.target.value)}
            placeholder="e.g. Dr. Rao, MD Cardiology, Atorvastatin 10mg or knee pain..."
          />

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
            <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
              {busy ? 'Analyzing...' : '🩺 Find Doctors →'}
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={busy}
              onClick={handleClear}
            >
              🧹 {t.clearBtn || 'Clear'}
            </button>
            <Link to="/doctors" className="btn btn-secondary btn-sm">
              Browse All Doctors
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
