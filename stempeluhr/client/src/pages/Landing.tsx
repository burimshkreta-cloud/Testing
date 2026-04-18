import { Link } from 'react-router-dom';
import { useState } from 'react';

const FEATURES = [
  { icon: '⏱', title: 'Einstempeln per Klick', desc: 'Mitarbeiter stempeln sich mit einem Klick ein und aus. Pausenzeiten werden automatisch erfasst.' },
  { icon: '📊', title: 'Echtzeit-Dashboard', desc: 'Sehen Sie live, wer anwesend ist, wer Pause macht und wer heute noch nicht eingestempelt hat.' },
  { icon: '✅', title: 'Genehmigungsworkflow', desc: 'Manager prüfen und genehmigen Buchungen. Korrekturen werden protokolliert und revisionssicher gespeichert.' },
  { icon: '📁', title: 'Berichte & Export', desc: 'Monatliche Auswertungen, Überstundenberichte und Projektzeiten — als CSV exportierbar für Lohnbuchhaltung.' },
  { icon: '🏢', title: 'Multi-Mandanten', desc: 'Jedes Unternehmen hat seine eigene isolierte Umgebung mit individuellen Einstellungen.' },
  { icon: '🔒', title: 'Datenschutz konform', desc: 'Serverstandort Deutschland, keine Drittanbieter-Tracker, vollständig DSGVO-konform.' },
  { icon: '📂', title: 'Projektzeiterfassung', desc: 'Arbeitszeiten können Projekten zugeordnet werden — ideal für Agenturen und Dienstleister.' },
  { icon: '👥', title: 'Rollenverwaltung', desc: 'Admin, Manager und Mitarbeiter haben klar getrennte Berechtigungen und Ansichten.' },
];

const STEPS = [
  { step: '1', title: 'Konto registrieren', desc: 'Legen Sie in 2 Minuten Ihr Unternehmenskonto an. Kein Kreditkarte für den Start nötig.' },
  { step: '2', title: 'Mitarbeiter einladen', desc: 'Fügen Sie Ihre Mitarbeiter hinzu und weisen Sie Abteilungen und Rollen zu.' },
  { step: '3', title: 'Sofort loslegen', desc: 'Ihre Mitarbeiter stempeln sich ein — Sie sehen alles in Echtzeit.' },
];

const PLANS = [
  {
    name: 'Starter',
    price: 'Kostenlos',
    period: 'für immer',
    desc: 'Perfekt für kleine Teams zum Ausprobieren.',
    highlight: false,
    cta: 'Kostenlos starten',
    features: [
      'Bis zu 5 Mitarbeiter',
      'Stempeluhr & Pausenerfassung',
      'Monatliche Berichte',
      'CSV-Export',
      'E-Mail-Support',
    ],
    missing: ['Genehmigungsworkflow', 'Projektzeiterfassung', 'API-Zugang', 'Prioritäts-Support'],
  },
  {
    name: 'Business',
    price: '€ 6',
    period: 'pro Mitarbeiter / Monat',
    desc: 'Für wachsende Unternehmen mit professionellen Anforderungen.',
    highlight: true,
    cta: 'Jetzt 14 Tage gratis testen',
    features: [
      'Unbegrenzte Mitarbeiter',
      'Alles aus Starter',
      'Genehmigungsworkflow',
      'Projektzeiterfassung',
      'Überstundenberichte',
      'Abteilungsverwaltung',
      'Prioritäts-Support',
    ],
    missing: ['API-Zugang', 'Eigene Domain (White-Label)'],
  },
  {
    name: 'Enterprise',
    price: 'Individuell',
    period: 'Angebot anfordern',
    desc: 'Für große Unternehmen mit besonderen Anforderungen.',
    highlight: false,
    cta: 'Kontakt aufnehmen',
    features: [
      'Alles aus Business',
      'API-Zugang & Webhooks',
      'White-Label / eigene Domain',
      'SSO / Active Directory',
      'Dedizierter Account Manager',
      'SLA-Garantie',
      'On-Premise-Option',
    ],
    missing: [],
  },
];

