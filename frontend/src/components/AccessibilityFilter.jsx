import React from 'react';
import { ACCESSIBILITY_META } from '../constants.js';

export default function AccessibilityFilter({ selected, onToggle }) {
  return (
    <div role="group" aria-label="Accessibility features">
      {ACCESSIBILITY_META.map((feat) => {
        const checked = selected.includes(feat.key);
        return (
          <label key={feat.key} className="checkbox-row">
            <input
              type="checkbox"
              checked={checked}
              onChange={() => onToggle(feat.key)}
            />
            <span>{feat.label}</span>
          </label>
        );
      })}
    </div>
  );
}
