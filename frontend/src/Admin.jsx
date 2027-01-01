import { useCallback, useEffect, useState } from "react";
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
    title: "Admin Page", password: "Admin password", login: "Log in", logout: "Log out",
    back: "Back to site", meds: "Medicines", requests: "Requests", add: "Add medicine",
    edit: "Edit medicine", save: "Save", cancel: "Cancel", editBtn: "Edit", del: "Delete",
    confirm: "Are you sure you want to delete this?", inStock: "In Stock", outStock: "Out of Stock",
    none: "No requests yet.", name: "Medicine name", generic_name: "Generic name", dosage: "Dosage",
    price: "Price (ETB)", pharmacy_name: "Pharmacy", city: "City", error: "Something went wrong",
  },
  am: {
    title: "የአስተዳዳሪ ገጽ", password: "የአስተዳዳሪ የይለፍ ቃል", login: "ግባ", logout: "ውጣ",
    back: "ወደ ዋናው ገጽ", meds: "መድኃኒቶች", requests: "ጥያቄዎች", add: "መድኃኒት ጨምር",
    edit: "መድኃኒት አስተካክል", save: "አስቀምጥ", cancel: "ተው", editBtn: "አስተካክል", del: "ሰርዝ",
    confirm: "እርግጠኛ ነዎት መሰረዝ ይፈልጋሉ?", inStock: "አለ", outStock: "አልቋል",
    none: "እስካሁን ጥያቄ የለም።", name: "የመድኃኒት ስም", generic_name: "ሳይንሳዊ ስም", dosage: "መጠን",
    price: "ዋጋ (ብር)", pharmacy_name: "ፋርማሲ", city: "ከተማ", error: "ችግር ተፈጥሯል",
  },
};

function read(store, key) {
  try {
    return window[store].getItem(key) || "";
  } catch {
    return "";
  }
}

export default function Admin() {
  const [lang, setLang] = useState(() => (read("localStorage", "lang") === "en" ? "en" : "am"));
  const t = TEXT[lang];
  const switchLang = () => {
    const next = lang === "am" ? "en" : "am";
    setLang(next);
    try { localStorage.setItem("lang", next); } catch { /* storage is not available */ }
  };
  const langButton = (
    <button type="button" className="small" onClick={switchLang}>
      {lang === "am" ? "English" : "\u12a0\u121b\u122d\u129b"}
    </button>
  );
  const [token, setToken] = useState(() => read("sessionStorage", "token"));
  const [password, setPassword] = useState("");
  const [tab, setTab] = useState("meds");
  const [medicines, setMedicines] = useState([]);
  const [requests, setRequests] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState(null);
  const [error, setError] = useState("");

  const saveToken = useCallback((value) => {
    setToken(value);
    try {
      sessionStorage.setItem("token", value);
    } catch {
      // storage is not available
    }
  }, []);

  const api = useCallback(
    async (path, method = "GET", body) => {
      const res = await fetch(`${API_BASE}/api${path}`, {
        method,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401 && token) saveToken("");
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      return data;
    },
    [token, saveToken]
  );

  const load = useCallback(async () => {
    try {
      setMedicines(await api("/medicines"));
      setRequests(await api("/requests"));
    } catch (err) {
      setError(err.message);
    }
  }, [api]);

  useEffect(() => {
    if (token) load();
  }, [token, load]);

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
    try {
      const data = await api("/admin/login", "POST", { password });
      setPassword("");
      saveToken(data.token);
    } catch (err) {
      setError(err.message);
    }
  }

  function reset() {
    setForm(EMPTY);
    setEditId(null);
  }

  function saveMedicine(e) {
    e.preventDefault();
    const btn = e.nativeEvent.submitter;
if (btn) { btn.disabled = true; setTimeout(() => { btn.disabled = false; }, 5000); }
run(async () => {
      const saved = await api(editId ? `/medicines/${editId}` : "/medicines", editId ? "PUT" : "POST", form);
await api(`/medicines/${saved.id}/phone`, "PUT", { phone: form.phone || "" });
      reset();
    });
  }

  function startEdit(m) {
    setForm(m);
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
  const message = error && <p className="msg bad">{t.error}: {error}</p>;

  if (!token) {
    return (
      <div className="wrap">
        <section className="request">
          <h2>🔒 {t.title}</h2>{langButton}
          <form onSubmit={login}>
            <input type="password" placeholder={t.password} value={password}
              onChange={(e) => setPassword(e.target.value)} required />
            <button type="submit" className="send">{t.login}</button>
          </form>
          {message}
          <p className="msg"><a href="#">{t.back}</a></p>
        </section>
      </div>
    );
  }

  return (
    <div>
      <nav className="nav">
        <span className="logo">⚙️ {t.title}</span>{langButton}
        <div className="actions">
          <a href="#">{t.back}</a>
          <button type="button" className="small" onClick={() => saveToken("")}>{t.logout}</button>
        </div>
      </nav>

      <main className="wrap">
        <div className="cats">
          <button type="button" className={tab === "meds" ? "cat on" : "cat"} onClick={() => setTab("meds")}>
            💊 {t.meds} ({medicines.length})
          </button>
          <button type="button" className={tab === "requests" ? "cat on" : "cat"} onClick={() => setTab("requests")}>
            📩 {t.requests} ({requests.length})
          </button>
        </div>
        {message}

        {tab === "meds" && (
          <>
            <section className="request">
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
<input name="phone" type="tel" placeholder="Phone (09...)" value={form.phone || ""} onChange={update} />
                <label>
                  <input type="checkbox" className="check" checked={form.in_stock}
                    onChange={(e) => setForm({ ...form, in_stock: e.target.checked })} /> {t.inStock}
                </label>
                <button type="submit" className="send">{t.save}</button>
                {editId && <button type="button" className="cat" onClick={reset}>{t.cancel}</button>}
              </form>
            </section>

            <section className="grid list">
              {medicines.map((m) => (
                <article key={m.id} className="card">
                  <span className={m.in_stock ? "badge ok" : "badge out"}>
                    {m.in_stock ? t.inStock : t.outStock}
                  </span>
                  <h2>{m.name}</h2>
                  <p className="muted">{m.generic_name} • {m.dosage}</p>
                  <p>{m.pharmacy_name} ({m.city})</p>
                  <div className="bottom">
                    <span className="price">{Number(m.price).toFixed(2)} {m.currency}</span>
                    <div className="actions">
                      <button type="button" className="small" onClick={() => startEdit(m)}>{t.editBtn}</button>
                      <button type="button" className="small danger" onClick={() => remove(`/medicines/${m.id}`)}>{t.del}</button>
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
                <p>👤 {r.patient_name}</p>
                <p>📞 {r.contact_info}</p>
                {r.notes && <p className="muted">{r.notes}</p>}
                <div className="bottom">
                  <span className="muted">{new Date(r.created_at).toLocaleDateString()}</span>
                  <button type="button" className="small danger" onClick={() => remove(`/requests/${r.id}`)}>{t.del}</button>
                </div>
              </article>
            ))}
          </section>
        )}
      </main>
    </div>
  );
}
