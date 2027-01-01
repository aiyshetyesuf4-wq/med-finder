import { useEffect, useMemo, useRef, useState } from "react";
import "./App.css";
import { tr, toEnglish } from "./translate.js";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5050";

const CATEGORIES = [
  { value: "All", en: "All", am: "???" },
  { value: "Antibiotic", en: "Antibiotic", am: "??-?????" },
  { value: "Pain & Fever", en: "Pain & Fever", am: "???? ????" },
  { value: "Respiratory", en: "Respiratory", am: "?????? ???" },
  { value: "Diabetes Care", en: "Diabetes Care", am: "???? ???" },
];

const TEXT = {
  en: {
    brand: "Med Finder",
    badge: "Verified Pharmacy Availability",
    title: "Find your medicine quickly",
    subtitle: "Check live stock, prices, and pharmacy contact details near you.",
    search: "Search medicine, pharmacy, or city...",
    clear: "Clear search",
    admin: "Admin",
    total: "Listed items",
    inStock: "In Stock",
    outStock: "Out of Stock",
    loading: "Loading medicines...",
    loadError: "Could not load medicines. Please verify the backend is running.",
    empty: "No matching medicines found. Try another search or send a request below.",
    results: "Results",
    pharmacy: "Pharmacy",
    city: "City",
    request: "Request this",
    formTitle: "Request a Medicine",
    formText: "Can't find what you need? Send your request and our team will follow up.",
    name: "Your full name",
    contact: "Phone or contact info",
    medicine: "Medicine name needed",
    notes: "Notes (dosage, city, urgency ? optional)",
    send: "Send Request",
    sending: "Sending...",
    success: "Request submitted successfully! We will contact you soon.",
    fail: "Your request could not be sent. Please try again.",
    footer: "Always consult a qualified health professional before taking any medicine.",
  },
  am: {
    brand: "????? ???",
    badge: "?????? ????? ???",
    title: "??????? ????? ???",
    subtitle: "???? ??????? ?? ?? ????? ??? ???? ???? ?? ?????",
    search: "?????? ???? ??? ??? ????...",
    clear: "??? ???",
    admin: "??????",
    total: "???? ??????",
    inStock: "??",
    outStock: "????",
    loading: "?????? ????? ??...",
    loadError: "??????? ??? ??????? backend ???? ???? ??????",
    empty: "????? ????? ??????? ?? ?? ???? ??? ??? ??? ????",
    results: "????",
    pharmacy: "????",
    city: "???",
    request: "??? ????",
    formTitle: "????? ????",
    formText: "??????? ?????? ????? ?????? ??????????",
    name: "?? ???",
    contact: "??? ??? ????",
    medicine: "?????? ????? ??",
    notes: "???? ????? (???? ??? ? ????)",
    send: "??? ??",
    sending: "????? ??...",
    success: "???? ???? ??? ????! ???? ?????????",
    fail: "???? ??????? ???? ????? ?????",
    footer: "????? ?????? ??? ??? ???? ?????",
  },
};

function getSavedLang() {
  try { return localStorage.getItem("lang") === "en" ? "en" : "am"; } catch { return "am"; }
}

const EMPTY_FORM = { patient_name: "", contact_info: "", medicine_name: "", notes: "" };

function CrossIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export default function App() {
  const [lang, setLang] = useState(getSavedLang);
  const [medicines, setMedicines] = useState([]);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [status, setStatus] = useState("");
  const [sending, setSending] = useState(false);
  const formRef = useRef(null);
  const t = TEXT[lang];

  useEffect(() => {
    document.documentElement.lang = lang;
    try { localStorage.setItem("lang", lang); } catch { /* ignore */ }
  }, [lang]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(false);
      try {
        const params = new URLSearchParams();
        if (q.trim()) params.set("q", toEnglish(q));
        if (category !== "All") params.set("category", category);
        const res = await fetch(API_BASE + "/api/medicines?" + params.toString());
        if (!res.ok) throw new Error("Failed to load medicines");
        const data = await res.json();
        if (active) setMedicines(Array.isArray(data) ? data : []);
      } catch {
        if (active) setError(true);
      } finally {
        if (active) setLoading(false);
      }
    }, 280);
    return () => { active = false; clearTimeout(timer); };
  }, [q, category]);

  const counts = useMemo(() => {
    const ok = medicines.filter((m) => m.in_stock).length;
    return { total: medicines.length, ok, out: medicines.length - ok };
  }, [medicines]);

  function update(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  function pickMedicine(name) {
    setForm({ ...form, medicine_name: name });
    setStatus("");
    formRef.current?.scrollIntoView({ behavior: "smooth" });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setStatus("");
    setSending(true);
    try {
      const payload = {
        patient_name: form.patient_name.trim(),
        contact_info: form.contact_info.trim(),
        medicine_name: form.medicine_name.trim(),
        notes: form.notes.trim(),
      };
      const res = await fetch(API_BASE + "/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Failed to send request");
      setForm(EMPTY_FORM);
      setStatus("success");
    } catch {
      setStatus("fail");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="app">
      <nav className="nav">
        <a href="#" className="logo">
          <span className="logo-mark"><CrossIcon /></span>
          <span>{t.brand}</span>
        </a>
        <div className="nav-right">
          <a href="#admin" className="nav-link">{t.admin}</a>
          <div className="lang" role="group" aria-label="Language">
            <button type="button" className={lang === "am" ? "on" : ""} onClick={() => setLang("am")}>????</button>
            <button type="button" className={lang === "en" ? "on" : ""} onClick={() => setLang("en")}>English</button>
          </div>
        </div>
      </nav>

      <header className="hero">
        <div className="hero-badge">{t.badge}</div>
        <h1>{t.title}</h1>
        <p>{t.subtitle}</p>
        <div className="search-box">
          <span className="search-icon" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />
            </svg>
          </span>
          <input
            type="search"
            className="search"
            aria-label={t.search}
            placeholder={t.search}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          {q && (
            <button type="button" className="search-clear" aria-label={t.clear} onClick={() => setQ("")}>?</button>
          )}
        </div>
      </header>

      <main className="wrap">
        {!loading && !error && (
          <div className="stats">
            <div className="stat"><strong>{counts.total}</strong><span>{t.total}</span></div>
            <div className="stat ok"><strong>{counts.ok}</strong><span>{t.inStock}</span></div>
            <div className="stat out"><strong>{counts.out}</strong><span>{t.outStock}</span></div>
          </div>
        )}

        <div className="cats" role="tablist" aria-label="Categories">
          {CATEGORIES.map((c) => (
            <button
              key={c.value}
              type="button"
              role="tab"
              aria-selected={category === c.value}
              className={category === c.value ? "cat on" : "cat"}
              onClick={() => setCategory(c.value)}
            >
              {c[lang]}
            </button>
          ))}
        </div>

        {loading && (
          <div className="grid" aria-label={t.loading}>
            <div className="skeleton" /><div className="skeleton" /><div className="skeleton" />
          </div>
        )}
        {!loading && error && <p className="msg bad" role="alert">{t.loadError}</p>}

        {!loading && !error && (
          <>
            <p className="count">{t.results}: {medicines.length}</p>
            {medicines.length === 0 && <p className="msg">{t.empty}</p>}
            <section className="grid">
              {medicines.map((m) => (
                <article key={m.id} className="card">
                  <div className="card-top">
                    <span className="cat-tag">{m.category}</span>
                    <span className={m.in_stock ? "badge ok" : "badge out"}>
                      {m.in_stock ? t.inStock : t.outStock}
                    </span>
                  </div>
                  <h2>{tr(m.name, lang)}</h2>
                  <p className="muted">{m.generic_name} ? {m.dosage}</p>
                  <div className="meta">
                    <div className="meta-row">
                      <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></svg>
                      <span><strong>{t.pharmacy}:</strong> {tr(m.pharmacy_name, lang)}</span>
                    </div>
                    <div className="meta-row">
                      <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" /></svg>
                      <span><strong>{t.city}:</strong> {tr(m.city, lang)}</span>
                    </div>
                    {m.phone && (
                      <div className="meta-row">
                        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2A19.86 19.86 0 0 1 3.1 5.18 2 2 0 0 1 5.11 3h3a2 2 0 0 1 2 1.72c.12.9.34 1.78.64 2.63a2 2 0 0 1-.45 2.11L9.09 10.91a16 16 0 0 0 4 4l1.45-1.21a2 2 0 0 1 2.11-.45c.85.3 1.73.52 2.63.64A2 2 0 0 1 22 16.92z" /></svg>
                        <a href={"tel:" + m.phone}>{m.phone}</a>
                      </div>
                    )}
                  </div>
                  <div className="bottom">
                    <span className="price">{Number(m.price).toFixed(2)} {m.currency}</span>
                    <button type="button" className="small" onClick={() => pickMedicine(m.name)}>
                      {t.request}
                    </button>
                  </div>
                </article>
              ))}
            </section>
          </>
        )}

        <section className="request" ref={formRef}>
          <h2>{t.formTitle}</h2>
          <p className="muted">{t.formText}</p>
          <form onSubmit={handleSubmit}>
            <input name="patient_name" placeholder={t.name} value={form.patient_name} onChange={update} required />
            <input name="contact_info" placeholder={t.contact} value={form.contact_info} onChange={update} required />
            <input className="full" name="medicine_name" placeholder={t.medicine} value={form.medicine_name} onChange={update} required />
            <textarea name="notes" rows="3" placeholder={t.notes} value={form.notes} onChange={update} />
            <button type="submit" className="send" disabled={sending}>
              {sending ? t.sending : t.send}
            </button>
          </form>
          {status && (
            <p className={status === "success" ? "msg good" : "msg bad"} role={status === "success" ? "status" : "alert"}>
              {status === "success" ? t.success : t.fail}
            </p>
          )}
        </section>
      </main>

      <footer>
        <div>{t.footer}</div>
        <div style={{ marginTop: 8 }}>? {new Date().getFullYear()} Med Finder ? <a href="#admin">{t.admin}</a></div>
      </footer>
    </div>
  );
}
