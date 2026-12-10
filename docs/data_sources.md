# Verified Public Data Sources — Bengaluru Hospitals & Doctors

Generated from `backend/data/verified_hospitals.json` and `backend/data/raw_cache/_probe_summary.json`.

## Summary Statistics

- **Retrieval Date (`verified_on`)**: `2026-12-03`
- **Included Hospitals**: **30** (8 government, 6 trust/teaching, 16 private)
- **Data Quality Breakdown**: **22 `verified`** (multiple official pages/services confirmed) vs **8 `partial`** (location & phone from district/official listing; facility services left `NULL`)
- **Verified Listed Doctors**: **147** (across hospitals that publish public doctor directories)
- **Realtime Status Notice**: Live bed free/total counts, blood bank unit counts, and ED live diverting status are **not** publicly published in machine-readable form by these websites; those fields are intentionally `NULL` unless updated via the Hospital Admin Portal.

---

## Included Bengaluru Hospitals (30 Total)

| # | Hospital | Type | Quality | Retrieval Date | Official Source URL(s) | Verified Services | Missing / `NULL` Fields (Shown as "Not listed, please call") | Doctors Listed |
|---|---|---|---|---|---|---|---|---|
| 1 | NIMHANS (National Institute of Mental Health and Neurosciences) | government | `verified` | `2026-12-03` | https://www.nimhans.ac.in/contact-us, https://www.nimhans.ac.in/patient-care/emergency-services, https://www.nimhans.ac.in/departments | Emergency Department, ICU, Blood Bank | Ambulance Services, Pharmacy, bed counts, blood stock units, live ED status | 3 |
| 2 | Sri Jayadeva Institute of Cardiovascular Sciences and Research | government | `verified` | `2026-12-03` | https://jayadevacardiology.com/contact_us.html | Emergency Department, ICU, Ambulance Services | Blood Bank, Pharmacy, bed counts, blood stock units, live ED status | 1 |
| 3 | Victoria Hospital (BMCRI) | government | `partial` | `2026-12-03` | https://bengaluruurban.nic.in/en/public-utility-category/hospitals/page/2/ | None (directory listing only) | Emergency Department, ICU, Ambulance Services, Blood Bank, Pharmacy, open_24x7, bed counts, blood stock units, live ED status | 0 |
| 4 | Bowring and Lady Curzon Hospital | government | `partial` | `2026-12-03` | https://bengaluruurban.nic.in/en/public-utility-category/hospitals/ | None (directory listing only) | Emergency Department, ICU, Ambulance Services, Blood Bank, Pharmacy, open_24x7, bed counts, blood stock units, live ED status | 0 |
| 5 | Vanivilas Women and Children Hospital | government | `partial` | `2026-12-03` | https://bengaluruurban.nic.in/en/public-utility-category/hospitals/page/2/ | None (directory listing only) | Emergency Department, ICU, Ambulance Services, Blood Bank, Pharmacy, open_24x7, bed counts, blood stock units, live ED status | 0 |
| 6 | K.C. General Hospital | government | `partial` | `2026-12-03` | https://bengaluruurban.nic.in/en/public-utility-category/hospitals/ | None (directory listing only) | phone, Emergency Department, ICU, Ambulance Services, Blood Bank, Pharmacy, open_24x7, bed counts, blood stock units, live ED status | 0 |
| 7 | Kidwai Memorial Institute of Oncology | government | `partial` | `2026-12-03` | https://bengaluruurban.nic.in/en/public-utility-category/hospitals/ | None (directory listing only) | Emergency Department, ICU, Ambulance Services, Blood Bank, Pharmacy, open_24x7, bed counts, blood stock units, live ED status | 0 |
| 8 | ESI Hospital Rajajinagar | government | `partial` | `2026-12-03` | https://bengaluruurban.nic.in/en/public-utility-category/hospitals/ | None (directory listing only) | Emergency Department, ICU, Ambulance Services, Blood Bank, Pharmacy, open_24x7, bed counts, blood stock units, live ED status | 0 |
| 9 | Bangalore Baptist Hospital | trust | `verified` | `2026-12-03` | https://bbh.org.in/departments-and-specialities/, https://bbh.org.in/doctors/ | Emergency Department, Blood Bank | ICU, Ambulance Services, Pharmacy, bed counts, blood stock units, live ED status | 10 |
| 10 | St. Martha's Hospital | trust | `verified` | `2026-12-03` | https://stmarthas.in/ | Emergency Department, ICU, Ambulance Services, Blood Bank, Pharmacy | bed counts, blood stock units, live ED status | 0 |
| 11 | St. John's Medical College Hospital | trust | `partial` | `2026-12-03` | https://www.stjohns.in/hospital/ | None (directory listing only) | Emergency Department, ICU, Ambulance Services, Blood Bank, Pharmacy, open_24x7, bed counts, blood stock units, live ED status | 5 |
| 12 | Sri Sathya Sai Institute of Higher Medical Sciences (Whitefield) | trust | `verified` | `2026-12-03` | https://whitefield.sssihms.org/ | Emergency Department | ICU, Ambulance Services, Blood Bank, Pharmacy, bed counts, blood stock units, live ED status | 1 |
| 13 | KIMS Hospital (Kempegowda Institute of Medical Sciences) | trust | `partial` | `2026-12-03` | https://www.kimsbangalore.edu.in/contact-us/ | None (directory listing only) | Emergency Department, ICU, Ambulance Services, Blood Bank, Pharmacy, open_24x7, bed counts, blood stock units, live ED status | 0 |
| 14 | Narayana Nethralaya (Indiranagar) | trust | `verified` | `2026-12-03` | https://doctors.narayananethralaya.org/doctors-nn3-indiranagar/ | None (directory listing only) | Emergency Department, ICU, Ambulance Services, Blood Bank, Pharmacy, open_24x7, bed counts, blood stock units, live ED status | 6 |
| 15 | Sakra World Hospital | private | `verified` | `2026-12-03` | https://www.sakraworldhospital.com/contact-us, https://www.sakraworldhospital.com/emergency-service | Emergency Department | ICU, Ambulance Services, Blood Bank, Pharmacy, bed counts, blood stock units, live ED status | 12 |
| 16 | HOSMAT Hospital (Magrath Road) | private | `verified` | `2026-12-03` | https://hosmathospitals.com/doctors/, https://hosmathospitals.com/contact-us/ | Emergency Department | ICU, Ambulance Services, Blood Bank, Pharmacy, bed counts, blood stock units, live ED status | 9 |
| 17 | Aster CMI Hospital (Hebbal) | private | `verified` | `2026-12-03` | https://www.asterhospitals.in/hospitals/aster-cmi-bangalore | None (directory listing only) | Emergency Department, ICU, Ambulance Services, Blood Bank, Pharmacy, open_24x7, bed counts, blood stock units, live ED status | 10 |
| 18 | Aster Whitefield Hospital | private | `verified` | `2026-12-03` | https://www.asterhospitals.in/hospitals/aster-whitefield-bangalore | None (directory listing only) | Emergency Department, ICU, Ambulance Services, Blood Bank, Pharmacy, open_24x7, bed counts, blood stock units, live ED status | 10 |
| 19 | Sagar Hospitals (Jayanagar) | private | `verified` | `2026-12-03` | https://www.sagarhospitals.in/health/emergency/, https://www.sagarhospitals.in/ | Emergency Department, ICU | Ambulance Services, Blood Bank, Pharmacy, bed counts, blood stock units, live ED status | 10 |
| 20 | Sagar Hospitals (DSI, Kumaraswamy Layout) | private | `verified` | `2026-12-03` | https://www.sagarhospitals.in/, https://www.sagarhospitals.in/health/emergency/ | Emergency Department, ICU | Ambulance Services, Blood Bank, Pharmacy, bed counts, blood stock units, live ED status | 0 |
| 21 | Manipal Hospital (Old Airport Road) | private | `verified` | `2026-12-03` | https://www.manipalhospitals.com/oldairportroad/doctors/, https://www.manipalhospitals.com/oldairportroad/ | Emergency Department | ICU, Ambulance Services, Blood Bank, Pharmacy, bed counts, blood stock units, live ED status | 10 |
| 22 | Manipal Hospital (Whitefield) | private | `verified` | `2026-12-03` | https://www.manipalhospitals.com/whitefield/doctors/, https://www.manipalhospitals.com/whitefield/ | Emergency Department, ICU | Ambulance Services, Blood Bank, Pharmacy, bed counts, blood stock units, live ED status | 9 |
| 23 | Fortis Hospital (Bannerghatta Road) | private | `verified` | `2026-12-03` | https://www.fortishealthcare.com/location/fortis-hospital-bg-road-bangalore | None (directory listing only) | Emergency Department, ICU, Ambulance Services, Blood Bank, Pharmacy, open_24x7, bed counts, blood stock units, live ED status | 5 |
| 24 | Fortis Hospital (Cunningham Road) | private | `verified` | `2026-12-03` | https://www.fortishealthcare.com/location/fortis-hospital-cg-road-bangalore | None (directory listing only) | Emergency Department, ICU, Ambulance Services, Blood Bank, Pharmacy, open_24x7, bed counts, blood stock units, live ED status | 10 |
| 25 | Fortis Hospital (Rajajinagar) | private | `verified` | `2026-12-03` | https://www.fortishealthcare.com/location/fortis-hospital-rajajinagar-bengaluru | None (directory listing only) | Emergency Department, ICU, Ambulance Services, Blood Bank, Pharmacy, open_24x7, bed counts, blood stock units, live ED status | 10 |
| 26 | Gleneagles Hospital (Kengeri) | private | `verified` | `2026-12-03` | https://www.gleneagleshospitals.co.in/bengaluru/kengeri | None (directory listing only) | Emergency Department, ICU, Ambulance Services, Blood Bank, Pharmacy, open_24x7, bed counts, blood stock units, live ED status | 7 |
| 27 | Gleneagles Hospital (Richmond Road) | private | `verified` | `2026-12-03` | https://www.gleneagleshospitals.co.in/bengaluru/richmond-road | None (directory listing only) | Emergency Department, ICU, Ambulance Services, Blood Bank, Pharmacy, open_24x7, bed counts, blood stock units, live ED status | 3 |
| 28 | Cloudnine Hospital (Jayanagar) | private | `verified` | `2026-12-03` | https://www.cloudninecare.com/centre/jayanagar, https://www.cloudninecare.com/service-types/nicu-hospital | ICU | Emergency Department, Ambulance Services, Blood Bank, Pharmacy, open_24x7, bed counts, blood stock units, live ED status | 10 |
| 29 | SPARSH Hospital (Infantry Road) | private | `verified` | `2026-12-03` | https://www.sparshhospital.com/doctors/, https://www.sparshhospital.com/specialities/emergency-medicine/, https://www.sparshhospital.com/specialities/critical-care-medicine/ | Emergency Department, ICU | Ambulance Services, Blood Bank, Pharmacy, open_24x7, bed counts, blood stock units, live ED status | 3 |
| 30 | SPARSH Hospital (Sarjapur Road) | private | `verified` | `2026-12-03` | https://www.sparshhospital.com/doctors/, https://www.sparshhospital.com/specialities/critical-care-medicine/, https://www.sparshhospital.com/contact-us/ | Emergency Department, ICU | Ambulance Services, Blood Bank, Pharmacy, open_24x7, bed counts, blood stock units, live ED status | 3 |

