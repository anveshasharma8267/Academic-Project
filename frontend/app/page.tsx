import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Brain,
  Building2,
  Database,
  FileCheck2,
  HeartPulse,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Users,
} from "lucide-react";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white text-[#252338]">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-[#7046A8]/10 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#7046A8] text-sm font-extrabold text-white shadow-sm">
              FS
            </span>
            <div>
              <div className="text-lg font-extrabold tracking-tight text-[#252338]">
                FemSense AI
              </div>
              <div className="hidden text-[11px] font-medium text-slate-500 sm:block">
                Menstrual Health &amp; Public Welfare Platform
              </div>
            </div>
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-semibold text-slate-700 md:flex">
            <a href="#features" className="hover:text-[#7046A8]">
              Features
            </a>
            <a href="#portals" className="hover:text-[#7046A8]">
              Portals
            </a>
            <a href="#ai-workflow" className="hover:text-[#7046A8]">
              RAG Screening
            </a>
            <a href="#privacy" className="hover:text-[#7046A8]">
              Privacy Architecture
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/auth/login"
              className="rounded-xl border border-[#7046A8]/30 px-4 py-2 text-sm font-semibold text-[#7046A8] transition hover:bg-[#EDE5FA]/60"
            >
              Sign In
            </Link>
            <Link
              href="/auth/register"
              className="rounded-xl bg-[#7046A8] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#58338B]"
            >
              Register
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#EDE5FA] via-white to-[#F8E4EC] py-16 sm:py-24">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:items-center lg:px-8">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#7046A8]/25 bg-white px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[#7046A8]">
              <ShieldCheck className="h-3.5 w-3.5" /> Academic Healthcare Technology MVP
            </span>
            <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-[#252338] sm:text-5xl">
              Empowering Menstrual Health Through{" "}
              <span className="text-[#7046A8]">Intelligent Technology.</span>
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-700 sm:text-lg">
              FemSense AI combines personal menstrual cycle and symptom tracking,
              evidence-grounded Retrieval-Augmented Generation (RAG) health screening, and
              transparent monitoring of NGO menstrual welfare programmes under government
              oversight—with strict database-level separation between private health data
              and public welfare records.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                href="/auth/register"
                className="inline-flex items-center gap-2 rounded-xl bg-[#7046A8] px-6 py-3 text-sm font-bold text-white shadow-md transition hover:bg-[#58338B]"
              >
                Start Personal Health Tracking <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/auth/login"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-bold text-[#252338] transition hover:bg-slate-50"
              >
                Portal Sign In
              </Link>
            </div>
            <p className="mt-4 text-xs text-slate-600">
              Disclaimer: FemSense AI is an educational B.Tech academic screening prototype, not a
              clinically validated medical device or diagnostic substitute.
            </p>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-3xl border border-[#7046A8]/15 bg-white p-6 shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-[#7046A8]">
                    System Architecture Guarantee
                  </div>
                  <div className="mt-0.5 text-lg font-extrabold text-[#252338]">
                    Dual-Database Privacy Isolation
                  </div>
                </div>
                <Database className="h-7 w-7 text-[#7046A8]" />
              </div>
              <div className="mt-4 space-y-3 text-sm">
                <div className="rounded-2xl bg-[#EDE5FA]/70 p-3.5">
                  <div className="font-bold text-[#252338]">
                    Database A · femsense_health
                  </div>
                  <p className="mt-1 text-xs text-slate-700">
                    Stores user profiles, menstrual cycles, symptom logs, consents, and AI
                    assessments. Accessible only to the owning individual user.
                  </p>
                </div>
                <div className="rounded-2xl bg-teal-50 p-3.5">
                  <div className="font-bold text-[#0F766E]">
                    Database B · femsense_welfare
                  </div>
                  <p className="mt-1 text-xs text-slate-700">
                    Stores NGO outreach drives, aggregate attendance, sanitary pad distribution,
                    geotagged evidence, and government verification logs.
                  </p>
                </div>
                <div className="rounded-2xl bg-[#F8E4EC]/75 p-3.5">
                  <div className="font-bold text-[#252338]">
                    Vector DB · ChromaDB (Medical Guidelines Only)
                  </div>
                  <p className="mt-1 text-xs text-slate-700">
                    Contains verified WHO, NIH/NICHD, NHS, and NICE public guidance chunks. Zero
                    personal user records are ever indexed here.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Platform Features */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            Integrated Menstrual Health &amp; Public Welfare Capabilities
          </h2>
          <p className="mt-2 text-sm text-slate-600 sm:text-base">
            Every dashboard, calculation, map marker, and assessment uses live MySQL records and
            verified REST APIs.
          </p>
        </div>

        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EDE5FA] text-[#7046A8]">
              <HeartPulse className="h-5 w-5" />
            </div>
            <h3 className="mt-4 font-bold">Cycle &amp; Symptom Tracking</h3>
            <p className="mt-1.5 text-sm text-slate-600">
              Automatic cycle length &amp; bleeding duration recalculation, overlap protection,
              menstrual calendar, and structured symptom status logging.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F8E4EC] text-[#7046A8]">
              <Brain className="h-5 w-5" />
            </div>
            <h3 className="mt-4 font-bold">RAG + Gemini Screening</h3>
            <p className="mt-1.5 text-sm text-slate-600">
              Evidence-grounded symptom screening across PCOS, Endometriosis, and Uterine Fibroids
              with verified guideline citations.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-100 text-[#0F766E]">
              <Users className="h-5 w-5" />
            </div>
            <h3 className="mt-4 font-bold">NGO Field Operations</h3>
            <p className="mt-1.5 text-sm text-slate-600">
              Track awareness camps, aggregate attendance, sanitary pad distribution, GPS
              coordinates, and EXIF-stripped photo evidence.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-[#1E3A5F]">
              <FileCheck2 className="h-5 w-5" />
            </div>
            <h3 className="mt-4 font-bold">Government Oversight</h3>
            <p className="mt-1.5 text-sm text-slate-600">
              Jurisdiction-scoped verification queue, interactive OpenStreetMap analytics,
              SQL-aggregated reports, and formula-safe CSV export.
            </p>
          </div>
        </div>
      </section>

      {/* Three Portal Entry Points */}
      <section id="portals" className="bg-slate-50 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              Three Role-Based Portals
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Strict role-based access control enforces separate dashboards and isolated data scopes.
            </p>
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-3">
            <div className="flex flex-col justify-between rounded-2xl border border-[#7046A8]/20 bg-white p-6 shadow-sm">
              <div>
                <span className="inline-block rounded-full bg-[#EDE5FA] px-3 py-1 text-xs font-bold text-[#7046A8]">
                  USER PORTAL
                </span>
                <h3 className="mt-3 text-xl font-extrabold">Personal Menstrual Health</h3>
                <p className="mt-2 text-sm text-slate-600">
                  Public self-registration is available exclusively for personal health accounts.
                  Manage your profile, track periods and symptoms, and run AI screenings.
                </p>
              </div>
              <div className="mt-6 flex gap-2.5">
                <Link
                  href="/auth/register"
                  className="flex-1 rounded-xl bg-[#7046A8] py-2.5 text-center text-sm font-bold text-white hover:bg-[#58338B]"
                >
                  Create Account
                </Link>
                <Link
                  href="/auth/login?portal=USER"
                  className="rounded-xl border border-[#7046A8]/30 px-4 py-2.5 text-sm font-semibold text-[#7046A8] hover:bg-[#EDE5FA]/50"
                >
                  Login
                </Link>
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-teal-200 bg-white p-6 shadow-sm">
              <div>
                <span className="inline-block rounded-full bg-teal-100 px-3 py-1 text-xs font-bold text-[#0F766E]">
                  NGO FIELD PORTAL
                </span>
                <h3 className="mt-3 text-xl font-extrabold">Welfare Activity Reporting</h3>
                <p className="mt-2 text-sm text-slate-600">
                  Administratively provisioned for verified NGO field coordinators to log
                  awareness camps, pad distribution, geotags, and field photo evidence.
                </p>
              </div>
              <div className="mt-6">
                <Link
                  href="/auth/login?portal=NGO"
                  className="block w-full rounded-xl bg-[#0F766E] py-2.5 text-center text-sm font-bold text-white hover:bg-[#115E59]"
                >
                  NGO Worker Sign In
                </Link>
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-slate-300 bg-white p-6 shadow-sm">
              <div>
                <span className="inline-block rounded-full bg-[#1E3A5F]/10 px-3 py-1 text-xs font-bold text-[#1E3A5F]">
                  GOVERNMENT PORTAL
                </span>
                <h3 className="mt-3 text-xl font-extrabold">Public Health Monitoring</h3>
                <p className="mt-2 text-sm text-slate-600">
                  Restricted to authorized state and district officials for reviewing submissions,
                  verifying evidence, inspecting district maps, and exporting reports.
                </p>
              </div>
              <div className="mt-6">
                <Link
                  href="/auth/login?portal=GOVERNMENT"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#1E3A5F] py-2.5 text-sm font-bold text-white hover:bg-[#122640]"
                >
                  <Building2 className="h-4 w-4" /> Official Sign In
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How AI Assessment Works */}
      <section id="ai-workflow" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F8E4EC] px-3 py-1 text-xs font-bold text-[#7046A8]">
              <Activity className="h-3.5 w-3.5" /> Evidence-Grounded Screening
            </span>
            <h2 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
              How the RAG + Deterministic Safety Pipeline Works
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              FemSense AI never trains custom disease classifiers and never fabricates diagnostic
              probabilities. Every screening executes deterministic safety rules first, retrieves
              authoritative clinical passages via local vector embeddings in ChromaDB, and queries
              Gemini using strictly de-identified symptom context.
            </p>
            <ol className="mt-6 space-y-3 text-sm">
              <li className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#7046A8] text-xs font-bold text-white">
                  1
                </span>
                <span>
                  <strong>Deterministic Red-Flag Engine:</strong> Urgent combinations (such as
                  heavy bleeding with fainting/dizziness or possible pregnancy with pelvic pain)
                  immediately trigger urgent care guidance and cannot be overridden by the LLM.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#7046A8] text-xs font-bold text-white">
                  2
                </span>
                <span>
                  <strong>ChromaDB Semantic Retrieval:</strong> Relevant passages are retrieved from
                  indexed WHO, NIH/NICHD, NHS, and NICE documents stored locally.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#7046A8] text-xs font-bold text-white">
                  3
                </span>
                <span>
                  <strong>Citation &amp; Schema Validation:</strong> Every referenced source ID is
                  verified against retrieved documents before persisting to MySQL.
                </span>
              </li>
            </ol>
          </div>

          <div id="privacy" className="rounded-3xl border border-[#7046A8]/15 bg-[#EDE5FA]/45 p-7">
            <div className="flex items-center gap-2.5 text-[#7046A8]">
              <Lock className="h-5 w-5" />
              <h3 className="text-lg font-extrabold text-[#252338]">
                Privacy &amp; Data Protection Controls
              </h3>
            </div>
            <ul className="mt-4 space-y-3 text-sm text-slate-700">
              <li className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#7046A8]" />
                <span>
                  <strong>Zero Cross-Portal Leakage:</strong> NGO and Government credentials cannot
                  query <code className="rounded bg-white px-1.5 py-0.5 text-xs">femsense_health</code>.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#7046A8]" />
                <span>
                  <strong>De-identified AI Prompts:</strong> Names, emails, and user IDs are never
                  transmitted to Gemini; explicit user consent is checked first.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#7046A8]" />
                <span>
                  <strong>Adolescent &amp; Minor Safeguards:</strong> Real under-18 personal health
                  storage and minor participant PII in NGO attendance remain disabled until
                  guardian consent workflows are verified.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <span>
                  <strong>Academic Scope Notice:</strong> Screening results support health
                  awareness and healthcare conversations—not confirmed clinical diagnosis.
                </span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-xs text-slate-600 sm:flex-row sm:px-6 lg:px-8">
          <div>
            <strong className="text-[#252338]">FemSense AI</strong> · Intelligent Menstrual Health
            &amp; Public Health Monitoring Platform (Academic MVP)
          </div>
          <div className="flex items-center gap-5">
            <Link href="/auth/login" className="hover:text-[#7046A8]">
              Portal Login
            </Link>
            <Link href="/auth/register" className="hover:text-[#7046A8]">
              User Registration
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
