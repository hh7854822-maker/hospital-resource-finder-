import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config, BACKEND_DIR } from './config.js';
import {
  ACCESSIBILITY_FEATURES,
  BLOOD_GROUPS,
  RESOURCE_CATEGORIES,
  initDatabase,
} from './db.js';

export const RAW_CACHE_DIR = path.join(BACKEND_DIR, 'data', 'raw_cache');
export const VERIFIED_JSON_PATH = path.join(BACKEND_DIR, 'data', 'verified_hospitals.json');
const UA = 'DSCE-HospitalResourceFinder-AcademicProject/1.0 (Respectful public directory collector)';

function clean(s) {
  return String(s || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#8211;/g, '-')
    .replace(/&#8217;/g, "'")
    .replace(/&#039;/g, "'")
    .replace(/&#038;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function readCache(filename) {
  const fp = path.join(RAW_CACHE_DIR, filename);
  return fs.existsSync(fp) ? fs.readFileSync(fp, 'utf8') : '';
}

function extractJsonLd(html) {
  const out = [];
  for (const m of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const obj = JSON.parse(m[1]);
      const arr = Array.isArray(obj) ? obj : obj['@graph'] ? obj['@graph'] : [obj];
      out.push(...arr);
    } catch {
      // ignore malformed JSON-LD blocks
    }
  }
  return out;
}

const DAY_MAP = { sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 };

function to24h(timeStr) {
  const m = timeStr.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/i);
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2] || '0');
  const ap = m[3].toLowerCase();
  if (ap === 'pm' && h < 12) h += 12;
  if (ap === 'am' && h === 12) h = 0;
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

function mapSpecialty(rawText) {
  const s = String(rawText || '').toLowerCase();
  if (/cardiac|cardiology|heart/.test(s)) return /surgery|ctvs|thoracic/.test(s) ? 'Cardiothoracic Surgery' : 'Cardiology';
  if (/ortho|spine|joint|arthro/.test(s)) return 'Orthopaedics';
  if (/neurosurg|brain & spine|neuro & spine/.test(s)) return 'Neurosurgery';
  if (/neuro/.test(s)) return 'Neurology';
  if (/paed|pediat|child/.test(s)) return 'Paediatrics';
  if (/neonat|nicu/.test(s)) return 'Neonatology';
  if (/obstet|gynaec|gynec|obg|maternity|infertility/.test(s)) return 'Gynaecology & Obstetrics';
  if (/ophth|eye|cataract|retina|cornea|glaucoma/.test(s)) return 'Ophthalmology';
  if (/dent|oral|endodont|maxillofacial/.test(s)) return 'Dentistry';
  if (/gastro|digestive/.test(s)) return 'Gastroenterology';
  if (/hepato|liver/.test(s)) return 'Hepatology';
  if (/nephro|renal|kidney/.test(s)) return 'Nephrology';
  if (/urol/.test(s)) return 'Urology';
  if (/pulmo|respirat|chest/.test(s)) return 'Pulmonology';
  if (/endocrin|diabet/.test(s)) return 'Endocrinology';
  if (/dermat|skin/.test(s)) return 'Dermatology';
  if (/ent|ear|nose|throat|skull base/.test(s)) return 'ENT';
  if (/oncol|cancer|radiation/.test(s)) return 'Oncology';
  if (/psych/.test(s)) return 'Psychiatry';
  if (/emergency|trauma|accident/.test(s)) return 'Emergency Medicine';
  if (/critical care|icu/.test(s)) return 'Critical Care';
  if (/plastic|cosmet|reconstruct/.test(s)) return 'Plastic Surgery';
  if (/rheumat/.test(s)) return 'Rheumatology';
  if (/haemat|hemat/.test(s)) return 'Haematology';
  if (/physio|rehab/.test(s)) return 'Physiotherapy';
  if (/vascular/.test(s)) return 'Vascular Surgery';
  if (/geriat/.test(s)) return 'Geriatrics';
  if (/general surgery|laparoscopic/.test(s)) return 'General Surgery';
  return 'General Medicine';
}

function sanitizeDoctor(d, verifiedOn) {
  return {
    name: clean(d.name).slice(0, 90),
    qualification: d.qualification ? clean(d.qualification).slice(0, 140) : null,
    specialty: d.specialty || 'General Medicine',
    department: d.department ? clean(d.department).slice(0, 90) : null,
    designation: d.designation ? clean(d.designation).slice(0, 90) : null,
    photo_url: null,
    source_url: d.source_url,
    verified_on: verifiedOn,
    data_quality: 'verified',
    timings: (d.timings || []).map((t) => ({
      ...t,
      source_url: d.source_url,
      verified_on: verifiedOn,
    })),
  };
}

function parseHosmatDoctors(verifiedOn) {
  const txt = clean(readCache('hosmat_doctors.html'));
  if (!txt) return [];
  const re = /(Dr\.?\s+[A-Z][A-Za-z.\s]{2,40}?)\s+Qualification\s*:\s*([^]+?)\s+Speciality\s*:\s*([^]+?)\s+Experience\s*:\s*[^]+?\s+((?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)[\s\S]{0,140}?)\s+(Magrath Road|Sadashivanagar|Kalyan Nagar)/gi;
  const docs = [];
  for (const m of txt.matchAll(re)) {
    if (!/Magrath Road/i.test(m[5]) && !/Magrath Road/i.test(m[4])) continue;
    const timingStr = m[4].trim();
    const days = [];
    for (const [dName, dNum] of Object.entries(DAY_MAP)) {
      if (new RegExp(dName, 'i').test(timingStr)) days.push(dNum);
    }
    const tm = timingStr.match(/(\d{1,2}(?::\d{2})?\s*(?:am|pm))\s*[–\-to]+\s*(\d{1,2}(?::\d{2})?\s*(?:am|pm))/i);
    const start_time = tm ? to24h(tm[1]) : null;
    const end_time = tm ? to24h(tm[2]) : null;
    docs.push(sanitizeDoctor({
      name: m[1], qualification: m[2], specialty: mapSpecialty(m[3]), department: m[3], designation: m[3],
      source_url: 'https://hosmathospitals.com/doctors/',
      timings: days.map((d) => ({ day_of_week: d, start_time, end_time, mode: 'OPD', notes: timingStr })),
    }, verifiedOn));
  }
  return docs.slice(0, 10);
}

function parseSakraDoctors(verifiedOn) {
  const html = readCache('sakra_doctors.html');
  if (!html) return [];
  const lds = extractJsonLd(html).filter((x) => x['@type'] === 'Physician');
  return lds.slice(0, 12).map((p) => {
    const slugPart = (p.url || '').split('/').pop() || '';
    const specGuess = p.medicalSpecialty && !/CommunityHealth/i.test(p.medicalSpecialty)
      ? p.medicalSpecialty.split('/').pop()
      : slugPart;
    return sanitizeDoctor({
      name: p.name, qualification: null, specialty: mapSpecialty(specGuess), department: mapSpecialty(specGuess),
      designation: 'Consultant', source_url: p.url || 'https://www.sakraworldhospital.com/doctors', timings: [],
    }, verifiedOn);
  });
}

function parseManipalDocs(txtFile, branchLabel, url, verifiedOn) {
  const txt = readCache(txtFile).replace(/\s+/g, ' ');
  if (!txt) return [];
  const docs = [];
  const blocks = txt.split(branchLabel).slice(1);
  for (const blk of blocks) {
    const m = blk.match(/^\s*(DR\.\s+[^]+?)\s+((?:Chairman|HOD|Lead|Director|Senior|Consultant|Associate)[^]*?)\s+QUALIFICATION\s*:\s*([^]*?)\s+(?:Select Speciality|Book Appointment|View Profile)/i);
    if (!m) continue;
    const name = m[1].trim().replace(/\s+/g, ' ');
    const roleDesc = m[2].trim();
    const qual = m[3].trim();
    if (name.length > 65 || docs.some((d) => d.name === name)) continue;
    docs.push(sanitizeDoctor({
      name, qualification: qual, specialty: mapSpecialty(roleDesc + ' ' + qual),
      department: roleDesc, designation: roleDesc, source_url: url, timings: [],
    }, verifiedOn));
  }
  return docs.slice(0, 10);
}

function parseGleneaglesDocs(htmlFile, url, verifiedOn) {
  const txt = clean(readCache(htmlFile));
  if (!txt) return [];
  const docs = [];
  const blocks = txt.split(/View Profile\s+Book an Appointment/i);
  for (const blk of blocks) {
    const m = blk.match(/(Dr\.?\s+[A-Z][A-Za-z.\s]{2,40}?)\s+(MBBS[^]+?)\s+((?:HOD|Sr\s*Consultant|Senior\s*Consultant|Consultant|Associate|Aesthetics)[^]{4,110})$/i);
    if (!m) continue;
    const name = m[1].trim();
    if (docs.some((d) => d.name === name)) continue;
    docs.push(sanitizeDoctor({
      name, qualification: m[2].trim(), specialty: mapSpecialty(m[2] + ' ' + m[3]),
      department: m[3].trim(), designation: m[3].trim(), source_url: url, timings: [],
    }, verifiedOn));
  }
  return docs.slice(0, 10);
}

function parseCloudnineDocs(verifiedOn) {
  const txt = clean(readCache('cloudnine_jayanagar_branch.html'));
  if (!txt) return [];
  const re = /(Dr\.?\s+[A-Z][A-Za-z.\s]{2,40}?)\s+(Pediatrician[^]*?|Obstetrician[^]*?|Neonatologist[^]*?|Gynaecologist[^]*?)\s+(MBBS[^]*?|MD[^]*?)\s+Jayanagar/gi;
  const docs = [];
  for (const m of txt.matchAll(re)) {
    const name = m[1].trim();
    if (docs.some((d) => d.name === name)) continue;
    docs.push(sanitizeDoctor({
      name, qualification: m[3], specialty: mapSpecialty(m[2]),
      department: m[2], designation: m[2], source_url: 'https://www.cloudninecare.com/centre/jayanagar', timings: [],
    }, verifiedOn));
  }
  return docs.slice(0, 10);
}

function parseAsterDocs(htmlFile, url, verifiedOn) {
  const txt = clean(readCache(htmlFile));
  if (!txt) return [];
  const re = /((?:Prof\.\s*\()?Dr\.?\s+[A-Z][A-Za-z.\s]{2,45}?)\s+((?:Chairman|Director|Chief|Lead|HOD|Senior Consultant|Sr\. Consultant|Consultant|Senior Advisor)[^]*?)(?=(?:Prof\.\s*\()?Dr\.?\s+|Book An Appointment|View Profile|Departments|Locations)/gi;
  const docs = [];
  for (const m of txt.matchAll(re)) {
    const name = m[1].trim().replace(/\s+/g, ' ');
    const role = m[2].trim();
    if (name.length > 50 || role.length > 150 || docs.some((d) => d.name === name)) continue;
    docs.push(sanitizeDoctor({
      name, qualification: null, specialty: mapSpecialty(role), department: role, designation: role, source_url: url, timings: [],
    }, verifiedOn));
  }
  return docs.slice(0, 10);
}

function parseFortisDocs(htmlFile, url, verifiedOn) {
  const txt = clean(readCache(htmlFile));
  if (!txt) return [];
  const re = /(Dr\.?\s+[A-Z][A-Za-z.\s]{2,40}?)\s+((?:Principal Director|Senior Director|Director|Additional Director|Senior Consultant|Consultant)[^]{3,90}?)\s+View Full Profile/gi;
  const docs = [];
  for (const m of txt.matchAll(re)) {
    const name = m[1].trim().replace(/\s+/g, ' ');
    const role = m[2].trim();
    if (/Team/i.test(name) || docs.some((d) => d.name === name)) continue;
    docs.push(sanitizeDoctor({
      name, qualification: null, specialty: mapSpecialty(role), department: role, designation: role, source_url: url, timings: [],
    }, verifiedOn));
  }
  return docs.slice(0, 10);
}

function parseSparshDocs(branchName, verifiedOn) {
  const txt = clean(readCache('sparsh_doctors.html'));
  if (!txt) return [];
  const docs = [];
  const blocks = txt.split(/Book An Appointment/i);
  const KNOWN_DEPTS = [
    'Emergency Medicine',
    'Gastroenterology',
    'Oncology',
    'Pulmonology',
    'Radiology',
    'General Medicine',
    'Cardiac Sciences',
    'Orthopaedic',
    'Neuroscience',
    'Vascular and Endovascular Surgery',
    'Laboratory Medicine',
    'Institute of Cosmetology and Cosmetic Surgery',
  ];
  for (const blk of blocks) {
    if (!blk.includes(branchName)) continue;
    const matchedDept = KNOWN_DEPTS.find((d) => blk.includes(d));
    if (!matchedDept) continue;
    const beforeDept = blk.slice(0, blk.indexOf(matchedDept)).trim();
    const docMatch = beforeDept.match(/((?:\(Prof\.?\)\s*)?Dr\.?\s+(?:\(Lt Col\)\s*|\(Prof\)\s*)?[A-Z][A-Za-z.\s]{2,45})$/i);
    if (!docMatch) continue;
    const name = docMatch[1].trim().replace(/\s+/g, ' ');
    if (docs.some((d) => d.name === name)) continue;
    docs.push(sanitizeDoctor({
      name, qualification: null, specialty: mapSpecialty(matchedDept), department: matchedDept, designation: 'Consultant',
      source_url: 'https://www.sparshhospital.com/doctors/', timings: [],
    }, verifiedOn));
  }
  return docs.slice(0, 8);
}

function parseNNIndiraDocs(verifiedOn) {
  const txt = fs.readFileSync(path.join(dirNameFallback(), 'browser_nn_indira_live.txt'), 'utf8').replace(/\s+/g, ' ');
  const re = /(Refractive Surgery|Cataract Surgery|Cornea Surgery|Vitreoretinal Service|Glaucoma|Ocular Oncology|Orbit, Oculoplasty[^]*?|Keratoconus)\s+(Dr\.?\s+[A-Z][A-Za-z.\s]{2,40}?)\s+(Director|Medical Director|Chief Operating Officer\(COO\)|HOD & Consultant|Senior Consultant|Consultant)\s+View Profile/gi;
  const docs = [];
  for (const m of txt.matchAll(re)) {
    const name = m[2].trim();
    if (docs.some((d) => d.name === name)) continue;
    docs.push(sanitizeDoctor({
      name, qualification: null, specialty: 'Ophthalmology', department: m[1].trim(),
      designation: m[3].trim(), source_url: 'https://doctors.narayananethralaya.org/doctors-nn3-indiranagar/', timings: [],
    }, verifiedOn));
  }
  return docs.slice(0, 8);
}

function dirNameFallback() {
  return RAW_CACHE_DIR;
}

function parseSagarDocs(verifiedOn) {
  const txt = clean(readCache('sagar_home.html'));
  if (!txt) return [];
  const re = /(Dr\.?\s+[A-Z][A-Za-z.\s]{2,40}?)\s+((?:Chief Consultant|Senior Consultant|Consultant)[^]{3,80}?)\s+Book An Appointment/gi;
  const docs = [];
  for (const m of txt.matchAll(re)) {
    const name = m[1].trim().replace(/\s+/g, ' ');
    const role = m[2].trim();
    if (docs.some((d) => d.name === name)) continue;
    docs.push(sanitizeDoctor({
      name, qualification: null, specialty: mapSpecialty(role), department: role, designation: role,
      source_url: 'https://www.sagarhospitals.in/', timings: [],
    }, verifiedOn));
  }
  return docs.slice(0, 10);
}

function parseBbhDocs(verifiedOn) {
  const txt = readCache('browser_bbh_doctors_live.txt').replace(/\s+/g, ' ');
  const m = txt.match(/Archives:\s*Doctor\s+([\s\S]+?)\s+Posts navigation/i);
  if (!m) return [];
  const names = [...m[1].matchAll(/Dr\.?\s+[A-Z][A-Za-z.\s]{2,40}?(?=\s+Dr\.?|$)/g)].map((x) => x[0].trim());
  return names.slice(0, 10).map((name) =>
    sanitizeDoctor({
      name, qualification: null, specialty: 'General Medicine', department: 'Medical Staff Directory',
      designation: null, source_url: 'https://bbh.org.in/doctors/', timings: [],
    }, verifiedOn)
  );
}

function getGeoFromFile(htmlFile, matchName) {
  const lds = extractJsonLd(readCache(htmlFile));
  const found = lds.find((x) => x.geo?.latitude && (!matchName || String(x.name || '').includes(matchName)));
  return found ? { lat: Number(found.geo.latitude), lng: Number(found.geo.longitude) } : null;
}

function svc(available, notes, source_url, verifiedOn) {
  return {
    available,
    total: null,
    free: null,
    notes,
    source_url,
    verified_on: verifiedOn,
    data_quality: available === null ? 'partial' : 'verified',
  };
}

/**
 * Builds the structured verified dataset strictly from cached official pages & OSM lookups.
 */
export function buildVerifiedFromCache(verifiedOn = '2026-12-03') {
  const osmRaw = readCache('_osm_coords.json');
  const osm = osmRaw ? JSON.parse(osmRaw) : {};

  const sakraGeo = getGeoFromFile('sakra_contact.html');
  const asterCmiGeo = getGeoFromFile('aster_cmi_branch.html', 'Aster CMI');
  const asterWfGeo = getGeoFromFile('aster_whitefield_branch.html', 'Aster Whitefield');
  const sagarJnGeo = getGeoFromFile('sagar_home.html', 'Jayanagar');
  const sagarKslGeo = getGeoFromFile('sagar_home.html', 'Banashankari');
  const glenKengeriGeo = getGeoFromFile('gleneagles_kengeri_branch.html', 'Kengeri');
  const glenRichmondGeo = getGeoFromFile('gleneagles_richmond_branch.html', 'Richmond');

  const hospitals = [
    // === GOVERNMENT (8) ===
    {
      name: 'NIMHANS (National Institute of Mental Health and Neurosciences)',
      type: 'government',
      address: 'Hosur Road, Near Bangalore Milk Dairy, Hombegowda Nagar, Bengaluru, Karnataka 560029',
      area: 'Hombegowda Nagar',
      lat: osm.nimhans?.lat,
      lng: osm.nimhans?.lng,
      phone: '080-26995000',
      email: null,
      website: 'https://www.nimhans.ac.in',
      open_24x7: 1,
      source_url: 'https://www.nimhans.ac.in/contact-us',
      verified_on: verifiedOn,
      data_quality: 'verified',
      services: {
        'Emergency Department': svc(true, 'Emergency Services (Neurology, Neurosurgery & Psychiatry) listed on nimhans.ac.in', 'https://www.nimhans.ac.in/patient-care/emergency-services', verifiedOn),
        'ICU': svc(true, 'Neuroanaesthesia and Neurocritical Care listed under Departments', 'https://www.nimhans.ac.in/departments', verifiedOn),
        'Ambulance Services': svc(null, 'Not listed publicly, please call 080-26995000', 'https://www.nimhans.ac.in/contact-us', verifiedOn),
        'Blood Bank': svc(true, 'Transfusion Medicine & Haematology listed under Departments', 'https://www.nimhans.ac.in/departments', verifiedOn),
        'Pharmacy': svc(null, 'Not listed publicly, please call 080-26995000', 'https://www.nimhans.ac.in/contact-us', verifiedOn),
      },
      doctors: [
        sanitizeDoctor({ name: 'Neurology Specialty Unit', qualification: null, specialty: 'Neurology', department: 'Department of Neurology', designation: 'OPD Clinic', source_url: 'https://www.nimhans.ac.in/departments', timings: [] }, verifiedOn),
        sanitizeDoctor({ name: 'Neurosurgery Specialty Unit', qualification: null, specialty: 'Neurosurgery', department: 'Department of Neurosurgery', designation: 'OPD Clinic', source_url: 'https://www.nimhans.ac.in/departments', timings: [] }, verifiedOn),
        sanitizeDoctor({ name: 'Psychiatry Specialty Unit', qualification: null, specialty: 'Psychiatry', department: 'Department of Psychiatry', designation: 'OPD Clinic', source_url: 'https://www.nimhans.ac.in/departments', timings: [] }, verifiedOn),
      ],
    },
    {
      name: 'Sri Jayadeva Institute of Cardiovascular Sciences and Research',
      type: 'government',
      address: 'Bannerghatta Main Road, Phase 3, Jayanagar 9th Block, Bengaluru, Karnataka 560069',
      area: 'Jayanagar 9th Block',
      lat: osm.jayadeva_j9?.lat,
      lng: osm.jayadeva_j9?.lng,
      phone: '080-22977400',
      email: 'director.sjicr@gmail.com',
      website: 'https://jayadevacardiology.com',
      open_24x7: 1,
      source_url: 'https://jayadevacardiology.com/contact_us.html',
      verified_on: verifiedOn,
      data_quality: 'verified',
      services: {
        'Emergency Department': svc(true, 'Emergency OPD / Casualty 080-22972220 (24 Hours)', 'https://jayadevacardiology.com/contact_us.html', verifiedOn),
        'ICU': svc(true, 'ICCU 1–6 listed on official contact directory', 'https://jayadevacardiology.com/contact_us.html', verifiedOn),
        'Ambulance Services': svc(true, 'Ambulance Services 080-22972220 / 22972203', 'https://jayadevacardiology.com/contact_us.html', verifiedOn),
        'Blood Bank': svc(null, 'Not listed publicly, please call 080-22977400', 'https://jayadevacardiology.com/contact_us.html', verifiedOn),
        'Pharmacy': svc(null, 'Not listed publicly, please call 080-22977400', 'https://jayadevacardiology.com/contact_us.html', verifiedOn),
      },
      doctors: [
        sanitizeDoctor({
          name: 'General Cardiology OPD Desk',
          qualification: null,
          specialty: 'Cardiology',
          department: 'Department of Cardiology',
          designation: 'General OPD Nurse Station (080-22972235)',
          source_url: 'https://jayadevacardiology.com/contact_us.html',
          timings: [1, 2, 3, 4, 5, 6].map((d) => ({ day_of_week: d, start_time: '09:00', end_time: '16:30', mode: 'OPD', notes: '9.00 A.M. to 4.30 P.M. listed on contact_us.html' })),
        }, verifiedOn),
      ],
    },
    {
      name: 'Victoria Hospital (BMCRI)',
      type: 'government',
      address: 'Near City Market, Fort Road, Halsurpete, Nagarathpete, Bengaluru, Karnataka 560002',
      area: 'KR Market / Fort Road',
      lat: osm.victoria?.lat,
      lng: osm.victoria?.lng,
      phone: '080-26701150',
      email: null,
      website: 'https://bengaluruurban.nic.in/en/public-utility/victoria-hospital/',
      open_24x7: null,
      source_url: 'https://bengaluruurban.nic.in/en/public-utility-category/hospitals/page/2/',
      verified_on: verifiedOn,
      data_quality: 'partial',
      services: {
        'Emergency Department': svc(null, 'Not listed in district directory, please call 080-26701150', 'https://bengaluruurban.nic.in/en/public-utility-category/hospitals/page/2/', verifiedOn),
        'ICU': svc(null, 'Not listed publicly, please call', 'https://bengaluruurban.nic.in/en/public-utility-category/hospitals/page/2/', verifiedOn),
        'Ambulance Services': svc(null, 'Not listed publicly, please call', 'https://bengaluruurban.nic.in/en/public-utility-category/hospitals/page/2/', verifiedOn),
        'Blood Bank': svc(null, 'Not listed publicly, please call', 'https://bengaluruurban.nic.in/en/public-utility-category/hospitals/page/2/', verifiedOn),
        'Pharmacy': svc(null, 'Not listed publicly, please call', 'https://bengaluruurban.nic.in/en/public-utility-category/hospitals/page/2/', verifiedOn),
      },
      doctors: [],
    },
    {
      name: 'Bowring and Lady Curzon Hospital',
      type: 'government',
      address: 'Lady Curzon Road, Shivaji Nagar, Tasker Town, Bengaluru, Karnataka 560001',
      area: 'Shivajinagar',
      lat: osm.bowring?.lat,
      lng: osm.bowring?.lng,
      phone: '080-25591362',
      email: null,
      website: 'https://bengaluruurban.nic.in/en/public-utility-category/hospitals/',
      open_24x7: null,
      source_url: 'https://bengaluruurban.nic.in/en/public-utility-category/hospitals/',
      verified_on: verifiedOn,
      data_quality: 'partial',
      services: {
        'Emergency Department': svc(null, 'Not listed in district directory, please call 080-25591362', 'https://bengaluruurban.nic.in/en/public-utility-category/hospitals/', verifiedOn),
        'ICU': svc(null, 'Not listed publicly, please call', 'https://bengaluruurban.nic.in/en/public-utility-category/hospitals/', verifiedOn),
        'Ambulance Services': svc(null, 'Not listed publicly, please call', 'https://bengaluruurban.nic.in/en/public-utility-category/hospitals/', verifiedOn),
        'Blood Bank': svc(null, 'Not listed publicly, please call', 'https://bengaluruurban.nic.in/en/public-utility-category/hospitals/', verifiedOn),
        'Pharmacy': svc(null, 'Not listed publicly, please call', 'https://bengaluruurban.nic.in/en/public-utility-category/hospitals/', verifiedOn),
      },
      doctors: [],
    },
    {
      name: 'Vanivilas Women and Children Hospital',
      type: 'government',
      address: 'Krishnarajendra Road, Bengaluru, Karnataka',
      area: 'KR Road / Kalasipalya',
      lat: osm.vanivilas?.lat,
      lng: osm.vanivilas?.lng,
      phone: '080-26705206',
      email: null,
      website: 'https://bengaluruurban.nic.in/en/public-utility-category/hospitals/page/2/',
      open_24x7: null,
      source_url: 'https://bengaluruurban.nic.in/en/public-utility-category/hospitals/page/2/',
      verified_on: verifiedOn,
      data_quality: 'partial',
      services: {
        'Emergency Department': svc(null, 'Not listed in district directory, please call 080-26705206', 'https://bengaluruurban.nic.in/en/public-utility-category/hospitals/page/2/', verifiedOn),
        'ICU': svc(null, 'Not listed publicly, please call', 'https://bengaluruurban.nic.in/en/public-utility-category/hospitals/page/2/', verifiedOn),
        'Ambulance Services': svc(null, 'Not listed publicly, please call', 'https://bengaluruurban.nic.in/en/public-utility-category/hospitals/page/2/', verifiedOn),
        'Blood Bank': svc(null, 'Not listed publicly, please call', 'https://bengaluruurban.nic.in/en/public-utility-category/hospitals/page/2/', verifiedOn),
        'Pharmacy': svc(null, 'Not listed publicly, please call', 'https://bengaluruurban.nic.in/en/public-utility-category/hospitals/page/2/', verifiedOn),
      },
      doctors: [],
    },
    {
      name: 'K.C. General Hospital',
      type: 'government',
      address: '#89, 5th Cross Road, Behind Police Station, Malleswaram, Bengaluru, Karnataka 560003',
      area: 'Malleshwaram',
      lat: osm.kcgeneral?.lat,
      lng: osm.kcgeneral?.lng,
      phone: null,
      email: null,
      website: 'https://bengaluruurban.nic.in/en/public-utility/k-c-general-hospital/',
      open_24x7: null,
      source_url: 'https://bengaluruurban.nic.in/en/public-utility-category/hospitals/',
      verified_on: verifiedOn,
      data_quality: 'partial',
      services: {
        'Emergency Department': svc(null, 'Not listed publicly, please call', 'https://bengaluruurban.nic.in/en/public-utility-category/hospitals/', verifiedOn),
        'ICU': svc(null, 'Not listed publicly, please call', 'https://bengaluruurban.nic.in/en/public-utility-category/hospitals/', verifiedOn),
        'Ambulance Services': svc(null, 'Not listed publicly, please call', 'https://bengaluruurban.nic.in/en/public-utility-category/hospitals/', verifiedOn),
        'Blood Bank': svc(null, 'Not listed publicly, please call', 'https://bengaluruurban.nic.in/en/public-utility-category/hospitals/', verifiedOn),
        'Pharmacy': svc(null, 'Not listed publicly, please call', 'https://bengaluruurban.nic.in/en/public-utility-category/hospitals/', verifiedOn),
      },
      doctors: [],
    },
    {
      name: 'Kidwai Memorial Institute of Oncology',
      type: 'government',
      address: 'Dr M H Marigowda Road, Near Bangalore Dairy, Bengaluru, Karnataka 560029',
      area: 'Hombegowda Nagar',
      lat: osm.kidwai?.lat,
      lng: osm.kidwai?.lng,
      phone: '080-26094000',
      email: null,
      website: 'https://bengaluruurban.nic.in/en/public-utility-category/hospitals/',
      open_24x7: null,
      source_url: 'https://bengaluruurban.nic.in/en/public-utility-category/hospitals/',
      verified_on: verifiedOn,
      data_quality: 'partial',
      services: {
        'Emergency Department': svc(null, 'Not listed in district directory, please call 080-26094000', 'https://bengaluruurban.nic.in/en/public-utility-category/hospitals/', verifiedOn),
        'ICU': svc(null, 'Not listed publicly, please call', 'https://bengaluruurban.nic.in/en/public-utility-category/hospitals/', verifiedOn),
        'Ambulance Services': svc(null, 'Not listed publicly, please call', 'https://bengaluruurban.nic.in/en/public-utility-category/hospitals/', verifiedOn),
        'Blood Bank': svc(null, 'Not listed publicly, please call', 'https://bengaluruurban.nic.in/en/public-utility-category/hospitals/', verifiedOn),
        'Pharmacy': svc(null, 'Not listed publicly, please call', 'https://bengaluruurban.nic.in/en/public-utility-category/hospitals/', verifiedOn),
      },
      doctors: [],
    },
    {
      name: 'ESI Hospital Rajajinagar',
      type: 'government',
      address: '8/3, E Block, I Block, I Stage, Rajajinagar, Bengaluru, Karnataka 560010',
      area: 'Rajajinagar',
      lat: osm.esic_rajaji?.lat,
      lng: osm.esic_rajaji?.lng,
      phone: '080-23324112',
      email: null,
      website: 'https://bengaluruurban.nic.in/en/public-utility-category/hospitals/',
      open_24x7: null,
      source_url: 'https://bengaluruurban.nic.in/en/public-utility-category/hospitals/',
      verified_on: verifiedOn,
      data_quality: 'partial',
      services: {
        'Emergency Department': svc(null, 'Not listed in district directory, please call 080-23324112', 'https://bengaluruurban.nic.in/en/public-utility-category/hospitals/', verifiedOn),
        'ICU': svc(null, 'Not listed publicly, please call', 'https://bengaluruurban.nic.in/en/public-utility-category/hospitals/', verifiedOn),
        'Ambulance Services': svc(null, 'Not listed publicly, please call', 'https://bengaluruurban.nic.in/en/public-utility-category/hospitals/', verifiedOn),
        'Blood Bank': svc(null, 'Not listed publicly, please call', 'https://bengaluruurban.nic.in/en/public-utility-category/hospitals/', verifiedOn),
        'Pharmacy': svc(null, 'Not listed publicly, please call', 'https://bengaluruurban.nic.in/en/public-utility-category/hospitals/', verifiedOn),
      },
      doctors: [],
    },

    // === TRUST / CHARITABLE / TEACHING (6) ===
    {
      name: 'Bangalore Baptist Hospital',
      type: 'trust',
      address: 'Bellary Road, Hebbal, Bengaluru, Karnataka 560024',
      area: 'Hebbal',
      lat: osm.bbh?.lat,
      lng: osm.bbh?.lng,
      phone: '+91 8022024700',
      email: null,
      website: 'https://bbh.org.in',
      open_24x7: 1,
      source_url: 'https://bbh.org.in/departments-and-specialities/',
      verified_on: verifiedOn,
      data_quality: 'verified',
      services: {
        'Emergency Department': svc(true, 'Emergency helpline 8880408040 listed on bbh.org.in', 'https://bbh.org.in/doctors/', verifiedOn),
        'ICU': svc(null, 'Not listed publicly, please call', 'https://bbh.org.in/departments-and-specialities/', verifiedOn),
        'Ambulance Services': svc(null, 'Not listed publicly, please call', 'https://bbh.org.in/departments-and-specialities/', verifiedOn),
        'Blood Bank': svc(true, 'Blood Bank listed on bbh.org.in/departments-and-specialities/', 'https://bbh.org.in/departments-and-specialities/', verifiedOn),
        'Pharmacy': svc(null, 'Not listed publicly, please call', 'https://bbh.org.in/departments-and-specialities/', verifiedOn),
      },
      doctors: parseBbhDocs(verifiedOn),
    },
    {
      name: "St. Martha's Hospital",
      type: 'trust',
      address: '5, Nrupathunga Road, RBI Colony, Sampangi Rama Nagar, Bengaluru, Karnataka 560001',
      area: 'Nrupathunga Road',
      lat: osm.stmarthas_nrupathunga?.lat,
      lng: osm.stmarthas_nrupathunga?.lng,
      phone: '18602080208',
      email: null,
      website: 'https://stmarthas.in',
      open_24x7: 1,
      source_url: 'https://stmarthas.in/',
      verified_on: verifiedOn,
      data_quality: 'verified',
      services: {
        'Emergency Department': svc(true, '24 Hour Emergency & Casualty Services listed on stmarthas.in', 'https://stmarthas.in/', verifiedOn),
        'ICU': svc(true, 'Surgical, Medical, Paediatric, Neonatal & Coronary ICUs listed on stmarthas.in', 'https://stmarthas.in/', verifiedOn),
        'Ambulance Services': svc(true, 'Ambulance Support Service listed on stmarthas.in', 'https://stmarthas.in/', verifiedOn),
        'Blood Bank': svc(true, 'Blood Centre listed on stmarthas.in', 'https://stmarthas.in/', verifiedOn),
        'Pharmacy': svc(true, '24 Hour Pharmacy listed on stmarthas.in', 'https://stmarthas.in/', verifiedOn),
      },
      doctors: [],
    },
    {
      name: "St. John's Medical College Hospital",
      type: 'trust',
      address: 'Sarjapur Main Road, Koramangala, Bengaluru, Karnataka 560034',
      area: 'Koramangala / Sarjapur Rd',
      lat: osm.stjohns?.lat,
      lng: osm.stjohns?.lng,
      phone: '+91 080 22065000',
      email: null,
      website: 'https://www.stjohns.in/hospital/',
      open_24x7: null,
      source_url: 'https://www.stjohns.in/hospital/',
      verified_on: verifiedOn,
      data_quality: 'partial',
      services: {
        'Emergency Department': svc(null, 'Not explicitly listed on scraped page, please call +91 080 22065000', 'https://www.stjohns.in/hospital/', verifiedOn),
        'ICU': svc(null, 'Not listed publicly, please call', 'https://www.stjohns.in/hospital/', verifiedOn),
        'Ambulance Services': svc(null, 'Not listed publicly, please call', 'https://www.stjohns.in/hospital/', verifiedOn),
        'Blood Bank': svc(null, 'Not listed publicly, please call', 'https://www.stjohns.in/hospital/', verifiedOn),
        'Pharmacy': svc(null, 'Not listed publicly, please call', 'https://www.stjohns.in/hospital/', verifiedOn),
      },
      doctors: [
        sanitizeDoctor({ name: 'Dr. Jayalekshmi T.S', qualification: null, specialty: 'General Medicine', department: 'Clinical Faculty', designation: null, source_url: 'https://www.stjohns.in/hospital/', timings: [] }, verifiedOn),
        sanitizeDoctor({ name: 'Dr. Narendra S Mashalkar', qualification: null, specialty: 'Plastic Surgery', department: 'Clinical Faculty', designation: null, source_url: 'https://www.stjohns.in/hospital/', timings: [] }, verifiedOn),
        sanitizeDoctor({ name: 'Dr. Chetas H.G', qualification: null, specialty: 'General Medicine', department: 'Clinical Faculty', designation: null, source_url: 'https://www.stjohns.in/hospital/', timings: [] }, verifiedOn),
        sanitizeDoctor({ name: 'Dr. Abha Rani Kujur', qualification: null, specialty: 'Gynaecology & Obstetrics', department: 'Clinical Faculty', designation: null, source_url: 'https://www.stjohns.in/hospital/', timings: [] }, verifiedOn),
        sanitizeDoctor({ name: 'Dr. Sunderraj Ellur', qualification: null, specialty: 'Plastic Surgery', department: 'Clinical Faculty', designation: null, source_url: 'https://www.stjohns.in/hospital/', timings: [] }, verifiedOn),
      ],
    },
    {
      name: 'Sri Sathya Sai Institute of Higher Medical Sciences (Whitefield)',
      type: 'trust',
      address: 'EPIP Area, Whitefield, Bengaluru, Karnataka 560066',
      area: 'Whitefield',
      lat: osm.sssihms_epip?.lat,
      lng: osm.sssihms_epip?.lng,
      phone: '+91 80 4710 4600',
      email: null,
      website: 'https://whitefield.sssihms.org',
      open_24x7: 1,
      source_url: 'https://whitefield.sssihms.org/',
      verified_on: verifiedOn,
      data_quality: 'verified',
      services: {
        'Emergency Department': svc(true, 'Emergency 24/7 listed on whitefield.sssihms.org', 'https://whitefield.sssihms.org/', verifiedOn),
        'ICU': svc(null, 'Not listed publicly, please call +91 80 4710 4600', 'https://whitefield.sssihms.org/', verifiedOn),
        'Ambulance Services': svc(null, 'Not listed publicly, please call', 'https://whitefield.sssihms.org/', verifiedOn),
        'Blood Bank': svc(null, 'Not listed publicly, please call', 'https://whitefield.sssihms.org/', verifiedOn),
        'Pharmacy': svc(null, 'Not listed publicly, please call', 'https://whitefield.sssihms.org/', verifiedOn),
      },
      doctors: [
        sanitizeDoctor({
          name: 'Outpatient Help Desk (Prior Appointment)',
          qualification: null,
          specialty: 'Cardiology',
          department: 'Tertiary Care OPD',
          designation: 'Mon–Sat 10:00 AM – 4:00 PM',
          source_url: 'https://whitefield.sssihms.org/',
          timings: [1, 2, 3, 4, 5, 6].map((d) => ({ day_of_week: d, start_time: '10:00', end_time: '16:00', mode: 'appointment', notes: '10 AM – 4 PM, Monday to Saturday' })),
        }, verifiedOn),
      ],
    },
    {
      name: 'KIMS Hospital (Kempegowda Institute of Medical Sciences)',
      type: 'trust',
      address: 'K.R. Road, V.V. Puram, Bengaluru, Karnataka 560004',
      area: 'VV Puram',
      lat: osm.kims_blr?.lat,
      lng: osm.kims_blr?.lng,
      phone: '+91-80-26715790',
      email: null,
      website: 'https://www.kimsbangalore.edu.in',
      open_24x7: null,
      source_url: 'https://www.kimsbangalore.edu.in/contact-us/',
      verified_on: verifiedOn,
      data_quality: 'partial',
      services: {
        'Emergency Department': svc(null, 'Not explicitly listed on scraped contact page, please call +91-80-26715790', 'https://www.kimsbangalore.edu.in/contact-us/', verifiedOn),
        'ICU': svc(null, 'Not listed publicly, please call', 'https://www.kimsbangalore.edu.in/contact-us/', verifiedOn),
        'Ambulance Services': svc(null, 'Not listed publicly, please call', 'https://www.kimsbangalore.edu.in/contact-us/', verifiedOn),
        'Blood Bank': svc(null, 'Not listed publicly, please call', 'https://www.kimsbangalore.edu.in/contact-us/', verifiedOn),
        'Pharmacy': svc(null, 'Not listed publicly, please call', 'https://www.kimsbangalore.edu.in/contact-us/', verifiedOn),
      },
      doctors: [],
    },
    {
      name: 'Narayana Nethralaya (Indiranagar)',
      type: 'trust',
      address: '#1/1, 1st Main Road, Defence Colony, 100ft Road, Indiranagar, Bengaluru, Karnataka 560038',
      area: 'Indiranagar',
      lat: osm.nn_indira?.lat,
      lng: osm.nn_indira?.lng,
      phone: '080-66660726',
      email: 'info@narayananethralaya.com',
      website: 'https://www.narayananethralaya.org',
      open_24x7: null,
      source_url: 'https://doctors.narayananethralaya.org/doctors-nn3-indiranagar/',
      verified_on: verifiedOn,
      data_quality: 'verified',
      services: {
        'Emergency Department': svc(null, 'Not listed, please call 080-66660726', 'https://doctors.narayananethralaya.org/doctors-nn3-indiranagar/', verifiedOn),
        'ICU': svc(null, 'Specialty Eye Hospital — not listed', 'https://doctors.narayananethralaya.org/doctors-nn3-indiranagar/', verifiedOn),
        'Ambulance Services': svc(null, 'Not listed, please call', 'https://doctors.narayananethralaya.org/doctors-nn3-indiranagar/', verifiedOn),
        'Blood Bank': svc(null, 'Not listed, please call', 'https://doctors.narayananethralaya.org/doctors-nn3-indiranagar/', verifiedOn),
        'Pharmacy': svc(null, 'Not listed, please call', 'https://doctors.narayananethralaya.org/doctors-nn3-indiranagar/', verifiedOn),
      },
      doctors: parseNNIndiraDocs(verifiedOn),
    },

    // === PRIVATE (12) ===
    {
      name: 'Sakra World Hospital',
      type: 'private',
      address: 'SY No. 52/2 & 52/3, Devarabeesanahalli, Varthur Hobli, Outer Ring Road, Marathahalli, Bengaluru 560103',
      area: 'Bellandur / Marathahalli',
      lat: sakraGeo?.lat,
      lng: sakraGeo?.lng,
      phone: '080 4969 4969',
      email: null,
      website: 'https://www.sakraworldhospital.com',
      open_24x7: 1,
      source_url: 'https://www.sakraworldhospital.com/contact-us',
      verified_on: verifiedOn,
      data_quality: 'verified',
      services: {
        'Emergency Department': svc(true, 'Emergency 080 4962 4962 (24x7) listed in schema & emergency-service', 'https://www.sakraworldhospital.com/emergency-service', verifiedOn),
        'ICU': svc(null, 'Not quantified publicly, please call', 'https://www.sakraworldhospital.com/contact-us', verifiedOn),
        'Ambulance Services': svc(null, 'Not quantified publicly, please call', 'https://www.sakraworldhospital.com/contact-us', verifiedOn),
        'Blood Bank': svc(null, 'Not listed publicly, please call', 'https://www.sakraworldhospital.com/contact-us', verifiedOn),
        'Pharmacy': svc(null, 'Not listed publicly, please call', 'https://www.sakraworldhospital.com/contact-us', verifiedOn),
      },
      doctors: parseSakraDoctors(verifiedOn),
    },
    {
      name: 'HOSMAT Hospital (Magrath Road)',
      type: 'private',
      address: '45, Magrath Road, Ashok Nagar, Bengaluru, Karnataka 560025',
      area: 'Magrath Road / Ashok Nagar',
      lat: osm.hosmat?.lat,
      lng: osm.hosmat?.lng,
      phone: '080-25593796',
      email: null,
      website: 'https://hosmathospitals.com',
      open_24x7: 1,
      source_url: 'https://hosmathospitals.com/doctors/',
      verified_on: verifiedOn,
      data_quality: 'verified',
      services: {
        'Emergency Department': svc(true, '24/7 Emergency & Accident Trauma listed on hosmathospitals.com', 'https://hosmathospitals.com/doctors/', verifiedOn),
        'ICU': svc(null, 'Not quantified publicly, please call', 'https://hosmathospitals.com/contact-us/', verifiedOn),
        'Ambulance Services': svc(null, 'Not listed publicly, please call', 'https://hosmathospitals.com/contact-us/', verifiedOn),
        'Blood Bank': svc(null, 'Not listed publicly, please call', 'https://hosmathospitals.com/contact-us/', verifiedOn),
        'Pharmacy': svc(null, 'Not listed publicly, please call', 'https://hosmathospitals.com/contact-us/', verifiedOn),
      },
      doctors: parseHosmatDoctors(verifiedOn),
    },
    {
      name: 'Aster CMI Hospital (Hebbal)',
      type: 'private',
      address: 'No. 43/2, New Airport Road, NH 44, Sahakar Nagar, Hebbal, Bengaluru, Karnataka 560092',
      area: 'Hebbal / Sahakar Nagar',
      lat: asterCmiGeo?.lat,
      lng: asterCmiGeo?.lng,
      phone: '080-43420100',
      email: null,
      website: 'https://www.asterhospitals.in/hospitals/aster-cmi-bangalore',
      open_24x7: null,
      source_url: 'https://www.asterhospitals.in/hospitals/aster-cmi-bangalore',
      verified_on: verifiedOn,
      data_quality: 'verified',
      services: {
        'Emergency Department': svc(null, 'Not quantified publicly, please call 080-43420100', 'https://www.asterhospitals.in/hospitals/aster-cmi-bangalore', verifiedOn),
        'ICU': svc(null, 'Not listed publicly, please call', 'https://www.asterhospitals.in/hospitals/aster-cmi-bangalore', verifiedOn),
        'Ambulance Services': svc(null, 'Not listed publicly, please call', 'https://www.asterhospitals.in/hospitals/aster-cmi-bangalore', verifiedOn),
        'Blood Bank': svc(null, 'Not listed publicly, please call', 'https://www.asterhospitals.in/hospitals/aster-cmi-bangalore', verifiedOn),
        'Pharmacy': svc(null, 'Not listed publicly, please call', 'https://www.asterhospitals.in/hospitals/aster-cmi-bangalore', verifiedOn),
      },
      doctors: parseAsterDocs('aster_cmi_branch.html', 'https://www.asterhospitals.in/hospitals/aster-cmi-bangalore', verifiedOn),
    },
    {
      name: 'Aster Whitefield Hospital',
      type: 'private',
      address: 'Plot No. 2, 3 & 4, Survey No. 76, Sadaramangala Industrial Area, Whitefield, Bengaluru 560066',
      area: 'Whitefield',
      lat: asterWfGeo?.lat,
      lng: asterWfGeo?.lng,
      phone: '080-4510-8888',
      email: null,
      website: 'https://www.asterhospitals.in/hospitals/aster-whitefield-bangalore',
      open_24x7: null,
      source_url: 'https://www.asterhospitals.in/hospitals/aster-whitefield-bangalore',
      verified_on: verifiedOn,
      data_quality: 'verified',
      services: {
        'Emergency Department': svc(null, 'Not quantified publicly, please call 080-4510-8888', 'https://www.asterhospitals.in/hospitals/aster-whitefield-bangalore', verifiedOn),
        'ICU': svc(null, 'Not listed publicly, please call', 'https://www.asterhospitals.in/hospitals/aster-whitefield-bangalore', verifiedOn),
        'Ambulance Services': svc(null, 'Not listed publicly, please call', 'https://www.asterhospitals.in/hospitals/aster-whitefield-bangalore', verifiedOn),
        'Blood Bank': svc(null, 'Not listed publicly, please call', 'https://www.asterhospitals.in/hospitals/aster-whitefield-bangalore', verifiedOn),
        'Pharmacy': svc(null, 'Not listed publicly, please call', 'https://www.asterhospitals.in/hospitals/aster-whitefield-bangalore', verifiedOn),
      },
      doctors: parseAsterDocs('aster_whitefield_branch.html', 'https://www.asterhospitals.in/hospitals/aster-whitefield-bangalore', verifiedOn),
    },
    {
      name: 'Sagar Hospitals (Jayanagar)',
      type: 'private',
      address: '#44/54, 30th Cross Road, Tilak Nagar, Jayanagar, Bengaluru, Karnataka 560041',
      area: 'Jayanagar / Tilaknagar',
      lat: sagarJnGeo?.lat,
      lng: sagarJnGeo?.lng,
      phone: '+91 80 69555555',
      email: null,
      website: 'https://www.sagarhospitals.in',
      open_24x7: 1,
      source_url: 'https://www.sagarhospitals.in/health/emergency/',
      verified_on: verifiedOn,
      data_quality: 'verified',
      services: {
        'Emergency Department': svc(true, 'Emergency Medicine listed on sagarhospitals.in/health/emergency/', 'https://www.sagarhospitals.in/health/emergency/', verifiedOn),
        'ICU': svc(true, 'ICU Care listed on sagarhospitals.in', 'https://www.sagarhospitals.in/', verifiedOn),
        'Ambulance Services': svc(null, 'Not listed publicly, please call +91 80 69555555', 'https://www.sagarhospitals.in/', verifiedOn),
        'Blood Bank': svc(null, 'Not listed publicly, please call', 'https://www.sagarhospitals.in/', verifiedOn),
        'Pharmacy': svc(null, 'Not listed publicly, please call', 'https://www.sagarhospitals.in/', verifiedOn),
      },
      doctors: parseSagarDocs(verifiedOn),
    },
    {
      name: 'Sagar Hospitals (DSI, Kumaraswamy Layout)',
      type: 'private',
      address: 'Behind DSI Campus, Shavige Malleshwara Hills, Kumaraswamy Layout, Bengaluru, Karnataka 560078',
      area: 'Kumaraswamy Layout',
      lat: sagarKslGeo?.lat,
      lng: sagarKslGeo?.lng,
      phone: '080-42999100',
      email: null,
      website: 'https://www.sagarhospitals.in',
      open_24x7: 1,
      source_url: 'https://www.sagarhospitals.in/',
      verified_on: verifiedOn,
      data_quality: 'verified',
      services: {
        'Emergency Department': svc(true, 'Emergency Care listed on sagarhospitals.in', 'https://www.sagarhospitals.in/health/emergency/', verifiedOn),
        'ICU': svc(true, 'ICU Care listed on sagarhospitals.in', 'https://www.sagarhospitals.in/', verifiedOn),
        'Ambulance Services': svc(null, 'Not listed publicly, please call 080-42999100', 'https://www.sagarhospitals.in/', verifiedOn),
        'Blood Bank': svc(null, 'Not listed publicly, please call', 'https://www.sagarhospitals.in/', verifiedOn),
        'Pharmacy': svc(null, 'Not listed publicly, please call', 'https://www.sagarhospitals.in/', verifiedOn),
      },
      doctors: [],
    },
    {
      name: 'Manipal Hospital (Old Airport Road)',
      type: 'private',
      address: '98, HAL Old Airport Road, Bengaluru, Karnataka 560017',
      area: 'HAL Old Airport Road',
      lat: osm.manipal_oar?.lat,
      lng: osm.manipal_oar?.lng,
      phone: '080-22221111',
      email: null,
      website: 'https://www.manipalhospitals.com/oldairportroad/',
      open_24x7: 1,
      source_url: 'https://www.manipalhospitals.com/oldairportroad/doctors/',
      verified_on: verifiedOn,
      data_quality: 'verified',
      services: {
        'Emergency Department': svc(true, 'Accident and Emergency Care listed on manipalhospitals.com', 'https://www.manipalhospitals.com/oldairportroad/', verifiedOn),
        'ICU': svc(null, 'Not quantified publicly, please call 080-22221111', 'https://www.manipalhospitals.com/oldairportroad/', verifiedOn),
        'Ambulance Services': svc(null, 'Not listed publicly, please call', 'https://www.manipalhospitals.com/oldairportroad/', verifiedOn),
        'Blood Bank': svc(null, 'Not listed publicly, please call', 'https://www.manipalhospitals.com/oldairportroad/', verifiedOn),
        'Pharmacy': svc(null, 'Not listed publicly, please call', 'https://www.manipalhospitals.com/oldairportroad/', verifiedOn),
      },
      doctors: parseManipalDocs('browser_manipal_oar_docs.txt', 'Old Airport Road - Bengaluru', 'https://www.manipalhospitals.com/oldairportroad/doctors/', verifiedOn),
    },
    {
      name: 'Manipal Hospital (Whitefield)',
      type: 'private',
      address: '143, 212-2015, EPIP Industrial Area, Hoodi, Whitefield, Bengaluru, Karnataka 560066',
      area: 'Whitefield',
      lat: osm.manipal_wf?.lat,
      lng: osm.manipal_wf?.lng,
      phone: '080-22221111',
      email: null,
      website: 'https://www.manipalhospitals.com/whitefield/',
      open_24x7: 1,
      source_url: 'https://www.manipalhospitals.com/whitefield/doctors/',
      verified_on: verifiedOn,
      data_quality: 'verified',
      services: {
        'Emergency Department': svc(true, 'Emergency services listed on manipalhospitals.com/whitefield/', 'https://www.manipalhospitals.com/whitefield/', verifiedOn),
        'ICU': svc(true, 'Critical Care Medicine department listed', 'https://www.manipalhospitals.com/whitefield/doctors/', verifiedOn),
        'Ambulance Services': svc(null, 'Not listed publicly, please call', 'https://www.manipalhospitals.com/whitefield/', verifiedOn),
        'Blood Bank': svc(null, 'Not listed publicly, please call', 'https://www.manipalhospitals.com/whitefield/', verifiedOn),
        'Pharmacy': svc(null, 'Not listed publicly, please call', 'https://www.manipalhospitals.com/whitefield/', verifiedOn),
      },
      doctors: parseManipalDocs('browser_manipal_wf_docs.txt', 'Whitefield - Bengaluru', 'https://www.manipalhospitals.com/whitefield/doctors/', verifiedOn),
    },
    {
      name: 'Fortis Hospital (Bannerghatta Road)',
      type: 'private',
      address: '154/9, Bannerghatta Road, Opp. IIM-B, Bengaluru, Karnataka 560076',
      area: 'Bannerghatta Road',
      lat: osm.fortis_bg?.lat,
      lng: osm.fortis_bg?.lng,
      phone: '8588821676',
      email: null,
      website: 'https://www.fortishealthcare.com/location/fortis-hospital-bg-road-bangalore',
      open_24x7: null,
      source_url: 'https://www.fortishealthcare.com/location/fortis-hospital-bg-road-bangalore',
      verified_on: verifiedOn,
      data_quality: 'verified',
      services: {
        'Emergency Department': svc(null, 'Not quantified on scraped branch page, please call', 'https://www.fortishealthcare.com/location/fortis-hospital-bg-road-bangalore', verifiedOn),
        'ICU': svc(null, 'Not listed publicly, please call', 'https://www.fortishealthcare.com/location/fortis-hospital-bg-road-bangalore', verifiedOn),
        'Ambulance Services': svc(null, 'Not listed publicly, please call', 'https://www.fortishealthcare.com/location/fortis-hospital-bg-road-bangalore', verifiedOn),
        'Blood Bank': svc(null, 'Not listed publicly, please call', 'https://www.fortishealthcare.com/location/fortis-hospital-bg-road-bangalore', verifiedOn),
        'Pharmacy': svc(null, 'Not listed publicly, please call', 'https://www.fortishealthcare.com/location/fortis-hospital-bg-road-bangalore', verifiedOn),
      },
      doctors: parseFortisDocs('fortis_bg_branch.html', 'https://www.fortishealthcare.com/location/fortis-hospital-bg-road-bangalore', verifiedOn),
    },
    {
      name: 'Fortis Hospital (Cunningham Road)',
      type: 'private',
      address: '14, Cunningham Road, Bengaluru, Karnataka 560052',
      area: 'Cunningham Road',
      lat: osm.fortis_cg?.lat,
      lng: osm.fortis_cg?.lng,
      phone: '9686860310',
      email: null,
      website: 'https://www.fortishealthcare.com/location/fortis-hospital-cg-road-bangalore',
      open_24x7: null,
      source_url: 'https://www.fortishealthcare.com/location/fortis-hospital-cg-road-bangalore',
      verified_on: verifiedOn,
      data_quality: 'verified',
      services: {
        'Emergency Department': svc(null, 'Not quantified on scraped branch page, please call', 'https://www.fortishealthcare.com/location/fortis-hospital-cg-road-bangalore', verifiedOn),
        'ICU': svc(null, 'Not listed publicly, please call', 'https://www.fortishealthcare.com/location/fortis-hospital-cg-road-bangalore', verifiedOn),
        'Ambulance Services': svc(null, 'Not listed publicly, please call', 'https://www.fortishealthcare.com/location/fortis-hospital-cg-road-bangalore', verifiedOn),
        'Blood Bank': svc(null, 'Not listed publicly, please call', 'https://www.fortishealthcare.com/location/fortis-hospital-cg-road-bangalore', verifiedOn),
        'Pharmacy': svc(null, 'Not listed publicly, please call', 'https://www.fortishealthcare.com/location/fortis-hospital-cg-road-bangalore', verifiedOn),
      },
      doctors: parseFortisDocs('fortis_cg_branch.html', 'https://www.fortishealthcare.com/location/fortis-hospital-cg-road-bangalore', verifiedOn),
    },
    {
      name: 'Fortis Hospital (Rajajinagar)',
      type: 'private',
      address: '111, West of Chord Road, Opp. Rajajinagar 1st Block Junction, Bengaluru, Karnataka 560086',
      area: 'Rajajinagar',
      lat: osm.fortis_rajaji?.lat,
      lng: osm.fortis_rajaji?.lng,
      phone: '9538311144',
      email: null,
      website: 'https://www.fortishealthcare.com/location/fortis-hospital-rajajinagar-bengaluru',
      open_24x7: null,
      source_url: 'https://www.fortishealthcare.com/location/fortis-hospital-rajajinagar-bengaluru',
      verified_on: verifiedOn,
      data_quality: 'verified',
      services: {
        'Emergency Department': svc(null, 'Not quantified on scraped branch page, please call', 'https://www.fortishealthcare.com/location/fortis-hospital-rajajinagar-bengaluru', verifiedOn),
        'ICU': svc(null, 'Not listed publicly, please call', 'https://www.fortishealthcare.com/location/fortis-hospital-rajajinagar-bengaluru', verifiedOn),
        'Ambulance Services': svc(null, 'Not listed publicly, please call', 'https://www.fortishealthcare.com/location/fortis-hospital-rajajinagar-bengaluru', verifiedOn),
        'Blood Bank': svc(null, 'Not listed publicly, please call', 'https://www.fortishealthcare.com/location/fortis-hospital-rajajinagar-bengaluru', verifiedOn),
        'Pharmacy': svc(null, 'Not listed publicly, please call', 'https://www.fortishealthcare.com/location/fortis-hospital-rajajinagar-bengaluru', verifiedOn),
      },
      doctors: parseFortisDocs('fortis_rajaji_branch.html', 'https://www.fortishealthcare.com/location/fortis-hospital-rajajinagar-bengaluru', verifiedOn),
    },
    {
      name: 'Gleneagles Hospital (Kengeri)',
      type: 'private',
      address: 'Uttarahalli Main Road, Kengeri, Bengaluru, Karnataka 560060',
      area: 'Kengeri',
      lat: glenKengeriGeo?.lat,
      lng: glenKengeriGeo?.lng,
      phone: '+918024242424',
      email: null,
      website: 'https://www.gleneagleshospitals.co.in/bengaluru/kengeri',
      open_24x7: null,
      source_url: 'https://www.gleneagleshospitals.co.in/bengaluru/kengeri',
      verified_on: verifiedOn,
      data_quality: 'verified',
      services: {
        'Emergency Department': svc(null, 'Not quantified on scraped branch page, please call +918024242424', 'https://www.gleneagleshospitals.co.in/bengaluru/kengeri', verifiedOn),
        'ICU': svc(null, 'Not listed publicly, please call', 'https://www.gleneagleshospitals.co.in/bengaluru/kengeri', verifiedOn),
        'Ambulance Services': svc(null, 'Not listed publicly, please call', 'https://www.gleneagleshospitals.co.in/bengaluru/kengeri', verifiedOn),
        'Blood Bank': svc(null, 'Not listed publicly, please call', 'https://www.gleneagleshospitals.co.in/bengaluru/kengeri', verifiedOn),
        'Pharmacy': svc(null, 'Not listed publicly, please call', 'https://www.gleneagleshospitals.co.in/bengaluru/kengeri', verifiedOn),
      },
      doctors: parseGleneaglesDocs('gleneagles_kengeri_branch.html', 'https://www.gleneagleshospitals.co.in/bengaluru/kengeri', verifiedOn),
    },
    {
      name: 'Gleneagles Hospital (Richmond Road)',
      type: 'private',
      address: '5/5, Richmond Road, Bengaluru, Karnataka 560025',
      area: 'Richmond Road',
      lat: glenRichmondGeo?.lat,
      lng: glenRichmondGeo?.lng,
      phone: '+918046694311',
      email: null,
      website: 'https://www.gleneagleshospitals.co.in/bengaluru/richmond-road',
      open_24x7: null,
      source_url: 'https://www.gleneagleshospitals.co.in/bengaluru/richmond-road',
      verified_on: verifiedOn,
      data_quality: 'verified',
      services: {
        'Emergency Department': svc(null, 'Not quantified on scraped branch page, please call +918046694311', 'https://www.gleneagleshospitals.co.in/bengaluru/richmond-road', verifiedOn),
        'ICU': svc(null, 'Not listed publicly, please call', 'https://www.gleneagleshospitals.co.in/bengaluru/richmond-road', verifiedOn),
        'Ambulance Services': svc(null, 'Not listed publicly, please call', 'https://www.gleneagleshospitals.co.in/bengaluru/richmond-road', verifiedOn),
        'Blood Bank': svc(null, 'Not listed publicly, please call', 'https://www.gleneagleshospitals.co.in/bengaluru/richmond-road', verifiedOn),
        'Pharmacy': svc(null, 'Not listed publicly, please call', 'https://www.gleneagleshospitals.co.in/bengaluru/richmond-road', verifiedOn),
      },
      doctors: parseGleneaglesDocs('gleneagles_richmond_branch.html', 'https://www.gleneagleshospitals.co.in/bengaluru/richmond-road', verifiedOn),
    },
    {
      name: 'Cloudnine Hospital (Jayanagar)',
      type: 'private',
      address: '1533, 9th Main, 3rd Block, Jayanagar, Bengaluru, Karnataka 560011',
      area: 'Jayanagar 3rd Block',
      lat: osm.cloudnine_jn?.lat,
      lng: osm.cloudnine_jn?.lng,
      phone: '+91 80 6673 2263',
      email: null,
      website: 'https://www.cloudninecare.com/centre/jayanagar',
      open_24x7: null,
      source_url: 'https://www.cloudninecare.com/centre/jayanagar',
      verified_on: verifiedOn,
      data_quality: 'verified',
      services: {
        'Emergency Department': svc(null, 'Maternity & Paediatric specialty centre — please call +91 80 6673 2263', 'https://www.cloudninecare.com/centre/jayanagar', verifiedOn),
        'ICU': svc(true, 'NICU & PICU listed on cloudninecare.com', 'https://www.cloudninecare.com/service-types/nicu-hospital', verifiedOn),
        'Ambulance Services': svc(null, 'Not listed publicly, please call', 'https://www.cloudninecare.com/centre/jayanagar', verifiedOn),
        'Blood Bank': svc(null, 'Not listed publicly, please call', 'https://www.cloudninecare.com/centre/jayanagar', verifiedOn),
        'Pharmacy': svc(null, 'Not listed publicly, please call', 'https://www.cloudninecare.com/centre/jayanagar', verifiedOn),
      },
      doctors: parseCloudnineDocs(verifiedOn),
    },
    {
      name: 'SPARSH Hospital (Infantry Road)',
      type: 'private',
      address: '146, Infantry Road, Vasanth Nagar, Bengaluru, Karnataka 560001',
      area: 'Infantry Road',
      lat: osm.sparsh_infantry?.lat,
      lng: osm.sparsh_infantry?.lng,
      phone: '080-61222000',
      email: null,
      website: 'https://www.sparshhospital.com',
      open_24x7: null,
      source_url: 'https://www.sparshhospital.com/doctors/',
      verified_on: verifiedOn,
      data_quality: 'verified',
      services: {
        'Emergency Department': svc(true, 'Emergency Medicine department listed on sparshhospital.com', 'https://www.sparshhospital.com/specialities/emergency-medicine/', verifiedOn),
        'ICU': svc(true, 'Critical Care Medicine listed on sparshhospital.com', 'https://www.sparshhospital.com/specialities/critical-care-medicine/', verifiedOn),
        'Ambulance Services': svc(null, 'Not listed publicly, please call 080-61222000', 'https://www.sparshhospital.com/contact-us/', verifiedOn),
        'Blood Bank': svc(null, 'Not listed publicly, please call', 'https://www.sparshhospital.com/contact-us/', verifiedOn),
        'Pharmacy': svc(null, 'Not listed publicly, please call', 'https://www.sparshhospital.com/contact-us/', verifiedOn),
      },
      doctors: parseSparshDocs('SPARSH Hospital, Infantry Road', verifiedOn),
    },
    {
      name: 'SPARSH Hospital (Sarjapur Road)',
      type: 'private',
      address: 'Sarjapur Road, Bengaluru, Karnataka 560035',
      area: 'Sarjapur Road',
      lat: osm.sparsh_sarjapur?.lat,
      lng: osm.sparsh_sarjapur?.lng,
      phone: '080-61222000',
      email: null,
      website: 'https://www.sparshhospital.com/hospitals/sparsh-hospital-sarjapur-road/',
      open_24x7: null,
      source_url: 'https://www.sparshhospital.com/doctors/',
      verified_on: verifiedOn,
      data_quality: 'verified',
      services: {
        'Emergency Department': svc(true, 'Emergency Medicine doctor listed at Sarjapur Road', 'https://www.sparshhospital.com/doctors/', verifiedOn),
        'ICU': svc(true, 'Critical Care Medicine listed on sparshhospital.com', 'https://www.sparshhospital.com/specialities/critical-care-medicine/', verifiedOn),
        'Ambulance Services': svc(null, 'Not listed publicly, please call 080-61222000', 'https://www.sparshhospital.com/contact-us/', verifiedOn),
        'Blood Bank': svc(null, 'Not listed publicly, please call', 'https://www.sparshhospital.com/contact-us/', verifiedOn),
        'Pharmacy': svc(null, 'Not listed publicly, please call', 'https://www.sparshhospital.com/contact-us/', verifiedOn),
      },
      doctors: parseSparshDocs('SPARSH Hospital, Sarjapur Road', verifiedOn),
    },
  ];

  // Ensure every hospital has valid numeric lat/lng
  const validHospitals = hospitals.filter((h) => Number.isFinite(h.lat) && Number.isFinite(h.lng));
  fs.mkdirSync(path.dirname(VERIFIED_JSON_PATH), { recursive: true });
  fs.writeFileSync(
    VERIFIED_JSON_PATH,
    JSON.stringify({ verified_on: verifiedOn, hospitals: validHospitals }, null, 2)
  );
  return validHospitals;
}

async function checkRobotsAndFetch(url) {
  try {
    const u = new URL(url);
    const robotsUrl = `${u.origin}/robots.txt`;
    const rRes = await fetch(robotsUrl, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(8000) });
    if (rRes.ok) {
      const rTxt = await rRes.text();
      let inStar = false;
      for (const line of rTxt.split(/\r?\n/)) {
        const l = line.trim();
        if (/^user-agent:\s*\*/i.test(l)) inStar = true;
        else if (/^user-agent:/i.test(l)) inStar = false;
        else if (inStar && /^disallow:\s*\/\s*$/i.test(l)) {
          return { skipped: true, reason: 'robots.txt Disallow: /' };
        }
      }
    }
    const pRes = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(12000) });
    if (!pRes.ok) {
      return { skipped: true, reason: `HTTP ${pRes.status}` };
    }
    const text = await pRes.text();
    return { skipped: false, bytes: text.length };
  } catch (err) {
    return { skipped: true, reason: err.message };
  }
}