---

## Skipped, Blocked, or Unreachable Official Sites (`backend/data/raw_cache/_probe_summary.json`)

In strict accordance with `robots.txt` policies, polite pacing (2–3s delay), no-CAPTCHA-bypass, and non-fabrication rules, candidate sites that returned HTTP errors, timeouts, or network failures were skipped or only used where an accessible official page succeeded:

| Candidate Facility / Portal | Candidate URL | Observed HTTP / Fetch Result | Disposition & Reason |
|---|---|---|---|
| Kidwai Memorial Institute of Oncology | https://kmio.karnataka.gov.in | Failed (fetch failed) | Skipped cleanly; excluded rather than guessing unverified data |
| BMCRI / Victoria Hospital | https://bmcri.karnataka.gov.in | Failed (fetch failed) | Skipped cleanly; excluded rather than guessing unverified data |
| Rajiv Gandhi Institute of Chest Diseases | https://rgicd.karnataka.gov.in | Failed (fetch failed) | Skipped cleanly; excluded rather than guessing unverified data |
| Ramaiah Memorial Hospital | https://www.msrmh.com | Failed (fetch failed) | Skipped cleanly; excluded rather than guessing unverified data |
| St. Philomena's Hospital | https://stphilomenashospital.com | Failed (fetch failed) | Skipped cleanly; excluded rather than guessing unverified data |
| Apollo Hospitals Bengaluru | https://www.apollohospitals.com | HTTP 403 | Skipped cleanly; excluded rather than guessing unverified data |
| HCG Cancer Centre Bengaluru | https://www.hcgoncology.com | HTTP 200 | Skipped completely cleanly (no partial guess) |
| Apollo Hospitals Bengaluru | https://www.apollohospitals.com/bengaluru | HTTP 403 Forbidden (automated access blocked) | Skipped cleanly; never bypassed bot protection |
| Victoria Hospital (BMCRI), Bowring & Lady Curzon Hospital, Vanivilas Women & Children Hospital, K.C. General Hospital, Kidwai Memorial Institute of Oncology, ESI Hospital Rajajinagar | https://bengaluruurban.nic.in/en/public-utility-category/hospitals/ | HTTP 200 OK (official District Administration directory) | Included as `partial` listings with verified official address/phone + OSM coordinates; service capacities left `NULL` |

---

## Refresh Workflow & Non-Overwriting Policy

- Run `npm run refresh-data` (`node backend/src/collector.js`) to re-check reachable official URLs politely (`robots.txt` check + 2-second interval), refresh cached files, and print a DB diff summary.
- Records with `data_source = 'hospital admin'` (maintained directly by an authenticated hospital administrator) are **never overwritten** by automated refreshes.
