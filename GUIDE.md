# 📘 Traffic Twin — Simple Guide & Viva Cheat-Sheet

> Read this before showing your sir. It explains the project in plain words and gives
> you ready answers for the viva. You can explain every file in this project.

---

## 1. What is this project? (say this in one line)

> *"Traffic Twin is a MERN web app with a 3D city where cars drive and stop at traffic
> lights. Users can log in and save their simulation runs to a MongoDB database."*

It shows all the things the evaluation asks for: a **React frontend**, **Express REST APIs**,
**MongoDB CRUD**, and **JWT login**.

---

## 2. The 3 parts (how they connect)

```
   THE WEBSITE  (React)   ──calls──►   THE SERVER (Express)  ──saves──►  DATABASE (MongoDB)
   what you see on screen              handles login + data             stores users + runs
```

- **client/** = the website (React). What the user sees.
- **server/** = the backend (Express). Handles login and saving data.
- **MongoDB** = the database. Stores users and saved runs.

This two-folder setup (client + server) is **normal and expected** in MERN. Don't worry about it.

---

## 3. Every file explained (there are only a few!)

**Backend — `server/`**
| File | What it does |
|------|-------------|
| `server.js` | The **whole backend** in one file: the API routes, the MongoDB models, and the login check. |
| `.env` | Settings: the port and the secret key for login. |

**Frontend — `client/src/`**
| File | What it does |
|------|-------------|
| `main.jsx` | Starts the React app. |
| `App.jsx` | The top navbar and the links to each page. |
| `api.js` | The functions that call the backend (login, save run, etc.). |
| `traffic.js` | The simulation logic — moves the cars, switches the lights. |
| `City3D.jsx` | Draws the 3D city (roads, cars, lights) using Three.js. |
| `styles.css` | All the colours and styling. |
| `pages/Home.jsx` | The first page (title + 3D preview). |
| `pages/Simulation.jsx` | The main page (3D city + slider + save button). |
| `pages/Dashboard.jsx` | Shows your saved runs from the database. |
| `pages/Login.jsx` | Login and sign-up form. |

That's it. You can open any of these and read it top to bottom.

---

## 4. How to run it (do this before the demo)

In the project folder:
```bash
npm run dev
```
Then open **http://localhost:5173**. To stop: **Ctrl + C**.

(First time only, also run `npm install` and `npm run install:all` once.)

If you ever see **"port 5000 already in use"**: an old copy is still running — close other
terminals (or restart your PC) and run `npm run dev` again.

---

## 5. How to demo it (follow this order)

1. **Home page** → show the colourful 3D city with cars moving.
2. **Simulation page** → drag to rotate the city. Move the **slider** to add cars → show cars
   **stopping at red lights** and a traffic jam forming.
3. **Login page** → create an account (this uses JWT + MongoDB).
4. Back to **Simulation** → type a name and click **Save run** (this saves to the database).
5. **Dashboard** → show your saved run in the table, then **Delete** it (this is the CRUD).

Say while demoing: *"The cars and lights run in the browser. When I log in or save a run, the
website calls my Express server, which checks my JWT token and stores the data in MongoDB."*

---

## 6. 🎤 VIVA CHEAT-SHEET (worth 10 marks — practice these!)

### Core MERN concepts (the examiner will ask these)

**Q: What is the MERN stack?**
> MongoDB (database), Express (backend framework), React (frontend), Node.js (runs the server).
> All in JavaScript.

**Q: What is JWT authentication? (where in your project?)**
> JWT = a token the server gives you when you log in. The website sends it with every request
> to prove who you are. In my project it's in `server.js` — the `/login` route makes the token,
> and the `auth` function checks it.

**Q: What is Express middleware? (give an example from your project)**
> Middleware is a function that runs in the middle of a request. My `auth` function is
> middleware — it runs before a protected route to check the login token. I also use
> `express.json()` and `cors()` which are middleware too.

**Q: What are React hooks? (which ones did you use?)**
> Hooks let a component remember data and react to changes. I used **useState** (to store the
> number of cars, the form inputs), **useEffect** (to load data when a page opens), and
> **useMemo** (to make the simulation once).

**Q: MongoDB vs SQL — difference?**
> SQL (like MySQL) uses fixed tables with rows and columns. MongoDB is NoSQL — it stores flexible
> documents that look like JSON. I used MongoDB with Mongoose. My collections are **users** and **runs**.

**Q: What is REST / a REST API?**
> REST uses standard HTTP methods on URLs: **GET** to read, **POST** to create, **DELETE** to remove.
> Example from my project: `POST /api/runs` saves a run, `GET /api/runs` reads them,
> `DELETE /api/runs/:id` deletes one.

**Q: What is CRUD? Show it in your project.**
> Create, Read, Update, Delete. I do Create (save a run), Read (show runs on the dashboard),
> and Delete (delete button). It's in the `/api/runs` routes in `server.js`.

**Q: How does bcrypt help?**
> It scrambles (hashes) the password before saving, so the real password is never stored. On
> login I compare the typed password with the saved hash.

### Explain your own work (be ready to change something)

**The simulation (your main logic):** *"In `traffic.js`, each car moves forward a little every
frame. Before it moves, I check two things: is there a red light just ahead? Is there a car too
close in front? If yes, the car stops. The lights switch between the two road directions on a
timer."*

**Easy live changes the examiner might ask for:**
- Change a colour → `client/src/styles.css` (top of the file).
- Make lights switch faster → `client/src/traffic.js`, change `this.greenTime = 5`.
- Change starting cars → `traffic.js`, change `this.setCarCount(30)`.

---

## 7. If something breaks
| Problem | Fix |
|---|---|
| Port 5000 in use | Close other terminals / restart PC, run `npm run dev` again. |
| Website blank | Wait a few seconds, refresh. Make sure `npm run dev` is still running. |
| Can't log in | The database is on by default (`USE_MEMORY_DB=true` in `server/.env`). |

---

## 8. One line to memorise
> *"Traffic Twin is a MERN project: a React website with a 3D traffic simulation, an Express
> REST API, MongoDB to store users and runs, and JWT for login."*

You've got this. 🚦
