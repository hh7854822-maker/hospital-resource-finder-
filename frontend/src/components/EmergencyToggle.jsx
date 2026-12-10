import React from 'react';
import { useApp } from '../context/AppContext.jsx';

export default function EmergencyToggle({ active, onToggle }) {
  const { t } = useApp();

  return (
    <button
      type="button"
      className={active ? 'btn btn-emergency' : 'btn btn-secondary'}
      aria-pressed={active}
      onClick={onToggle}
      style={
        active
          ? { boxShadow: '0 0 0 3px rgba(200, 30, 30, 0.25)' }
          : { borderColor: 'var(--emergency)', color: 'var(--emergency)' }
      }
    >
      🚨 {t.emergencyButton} {active ? '(Active — Nearest ED Open)' : ''}
    </button>
  );
}
