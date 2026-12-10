import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  createHospital,
  createHospitalDoctor,
  deleteHospital,
  deleteHospitalDoctor,
  fetchAdminMe,
  fetchAuditLog,
  fetchHospitalDoctors,
  fetchReportedReviews,
  fetchSpecialties,
  moderateReview,
  updateHospitalProfile,
  updateHospitalServices,
  updateHospitalStatus,
} from '../api.js';
import { ACCESSIBILITY_META, STATUS_OPTIONS } from '../constants.js';
import { useApp } from '../context/AppContext.jsx';
import StatusBadge from '../components/StatusBadge.jsx';

export default function AdminDashboard() {
  const { auth, saveAuth } = useApp();
  const navigate = useNavigate();

  const [hospitals, setHospitals] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [doctors, setDoctors] = useState([]);
  const [specialties, setSpecialties] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [reportedReviews, setReportedReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [statusVal, setStatusVal] = useState('Accepting emergencies');
  const [servicesDraft, setServicesDraft] = useState([]);
  const [bloodDraft, setBloodDraft] = useState([]);
  const [profileDraft, setProfileDraft] = useState({
    phone: '',
    address: '',
    open_24x7: true,
    accessibility: {},
  });

  const [newDoc, setNewDoc] = useState({
    name: '',
    qualification: '',
    specialty: 'General Medicine',
    department: '',
    day_of_week: '1',
    start_time: '09:30',
    end_time: '13:30',
    mode: 'OPD',
  });

  const [newHosp, setNewHosp] = useState({
    name: '',
    type: 'private',
    address: '',
    area: '',
    lat: '12.9716',
    lng: '77.5946',
    phone: '',
    open_24x7: true,
  });

  const syncDrafts = (hosp) => {
    if (!hosp) return;
    setStatusVal(hosp.status || 'Accepting emergencies');
    setServicesDraft(hosp.services.map((s) => ({ ...s })));
    setBloodDraft(hosp.blood_stock.map((b) => ({ ...b })));
    setProfileDraft({
      phone: hosp.phone || '',
      address: hosp.address || '',
      open_24x7: hosp.open_24x7 === true,
      accessibility: { ...hosp.accessibility },
    });
  };

  const loadDashboard = useCallback(async () => {
    if (!auth?.token) {
      navigate('/login');
      return;
    }
    try {
      const [meRes, specRes] = await Promise.all([
        fetchAdminMe(auth.token),
        fetchSpecialties().catch(() => ({ specialties: [] })),
      ]);
      setSpecialties(specRes.specialties || []);
      setHospitals(meRes.hospitals || []);
      const firstId =
        selectedId && meRes.hospitals.some((h) => h.id === selectedId)
          ? selectedId
          : meRes.hospitals[0]?.id || null;
      setSelectedId(firstId);
      const activeHosp = meRes.hospitals.find((h) => h.id === firstId);
      syncDrafts(activeHosp);

      if (firstId) {
        const docRes = await fetchHospitalDoctors(firstId).catch(() => ({ doctors: [] }));
        setDoctors(docRes.doctors || []);
      }

      const logsRes = await fetchAuditLog(auth.token);
      setAuditLogs(logsRes.logs || []);

      if (meRes.user.role === 'super_admin') {
        const repRes = await fetchReportedReviews(auth.token);
        setReportedReviews(repRes.reviews || []);
      }
      setError('');
    } catch (err) {
      if (err.status === 401) {
        saveAuth(null);
        navigate('/login');
        return;
      }
      setError(err.message || 'Could not load admin dashboard');
    } finally {
      setLoading(false);
    }
  }, [auth, navigate, saveAuth, selectedId]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const activeHospital = hospitals.find((h) => h.id === selectedId);

  const handleHospitalSwitch = async (id) => {
    setSelectedId(id);
    const next = hospitals.find((h) => h.id === id);
    syncDrafts(next);
    const docRes = await fetchHospitalDoctors(id).catch(() => ({ doctors: [] }));
    setDoctors(docRes.doctors || []);
  };

  const handleSaveStatus = async () => {
    if (!activeHospital) return;
    setMessage('');
    setError('');
    try {
      await updateHospitalStatus(activeHospital.id, statusVal, auth.token);
      setMessage(`Status updated to "${statusVal}" (marked verified by hospital admin).`);
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSaveServices = async () => {
    if (!activeHospital) return;
    setMessage('');
    setError('');
    try {
      await updateHospitalServices(
        activeHospital.id,
        {
          services: servicesDraft.map((s) => ({
            category: s.category,
            available: s.available === null || s.available === undefined ? null : Boolean(s.available),
            total: s.total === '' || s.total === null || s.total === undefined ? null : Number(s.total),
            free: s.free === '' || s.free === null || s.free === undefined ? null : Number(s.free),
            notes: s.notes || '',
          })),
          blood_stock: bloodDraft.map((b) => ({
            blood_group: b.blood_group,
            units: b.units === '' || b.units === null || b.units === undefined ? null : Number(b.units),
          })),
        },
        auth.token
      );
      setMessage('Resource counts and blood stock updated (verified by hospital admin).');
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSaveProfile = async () => {
    if (!activeHospital) return;
    setMessage('');
    setError('');
    try {
      await updateHospitalProfile(
        activeHospital.id,
        {
          ...profileDraft,
          phone: profileDraft.phone.trim() || null,
        },
        auth.token
      );
      setMessage('Hospital profile and accessibility features updated.');
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAddDoctor = async (e) => {
    e.preventDefault();
    if (!activeHospital) return;
    setMessage('');
    setError('');
    try {
      await createHospitalDoctor(
        activeHospital.id,
        {
          name: newDoc.name,
          qualification: newDoc.qualification || null,
          specialty: newDoc.specialty,
          department: newDoc.department || newDoc.specialty,
          timings: [
            {
              day_of_week: Number(newDoc.day_of_week),
              start_time: newDoc.start_time,
              end_time: newDoc.end_time,
              mode: newDoc.mode,
            },
          ],
        },
        auth.token
      );
      setMessage(`Added doctor "${newDoc.name}" (verified by hospital admin).`);
      setNewDoc({
        name: '',
        qualification: '',
        specialty: 'General Medicine',
        department: '',
        day_of_week: '1',
        start_time: '09:30',
        end_time: '13:30',
        mode: 'OPD',
      });
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteDoctor = async (doctorId) => {
    if (!activeHospital) return;
    try {
      await deleteHospitalDoctor(activeHospital.id, doctorId, auth.token);
      setMessage(`Removed doctor #${doctorId}.`);
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCreateHospital = async (e) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      const res = await createHospital(
        {
          ...newHosp,
          phone: newHosp.phone.trim() || null,
          lat: Number(newHosp.lat),
          lng: Number(newHosp.lng),
        },
        auth.token
      );
      setMessage(`Created hospital "${res.hospital.name}".`);
      setNewHosp({
        name: '',
        type: 'private',
        address: '',
        area: '',
        lat: '12.9716',
        lng: '77.5946',
        phone: '',
        open_24x7: true,
      });
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteHospital = async (id) => {
    setMessage('');
    setError('');
    try {
      await deleteHospital(id, auth.token);
      setMessage(`Deleted hospital #${id}.`);
      setSelectedId(null);
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleModerate = async (reviewId, action) => {
    try {
      await moderateReview(reviewId, action, auth.token);
      setMessage(`Review #${reviewId} moderation applied (${action}).`);
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) {
    return (
      <div className="container main-content">
        <div className="skeleton" />
      </div>
    );
  }

  return (
    <div className="container main-content">
      <div
        className="card"
        style={{
          marginBottom: 16,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: '1.45rem' }}>Admin Dashboard</h1>
          <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
            Signed in as <strong>{auth?.user?.email}</strong> ({auth?.user?.role})
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          {hospitals.length > 1 && (
            <select
              aria-label="Select hospital to manage"
              className="select"
              style={{ width: 320 }}
              value={selectedId || ''}
              onChange={(e) => handleHospitalSwitch(Number(e.target.value))}
            >
              {hospitals.map((h) => (
                <option key={h.id} value={h.id}>
                  #{h.id} — {h.name}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              saveAuth(null);
              navigate('/login');
            }}
          >
            Sign Out
          </button>
        </div>
      </div>

      {message && (
        <div className="alert alert-info" role="status">
          {message}
        </div>
      )}
      {error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}

      {activeHospital && (
        <>
          <section className="card" style={{ marginBottom: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <h2 style={{ margin: '0 0 4px', fontSize: '1.2rem' }}>
                  {activeHospital.name}
                </h2>
                <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                  {activeHospital.address} • Quality: {activeHospital.data_quality} ({activeHospital.data_source})
                </div>
              </div>
              <StatusBadge
                status={activeHospital.status}
                updatedAt={activeHospital.status_updated_at}
                isStale={activeHospital.is_stale}
                verifiedOn={activeHospital.verified_on}
                dataQuality={activeHospital.data_quality}
                dataSource={activeHospital.data_source}
              />
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 14, alignItems: 'center' }}>
              <label htmlFor="status-select" style={{ fontWeight: 600 }}>
                Live Emergency Status:
              </label>
              <select
                id="status-select"
                className="select"
                style={{ maxWidth: 260 }}
                value={statusVal}
                onChange={(e) => setStatusVal(e.target.value)}
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              <button type="button" className="btn btn-primary" onClick={handleSaveStatus}>
                Update Status
              </button>
              {auth?.user?.role === 'super_admin' && (
                <button
                  type="button"
                  className="btn btn-emergency"
                  onClick={() => handleDeleteHospital(activeHospital.id)}
                >
                  Delete Hospital
                </button>
              )}
            </div>
          </section>

          <div className="grid-2" style={{ marginBottom: 16 }}>
            <section className="card">
              <h2 style={{ marginTop: 0, fontSize: '1.15rem' }}>
                Resource Counts &amp; Availability
              </h2>
              <div style={{ display: 'grid', gap: 12 }}>
                {servicesDraft.map((svc, idx) => (
                  <div
                    key={svc.category}
                    style={{
                      border: '1px solid var(--border)',
                      borderRadius: 8,
                      padding: 10,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <strong>{svc.category}</strong>
                      <label className="checkbox-row">
                        <input
                          type="checkbox"
                          checked={Boolean(svc.available)}
                          onChange={(e) => {
                            const copy = [...servicesDraft];
                            copy[idx] = { ...svc, available: e.target.checked };
                            setServicesDraft(copy);
                          }}
                        />
                        <span>Available</span>
                      </label>
                    </div>
                    <div className="grid-2" style={{ gap: 8 }}>
                      <div>
                        <label style={{ fontSize: '0.78rem' }}>Free / Ready</label>
                        <input
                          type="number"
                          min="0"
                          className="input"
                          placeholder="Not listed"
                          value={svc.free ?? ''}
                          onChange={(e) => {
                            const copy = [...servicesDraft];
                            copy[idx] = { ...svc, free: e.target.value === '' ? null : Number(e.target.value) };
                            setServicesDraft(copy);
                          }}
                        />
                      </div>
                      <div>
                        <label style={{ fontSize: '0.78rem' }}>Total Capacity</label>
                        <input
                          type="number"
                          min="0"
                          className="input"
                          placeholder="Not listed"
                          value={svc.total ?? ''}
                          onChange={(e) => {
                            const copy = [...servicesDraft];
                            copy[idx] = { ...svc, total: e.target.value === '' ? null : Number(e.target.value) };
                            setServicesDraft(copy);
                          }}
                        />
                      </div>
                    </div>
                    <input
                      type="text"
                      className="input"
                      style={{ marginTop: 8 }}
                      value={svc.notes || ''}
                      placeholder="Operational notes"
                      onChange={(e) => {
                        const copy = [...servicesDraft];
                        copy[idx] = { ...svc, notes: e.target.value };
                        setServicesDraft(copy);
                      }}
                    />
                  </div>
                ))}
              </div>

              <h3 style={{ marginTop: 16, marginBottom: 8 }}>Blood Bank Units</h3>
              <div className="blood-grid" style={{ marginBottom: 12 }}>
                {bloodDraft.map((b, idx) => (
                  <div key={b.blood_group} className="blood-cell">
                    <label style={{ fontWeight: 700, display: 'block', marginBottom: 4 }}>
                      {b.blood_group}
                    </label>
                    <input
                      type="number"
                      min="0"
                      className="input"
                      placeholder="—"
                      value={b.units ?? ''}
                      onChange={(e) => {
                        const copy = [...bloodDraft];
                        copy[idx] = { ...b, units: e.target.value === '' ? null : Number(e.target.value) };
                        setBloodDraft(copy);
                      }}
                    />
                  </div>
                ))}
              </div>

              <button type="button" className="btn btn-primary" onClick={handleSaveServices}>
                Save Services &amp; Blood Stock
              </button>
            </section>

            <section className="card">
              <h2 style={{ marginTop: 0, fontSize: '1.15rem' }}>
                Profile &amp; Accessibility
              </h2>
              <div style={{ display: 'grid', gap: 10 }}>
                <div>
                  <label style={{ fontWeight: 600, fontSize: '0.88rem' }}>Phone</label>
                  <input
                    type="text"
                    className="input"
                    value={profileDraft.phone}
                    placeholder="Official desk number"
                    onChange={(e) =>
                      setProfileDraft((p) => ({ ...p, phone: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <label style={{ fontWeight: 600, fontSize: '0.88rem' }}>Address</label>
                  <input
                    type="text"
                    className="input"
                    value={profileDraft.address}
                    onChange={(e) =>
                      setProfileDraft((p) => ({ ...p, address: e.target.value }))
                    }
                  />
                </div>
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={Boolean(profileDraft.open_24x7)}
                    onChange={(e) =>
                      setProfileDraft((p) => ({ ...p, open_24x7: e.target.checked }))
                    }
                  />
                  <span>Open 24x7</span>
                </label>

                <h3 style={{ margin: '8px 0 4px', fontSize: '1rem' }}>
                  Accessibility Features
                </h3>
                {ACCESSIBILITY_META.map((feat) => (
                  <label key={feat.key} className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={Boolean(profileDraft.accessibility?.[feat.key])}
                      onChange={(e) =>
                        setProfileDraft((p) => ({
                          ...p,
                          accessibility: {
                            ...p.accessibility,
                            [feat.key]: e.target.checked,
                          },
                        }))
                      }
                    />
                    <span>{feat.label}</span>
                  </label>
                ))}
              </div>
              <button
                type="button"
                className="btn btn-primary"
                style={{ marginTop: 12 }}
                onClick={handleSaveProfile}
              >
                Save Profile &amp; Accessibility
              </button>
            </section>
          </div>

          {/* Doctor & OPD Timings Management */}
          <section className="card" style={{ marginBottom: 16 }}>
            <h2 style={{ marginTop: 0, fontSize: '1.15rem' }}>
              🩺 Manage Doctors &amp; OPD Timings ({doctors.length})
            </h2>
            <form onSubmit={handleAddDoctor} className="grid-3" style={{ gap: 10, marginBottom: 14 }}>
              <input
                required
                className="input"
                placeholder="Doctor name (e.g. Dr. A. Sharma)"
                value={newDoc.name}
                onChange={(e) => setNewDoc({ ...newDoc, name: e.target.value })}
              />
              <input
                className="input"
                placeholder="Qualification (e.g. MBBS, MD)"
                value={newDoc.qualification}
                onChange={(e) => setNewDoc({ ...newDoc, qualification: e.target.value })}
              />
              <select
                className="select"
                value={newDoc.specialty}
                onChange={(e) => setNewDoc({ ...newDoc, specialty: e.target.value })}
              >
                {specialties.map((s) => (
                  <option key={s.id} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
              <select
                className="select"
                value={newDoc.day_of_week}
                onChange={(e) => setNewDoc({ ...newDoc, day_of_week: e.target.value })}
              >
                <option value="1">Monday</option>
                <option value="2">Tuesday</option>
                <option value="3">Wednesday</option>
                <option value="4">Thursday</option>
                <option value="5">Friday</option>
                <option value="6">Saturday</option>
                <option value="0">Sunday</option>
              </select>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  type="time"
                  className="input"
                  value={newDoc.start_time}
                  onChange={(e) => setNewDoc({ ...newDoc, start_time: e.target.value })}
                />
                <input
                  type="time"
                  className="input"
                  value={newDoc.end_time}
                  onChange={(e) => setNewDoc({ ...newDoc, end_time: e.target.value })}
                />
              </div>
              <button type="submit" className="btn btn-primary">
                + Add Doctor &amp; Timing
              </button>
            </form>

            {doctors.length > 0 && (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Doctor</th>
                      <th>Specialty</th>
                      <th>Source / Verified</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {doctors.map((d) => (
                      <tr key={d.id}>
                        <td>
                          <strong>{d.name}</strong> {d.qualification ? `(${d.qualification})` : ''}
                        </td>
                        <td>{d.specialty}</td>
                        <td>
                          {d.data_source} • {d.verified_on}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-emergency btn-sm"
                            onClick={() => handleDeleteDoctor(d.id)}
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {auth?.user?.role === 'super_admin' && (
        <div className="grid-2" style={{ marginBottom: 16 }}>
          <section className="card">
            <h2 style={{ marginTop: 0, fontSize: '1.15rem' }}>
              Add New Hospital (Super Admin)
            </h2>
            <form onSubmit={handleCreateHospital} style={{ display: 'grid', gap: 10 }}>
              <input
                required
                className="input"
                placeholder="Hospital name"
                value={newHosp.name}
                onChange={(e) => setNewHosp({ ...newHosp, name: e.target.value })}
              />
              <div className="grid-2" style={{ gap: 8 }}>
                <select
                  className="select"
                  value={newHosp.type}
                  onChange={(e) => setNewHosp({ ...newHosp, type: e.target.value })}
                >
                  <option value="private">Private</option>
                  <option value="government">Government</option>
                  <option value="trust">Trust</option>
                </select>
                <input
                  required
                  className="input"
                  placeholder="Area (e.g. Indiranagar)"
                  value={newHosp.area}
                  onChange={(e) => setNewHosp({ ...newHosp, area: e.target.value })}
                />
              </div>
              <input
                required
                className="input"
                placeholder="Full street address"
                value={newHosp.address}
                onChange={(e) => setNewHosp({ ...newHosp, address: e.target.value })}
              />
              <div className="grid-3" style={{ gap: 8 }}>
                <input
                  required
                  className="input"
                  placeholder="Lat"
                  value={newHosp.lat}
                  onChange={(e) => setNewHosp({ ...newHosp, lat: e.target.value })}
                />
                <input
                  required
                  className="input"
                  placeholder="Lng"
                  value={newHosp.lng}
                  onChange={(e) => setNewHosp({ ...newHosp, lng: e.target.value })}
                />
                <input
                  className="input"
                  placeholder="Official Phone"
                  value={newHosp.phone}
                  onChange={(e) => setNewHosp({ ...newHosp, phone: e.target.value })}
                />
              </div>
              <button type="submit" className="btn btn-primary">
                + Add Hospital
              </button>
            </form>
          </section>

          <section className="card">
            <h2 style={{ marginTop: 0, fontSize: '1.15rem' }}>
              Reported Reviews Moderation ({reportedReviews.length})
            </h2>
            {reportedReviews.length === 0 ? (
              <p style={{ color: 'var(--text-muted)' }}>No reported reviews pending.</p>
            ) : (
              <div style={{ display: 'grid', gap: 10 }}>
                {reportedReviews.map((rev) => (
                  <div key={rev.id} className="card" style={{ padding: 12 }}>
                    <div style={{ fontWeight: 700 }}>{rev.hospital_name}</div>
                    <div style={{ fontSize: '0.85rem' }}>
                      Rating: {rev.rating}/5 • {rev.comment}
                    </div>
                    <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                      <button
                        type="button"
                        className="btn btn-emergency btn-sm"
                        onClick={() => handleModerate(rev.id, 'hide')}
                      >
                        Hide Review
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => handleModerate(rev.id, 'dismiss')}
                      >
                        Dismiss Flag
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      <section className="card">
        <h2 style={{ marginTop: 0, fontSize: '1.15rem' }}>
          Audit Log ({auditLogs.length})
        </h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Time</th>
                <th>User</th>
                <th>Hospital</th>
                <th>Action</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td>{new Date(log.created_at).toLocaleString()}</td>
                  <td>{log.user_email || `User #${log.user_id}`}</td>
                  <td>{log.hospital_name || (log.hospital_id ? `#${log.hospital_id}` : 'System')}</td>
                  <td>
                    <code>{log.action}</code>
                  </td>
                  <td>
                    <code style={{ fontSize: '0.8rem' }}>{log.details_json}</code>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
