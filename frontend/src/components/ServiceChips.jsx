import React from 'react';
import { RESOURCE_META } from '../constants.js';
import { useApp } from '../context/AppContext.jsx';

export default function ServiceChips({ selected, onToggle }) {
  const { t } = useApp();

  return (
    <div className="chips-grid" role="group" aria-label="Resource categories">
      {RESOURCE_META.map((item) => {
        const active = selected.includes(item.key);
        return (
          <button
            key={item.key}
            type="button"
            className="chip"
            aria-pressed={active}
            onClick={() => onToggle(item.key)}
          >
            <span aria-hidden="true">{item.icon}</span>
            <span>{t.services?.[item.key] || item.key}</span>
          </button>
        );
      })}
    </div>
  );
}
