const express = require("express");
const fs = require("fs");
const path = require("path");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
require("dotenv").config();

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const DB_PATH = path.join(__dirname, "db.json");
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[0-9]{10,15}$/;

function readDB() {
  return JSON.parse(fs.readFileSync(DB_PATH, "utf-8"));
}

function writeDB(db) {
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
}

function auth(req, res, next) {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) return res.status(401).json({ message: "No token provided" });
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET || "secret");
    next();
  } catch {
    return res.status(401).json({ message: "Invalid token" });
  }
}

app.get("/", (req, res) => {
  res.redirect("/login.html");
});

app.post("/api/register", async (req, res) => {
  const { name, email, phone, password } = req.body;
  if (!name || !email || !phone || !password) return res.status(400).json({ message: "All fields required" });
  if (!EMAIL_REGEX.test(email)) return res.status(400).json({ message: "Invalid email" });
  if (!PHONE_REGEX.test(phone)) return res.status(400).json({ message: "Invalid phone" });
  if (!/^[A-Za-z ]+$/.test(name.trim())) return res.status(400).json({ message: "Name must contain only letters" });

  const db = readDB();
  if (db.users.some(u => u.email === email)) return res.status(400).json({ message: "Email already exists" });

  const passwordHash = await bcrypt.hash(password, 10);
  db.users.push({ id: Date.now(), name: name.trim(), email: email.trim(), phone: phone.trim(), passwordHash });
  writeDB(db);

  res.json({ message: "Registered successfully" });
});

app.post("/api/login", async (req, res) => {
  const { email, password } = req.body;
  if (!EMAIL_REGEX.test(email)) return res.status(400).json({ message: "Invalid email" });

  const db = readDB();
  const user = db.users.find(u => u.email === email.trim());
  if (!user) return res.status(401).json({ message: "Invalid credentials" });

  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) return res.status(401).json({ message: "Invalid credentials" });

  const token = jwt.sign(
    { id: user.id, email: user.email, name: user.name },
    process.env.JWT_SECRET || "secret",
    { expiresIn: "1d" }
  );

  res.json({ message: "Login success", token, user: { id: user.id, name: user.name } });
});

app.post("/api/forgot-password", (req, res) => {
  const { email } = req.body;
  if (!EMAIL_REGEX.test(email)) return res.status(400).json({ message: "Invalid email" });
  res.json({ message: "Reset link sent (demo)." });
});

app.post("/api/patient", auth, (req, res) => {
  const { name, phone, emergency_type, symptoms } = req.body;
  if (!name || !phone || !emergency_type || !symptoms) {
    return res.status(400).json({ message: "Missing details" });
  }
  if (!/^[A-Za-z ]+$/.test(name.trim())) return res.status(400).json({ message: "Patient name must contain only letters" });
  if (!/^[0-9]+$/.test(phone.trim())) return res.status(400).json({ message: "Phone must contain only numbers" });
  if (!/^[A-Za-z ]+$/.test(emergency_type.trim())) return res.status(400).json({ message: "Emergency type must contain only letters" });

  const db = readDB();
  const patient = {
    id: Date.now(),
    userId: req.user.id,
    name: name.trim(),
    phone: phone.trim(),
    emergency_type: emergency_type.trim(),
    symptoms: symptoms.trim(),
    createdAt: new Date().toISOString()
  };

  db.patients.push(patient);
  writeDB(db);
  res.json({ message: "Patient saved", patient });
});

app.post("/api/alert", auth, (req, res) => {
  const { patientId, hospitalName, etaMinutes } = req.body;
  const db = readDB();

  const alert = {
    id: Date.now(),
    patientId,
    hospitalName,
    etaMinutes,
    createdAt: new Date().toISOString()
  };

  db.alerts.push(alert);
  writeDB(db);
  res.json({ message: "Doctor alert sent", alert });
});

app.post("/api/emergency-call", (req, res) => {
  res.json({ message: "Call 108 immediately." });
});

app.listen(3000, () => console.log("Server running on http://localhost:3000"));
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on ${PORT}`));