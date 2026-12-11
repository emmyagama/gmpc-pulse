export const metadata = { title: "Privacy notice · GMPC PULSE" };

export default function Privacy() {
  return (
    <div className="wrap" style={{ paddingTop: 34, maxWidth: 760 }}>
      <p className="eyebrow">Legal</p>
      <h1>Privacy notice</h1>
      <p className="lead small">
        Plain-English summary first, then the detail. GMPC will have this reviewed by its legal
        adviser before launch; wording here is the working version.
      </p>

      <div className="card">
        <h3>The short version</h3>
        <ul className="small" style={{ lineHeight: 1.7 }}>
          <li>We collect what you type into the health check: your contact details, business profile and answers.</li>
          <li>We use it for one purpose — to produce your result and, only if you ask, to contact you.</li>
          <li>We do not sell your data. We do not share it with third parties except our consultants working your request.</li>
          <li>You can ask us to export or delete your data at any time: <b>hello@gmpc.example</b>.</li>
          <li>Answers are stored securely; admin access is role-restricted and logged.</li>
        </ul>
      </div>

      <div className="card">
        <h3>What we collect</h3>
        <p className="small">
          <b>Profile:</b> name, business name, email, phone (optional), role, industry, size, years in
          operation, state, registration status, turnover band, records type, locations, and the
          licences you confirm you hold.
        </p>
        <p className="small">
          <b>Answers:</b> your responses to the health-check questions, including optional notes and
          how-you-know markers.
        </p>
        <p className="small">
          <b>Technical:</b> the traffic source you arrived from (e.g. a webinar or social post) and
          the time of your visit. We do not use advertising cookies.
        </p>
      </div>

      <div className="card">
        <h3>Why (lawful basis)</h3>
        <p className="small">
          Your <b>consent</b>, given at the start of the assessment, plus our <b>legitimate interest</b>
          in operating the tool and responding to requests you make. You can withdraw consent by
          contacting us; withdrawal deletes your assessment on request.
        </p>
      </div>

      <div className="card">
        <h3>Your rights (Nigeria Data Protection Act 2023)</h3>
        <ul className="small" style={{ lineHeight: 1.7 }}>
          <li>Access a copy of your data</li>
          <li>Correct anything inaccurate</li>
          <li>Request deletion (“right to be forgotten”)</li>
          <li>Object to or restrict processing</li>
          <li>Withdraw consent at any time</li>
        </ul>
        <p className="small" style={{ marginBottom: 0 }}>
          To exercise any of these, email <b>hello@gmpc.example</b>. We respond within 30 days.
          Retention: assessment data is kept for up to 24 months for follow-up and improvement of the
          tool, then deleted or anonymised.
        </p>
      </div>

      <div className="card">
        <h3>Security &amp; location</h3>
        <p className="small" style={{ marginBottom: 0 }}>
          Data is encrypted in transit (HTTPS) and at rest by our database provider. Access is
          restricted to named GMPC staff by role, and administrative actions are logged. Data is
          stored in the cloud region configured for this deployment (production: Neon Postgres,
          EU/US region — to be confirmed with GMPC before launch).
        </p>
      </div>

      <p className="tiny" style={{ marginBottom: 40 }}>
        Contact: hello@gmpc.example · Goldenmuv Premium Consulting Limited, Abuja, Nigeria.
        Last updated: December 2026.
      </p>
    </div>
  );
}