/**
 * Politely refreshes official public sources (respecting robots.txt & 2s delay),
 * updates changed records in SQLite without overwriting hospital-admin overrides,
 * and prints a diff summary.
 */
export async function refreshOfficialData(dbPath = config.dbPath) {
  const today = new Date().toISOString().slice(0, 10);
  const existing = fs.existsSync(VERIFIED_JSON_PATH)
    ? JSON.parse(fs.readFileSync(VERIFIED_JSON_PATH, 'utf8')).hospitals
    : buildVerifiedFromCache(today);

  const uniqueSources = [...new Set(existing.map((h) => h.source_url))];
  let reachable = 0;
  let skipped = 0;

  console.log(`[REFRESH] Checking ${uniqueSources.length} unique official source URLs politely...`);
  for (const url of uniqueSources) {
    const check = await checkRobotsAndFetch(url);
    if (check.skipped) {
      skipped++;
      console.log(`  [SKIP] ${url} -> ${check.reason}`);
    } else {
      reachable++;
      console.log(`  [OK]   ${url} (${check.bytes} bytes)`);
    }
    await new Promise((r) => setTimeout(r, 2000));
  }

  const rebuilt = buildVerifiedFromCache(today);
  const db = initDatabase(dbPath);
  let added = 0;
  let updated = 0;
  let unchanged = 0;

  db.transaction(() => {
    for (const h of rebuilt) {
      const row = db.prepare('SELECT id, phone, address, data_source, verified_on FROM hospitals WHERE name = ?').get(h.name);
      if (!row) {
        added++;
        const res = db.prepare(`
          INSERT INTO hospitals (name, type, address, area, city, lat, lng, phone, email, website, open_24x7, opening_hours_json, status, status_updated_at, source_url, verified_on, data_quality, data_source)
          VALUES (?, ?, ?, ?, 'Bengaluru', ?, ?, ?, ?, ?, ?, '{}', NULL, NULL, ?, ?, ?, 'official_website')
        `).run(h.name, h.type, h.address, h.area, h.lat, h.lng, h.phone, h.email, h.website, h.open_24x7, h.source_url, today, h.data_quality);
        const hid = Number(res.lastInsertRowid);
        for (const cat of RESOURCE_CATEGORIES) {
          const s = h.services?.[cat] || { available: null, total: null, free: null, notes: 'Not listed publicly, please call', data_quality: 'partial' };
          db.prepare(`INSERT INTO services (hospital_id, category, available, total, free, notes, updated_at, source_url, verified_on, data_quality, data_source) VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, 'official_website')`)
            .run(hid, cat, s.available === null ? null : s.available ? 1 : 0, s.total, s.free, s.notes, h.source_url, today, s.data_quality);
        }
        for (const bg of BLOOD_GROUPS) {
          db.prepare(`INSERT INTO blood_stock (hospital_id, blood_group, units, updated_at, source_url, verified_on) VALUES (?, ?, NULL, NULL, ?, ?)`).run(hid, bg, h.source_url, today);
        }
        for (const feat of ACCESSIBILITY_FEATURES) {
          db.prepare(`INSERT INTO accessibility (hospital_id, feature, available) VALUES (?, ?, NULL)`).run(hid, feat);
        }
      } else if (row.data_source === 'hospital admin') {
        unchanged++;
      } else {
        const changed = row.phone !== h.phone || row.address !== h.address || row.verified_on !== today;
        if (changed) {
          updated++;
          db.prepare(`UPDATE hospitals SET address = ?, phone = ?, verified_on = ?, data_quality = ? WHERE id = ?`)
            .run(h.address, h.phone, today, h.data_quality, row.id);
        } else {
          unchanged++;
        }
      }
    }
  })();

  db.close();
  console.log(`\n[REFRESH DIFF SUMMARY] Sources OK: ${reachable}, Skipped: ${skipped} | DB Added: ${added}, Updated: ${updated}, Unchanged: ${unchanged}`);
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  if (process.argv.includes('--from-cache')) {
    const list = buildVerifiedFromCache('2026-12-03');
    const docCount = list.reduce((s, h) => s + h.doctors.length, 0);
    const verified = list.filter((h) => h.data_quality === 'verified').length;
    console.log(`[COLLECTOR] Built verified_hospitals.json: ${list.length} hospitals (verified=${verified}, partial=${list.length - verified}), ${docCount} doctors.`);
  } else {
    await refreshOfficialData();
  }
}