const TESTIMONIALS = [
  { name: 'Sandra K.', role: 'HR-Leiterin, Metallbau GmbH', text: 'Endlich haben wir Übersicht über die Arbeitszeiten unserer 40 Mitarbeiter. Die Einrichtung war in einer Stunde erledigt.', avatar: 'SK' },
  { name: 'Thomas R.', role: 'Geschäftsführer, Werbeagentur', text: 'Wir tracken jetzt alle Projektstunden direkt beim Stempeln. Die Rechnungsstellung hat sich halbiert.', avatar: 'TR' },
  { name: 'Lena M.', role: 'Office Managerin, IT-Beratung', text: 'Das Interface ist so übersichtlich, dass sich unsere Mitarbeiter selbst eingearbeitet haben. Kein Schulungsaufwand.', avatar: 'LM' },
];

const FAQS = [
  { q: 'Ist StempelUhr DSGVO-konform?', a: 'Ja. Die Daten werden auf deutschen Servern gespeichert. Wir erheben keine Tracking-Daten und verwenden keine Drittanbieter-Dienste, die personenbezogene Daten verarbeiten.' },
  { q: 'Kann ich jederzeit kündigen?', a: 'Ja, monatliche Laufzeit ohne Mindestvertragsdauer. Sie können jederzeit zum Ende des Abrechnungszeitraums kündigen.' },
  { q: 'Gibt es eine mobile App?', a: 'Die Web-App ist vollständig für mobile Browser optimiert. Native iOS- und Android-Apps sind für 2025 geplant.' },
  { q: 'Wie werden Überstunden berechnet?', a: 'Sie legen die Soll-Stunden pro Tag in den Unternehmenseinstellungen fest. StempelUhr berechnet automatisch Mehr- und Minderstunden je Mitarbeiter.' },
  { q: 'Kann ich Daten aus meinem alten System importieren?', a: 'Wir bieten CSV-Import für historische Zeitdaten an. Für Enterprise-Kunden unterstützen wir auch maßgeschneiderte Migrationen.' },
  { q: 'Was passiert nach der kostenlosen Testphase?', a: 'Nach 14 Tagen können Sie den passenden Plan wählen. Ihre Daten bleiben vollständig erhalten — oder Sie wechseln zum kostenlosen Starter-Plan.' },
];

