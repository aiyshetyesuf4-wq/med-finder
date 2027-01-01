import { useEffect, useRef, useState } from "react";
import "./App.css";
import { tr, toEnglish } from "./translate.js";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5050";

// The value is sent to the backend; the labels are only shown on screen.
const CATEGORIES = [
  { value: "All", icon: "🏥", en: "All", am: "ሁሉም" },
  { value: "Antibiotic", icon: "💊", en: "Antibiotic", am: "ፀረ-ባክቴሪያ" },
  { value: "Pain & Fever", icon: "🌡️", en: "Pain & Fever", am: "ህመምና ትኩሳት" },
  { value: "Respiratory", icon: "🫁", en: "Respiratory", am: "የመተንፈሻ አካል" },
  { value: "Diabetes Care", icon: "🩸", en: "Diabetes Care", am: "የስኳር ህመም" },
];

const TEXT = {
  en: {
    brand: "Med Finder",
    title: "Find your medicine quickly",
    subtitle: "Search available medicines and pharmacies",
    search: "Search medicine, pharmacy, or city...",
    loading: "Loading medicines...",
    loadError: "Could not load medicines. Check that the backend is running.",
    empty: "No matching medicines found.",
    results: "Results",
    inStock: "In Stock",
    outStock: "Out of Stock",
    pharmacy: "Pharmacy",
    city: "City",
    request: "Request this",
    formTitle: "Request a Medicine",
    formText: "Can't find it? Send us your request.",
    name: "Your full name",
    contact: "Phone or contact info",
    medicine: "Medicine name needed",
    notes: "Notes (optional)",
    send: "Send Request",
    sending: "Sending...",
    success: "Request submitted successfully!",
    fail: "Your request was not sent. Please try again.",
    footer: "Always consult a health professional before taking medicine.",
  },
  am: {
    brand: "መድኃኒት ፈላጊ",
    title: "መድኃኒትዎን በፍጥነት ያግኙ",
    subtitle: "ያሉትን መድኃኒቶችና ፋርማሲዎች ይፈልጉ",
    search: "መድኃኒት፣ ፋርማሲ ወይም ከተማ ይፈልጉ...",
    loading: "መድኃኒቶች እየተጫኑ ነው...",
    loadError: "መድኃኒቶቹን መጫን አልተቻለም። backend እየሠራ መሆኑን ያረጋግጡ።",
    empty: "የሚዛመድ መድኃኒት አልተገኘም።",
    results: "ውጤቶች",
    inStock: "አለ",
    outStock: "አልቋል",
    pharmacy: "ፋርማሲ",
    city: "ከተማ",
    request: "ይህን ይጠይቁ",
    formTitle: "መድኃኒት ይጠይቁ",
    formText: "የሚፈልጉትን አላገኙም? ጥያቄዎን ይላኩልን።",
    name: "ሙሉ ስምዎ",
    contact: "ስልክ ወይም አድራሻ",
    medicine: "የሚፈልጉት መድኃኒት ስም",
    notes: "ተጨማሪ ማስታወሻ (አማራጭ)",
    send: "ጥያቄ ላክ",
    sending: "እየተላከ ነው...",
    success: "ጥያቄዎ በተሳካ ሁኔታ ተልኳል!",
    fail: "ጥያቄዎ አልተላከም። እባክዎ እንደገና ይሞክሩ።",
    footer: "መድኃኒት ከመውሰድዎ በፊት የጤና ባለሙያ ያማክሩ።",
  },
};

function getSavedLang() {
  try {
    return localStorage.getItem("lang") === "en" ? "en" : "am";
  } catch {
    return "am";
  }
}

const EMPTY_FORM = { patient_name: "", contact_info: "", medicine_name: "", notes: "" };

export default function App() {
  const [lang, setLang] = useState(getSavedLang);
  const [medicines, setMedicines] = useState([]);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [status, setStatus] = useState(""); // "", "success" or "fail"
  const [sending, setSending] = useState(false);
  const formRef = useRef(null);
  const t = TEXT[lang];

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem("lang", lang);
    } catch {
      // storage is not available
    }
  }, [lang]);

  useEffect(() => {
    let active = true;
    // Wait a moment after typing before calling the backend
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(false);
      try {
        const params = new URLSearchParams();
        if (q.trim()) params.set("q", toEnglish(q));
        if (category !== "All") params.set("category", category);
        const res = await fetch(`${API_BASE}/api/medicines?${params}`);
        if (!res.ok) throw new Error("Failed to load medicines");
        const data = await res.json();
        if (active) setMedicines(Array.isArray(data) ? data : []);
      } catch {
        if (active) setError(true);
      } finally {
        if (active) setLoading(false);
      }
    }, 300);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [q, category]);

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
      const res = await fetch(`${API_BASE}/api/requests`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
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
        <span className="logo">💊 {t.brand}</span>
        <div className="lang">
          <button type="button" className={lang === "am" ? "on" : ""} onClick={() => setLang("am")}>
            አማርኛ
          </button>
          <button type="button" className={lang === "en" ? "on" : ""} onClick={() => setLang("en")}>
            English
          </button>
        </div>
      </nav>

      <header className="hero">
        <h1>{t.title}</h1>
        <p>{t.subtitle}</p>
        <input
          type="search"
          className="search"
          aria-label={t.search}
          placeholder={t.search}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </header>

      <main className="wrap">
        <div className="cats">
          {CATEGORIES.map((c) => (
            <button
              key={c.value}
              type="button"
              className={category === c.value ? "cat on" : "cat"}
              onClick={() => setCategory(c.value)}
            >
              {c.icon} {c[lang]}
            </button>
          ))}
        </div>

        {loading && <p className="msg">{t.loading}</p>}
        {!loading && error && <p className="msg bad">{t.loadError}</p>}

        {!loading && !error && (
          <>
            <p className="count">{t.results}: {medicines.length}</p>
            {medicines.length === 0 && <p className="msg">{t.empty}</p>}
            <section className="grid">
              {medicines.map((m) => (
                <article key={m.id} className="card">
                  <span className={m.in_stock ? "badge ok" : "badge out"}>
                    {m.in_stock ? t.inStock : t.outStock}
                  </span>
                  <h2>{tr(m.name, lang)}</h2>
                  <p className="muted">{m.generic_name} • {m.dosage}</p>
                  <p>🏪 <strong>{t.pharmacy}:</strong> {tr(m.pharmacy_name, lang)}</p>
                  <p>📍 <strong>{t.city}:</strong> {tr(m.city, lang)}</p>
                  {m.phone && <p>&#128222; <a href={`tel:${m.phone}`}>{m.phone}</a></p>}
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
            <input name="medicine_name" placeholder={t.medicine} value={form.medicine_name} onChange={update} required />
            <textarea name="notes" rows="3" placeholder={t.notes} value={form.notes} onChange={update} />
            <button type="submit" className="send" disabled={sending}>
              {sending ? t.sending : t.send}
            </button>
          </form>
          {status && (
            <p className={status === "success" ? "msg good" : "msg bad"}>
              {status === "success" ? t.success : t.fail}
            </p>
          )}
        </section>
      </main>

      <footer>{t.footer}</footer>
    </div>
  );
}
