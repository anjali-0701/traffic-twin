// ===========================================================================
//  TRAFFIC TWIN - BACKEND (server)
//  This one file is the whole backend. It uses:
//    - Express   -> to make the REST API (the web addresses the website calls)
//    - MongoDB   -> to store users and saved simulation runs (with Mongoose)
//    - JWT       -> to log users in (a token that proves who you are)
//    - bcrypt    -> to keep passwords safe (we never store the real password)
// ===========================================================================

import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(cors());            // let the website (on port 5173) talk to us (port 5000)
app.use(express.json());    // read JSON that the website sends us

const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || "my_secret_key";

// ---------------------------------------------------------------------------
//  1) DATABASE MODELS  (the "shape" of the data we save in MongoDB)
// ---------------------------------------------------------------------------

// A user who can log in.
const User = mongoose.model("User", new mongoose.Schema({
  name: String,
  email: { type: String, unique: true },
  password: String,        // this is the hashed password, not the real one
}));

// A saved simulation run (this gives us MongoDB CRUD: create / read / delete).
const Run = mongoose.model("Run", new mongoose.Schema({
  userId: String,          // who saved it
  name: String,            // a name the user types
  cars: Number,            // how many cars were in the simulation
  note: String,            // any note
  createdAt: { type: Date, default: Date.now },
}));

// ---------------------------------------------------------------------------
//  2) LOGIN HELPER  (middleware that checks the JWT token)
//     Put this on any route that should need login.
// ---------------------------------------------------------------------------
function auth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.replace("Bearer ", "");
  if (!token) return res.status(401).json({ error: "Please log in first" });
  try {
    req.userId = jwt.verify(token, JWT_SECRET).id;   // decode the token
    next();                                          // ok, continue
  } catch {
    res.status(401).json({ error: "Login expired, please log in again" });
  }
}

// ---------------------------------------------------------------------------
//  3) ROUTES  (the REST API)
// ---------------------------------------------------------------------------

// Simple check that the server is alive.
app.get("/api/health", (req, res) => res.json({ ok: true }));

// --- Register a new user ---
app.post("/api/register", async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) return res.status(400).json({ error: "Fill all fields" });

  const already = await User.findOne({ email });
  if (already) return res.status(400).json({ error: "Email already registered" });

  const hashed = await bcrypt.hash(password, 10);          // hide the password
  const user = await User.create({ name, email, password: hashed });

  const token = jwt.sign({ id: user._id }, JWT_SECRET);    // make a login token
  res.json({ token, name: user.name });
});

// --- Log in ---
app.post("/api/login", async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email });
  if (!user) return res.status(400).json({ error: "Wrong email or password" });

  const match = await bcrypt.compare(password, user.password);
  if (!match) return res.status(400).json({ error: "Wrong email or password" });

  const token = jwt.sign({ id: user._id }, JWT_SECRET);
  res.json({ token, name: user.name });
});

// --- Who am I (needs login) ---
app.get("/api/me", auth, async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) return res.status(404).json({ error: "User not found" });
  res.json({ name: user.name, email: user.email });
});

// --- Save a simulation run (CREATE, needs login) ---
app.post("/api/runs", auth, async (req, res) => {
  const { name, cars, note } = req.body;
  const run = await Run.create({ userId: req.userId, name, cars, note });
  res.json(run);
});

// --- Get my saved runs (READ, needs login) ---
app.get("/api/runs", auth, async (req, res) => {
  const runs = await Run.find({ userId: req.userId }).sort({ createdAt: -1 });
  res.json(runs);
});

// --- Delete one saved run (DELETE, needs login) ---
app.delete("/api/runs/:id", auth, async (req, res) => {
  await Run.deleteOne({ _id: req.params.id, userId: req.userId });
  res.json({ ok: true });
});

// --- Overall stats for the dashboard (public) ---
app.get("/api/stats", async (req, res) => {
  const users = await User.countDocuments();
  const runs = await Run.countDocuments();
  res.json({ users, runs });
});

// ---------------------------------------------------------------------------
//  4) START: connect to MongoDB, then start the server
// ---------------------------------------------------------------------------
async function start() {
  let uri = process.env.MONGODB_URI;

  // If no real database is set, run a temporary MongoDB in memory so the
  // project works on any computer without installing MongoDB.
  if (!uri || process.env.USE_MEMORY_DB === "true") {
    const { MongoMemoryServer } = await import("mongodb-memory-server");
    const mem = await MongoMemoryServer.create();
    uri = mem.getUri();
    console.log("Using a temporary in-memory MongoDB (dev mode)");
  }

  await mongoose.connect(uri);
  console.log("MongoDB connected");

  app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
}

start();