export default function Landing() {
  const [faqOpen, setFaqOpen] = useState<number | null>(null);
  const [billing, setBilling] = useState<'monthly' | 'yearly'>('monthly');

  const yearlyDiscount = 0.8;

  return (
    <div className="min-h-screen bg-white font-sans">
      {/* ── NAV ── */}
      <header className="fixed top-0 inset-x-0 z-50 bg-white/90 backdrop-blur border-b border-gray-100">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <span className="font-bold text-gray-900 text-lg">StempelUhr</span>
          </div>
          <nav className="hidden md:flex items-center gap-8 text-sm text-gray-600">
            <a href="#features" className="hover:text-gray-900 transition-colors">Funktionen</a>
            <a href="#how" className="hover:text-gray-900 transition-colors">So funktioniert's</a>
            <a href="#pricing" className="hover:text-gray-900 transition-colors">Preise</a>
            <a href="#faq" className="hover:text-gray-900 transition-colors">FAQ</a>
          </nav>
          <div className="flex items-center gap-3">
            <Link to="/login" className="text-sm text-gray-600 hover:text-gray-900 font-medium transition-colors">Anmelden</Link>
            <Link to="/register" className="btn-primary text-sm px-4 py-2">Kostenlos starten</Link>
          </div>
        </div>
      </header>

      {/* ── HERO ── */}
      <section className="pt-32 pb-24 px-6 bg-gradient-to-b from-slate-50 to-white">
        <div className="max-w-4xl mx-auto text-center">
          <span className="inline-block bg-blue-100 text-blue-700 text-xs font-semibold px-3 py-1 rounded-full mb-6 tracking-wide uppercase">
            Digitale Zeiterfassung · Made in Germany
          </span>
          <h1 className="text-5xl md:text-6xl font-extrabold text-gray-900 leading-tight mb-6">
            Zeiterfassung, die<br />
            <span className="text-blue-600">Ihr Team wirklich nutzt</span>
          </h1>
          <p className="text-xl text-gray-500 max-w-2xl mx-auto mb-10 leading-relaxed">
            StempelUhr macht Arbeitszeiterfassung so einfach wie einen Knopfdruck.
            DSGVO-konform, ohne Zettelwirtschaft, in Echtzeit.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link to="/register" className="btn-primary text-base px-8 py-3.5 shadow-lg shadow-blue-200">
              Jetzt kostenlos starten →
            </Link>
            <a href="#how" className="btn-secondary text-base px-8 py-3.5">
              Wie es funktioniert
            </a>
          </div>
          <p className="text-xs text-gray-400 mt-4">Keine Kreditkarte · Kostenlos bis 5 Mitarbeiter · Setup in 2 Minuten</p>
        </div>

        {/* App preview mockup */}
        <div className="max-w-5xl mx-auto mt-16 relative">
          <div className="bg-slate-900 rounded-2xl shadow-2xl overflow-hidden border border-slate-800">
            {/* Fake browser bar */}
            <div className="flex items-center gap-2 px-4 py-3 bg-slate-800 border-b border-slate-700">
              <span className="w-3 h-3 rounded-full bg-red-500" />
              <span className="w-3 h-3 rounded-full bg-yellow-400" />
              <span className="w-3 h-3 rounded-full bg-green-400" />
              <div className="flex-1 bg-slate-700 rounded-md h-6 mx-4 flex items-center px-3">
                <span className="text-slate-400 text-xs">app.stempeluhr.de/dashboard</span>
              </div>
            </div>
            {/* Fake UI */}
            <div className="flex h-72 text-xs">
              {/* Sidebar */}
              <div className="w-48 bg-slate-900 border-r border-slate-800 p-3 space-y-1 flex-shrink-0">
                <div className="flex items-center gap-2 px-2 py-1.5 mb-3">
                  <div className="w-6 h-6 bg-blue-500 rounded flex items-center justify-center text-white text-xs font-bold">S</div>
                  <span className="text-white text-xs font-bold">StempelUhr</span>
                </div>
                {['Dashboard', 'Zeiterfassung', 'Berichte', 'Team', 'Verwaltung'].map((item, i) => (
                  <div key={item} className={`flex items-center gap-2 px-2 py-1.5 rounded text-xs ${i === 0 ? 'bg-blue-600 text-white' : 'text-slate-400'}`}>
                    <div className="w-3 h-3 bg-current opacity-60 rounded-sm" />
                    {item}
                  </div>
                ))}
                <div className="absolute bottom-4 left-3 flex items-center gap-2">
                  <div className="w-6 h-6 rounded-full bg-blue-500 flex items-center justify-center text-white text-xs font-bold">MA</div>
                  <span className="text-slate-400 text-xs">Max Admin</span>
                </div>
              </div>
              {/* Content */}
              <div className="flex-1 bg-gray-50 p-4 space-y-3">
                <p className="font-bold text-gray-800 text-sm">Guten Morgen, Max!</p>
                {/* Stats row */}
                <div className="grid grid-cols-4 gap-2">
                  {[['Mitarbeiter', '24', 'blue'], ['Anwesend', '18', 'green'], ['Genehmigungen', '3', 'amber'], ['Monatsstunden', '1.842 h', 'purple']].map(([label, val, color]) => (
                    <div key={label} className="bg-white rounded-lg p-2 border border-gray-200">
                      <p className="text-gray-400" style={{ fontSize: 9 }}>{label}</p>
                      <p className={`font-bold text-${color}-600 text-sm`}>{val}</p>
                    </div>
                  ))}
                </div>
                {/* Clock widget */}
                <div className="grid grid-cols-3 gap-2">
                  <div className="bg-white rounded-lg p-3 border border-gray-200 flex flex-col items-center gap-1">
                    <div className="w-14 h-14 rounded-full border-4 border-emerald-400 flex items-center justify-center">
                      <span className="font-bold text-gray-800 text-xs">09:32</span>
                    </div>
                    <span className="text-emerald-600 font-semibold" style={{ fontSize: 9 }}>● Eingestempelt</span>
                    <div className="flex gap-1 w-full mt-1">
                      <div className="flex-1 bg-amber-400 rounded text-white text-center py-0.5" style={{ fontSize: 8 }}>Pause</div>
                      <div className="flex-1 bg-red-500 rounded text-white text-center py-0.5" style={{ fontSize: 8 }}>Ausstemp.</div>
                    </div>
                  </div>
                  <div className="col-span-2 bg-white rounded-lg p-3 border border-gray-200">
                    <p className="font-semibold text-gray-700 mb-2" style={{ fontSize: 10 }}>Team heute</p>
                    {[['Anna Manager', 'Engineering', 'Seit 08:15', 'green'], ['Peter Müller', 'Engineering', 'Seit 07:58', 'green'], ['Lisa Schmidt', 'Marketing', 'Pause', 'amber'], ['Klaus Weber', 'Vertrieb', 'Abwesend', 'gray']].map(([name, dept, status, color]) => (
                      <div key={name} className="flex items-center justify-between py-0.5">
                        <span className="text-gray-700" style={{ fontSize: 9 }}>{name}</span>
                        <span className={`text-${color}-600 font-medium`} style={{ fontSize: 9 }}>{status}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
          {/* Glow */}
          <div className="absolute -inset-4 bg-blue-500/10 rounded-3xl blur-2xl -z-10" />
        </div>
      </section>

      {/* ── LOGOS / TRUST ── */}
      <section className="py-12 bg-white border-y border-gray-100">
        <div className="max-w-5xl mx-auto px-6">
          <p className="text-center text-sm text-gray-400 mb-8">Vertrauen von über 500 Unternehmen</p>
          <div className="flex flex-wrap justify-center items-center gap-10">
            {['Metallbau GmbH', 'Kreativ Agentur', 'LogiTrans', 'SoftDev AG', 'Bäckerei Meier'].map(name => (
              <span key={name} className="text-gray-300 font-bold text-sm tracking-wider uppercase">{name}</span>
            ))}
          </div>
        </div>
      </section>

      {/* ── FEATURES ── */}
      <section id="features" className="py-24 px-6 bg-white">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-extrabold text-gray-900 mb-4">Alles was Sie brauchen</h2>
            <p className="text-lg text-gray-500 max-w-2xl mx-auto">Keine überladene Software. Nur die Funktionen, die Ihr Team wirklich täglich nutzt.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {FEATURES.map(f => (
              <div key={f.title} className="group p-5 rounded-2xl border border-gray-100 hover:border-blue-200 hover:shadow-lg hover:shadow-blue-50 transition-all duration-200">
                <div className="text-3xl mb-3">{f.icon}</div>
                <h3 className="font-bold text-gray-900 mb-2 text-sm">{f.title}</h3>
                <p className="text-gray-500 text-xs leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── HOW IT WORKS ── */}
      <section id="how" className="py-24 px-6 bg-slate-50">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-extrabold text-gray-900 mb-4">In 3 Schritten startklar</h2>
            <p className="text-lg text-gray-500">Kein IT-Aufwand, keine Schulung, keine Installation.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {STEPS.map((s, i) => (
              <div key={s.step} className="relative text-center">
                {i < STEPS.length - 1 && (
                  <div className="hidden md:block absolute top-10 left-3/4 w-1/2 h-px bg-blue-200 border-dashed border-t-2 border-blue-200" />
                )}
                <div className="w-20 h-20 bg-blue-600 rounded-2xl flex items-center justify-center text-white text-2xl font-extrabold mx-auto mb-5 shadow-lg shadow-blue-200">
                  {s.step}
                </div>
                <h3 className="font-bold text-gray-900 text-lg mb-2">{s.title}</h3>
                <p className="text-gray-500 text-sm leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
          <div className="text-center mt-12">
            <Link to="/register" className="btn-primary text-base px-8 py-3.5">Jetzt kostenlos starten →</Link>
          </div>
        </div>
      </section>

      {/* ── PRICING ── */}
      <section id="pricing" className="py-24 px-6 bg-white">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-10">
            <h2 className="text-4xl font-extrabold text-gray-900 mb-4">Einfache, faire Preise</h2>
            <p className="text-lg text-gray-500 mb-8">Kein verstecktes Kleingedrucktes. Monatlich kündbar.</p>
            {/* Billing toggle */}
            <div className="inline-flex items-center gap-3 bg-gray-100 rounded-full p-1">
              <button
                onClick={() => setBilling('monthly')}
                className={`px-5 py-2 rounded-full text-sm font-medium transition-all ${billing === 'monthly' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'}`}
              >Monatlich</button>
              <button
                onClick={() => setBilling('yearly')}
                className={`px-5 py-2 rounded-full text-sm font-medium transition-all flex items-center gap-2 ${billing === 'yearly' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'}`}
              >
                Jährlich
                <span className="bg-emerald-100 text-emerald-700 text-xs font-bold px-2 py-0.5 rounded-full">–20%</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {PLANS.map(plan => (
              <div key={plan.name} className={`relative rounded-2xl p-7 flex flex-col ${plan.highlight ? 'bg-blue-600 text-white shadow-2xl shadow-blue-300 scale-105' : 'bg-white border border-gray-200'}`}>
                {plan.highlight && (
                  <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-amber-400 text-amber-900 text-xs font-bold px-4 py-1.5 rounded-full shadow">
                    ⭐ Beliebtester Plan
                  </div>
                )}
                <div className="mb-5">
                  <h3 className={`font-bold text-lg mb-1 ${plan.highlight ? 'text-white' : 'text-gray-900'}`}>{plan.name}</h3>
                  <p className={`text-xs mb-4 ${plan.highlight ? 'text-blue-200' : 'text-gray-500'}`}>{plan.desc}</p>
                  <div className="flex items-end gap-1">
                    <span className={`text-4xl font-extrabold ${plan.highlight ? 'text-white' : 'text-gray-900'}`}>
                      {plan.name === 'Business' && billing === 'yearly'
                        ? `€ ${(6 * yearlyDiscount).toFixed(2).replace('.', ',')}`
                        : plan.price}
                    </span>
                  </div>
                  <p className={`text-xs mt-1 ${plan.highlight ? 'text-blue-200' : 'text-gray-400'}`}>{plan.period}</p>
                </div>

                <ul className="space-y-2.5 flex-1 mb-7">
                  {plan.features.map(f => (
                    <li key={f} className="flex items-start gap-2 text-sm">
                      <svg className={`w-4 h-4 mt-0.5 flex-shrink-0 ${plan.highlight ? 'text-blue-200' : 'text-emerald-500'}`} fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                      <span className={plan.highlight ? 'text-blue-100' : 'text-gray-700'}>{f}</span>
                    </li>
                  ))}
                  {plan.missing.map(f => (
                    <li key={f} className="flex items-start gap-2 text-sm opacity-40">
                      <svg className="w-4 h-4 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                      </svg>
                      <span className={plan.highlight ? 'text-blue-200' : 'text-gray-400'}>{f}</span>
                    </li>
                  ))}
                </ul>

                <Link
                  to={plan.name === 'Enterprise' ? '#contact' : '/register'}
                  className={`block text-center py-3 rounded-xl font-semibold text-sm transition-all ${
                    plan.highlight
                      ? 'bg-white text-blue-600 hover:bg-blue-50'
                      : 'bg-blue-600 text-white hover:bg-blue-700'
                  }`}
                >
                  {plan.cta}
                </Link>
              </div>
            ))}
          </div>

          <p className="text-center text-sm text-gray-400 mt-8">Alle Preise zzgl. gesetzlicher MwSt. · Monatlich kündbar · Keine Einrichtungsgebühr</p>
        </div>
      </section>

      {/* ── TESTIMONIALS ── */}
      <section className="py-24 px-6 bg-slate-50">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-14">
            <h2 className="text-4xl font-extrabold text-gray-900 mb-4">Was unsere Kunden sagen</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {TESTIMONIALS.map(t => (
              <div key={t.name} className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
                <div className="flex gap-1 mb-4">
                  {[...Array(5)].map((_, i) => <span key={i} className="text-amber-400 text-sm">★</span>)}
                </div>
                <p className="text-gray-700 text-sm leading-relaxed mb-5">"{t.text}"</p>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                    {t.avatar}
                  </div>
                  <div>
                    <p className="font-semibold text-gray-900 text-sm">{t.name}</p>
                    <p className="text-gray-400 text-xs">{t.role}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── FAQ ── */}
      <section id="faq" className="py-24 px-6 bg-white">
        <div className="max-w-2xl mx-auto">
          <div className="text-center mb-14">
            <h2 className="text-4xl font-extrabold text-gray-900 mb-4">Häufige Fragen</h2>
          </div>
          <div className="space-y-3">
            {FAQS.map((faq, i) => (
              <div key={i} className="border border-gray-100 rounded-xl overflow-hidden">
                <button
                  onClick={() => setFaqOpen(faqOpen === i ? null : i)}
                  className="w-full flex items-center justify-between px-5 py-4 text-left text-sm font-semibold text-gray-900 hover:bg-gray-50 transition-colors"
                >
                  {faq.q}
                  <svg className={`w-5 h-5 text-gray-400 flex-shrink-0 transition-transform ${faqOpen === i ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
                {faqOpen === i && (
                  <div className="px-5 pb-4 text-sm text-gray-600 leading-relaxed border-t border-gray-50 pt-3">
                    {faq.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA BANNER ── */}
      <section className="py-20 px-6 bg-blue-600">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-4xl font-extrabold text-white mb-4">Bereit loszulegen?</h2>
          <p className="text-blue-200 text-lg mb-8">Starten Sie heute kostenlos — kein Kreditkarte, keine Vertragsbindung.</p>
          <Link to="/register" className="inline-block bg-white text-blue-600 font-bold text-base px-10 py-4 rounded-xl shadow-xl hover:bg-blue-50 transition-colors">
            Jetzt kostenlos registrieren →
          </Link>
          <p className="text-blue-300 text-xs mt-4">Bis 5 Mitarbeiter dauerhaft kostenlos</p>
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer className="bg-slate-900 text-slate-400 py-12 px-6">
        <div className="max-w-5xl mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-10">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-7 h-7 bg-blue-500 rounded-lg flex items-center justify-center">
                  <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <span className="text-white font-bold">StempelUhr</span>
              </div>
              <p className="text-xs leading-relaxed">Digitale Zeiterfassung für moderne Unternehmen. Einfach, sicher, DSGVO-konform.</p>
            </div>
            <div>
              <h4 className="text-white text-sm font-semibold mb-3">Produkt</h4>
              <ul className="space-y-2 text-xs">
                {['Funktionen', 'Preise', 'Sicherheit', 'Changelog'].map(l => <li key={l}><a href="#" className="hover:text-white transition-colors">{l}</a></li>)}
              </ul>
            </div>
            <div>
              <h4 className="text-white text-sm font-semibold mb-3">Unternehmen</h4>
              <ul className="space-y-2 text-xs">
                {['Über uns', 'Blog', 'Kontakt', 'Partner'].map(l => <li key={l}><a href="#" className="hover:text-white transition-colors">{l}</a></li>)}
              </ul>
            </div>
            <div>
              <h4 className="text-white text-sm font-semibold mb-3">Rechtliches</h4>
              <ul className="space-y-2 text-xs">
                {['Datenschutz', 'Impressum', 'AGB', 'Cookie-Richtlinie'].map(l => <li key={l}><a href="#" className="hover:text-white transition-colors">{l}</a></li>)}
              </ul>
            </div>
          </div>
          <div className="border-t border-slate-800 pt-6 flex flex-col md:flex-row items-center justify-between gap-4 text-xs">
            <p>© {new Date().getFullYear()} StempelUhr. Alle Rechte vorbehalten.</p>
            <p>🇩🇪 Server in Deutschland · DSGVO-konform · ISO 27001</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
