import { useCallback, useEffect, useMemo, useState } from "react";
import "./App.css";
import "./Admin.css";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5050";
const CATEGORIES = ["Antibiotic", "Pain & Fever", "Respiratory", "Diabetes Care"];
const EMPTY = {
  name: "", generic_name: "", category: CATEGORIES[0], dosage: "",
  price: "", currency: "ETB", pharmacy_name: "", city: "", phone: "", in_stock: true,
};

const TEXT = {
  en: {
    brand: "Med Finder",
    title: "Admin Portal",
    authLead: "Sign in to manage medicine inventory, pharmacy contacts, and patient requests.",
    asideTitle: "Reliable inventory management for pharmacies.",
    asideText: "Keep availability, prices, and patient follow-ups up to date in one secure workspace.",
    secNote: "Protected by HMAC session & brute-force lockout",
    password: "Admin password",
    passwordPh: "Enter admin password",
    show: "Show password",
    hide: "Hide password",
    caps: "Caps Lock is on",
    login: "Sign in",
    signingIn: "Signing in...",
    logout: "Sign out",
    back: "Back to site",
    meds: "Medicines",
    requests: "Requests",
    inStock: "In Stock",
    outStock: "Out of Stock",
    add: "Add medicine",
    edit: "Edit medicine",
    save: "Save medicine",
    saving: "Saving...",
    cancel: "Cancel",
    editBtn: "Edit",
    del: "Delete",
    confirm: "Are you sure you want to delete this item?",
    none: "No patient requests yet.",
    filter: "Filter medicines...",
    name: "Medicine name",
    generic_name: "Generic name",
    dosage: "Dosage (e.g. 500mg)",
    price: "Price (ETB)",
    pharmacy_name: "Pharmacy name",
    city: "City",
    phone: "Phone (09...)",
    error: "Error",
  },
  am: {
    brand: "????? ???",
    title: "??????? ??",
    authLead: "???????? ????? ????? ?? ???? ?????? ??????? ????",
    asideTitle: "?????? ????? ??? ???????",
    asideText: "?????? ?????? ??? ?? ?????? ???? ????? ????? ?? ?????",
    secNote: "?HMAC session ?? lockout ????? ????",
    password: "??????? ???? ??",
    passwordPh: "???? ?? ????",
    show: "???? ?? ???",
    hide: "???? ?? ???",
    caps: "Caps Lock ????",
    login: "??",
    signingIn: "???? ??...",
    logout: "??",
    back: "?? ??? ??",
    meds: "??????",
    requests: "?????",
    inStock: "??",
    outStock: "????",
    add: "????? ???",
    edit: "????? ??????",
    save: "?????",
    saving: "?????? ??...",
    cancel: "??",
    editBtn: "??????",
    del: "???",
    confirm: "????? ??? ???? ??????",
    none: "????? ??? ????",
    filter: "????? ????...",
    name: "?????? ??",
    generic_name: "????? ??",
    dosage: "??? (???? 500mg)",
    price: "?? (??)",
    pharmacy_name: "????",
    city: "???",
    phone: "??? (09...)",
    error: "????",
  },
};

function read(store, key) {
  try { return window[store].getItem(key) || ""; } catch { return ""; }
}

function CrossIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export default function Admin() {
  const [lang, setLang] = useState(() => (read("localStorage", "lang") === "en" ? "en" : "am"));
  const t = TEXT[lang];
  const [token, setToken] = useState(() => read("sessionStorage", "token"));
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [caps, setCaps] = useState(false);
  const [loggingIn, setLoggingIn] = useState(false);
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState("meds");
  const [filter, setFilter] = useState("");
  const [medicines, setMedicines] = useState([]);
  const [requests, setRequests] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState(null);
  const [error, setError] = useState("");

  const switchLang = (next) => {
    setLang(next);
    try { localStorage.setItem("lang", next); } catch { /* ignore */ }
  };

  const langSwitch = (
    <div className="lang" role="group" aria-label="Language">
      <button type="button" className={lang === "am" ? "on" : ""} onClick={() => switchLang("am")}>????</button>
      <button type="button" className={lang === "en" ? "on" : ""} onClick={() => switchLang("en")}>English</button>
    </div>
  );

  const saveToken = useCallback((value) => {
    setToken(value);
    try { sessionStorage.setItem("token", value); } catch { /* ignore */ }
  }, []);

  const api = useCallback(
    async (path, method = "GET", body) => {
      const res = await fetch(API_BASE + "/api" + path, {
        method,
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401 && token) saveToken("");
      if (!res.ok) throw new Error(data.error || "HTTP " + res.status);
      return data;
    },
    [token, saveToken]
  );

  const load = useCallback(async () => {
    try {
      const [m, r] = await Promise.all([api("/medicines"), api("/requests")]);
      setMedicines(Array.isArray(m) ? m : []);
      setRequests(Array.isArray(r) ? r : []);
    } catch (err) {
      setError(err.message);
    }
  }, [api]);

  useEffect(() => {
    if (token) load();
  }, [token, load]);

  const filteredMeds = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return medicines;
    return medicines.filter((m) =>
      [m.name, m.generic_name, m.pharmacy_name, m.city, m.category].some((v) =>
        String(v || "").toLowerCase().includes(q)
      )
    );
  }, [medicines, filter]);

  const inStockCount = useMemo(() => medicines.filter((m) => m.in_stock).length, [medicines]);

  async function run(action) {
    setError("");
    try {
      await action();
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function login(e) {
    e.preventDefault();
    setError("");
    setLoggingIn(true);
    try {
      const data = await api("/admin/login", "POST", { password });
      setPassword("");
      saveToken(data.token);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoggingIn(false);
    }
  }

  function reset() {
    setForm(EMPTY);
    setEditId(null);
  }

  async function saveMedicine(e) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    await run(async () => {
      const saved = await api(editId ? "/medicines/" + editId : "/medicines", editId ? "PUT" : "POST", form);
      await api("/medicines/" + saved.id + "/phone", "PUT", { phone: form.phone || "" });
      reset();
    });
    setSaving(false);
  }

  function startEdit(m) {
    setForm({ ...EMPTY, ...m, phone: m.phone || "" });
    setEditId(m.id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function remove(path) {
    if (window.confirm(t.confirm)) run(() => api(path, "DELETE"));
  }

  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const input = (name, type = "text") => (
    <input
      name={name} type={type} placeholder={t[name]} aria-label={t[name]}
      value={form[name]} onChange={update} required
      min={type === "number" ? 0 : undefined} step={type === "number" ? "0.01" : undefined}
    />
  );

  const checkCaps = (e) => {
    if (typeof e.getModifierState === "function") setCaps(e.getModifierState("CapsLock"));
  };

  if (!token) {
    return (
      <div className="adm-auth">
        <aside className="adm-aside">
          <a href="#" className="logo">
            <span className="logo-mark"><CrossIcon /></span>
            <span>{t.brand}</span>
          </a>
          <div>
            <h1>{t.asideTitle}</h1>
            <p>{t.asideText}</p>
          </div>
          <small>? {new Date().getFullYear()} Med Finder</small>
        </aside>

        <main className="adm-main">
          <div className="adm-top">
            <a href="#" className="nav-link">? {t.back}</a>
            {langSwitch}
          </div>

          <div className="adm-card-wrap">
            <div className="adm-card">
              <h2>{t.title}</h2>
              <p className="muted">{t.authLead}</p>

              <form onSubmit={login}>
                {error && <p className="msg bad" role="alert" style={{ margin: 0 }}>{t.error}: {error}</p>}
                <div>
                  <label className="adm-label" htmlFor="adm-pw">{t.password}</label>
                  <div className="adm-pass-wrap">
                    <input
                      id="adm-pw"
                      className="adm-input"
                      type={showPw ? "text" : "password"}
                      autoComplete="current-password"
                      placeholder={t.passwordPh}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      onKeyDown={checkCaps}
                      onKeyUp={checkCaps}
                      onBlur={() => setCaps(false)}
                      required
                    />
                    <button
                      type="button"
                      className="adm-eye"
                      onClick={() => setShowPw((v) => !v)}
                      aria-label={showPw ? t.hide : t.show}
                      aria-pressed={showPw}
                    >
                      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                        {showPw ? (
                          <><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" /><line x1="1" y1="1" x2="23" y2="23" /></>
                        ) : (
                          <><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></>
                        )}
                      </svg>
                    </button>
                  </div>
                  {caps && <span className="adm-caps" role="status">{t.caps}</span>}
                </div>
                <button type="submit" className="send" disabled={loggingIn}>
                  {loggingIn && <span className="adm-spin" aria-hidden="true" />}
                  {loggingIn ? t.signingIn : t.login}
                </button>
              </form>

              <div className="adm-sec">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                  <rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                <span>{t.secNote}</span>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="app">
      <nav className="nav">
        <span className="logo">
          <span className="logo-mark"><CrossIcon /></span>
          <span>{t.title}</span>
        </span>
        <div className="nav-right">
          {langSwitch}
          <a href="#" className="nav-link">{t.back}</a>
          <button type="button" className="small ghost" onClick={() => saveToken("")}>{t.logout}</button>
        </div>
      </nav>

      <main className="wrap">
        <div className="stats">
          <div className="stat"><strong>{medicines.length}</strong><span>{t.meds}</span></div>
          <div className="stat ok"><strong>{inStockCount}</strong><span>{t.inStock}</span></div>
          <div className="stat"><strong>{requests.length}</strong><span>{t.requests}</span></div>
        </div>

        <div className="adm-toolbar">
          <div className="cats" style={{ marginBottom: 0 }}>
            <button type="button" className={tab === "meds" ? "cat on" : "cat"} onClick={() => setTab("meds")}>
              {t.meds} ({medicines.length})
            </button>
            <button type="button" className={tab === "requests" ? "cat on" : "cat"} onClick={() => setTab("requests")}>
              {t.requests} ({requests.length})
            </button>
          </div>
          {tab === "meds" && (
            <input
              type="search"
              className="adm-filter"
              placeholder={t.filter}
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
          )}
        </div>

        {error && <p className="msg bad" role="alert" style={{ marginBottom: 18 }}>{t.error}: {error}</p>}

        {tab === "meds" && (
          <>
            <section className="request" style={{ marginTop: 0, marginBottom: 24 }}>
              <h2>{editId ? t.edit : t.add}</h2>
              <form onSubmit={saveMedicine}>
                {input("name")}
                {input("generic_name")}
                <select name="category" value={form.category} onChange={update}>
                  {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                </select>
                {input("dosage")}
                {input("price", "number")}
                {input("pharmacy_name")}
                {input("city")}
                <input name="phone" type="tel" placeholder={t.phone} aria-label={t.phone} value={form.phone || ""} onChange={update} />
                <label className="adm-form-check full">
                  <input
                    type="checkbox"
                    checked={Boolean(form.in_stock)}
                    onChange={(e) => setForm({ ...form, in_stock: e.target.checked })}
                  />
                  {t.inStock}
                </label>
                <div className="actions full">
                  <button type="submit" className="send" disabled={saving} style={{ flex: 1 }}>
                    {saving && <span className="adm-spin" aria-hidden="true" />}
                    {saving ? t.saving : t.save}
                  </button>
                  {editId && <button type="button" className="small ghost" onClick={reset}>{t.cancel}</button>}
                </div>
              </form>
            </section>

            <section className="grid list">
              {filteredMeds.map((m) => (
                <article key={m.id} className="card">
                  <div className="card-top">
                    <span className="cat-tag">{m.category}</span>
                    <span className={m.in_stock ? "badge ok" : "badge out"}>
                      {m.in_stock ? t.inStock : t.outStock}
                    </span>
                  </div>
                  <h2>{m.name}</h2>
                  <p className="muted">{m.generic_name} ? {m.dosage}</p>
                  <p className="muted">{m.pharmacy_name} ({m.city}){m.phone ? " ? " + m.phone : ""}</p>
                  <div className="bottom">
                    <span className="price">{Number(m.price).toFixed(2)} {m.currency}</span>
                    <div className="actions">
                      <button type="button" className="small ghost" onClick={() => startEdit(m)}>{t.editBtn}</button>
                      <button type="button" className="small danger" onClick={() => remove("/medicines/" + m.id)}>{t.del}</button>
                    </div>
                  </div>
                </article>
              ))}
            </section>
          </>
        )}

        {tab === "requests" && (
          <section className="grid list">
            {requests.length === 0 && <p className="msg">{t.none}</p>}
            {requests.map((r) => (
              <article key={r.id} className="card">
                <h2>{r.medicine_name}</h2>
                <p className="muted"><strong>{r.patient_name}</strong></p>
                <p className="muted">{r.contact_info}</p>
                {r.notes && <p className="muted">{r.notes}</p>}
                <div className="bottom">
                  <span className="muted">{new Date(r.created_at).toLocaleDateString()}</span>
                  <button type="button" className="small danger" onClick={() => remove("/requests/" + r.id)}>{t.del}</button>
                </div>
              </article>
            ))}
          </section>
        )}
      </main>
    </div>
  );
}
