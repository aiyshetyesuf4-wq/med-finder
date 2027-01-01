require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { Pool } = require("pg");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 5000;

if (!process.env.DATABASE_URL) {
  console.error("Missing DATABASE_URL in backend/.env");
  process.exit(1);
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

app.set("trust proxy", 1);
app.use(cors());
app.use(express.json());

// ---------- Admin login ----------
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "";
if (ADMIN_PASSWORD.length < 8) {
  console.error("Set ADMIN_PASSWORD (at least 8 characters) in backend/.env");
  process.exit(1);
}
// New secret on every start, so restarting the server logs the admin out
const SECRET = crypto.randomBytes(32);
const sign = (text) => crypto.createHmac("sha256", SECRET).update(text).digest("hex");
const hash = (text) => crypto.createHash("sha256").update(String(text)).digest();
const same = (a, b) => crypto.timingSafeEqual(hash(a), hash(b));

function requireAdmin(req, res, next) {
  const token = String(req.headers.authorization || "").replace("Bearer ", "");
  const [expires, signature] = token.split(".");
  if (!signature || !same(signature, sign(expires)) || Number(expires) < Date.now()) {
    return res.status(401).json({ error: "Please log in again." });
  }
  next();
}

// Block password guessing: 5 wrong tries, then wait 15 minutes
let failed = 0;
let lockedUntil = 0;

app.post("/api/admin/login", (req, res) => {
  if (Date.now() < lockedUntil) {
    return res.status(429).json({ error: "Too many attempts. Try again in 15 minutes." });
  }
  if (!same((req.body || {}).password || "", ADMIN_PASSWORD)) {
    failed += 1;
    if (failed >= 5) {
      failed = 0;
      lockedUntil = Date.now() + 15 * 60 * 1000;
    }
    return res.status(401).json({ error: "Wrong password." });
  }
  failed = 0;
  const expires = String(Date.now() + 8 * 60 * 60 * 1000);
  res.json({ token: `${expires}.${sign(expires)}` });
});

async function initDatabase() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS medicines (
      id SERIAL PRIMARY KEY,
      name VARCHAR(160) NOT NULL,
      generic_name VARCHAR(160) NOT NULL,
      category VARCHAR(80) NOT NULL,
      dosage VARCHAR(60) NOT NULL,
      price NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
      currency VARCHAR(10) NOT NULL DEFAULT 'ETB',
      pharmacy_name VARCHAR(160) NOT NULL,
      city VARCHAR(100) NOT NULL,
      in_stock BOOLEAN NOT NULL DEFAULT TRUE,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS medicine_requests (
      id SERIAL PRIMARY KEY,
      patient_name VARCHAR(140) NOT NULL,
      contact_info VARCHAR(160) NOT NULL,
      medicine_name VARCHAR(160) NOT NULL,
      notes TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  const { rows } = await pool.query("SELECT COUNT(*)::int AS total FROM medicines");
  if (rows[0].total === 0) {
    await pool.query(
      `INSERT INTO medicines
      (name, generic_name, category, dosage, price, currency, pharmacy_name, city, in_stock)
      VALUES
      ($1, $2, $3, $4, $5, $6, $7, $8, $9),
      ($10, $11, $12, $13, $14, $15, $16, $17, $18),
      ($19, $20, $21, $22, $23, $24, $25, $26, $27),
      ($28, $29, $30, $31, $32, $33, $34, $35, $36)`,
      [
        "Amoxicillin", "Amoxicillin Trihydrate", "Antibiotic", "500mg Capsule", 240.0, "ETB",
        "Highland Care Pharmacy", "Gondar", true,
        "Paracetamol", "Acetaminophen", "Pain & Fever", "500mg Tablet", 95.0, "ETB",
        "Tana Central Pharmacy", "Bahir Dar", true,
        "Salbutamol", "Albuterol Sulfate", "Respiratory", "100mcg Inhaler", 480.0, "ETB",
        "Mercy Health Dispensary", "Addis Ababa", true,
        "Metformin", "Metformin HCl", "Diabetes Care", "850mg Tablet", 310.0, "ETB",
        "Gondar Royal Pharmacy", "Gondar", false
      ]
    );
  }
}

pool.query("ALTER TABLE medicines ADD COLUMN IF NOT EXISTS phone VARCHAR(30)").catch(console.error);

const hits = new Map();
app.post("/api/requests", (req, res, next) => {
  const now = Date.now();
  const recent = (hits.get(req.ip) || []).filter((t) => now - t < 10 * 60 * 1000);
  if (recent.length >= 5) return res.status(429).json({ error: "Too many requests. Try again later." });
  hits.set(req.ip, [...recent, now]);
  const b = req.body || {};
  const ok = (v, max) => v === undefined || (typeof v === "string" && v.length <= max);
  if (!ok(b.patient_name, 140) || !ok(b.contact_info, 160) || !ok(b.medicine_name, 160) || !ok(b.notes, 1000)) {
    return res.status(400).json({ error: "Invalid or too long input." });
  }
  next();
});

app.put("/api/medicines/:id/phone", requireAdmin, async (req, res) => {
  const phone = String((req.body || {}).phone || "").trim();
  if (phone && !/^[0-9+ ()-]{7,20}$/.test(phone)) return res.status(400).json({ error: "Invalid phone number." });
  try {
    await pool.query("UPDATE medicines SET phone = $1 WHERE id = $2", [phone || null, Number(req.params.id)]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
// Email the admin when a new request is saved
app.post("/api/requests", (req, res, next) => {
  res.on("finish", async () => {
    const { BREVO_API_KEY, MAIL_FROM, MAIL_TO } = process.env;
    if (res.statusCode !== 201 || !BREVO_API_KEY || !MAIL_FROM || !MAIL_TO) return;
    const b = req.body;
    try {
      const r = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: { "api-key": BREVO_API_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({
          sender: { name: "Med Finder", email: MAIL_FROM },
          to: [{ email: MAIL_TO }],
          subject: "New medicine request",
          textContent: `Medicine: ${b.medicine_name}\nName: ${b.patient_name}\nContact: ${b.contact_info}\nNotes: ${b.notes || "-"}`,
        }),
      });
      if (!r.ok) console.error("Email failed:", r.status, await r.text());
    } catch (err) {
      console.error("Email failed:", err.message);
    }
  });
  next();
});
app.get("/api/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", database: "Neon PostgreSQL connected" });
  } catch (err) {
    res.status(500).json({ status: "error", message: err.message });
  }
});

app.get("/api/medicines", async (req, res) => {
  try {
    const q = String(req.query.q || "").trim().toLowerCase();
    const category = String(req.query.category || "All").trim();

    const conditions = [];
    const params = [];

    if (category && category !== "All") {
      params.push(category);
      conditions.push(`category = $${params.length}`);
    }

    if (q) {
      params.push(`%${q}%`);
      const idx = params.length;
      conditions.push(
        `(LOWER(name) LIKE $${idx} OR LOWER(generic_name) LIKE $${idx} OR LOWER(pharmacy_name) LIKE $${idx} OR LOWER(city) LIKE $${idx})`
      );
    }

    const whereSql = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
    const { rows } = await pool.query(
      `SELECT * FROM medicines ${whereSql} ORDER BY in_stock DESC, name ASC`,
      params
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/medicines", requireAdmin, async (req, res) => {
  const {
    name,
    generic_name,
    category,
    dosage,
    price,
    currency,
    pharmacy_name,
    city,
    in_stock,
  } = req.body || {};

  if (!name || !generic_name || !category || !dosage || !pharmacy_name || !city) {
    return res.status(400).json({ error: "Please fill all required medicine fields." });
  }

  try {
    const { rows } = await pool.query(
      `INSERT INTO medicines
      (name, generic_name, category, dosage, price, currency, pharmacy_name, city, in_stock)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *`,
      [
        name.trim(),
        generic_name.trim(),
        category.trim(),
        dosage.trim(),
        Number(price) || 0,
        (currency || "ETB").trim(),
        pharmacy_name.trim(),
        city.trim(),
        Boolean(in_stock !== false),
      ]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/requests", async (req, res) => {
  const { patient_name, contact_info, medicine_name, notes } = req.body || {};
  if (!patient_name || !contact_info || !medicine_name) {
    return res.status(400).json({ error: "Patient name, contact, and medicine are required." });
  }

  try {
    const { rows } = await pool.query(
      `INSERT INTO medicine_requests (patient_name, contact_info, medicine_name, notes)
      VALUES ($1, $2, $3, $4)
      RETURNING *`,
      [
        patient_name.trim(),
        contact_info.trim(),
        medicine_name.trim(),
        (notes || "").trim() || null,
      ]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put("/api/medicines/:id", requireAdmin, async (req, res) => {
  const b = req.body || {};
  const fields = ["name", "generic_name", "category", "dosage", "pharmacy_name", "city"];
  if (fields.some((f) => !String(b[f] || "").trim())) {
    return res.status(400).json({ error: "Please fill all required medicine fields." });
  }
  try {
    const { rows } = await pool.query(
      `UPDATE medicines SET name = $1, generic_name = $2, category = $3, dosage = $4,
      pharmacy_name = $5, city = $6, price = $7, currency = $8, in_stock = $9,
      updated_at = CURRENT_TIMESTAMP WHERE id = $10 RETURNING *`,
      [
        ...fields.map((f) => String(b[f]).trim()),
        Number(b.price) || 0,
        String(b.currency || "ETB").trim(),
        b.in_stock !== false,
        Number(req.params.id),
      ]
    );
    if (!rows[0]) return res.status(404).json({ error: "Medicine not found." });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete("/api/medicines/:id", requireAdmin, async (req, res) => {
  try {
    await pool.query("DELETE FROM medicines WHERE id = $1", [Number(req.params.id)]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/requests", requireAdmin, async (req, res) => {
  try {
    const { rows } = await pool.query("SELECT * FROM medicine_requests ORDER BY created_at DESC");
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete("/api/requests/:id", requireAdmin, async (req, res) => {
  try {
    await pool.query("DELETE FROM medicine_requests WHERE id = $1", [Number(req.params.id)]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

initDatabase()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Med Finder Backend running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("Database initialization failed:", err);
    process.exit(1);
  });
