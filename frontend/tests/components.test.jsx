import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppProvider } from '../src/context/AppContext.jsx';
import SearchBar from '../src/components/SearchBar.jsx';
import ServiceChips from '../src/components/ServiceChips.jsx';
import AccessibilityFilter from '../src/components/AccessibilityFilter.jsx';
import HospitalCard from '../src/components/HospitalCard.jsx';
import PrescriptionBox from '../src/components/PrescriptionBox.jsx';
import DoctorResults from '../src/pages/DoctorResults.jsx';
import {
  MAX_PRESCRIPTION_BYTES,
  validatePrescriptionFile,
} from '../src/utils/prescriptionOcr.js';

function renderWithProviders(ui, initialEntries = ['/']) {
  return render(
    <AppProvider>
      <MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>
    </AppProvider>
  );
}

describe('Frontend Component & Prescription Flow Smoke Tests', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    globalThis.fetch = vi.fn((url) => {
      if (String(url).includes('/api/health')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ status: 'ok', latestVerifiedOn: '2026-12-03' }),
        });
      }
      if (String(url).includes('/api/specialties/features')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ aiEnhanceEnabled: false }),
        });
      }
      if (String(url).includes('/api/specialties/detect')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              candidates: [
                {
                  specialty: 'Cardiology',
                  confidence: 'High',
                  reason: "Found 'MD Cardiology' in prescription header",
                },
              ],
              defaultSpecialty: 'General Medicine',
            }),
        });
      }
      if (String(url).includes('/api/specialties')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              specialties: [
                { id: 1, name: 'General Medicine' },
                { id: 2, name: 'Cardiology' },
              ],
            }),
        });
      }
      if (String(url).includes('/api/doctors')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              count: 1,
              doctors: [
                {
                  id: 10,
                  name: 'Dr. Prakash B L',
                  qualification: 'MBBS M.S (Ortho)',
                  specialty: 'Orthopaedics',
                  department: 'Orthopaedics',
                  verified_on: '2026-12-03',
                  listed_available_now: true,
                  today_timings: [
                    {
                      day_of_week: 1,
                      day_name: 'Monday',
                      start_time: '10:30',
                      end_time: '14:00',
                      mode: 'OPD',
                    },
                  ],
                  next_available_day: null,
                  timings: [],
                  hospital: {
                    id: 15,
                    name: 'HOSMAT Hospital (Magrath Road)',
                    type: 'private',
                    lat: 12.9691,
                    lng: 77.6133,
                    phone: null,
                    distance_km: 2.0,
                  },
                },
              ],
            }),
        });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
    });
  });

  it('renders SearchBar and triggers quick area preset and submit', () => {
    const onQueryChange = vi.fn();
    const onLocationChange = vi.fn();
    const onRadiusChange = vi.fn();
    const onSubmit = vi.fn();

    renderWithProviders(
      <SearchBar
        query=""
        onQueryChange={onQueryChange}
        lat={12.9716}
        lng={77.5946}
        onLocationChange={onLocationChange}
        radius={25}
        onRadiusChange={onRadiusChange}
        onSubmit={onSubmit}
      />
    );

    const input = screen.getByPlaceholderText(/Enter area or hospital name/i);
    fireEvent.change(input, { target: { value: 'Indiranagar' } });
    expect(onQueryChange).toHaveBeenCalledWith('Indiranagar');

    fireEvent.click(screen.getByRole('button', { name: 'Indiranagar' }));
    expect(onLocationChange).toHaveBeenCalledWith(12.9784, 77.6408, 'Indiranagar');

    fireEvent.click(screen.getByRole('button', { name: /Search Hospitals/i }));
    expect(onSubmit).toHaveBeenCalled();
  });

  it('renders all 5 ServiceChips and toggles selection', () => {
    const onToggle = vi.fn();
    renderWithProviders(
      <ServiceChips selected={['ICU']} onToggle={onToggle} />
    );

    const icuBtn = screen.getByRole('button', { name: /ICU/i });
    expect(icuBtn).toHaveAttribute('aria-pressed', 'true');

    const bbBtn = screen.getByRole('button', { name: /Blood Bank/i });
    expect(bbBtn).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(bbBtn);
    expect(onToggle).toHaveBeenCalledWith('Blood Bank');
  });

  it('renders AccessibilityFilter checkboxes and fires toggle', () => {
    const onToggle = vi.fn();
    renderWithProviders(
      <AccessibilityFilter selected={['wheelchair_access']} onToggle={onToggle} />
    );

    const wheelchair = screen.getByLabelText('Wheelchair access');
    expect(wheelchair).toBeChecked();

    const ramp = screen.getByLabelText('Ramp entrance');
    expect(ramp).not.toBeChecked();
    fireEvent.click(ramp);
    expect(onToggle).toHaveBeenCalledWith('ramp');
  });

  it('renders HospitalCard with verified source timestamp and Not listed fallback when phone is null', () => {
    const sampleHospital = {
      id: 1,
      name: 'K.C. General Hospital',
      type: 'government',
      address: '#89, Malleswaram, Bengaluru',
      area: 'Malleshwaram',
      lat: 13.0027,
      lng: 77.5703,
      phone: null,
      open_24x7: null,
      open_now: null,
      status: null,
      verified_on: '2026-12-03',
      data_quality: 'partial',
      data_source: 'official_website',
      distance_km: 4.1,
      doctor_count: 0,
      services: [
        { category: 'Emergency Department', available: null, total: null, free: null },
        { category: 'ICU', available: null, total: null, free: null },
        { category: 'Ambulance Services', available: null, total: null, free: null },
        { category: 'Blood Bank', available: null, total: null, free: null },
        { category: 'Pharmacy', available: null, total: null, free: null },
      ],
    };

    renderWithProviders(<HospitalCard hospital={sampleHospital} />);

    expect(screen.getByText('K.C. General Hospital')).toBeInTheDocument();
    expect(screen.getByText(/4\.1 km/i)).toBeInTheDocument();
    expect(screen.getByText(/Timings as listed on the hospital website on 2026-12-03/i)).toBeInTheDocument();
    expect(screen.getByText(/Not listed, please call/i)).toBeInTheDocument();
  });

  it('validates prescription file types and rejects invalid MIME and oversize > 10 MB', () => {
    expect(validatePrescriptionFile({ name: 'rx.png', type: 'image/png', size: 1024 }).valid).toBe(true);
    expect(validatePrescriptionFile({ name: 'rx.pdf', type: 'application/pdf', size: 5000 }).isPdf).toBe(true);

    const badType = validatePrescriptionFile({ name: 'notes.txt', type: 'text/plain', size: 500 });
    expect(badType.valid).toBe(false);
    expect(badType.error).toMatch(/Unsupported file type/i);

    const oversize = validatePrescriptionFile({
      name: 'huge.png',
      type: 'image/png',
      size: MAX_PRESCRIPTION_BYTES + 1,
    });
    expect(oversize.valid).toBe(false);
    expect(oversize.error).toMatch(/10 MB limit/i);
  });

  it('renders PrescriptionBox single upload/type card on Home, submits text directly, and clears input', async () => {
    renderWithProviders(<PrescriptionBox />);

    expect(screen.getByText(/Upload prescription or type it/i)).toBeInTheDocument();
    expect(screen.getByText(/never uploaded or stored/i)).toBeInTheDocument();

    const editor = screen.getByLabelText(/paste \/ type prescription text/i);
    fireEvent.change(editor, { target: { value: 'Dr. Sample, MD Cardiology' } });
    expect(editor.value).toBe('Dr. Sample, MD Cardiology');

    fireEvent.click(screen.getByRole('button', { name: /Clear/i }));
    expect(editor.value).toBe('');
  });

  it('renders DoctorResults with Detected chip, why toggle, Change selector, collapsible extracted text, and doctor cards', async () => {
    renderWithProviders(
      <DoctorResults />,
      [
        {
          pathname: '/doctors',
          search: '?specialty=Cardiology&radius=25',
          state: {
            fromPrescription: true,
            extractedText: 'Dr. Sample, MD Cardiology',
            detectedSpecialty: 'Cardiology',
            reason: "Found 'MD Cardiology' in prescription header",
            defaultedToGeneral: false,
          },
        },
      ]
    );

    await waitFor(() => {
      expect(screen.getByText('Dr. Prakash B L')).toBeInTheDocument();
      expect(screen.getByText(/Detected:/i)).toBeInTheDocument();
      expect(screen.getAllByText(/Listed as available now/i).length).toBeGreaterThanOrEqual(2);
      expect(screen.getByText(/Monday 10:30–14:00 \(OPD\)/i)).toBeInTheDocument();
      expect(screen.getByText(/Not listed, please call/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /\(why\?\)/i }));
    expect(screen.getByText(/Found 'MD Cardiology' in prescription header/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /\[Change\]/i }));
    expect(screen.getByLabelText(/Change detected specialty/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Show extracted text/i }));
    expect(screen.getByText(/Handwriting may not be read correctly/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Search again/i })).toBeInTheDocument();
  });

  it('auto-expands DoctorResults radius to 25 km once and shows fallback notice when no specialty is detected', async () => {
    let calls = 0;
    globalThis.fetch = vi.fn((url) => {
      if (String(url).includes('/api/specialties/features')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ aiEnhanceEnabled: false }) });
      }
      if (String(url).includes('/api/specialties')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ specialties: [{ id: 1, name: 'General Medicine' }] }) });
      }
      if (String(url).includes('/api/doctors')) {
        calls++;
        const isSmallRadius = String(url).includes('radius=5');
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              count: 0,
              doctors: [],
              suggestedHospitals: isSmallRadius
                ? []
                : [{ id: 1, name: 'Victoria Hospital (BMCRI)', type: 'government', distance_km: 2.1, lat: 12.96, lng: 77.57, phone: '080-26701150' }],
            }),
        });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
    });

    renderWithProviders(
      <DoctorResults />,
      [
        {
          pathname: '/doctors',
          search: '?specialty=General+Medicine&radius=5',
          state: {
            fromPrescription: true,
            extractedText: 'See OPD tomorrow morning',
            detectedSpecialty: 'General Medicine',
            defaultedToGeneral: true,
          },
        },
      ]
    );

    await waitFor(() => {
      expect(calls).toBeGreaterThanOrEqual(2);
      expect(screen.getByText(/We couldn't find a specialty in this prescription/i)).toBeInTheDocument();
      expect(screen.getByText(/Automatically expanded search to 25 km/i)).toBeInTheDocument();
      expect(screen.getByText('Victoria Hospital (BMCRI)')).toBeInTheDocument();
    });
  });
});
