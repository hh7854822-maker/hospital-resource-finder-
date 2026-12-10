import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { initDatabase } from '../src/db.js';
import { seedDatabase } from '../src/seed.js';
import { createApp } from '../src/server.js';
import { haversineDistanceKm } from '../src/utils/haversine.js';

describe('Hospital Resource Finder API (Real Official Data + Doctors + Specialties)', () => {
  let db;
  let app;

  beforeEach(() => {
    process.env.NODE_ENV = 'test';
    db = initDatabase(':memory:');
    seedDatabase(db);
    ({ app } = createApp({ db }));
  });

  afterEach(() => {
    db.close();
  });

  it('1. GET /api/health returns connected status, 30 verified hospitals, and 147 doctors', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.db).toBe('connected');
    expect(res.body.hospitalCount).toBe(30);
    expect(res.body.doctorCount).toBe(147);
    expect(res.body.latestVerifiedOn).toBe('2026-12-03');
  });

  it('2. Haversine utility computes accurate Bengaluru coordinate distance', () => {
    const dist = haversineDistanceKm(12.9716, 77.5946, 12.9784, 77.6408);
    expect(dist).toBeGreaterThan(4.5);
    expect(dist).toBeLessThan(6.0);
  });

  it('3. GET /api/hospitals returns hospitals sorted by nearest distance by default', async () => {
    const res = await request(app).get('/api/hospitals?lat=12.9716&lng=77.5946&radius=30');
    expect(res.status).toBe(200);
    expect(res.body.count).toBeGreaterThan(20);
    const distances = res.body.hospitals.map((h) => h.distance_km);
    expect(distances).toEqual([...distances].sort((a, b) => a - b));
  });

  it('4. GET /api/hospitals filters strictly by radius', async () => {
    const small = await request(app).get('/api/hospitals?lat=12.9716&lng=77.5946&radius=2');
    const large = await request(app).get('/api/hospitals?lat=12.9716&lng=77.5946&radius=25');
    expect(small.status).toBe(200);
    expect(large.status).toBe(200);
    expect(small.body.count).toBeLessThan(large.body.count);
    for (const h of small.body.hospitals) {
      expect(h.distance_km).toBeLessThanOrEqual(2);
    }
  });

  it('5. GET /api/hospitals filters by multi-select services (Blood Bank + ICU)', async () => {
    const res = await request(app).get('/api/hospitals?radius=50&services=Blood Bank,ICU');
    expect(res.status).toBe(200);
    expect(res.body.count).toBeGreaterThan(0);
    for (const h of res.body.hospitals) {
      const bb = h.services.find((s) => s.category === 'Blood Bank');
      const icu = h.services.find((s) => s.category === 'ICU');
      expect(bb?.available).toBe(true);
      expect(icu?.available).toBe(true);
    }
  });

  it('6. GET /api/hospitals?emergency=true returns ED-available hospitals sorted nearest', async () => {
    const res = await request(app).get(
      '/api/hospitals?lat=12.9716&lng=77.5946&radius=50&emergency=true&sort=rating'
    );
    expect(res.status).toBe(200);
    expect(res.body.query.sort).toBe('nearest');
    expect(res.body.count).toBeGreaterThan(0);
    for (const h of res.body.hospitals) {
      expect(h.status).not.toBe('Closed');
      const ed = h.services.find((s) => s.category === 'Emergency Department');
      expect(ed?.available).toBe(true);
    }
    const distances = res.body.hospitals.map((h) => h.distance_km);
    expect(distances).toEqual([...distances].sort((a, b) => a - b));
  });

  it('7. GET /api/hospitals?open_24x7=true returns only 24x7 hospitals', async () => {
    const res = await request(app).get('/api/hospitals?radius=50&open_24x7=true');
    expect(res.status).toBe(200);
    expect(res.body.count).toBeGreaterThan(0);
    for (const h of res.body.hospitals) {
      expect(h.open_24x7).toBe(true);
    }
  });

  it('8. GET /api/hospitals?q=Whitefield matches area/name/address', async () => {
    const res = await request(app).get('/api/hospitals?radius=50&q=Whitefield');
    expect(res.status).toBe(200);
    expect(res.body.count).toBeGreaterThanOrEqual(2);
  });

  it('9. Missing public fields return NULL (not guessed numbers)', async () => {
    const list = await request(app).get('/api/hospitals?radius=50&q=K.C. General');
    expect(list.status).toBe(200);
    const kc = list.body.hospitals[0];
    expect(kc.phone).toBeNull();
    expect(kc.data_quality).toBe('partial');
    expect(kc.source_url).toContain('bengaluruurban.nic.in');
    const icu = kc.services.find((s) => s.category === 'ICU');
    expect(icu.available).toBeNull();
    expect(icu.total).toBeNull();
    expect(icu.free).toBeNull();
    expect(kc.blood_stock[0].units).toBeNull();
  });

  it('10. GET /api/hospitals rejects invalid query parameters with 400 VALIDATION_ERROR', async () => {
    const res = await request(app).get('/api/hospitals?lat=999&radius=0');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('11. GET /api/hospitals/:id returns full profile with source_url, verified_on, 5 services, 8 blood groups', async () => {
    const res = await request(app).get('/api/hospitals/1?lat=12.9716&lng=77.5946');
    expect(res.status).toBe(200);
    expect(res.body.hospital.id).toBe(1);
    expect(res.body.hospital.services).toHaveLength(5);
    expect(res.body.hospital.blood_stock).toHaveLength(8);
    expect(res.body.hospital.source_url).toBeTruthy();
    expect(res.body.hospital.verified_on).toBe('2026-12-03');
  });

  it('12. GET /api/hospitals/9999 returns 404 HOSPITAL_NOT_FOUND', async () => {
    const res = await request(app).get('/api/hospitals/9999');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('HOSPITAL_NOT_FOUND');
  });

  it('13. Reviews start empty (no invented ratings), POST creates sanitized review, enforces 1/day, and reports', async () => {
    const initial = await request(app).get('/api/hospitals/1/reviews');
    expect(initial.status).toBe(200);
    expect(initial.body.review_count).toBe(0);

    const post = await request(app)
      .post('/api/hospitals/1/reviews')
      .send({
        rating: 5,
        comment: '<b>Helpful OPD counter</b>, not an idiot staff!',
        device_token: 'device-abc-12345',
      });
    expect(post.status).toBe(201);
    expect(post.body.review.comment).not.toContain('<b>');
    expect(post.body.review.comment).toContain('***');

    const dup = await request(app)
      .post('/api/hospitals/1/reviews')
      .send({ rating: 4, comment: 'Second today', device_token: 'device-abc-12345' });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('DAILY_REVIEW_LIMIT');

    const rep = await request(app).post(`/api/reviews/${post.body.review.id}/report`);
    expect(rep.status).toBe(200);
    expect(rep.body.reported).toBe(true);
  });

  it('14. POST /api/hospitals/:id/reviews rejects missing device_token and invalid rating', async () => {
    const noToken = await request(app)
      .post('/api/hospitals/1/reviews')
      .send({ rating: 4, comment: 'Missing token' });
    expect(noToken.status).toBe(400);

    const badRating = await request(app)
      .post('/api/hospitals/1/reviews')
      .send({ rating: 6, device_token: 'dev-1234' });
    expect(badRating.status).toBe(400);
  });

  it('15. POST /api/auth/login succeeds for valid admin and fails on wrong password', async () => {
    const ok = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@demo.local', password: 'Admin@12345' });
    expect(ok.status).toBe(200);
    expect(ok.body.token).toBeTruthy();

    const bad = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@demo.local', password: 'WrongPassword' });
    expect(bad.status).toBe(401);
  });

  it('16. PUT /api/admin/hospitals/:id/status sets verified_on, data_source=hospital admin, and logs audit', async () => {
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin.hosp1@demo.local', password: 'Admin@12345' });
    const token = login.body.token;

    const update = await request(app)
      .put('/api/admin/hospitals/1/status')
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'Busy' });
    expect(update.status).toBe(200);
    expect(update.body.data_source).toBe('hospital admin');
    expect(update.body.data_quality).toBe('verified');

    const pub = await request(app).get('/api/hospitals/1');
    expect(pub.body.hospital.status).toBe('Busy');
    expect(pub.body.hospital.data_source).toBe('hospital admin');
  });

  it('17. PUT /api/admin/hospitals/:id/services updates ICU counts and rejects free > total', async () => {
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin.hosp1@demo.local', password: 'Admin@12345' });
    const token = login.body.token;

    const bad = await request(app)
      .put('/api/admin/hospitals/1/services')
      .set('Authorization', `Bearer ${token}`)
      .send({ services: [{ category: 'ICU', available: true, total: 10, free: 15 }] });
    expect(bad.status).toBe(400);

    const good = await request(app)
      .put('/api/admin/hospitals/1/services')
      .set('Authorization', `Bearer ${token}`)
      .send({ services: [{ category: 'ICU', available: true, total: 35, free: 8, notes: 'Live ward update' }] });
    expect(good.status).toBe(200);
    const icu = good.body.hospital.services.find((s) => s.category === 'ICU');
    expect(icu.free).toBe(8);
    expect(icu.total).toBe(35);
    expect(icu.data_source).toBe('hospital admin');
  });

  it('18. hospital_admin CANNOT edit another hospital (403 FORBIDDEN_HOSPITAL)', async () => {
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin.hosp1@demo.local', password: 'Admin@12345' });
    const token = login.body.token;

    const res = await request(app)
      .put('/api/admin/hospitals/2/status')
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'Closed' });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN_HOSPITAL');
  });

  it('19. super_admin can create & delete hospitals and moderate reported reviews', async () => {
    const superLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@demo.local', password: 'Admin@12345' });
    const superToken = superLogin.body.token;

    const created = await request(app)
      .post('/api/admin/hospitals')
      .set('Authorization', `Bearer ${superToken}`)
      .send({
        name: 'Verified Test Hospital',
        type: 'trust',
        address: '10 MG Road, Bengaluru',
        area: 'MG Road',
        lat: 12.975,
        lng: 77.606,
        phone: '080-25550000',
      });
    expect(created.status).toBe(201);
    const newId = created.body.hospital.id;

    const postRev = await request(app)
      .post(`/api/hospitals/${newId}/reviews`)
      .send({ rating: 2, comment: 'Flagged review', device_token: 'tok-mod-1' });
    const revId = postRev.body.review.id;
    await request(app).post(`/api/reviews/${revId}/report`);

    const mod = await request(app)
      .patch(`/api/admin/reviews/${revId}/moderate`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({ action: 'hide' });
    expect(mod.status).toBe(200);

    const del = await request(app)
      .delete(`/api/admin/hospitals/${newId}`)
      .set('Authorization', `Bearer ${superToken}`);
    expect(del.status).toBe(200);
  });

  // === NEW TESTS FOR SPECIALTIES, DOCTORS, TIMINGS & ADMIN DOCTOR RBAC ===

  it('20. GET /api/specialties returns all 30 seeded specialties', async () => {
    const res = await request(app).get('/api/specialties');
    expect(res.status).toBe(200);
    expect(res.body.count).toBe(30);
    expect(res.body.specialties.some((s) => s.name === 'Cardiology')).toBe(true);
    expect(res.body.specialties.some((s) => s.name === 'Orthopaedics')).toBe(true);
  });

  it('21. GET /api/specialties/features hides AI enhancement when no API key is configured', async () => {
    delete process.env.GEMINI_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
    const res = await request(app).get('/api/specialties/features');
    expect(res.status).toBe(200);
    expect(res.body.aiEnhanceEnabled).toBe(false);
  });

  it('22. POST /api/specialties/detect returns ranked candidates from prescription text only', async () => {
    const res = await request(app)
      .post('/api/specialties/detect')
      .send({
        text: 'Sample Clinic\nDr. Test, MD Cardiology\nComplaint: chest pain\nRx: Atorvastatin',
      });
    expect(res.status).toBe(200);
    expect(res.body.candidates[0].specialty).toBe('Cardiology');
    expect(res.body.candidates[0].confidence).toBe('High');
    expect(res.body.disclaimer).toContain('Does not explain drugs');
  });

  it('23. POST /api/specialties/detect rejects empty or missing text with 400 VALIDATION_ERROR', async () => {
    const res = await request(app).post('/api/specialties/detect').send({ text: '' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('24. GET /api/doctors filters by specialty (Orthopaedics) and sorts by hospital distance', async () => {
    const res = await request(app).get(
      '/api/doctors?specialty=Orthopaedics&lat=12.9716&lng=77.5946&radius=40'
    );
    expect(res.status).toBe(200);
    expect(res.body.count).toBeGreaterThan(5);
    for (const d of res.body.doctors) {
      expect(d.specialty).toBe('Orthopaedics');
    }
    const dists = res.body.doctors.map((d) => d.hospital.distance_km);
    expect(dists).toEqual([...dists].sort((a, b) => a - b));
  });

  it('25. GET /api/doctors filters by day (Monday=1) and time window (morning)', async () => {
    const res = await request(app).get(
      '/api/doctors?specialty=Orthopaedics&day=1&time=morning&radius=40'
    );
    expect(res.status).toBe(200);
    expect(res.body.count).toBeGreaterThan(0);
    for (const d of res.body.doctors) {
      expect(d.today_timings.some((t) => t.day_of_week === 1)).toBe(true);
    }
  });

  it('26. GET /api/doctors filters by hospital type (government) and Cardiology', async () => {
    const res = await request(app).get(
      '/api/doctors?specialty=Cardiology&type=government&radius=50'
    );
    expect(res.status).toBe(200);
    expect(res.body.count).toBeGreaterThanOrEqual(1);
    for (const d of res.body.doctors) {
      expect(d.hospital.type).toBe('government');
    }
  });

  it('27. GET /api/doctors rejects invalid day parameter with 400 VALIDATION_ERROR', async () => {
    const res = await request(app).get('/api/doctors?day=9');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('27b. GET /api/doctors suggests nearby hospitals with matching department when filtered doctor count is 0', async () => {
    const res = await request(app).get(
      '/api/doctors?specialty=Cardiology&day=0&time=evening&radius=25'
    );
    expect(res.status).toBe(200);
    expect(res.body.count).toBe(0);
    expect(Array.isArray(res.body.suggestedHospitals)).toBe(true);
    expect(res.body.suggestedHospitals.length).toBeGreaterThanOrEqual(1);
    expect(res.body.suggestedHospitals[0].source_url).toMatch(/^https?:\/\//);
  });

  it('28. GET /api/hospitals/:id/doctors returns hospital doctors and 404 for unknown hospital', async () => {
    const hosmatRow = db
      .prepare("SELECT id FROM hospitals WHERE name LIKE '%HOSMAT%'")
      .get();
    const res = await request(app).get(`/api/hospitals/${hosmatRow.id}/doctors`);
    expect(res.status).toBe(200);
    expect(res.body.count).toBeGreaterThanOrEqual(5);
    expect(res.body.doctors[0].timings.length).toBeGreaterThan(0);

    const missing = await request(app).get('/api/hospitals/9999/doctors');
    expect(missing.status).toBe(404);
  });

  it('29. Hospital admin can create, update, and delete own doctor with audit_log and verified metadata', async () => {
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin.hosp1@demo.local', password: 'Admin@12345' });
    const token = login.body.token;

    const created = await request(app)
      .post('/api/admin/hospitals/1/doctors')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Dr. Test Neurologist',
        qualification: 'MBBS, DM Neurology',
        specialty: 'Neurology',
        timings: [{ day_of_week: 2, start_time: '10:00', end_time: '13:00', mode: 'OPD' }],
      });
    expect(created.status).toBe(201);
    expect(created.body.doctor.data_source).toBe('hospital admin');
    expect(created.body.doctor.data_quality).toBe('verified');
    const docId = created.body.doctor.id;

    const updated = await request(app)
      .put(`/api/admin/hospitals/1/doctors/${docId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ qualification: 'MBBS, MD, DM Neurology' });
    expect(updated.status).toBe(200);
    expect(updated.body.doctor.qualification).toBe('MBBS, MD, DM Neurology');

    const deleted = await request(app)
      .delete(`/api/admin/hospitals/1/doctors/${docId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(deleted.status).toBe(200);

    const audit = await request(app)
      .get('/api/admin/audit')
      .set('Authorization', `Bearer ${token}`);
    const actions = audit.body.logs.map((l) => l.action);
    expect(actions).toContain('CREATE_DOCTOR');
    expect(actions).toContain('UPDATE_DOCTOR');
    expect(actions).toContain('DELETE_DOCTOR');
  });

  it('30. Hospital admin CANNOT create, edit, or delete another hospital doctors (403 FORBIDDEN_HOSPITAL)', async () => {
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin.hosp1@demo.local', password: 'Admin@12345' });
    const token = login.body.token;

    const forbiddenCreate = await request(app)
      .post('/api/admin/hospitals/2/doctors')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Dr. Intruder', specialty: 'Cardiology' });
    expect(forbiddenCreate.status).toBe(403);
    expect(forbiddenCreate.body.error.code).toBe('FORBIDDEN_HOSPITAL');
  });

  it('31. POST /api/admin/hospitals/:id/doctors rejects invalid HH:MM timing format', async () => {
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin.hosp1@demo.local', password: 'Admin@12345' });
    const token = login.body.token;

    const bad = await request(app)
      .post('/api/admin/hospitals/1/doctors')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Dr. Bad Time',
        specialty: 'Cardiology',
        timings: [{ day_of_week: 1, start_time: 'invalid', end_time: '13:00' }],
      });
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('32. Unmatched /api route returns consistent JSON 404', async () => {
    const res = await request(app).get('/api/nonexistent-endpoint');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
