import React from 'react';

export default function About() {
  return (
    <div className="container main-content" style={{ maxWidth: 920 }}>
      <div className="card" style={{ marginBottom: 16 }}>
        <h1 style={{ marginTop: 0 }}>About Hospital Resource Finder</h1>
        <p>
          <strong>Hospital Resource Finder</strong> is a Community / Societal Project prototype developed under the 2025 Scheme at Dayananda Sagar College of Engineering (DSCE), Bengaluru. It helps patients and attendants verify public hospital services, doctor OPD listings, and emergency readiness before leaving home.
        </p>
        <p style={{ marginBottom: 0 }}>
          <strong>Alignment:</strong> UN SDG 3 (Good Health and Well-being), SDG 9 (Industry, Innovation, Infrastructure), SDG 11 (Sustainable Cities and Communities), and Engineering Program Outcomes PO5 &amp; PO6.
        </p>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <h2 style={{ marginTop: 0 }}>Official Public Data Sourcing &amp; Limitations</h2>
        <ul>
          <li>
            <strong>Public Official Sources Only:</strong> Hospital contact details, departments, and doctor directories are collected from official hospital websites and the Government of Karnataka Bengaluru Urban district directory, with coordinates grounded in official JSON-LD or OpenStreetMap Nominatim lookups.
          </li>
          <li>
            <strong>Honest Freshness Labelling:</strong> Scraped timings and departments are not live; each listing shows the verification date (<code>verified_on</code>) and advises calling the hospital desk before travelling. Unpublished fields (such as real-time bed counts or blood units) remain empty (<code>NULL</code>) until updated by an authorized hospital admin.
          </li>
        </ul>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <h2 style={{ marginTop: 0 }}>Privacy Design (Zero Health Data Stored)</h2>
        <ul>
          <li>
            <strong>What is processed in your browser:</strong> When you upload a prescription image or PDF, <code>pdfjs-dist</code> and <code>tesseract.js</code> (using locally bundled English language data) extract text strictly inside your browser&apos;s memory.
          </li>
          <li>
            <strong>What leaves your browser:</strong> Only the user-confirmed specialty name and search coordinates/radius are sent to the API to find nearby doctors (or, only if explicitly consented when an optional AI key is configured, the edited text snippet).
          </li>
          <li>
            <strong>What is NEVER stored:</strong> Prescription images and PDFs are never uploaded, never saved to disk or SQLite, never logged, and explicitly excluded from Service Worker caching. Browser location coordinates are never persisted server-side. No analytics or third-party trackers are used.
          </li>
        </ul>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <h2 style={{ marginTop: 0 }}>Medical Disclaimer</h2>
        <p style={{ marginBottom: 0 }}>
          This portal lists hospital facilities and doctor directories only. It <strong>does not explain drugs, doses, or diagnoses</strong> and <strong>does not provide medical advice</strong>. In a life-threatening emergency, call <strong>112</strong> or <strong>108</strong> immediately.
        </p>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Static Emergency Helplines (Verify Locally)</h2>
        <ul>
          <li><strong>112</strong> — National Emergency Number (India)</li>
          <li><strong>108</strong> — Emergency Ambulance Service (Karnataka)</li>
          <li><strong>102</strong> — Maternal &amp; Patient Transport Helpline</li>
        </ul>
      </div>
    </div>
  );
}
