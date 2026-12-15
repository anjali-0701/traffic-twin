# 🚦 Traffic Twin

A **MERN** mini-project: a 3D city where cars drive on roads and stop at traffic lights.
You can add more cars, watch traffic build up, and (after logging in) save your runs to a database.

Built with **MongoDB, Express, React, Node** — the MERN stack.

---

## ✨ Features
- A **3D city** with moving cars and working traffic lights (built with Three.js).
- A **slider** to add or remove cars and create traffic jams.
- **Login / Sign up** with JWT authentication (passwords are hashed with bcrypt).
- **Save your runs** to a MongoDB database and see them on your **Dashboard** (create / read / delete).
- A simple, colourful design.

---

## 🧰 Tech used
| Part | Technology |
|------|-----------|
| Frontend (website) | React, React Router, Three.js (3D) |
| Backend (server) | Node.js, Express |
| Database | MongoDB (with Mongoose) |
| Login | JWT + bcrypt |

---

## 📁 Project structure
```
TRAFFIC-TWIN/
├── server/                 ← the BACKEND
│   ├── server.js           ← the whole backend (API + database + login) in one file
│   └── .env                ← settings (port, secret key)
│
├── client/                 ← the FRONTEND (the website)
│   ├── index.html
│   └── src/
│       ├── main.jsx        ← starts the React app
│       ├── App.jsx         ← the navbar and the page routes
│       ├── api.js          ← talks to the backend
│       ├── styles.css      ← all the colours and styling
│       ├── traffic.js      ← the traffic simulation logic (cars + lights)
│       ├── City3D.jsx      ← draws the 3D city
│       └── pages/
│           ├── Home.jsx
│           ├── Simulation.jsx
│           ├── Dashboard.jsx
│           └── Login.jsx
│
├── README.md               ← this file
└── GUIDE.md                ← simple guide + viva cheat-sheet (read this!)
```

> **Why two folders (client and server)?** Every MERN project has a **frontend**
> (the React website, here `client/`) and a **backend** (the Express server, here
> `server/`). This is the normal, expected way to build a MERN app.

---

## ▶️ How to run it

You need **Node.js** installed. Then, in the project folder:

```bash
npm install          # first time only
npm run install:all  # first time only - installs client + server
npm run dev          # starts the backend (port 5000) and website (port 5173)
```

Now open **http://localhost:5173** in your browser.

To stop it: press **Ctrl + C** in the terminal.

> The first run downloads a small MongoDB automatically so you don't have to install
> a database. After that it's instant. To use a real database (MongoDB Atlas), edit
> `server/.env`.

---

## 🧠 How it works (short version)
1. The **website** (React) shows the pages and the 3D city.
2. The **traffic simulation** (`traffic.js`) moves the cars and switches the lights.
   The **3D view** (`City3D.jsx`) draws them with Three.js.
3. When you **log in** or **save a run**, the website calls the **backend** (`server.js`).
4. The **backend** checks your login (JWT) and saves/reads data in **MongoDB**.

See **GUIDE.md** for a full explanation and a viva cheat-sheet.
