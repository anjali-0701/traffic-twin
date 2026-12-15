# 📘 Traffic Twin — Student Guide & Viva Cheat-Sheet

> This is the **simple, plain-English** guide for understanding, running, demoing, and
> defending the project in your viva. (The longer technical `README.md` is for reference.)
> Read this one first. Nothing here needs you to be an expert.

---

## 1. What is this project, in one paragraph?

Traffic Twin is a **website that shows a digital copy ("twin") of real city roads and
simulates traffic on them**. You pick a place on a map, it downloads the real roads from
OpenStreetMap, and then little cars drive around those roads on your screen — stopping at
red lights, forming traffic jams, and rerouting when a road is blocked. You can cause
accidents, close roads, and see charts of how bad the traffic gets. It is built with the
**MERN stack** (MongoDB, Express, React, Node).

**One sentence for the examiner:** *"It's a MERN web app that loads real road maps and runs
a live traffic simulation on them, with a dashboard, 3D view, and traffic-management tools."*

---

## 2. The big picture (how the 3 parts talk to each other)

There are **three programs** that work together:

```
   YOUR BROWSER                    THE SERVER                      THE DATABASE
   (React + Vite)                  (Node + Express)                (MongoDB)
   -------------                   ----------------                ------------
   - the pages you see        <->  - answers requests        <->   - stores users,
   - charts, 3D city               - runs the traffic sim          saved map areas,
   - sends button clicks           - sends live updates            and history
```

- The **React app** (folder `client/`) is everything you *see* — pages, buttons, charts, the 3D city.
- The **Express server** (folder `server/`) is the *brain* — it runs the actual traffic
  simulation and answers the browser's questions.
- **MongoDB** is the *memory* — it stores your account, saved map areas, and traffic history.

**How they talk:**
1. **REST API** — the browser asks the server for things like "give me the dashboard numbers"
   using normal web requests (`GET`, `POST`). This is the `/api/...` stuff.
2. **Socket.IO** — for the *live* moving cars, the server keeps *pushing* updates to the
   browser about 10 times a second (a websocket), instead of the browser asking over and over.

---

## 3. Where is everything? (folder map)

You don't need to know every file. Here are the ones that matter:

**Server (`server/src/`)**
| Folder/file | What it does (plain words) |
|---|---|
| `sim/SimulationEngine.js` | The heart — moves every car, runs red/green lights, makes traffic jams. |
| `sim/idm.js` | The maths that decides how fast each car speeds up or brakes. |
| `core/RoadNetwork.js` | Turns the downloaded map into roads the cars can drive on. |
| `core/Graph.js` | Finds the shortest route between two points (like Google Maps). |
| `services/overpassService.js` | Downloads real roads from OpenStreetMap. |
| `routes/` | The list of web addresses the browser can call (`/api/auth`, `/api/sim`…). |
| `models/` | The shapes of the data saved in MongoDB (User, Area, Alert…). |
| `server.js` | Starts everything. |

**Client (`client/src/`)**
| Folder/file | What it does |
|---|---|
| `pages/` | One file per screen (Dashboard, 3D twin, Scenario Lab…). |
| `components/three/TwinScene.jsx` | Draws the 3D city and cars. |
| `components/NetworkMap2D.jsx` | Draws the flat 2D map. |
| `context/SimContext.jsx` | Receives the live car updates and shares them with every page. |
| `services/api.js` | The code that calls the server's `/api/...` addresses. |
| `tailwind.config.js` + `index.css` | The **colours and theme** (where the look is set). |

---

## 4. How to run it (do this before your demo)

Open a terminal **in the project folder** and run:

```bash
npm install          # once, installs the root tools
npm run install:all  # once, installs client + server
npm run dev          # starts BOTH servers
```

Then open **http://localhost:5173** in your browser.

- Backend runs on port **5000**, the website on port **5173**.
- The **first time**, the backend downloads a small database (~600 MB) so it can run without
  you installing MongoDB separately. This is slow **only the first time** — after that it's instant.
- To stop everything: press **Ctrl + C** in the terminal.

If a page says **"Sample data"** instead of real roads, it just means OpenStreetMap was slow
or blocked on your internet — the app falls back to a built-in practice map. That's on purpose,
not a bug.

---

## 5. How to demo it (follow this order in your evaluation)

This order tells a clean story and hits every feature the rubric rewards:

1. **Landing page** → show the colourful animated 3D city, then click **Enter Command Centre → Continue as guest**.
2. **Command Centre** → point out the live numbers and charts updating by themselves.
3. **Geographic Twin** → search *"Indiranagar, Bengaluru"*, click a result → real roads load.
4. **3D Digital Twin** → watch cars drive, **stop at red lights**, and move on green. Orbit with the mouse. Toggle the heatmap.
5. **Scenario Lab** → click **Road Accident** or **Road Closure** → watch a traffic jam build and cars reroute.
6. **Intersections** → pick a busy junction → click **Optimise** → show the signal timing change.
7. **Analytics / Reports** → show the charts and generate a report.

**Say while demoing:** *"Everything you see is one shared simulation — the map, the 3D view
and the charts all read the same live data."*

---

## 6. 🎤 VIVA CHEAT-SHEET (this is worth 10 marks!)

The rubric says the viva checks **(a) your own contribution** and **(b) core MERN concepts**.
Here are short, correct answers. Say them in your own words.

### Core MERN concepts (the examiner will likely ask these exact ones)

**Q: What is the MERN stack?**
> MongoDB (database), Express (server framework), React (frontend library), Node.js (runs the
> server JavaScript). All four use JavaScript, so one language runs the whole app.

**Q: What is JWT authentication? (we use it for login)**
> JWT = JSON Web Token. When you log in, the server gives your browser a signed token. The
> browser sends that token with every future request to prove who you are, so the server
> doesn't have to remember you. In our code it's in `server/src/middleware/auth.js`.

**Q: What is Express middleware?**
> Middleware is a function that runs *in the middle* — between the request arriving and the
> response going out. It can check, change, or block the request. Example in our project: the
> `protect` middleware checks the JWT token before letting you reach a protected route.

**Q: What are React hooks?**
> Hooks are special functions that let a React component remember data and react to changes.
> `useState` stores values (like the current metrics), `useEffect` runs code when the page
> loads or data changes, `useRef` holds a value without redrawing. We use all three.

**Q: MongoDB vs SQL — what's the difference?**
> SQL databases (MySQL) store data in fixed tables with rows and columns. MongoDB is NoSQL —
> it stores flexible **documents** that look like JSON. We chose MongoDB because our data
> (a whole road network) has a nested, changing shape that fits a document better than a table.

**Q: What are REST principles / a REST API?**
> REST is a style for web APIs. You use standard HTTP methods on "resources": `GET` to read,
> `POST` to create, `PATCH`/`PUT` to update, `DELETE` to remove. Each URL is a resource, e.g.
> `GET /api/sim/dashboard` reads the dashboard. Our server follows this.

**Q: How does the live movement work if REST is request/response?**
> For live updates we use **Socket.IO** (a websocket), not REST. The server pushes updates to
> the browser ~10 times a second so cars move smoothly without the browser asking each time.

### Your own contribution (be ready to explain + make a small change)

The examiner may ask you to **change something small live**. Easy, safe things you can do:

- **Change a colour:** open `client/tailwind.config.js`, change a colour value (e.g. `blue: '#4F8CFF'`
  to another hex code), save — the page updates instantly.
- **Change traffic amount:** in the app's top bar, use the speed buttons (0.5x–4x), or in
  **Scenario Lab** switch between Normal / Heavy / Peak.
- **Change a signal:** on the **Intersections** page, pick a junction and click Optimise.

**Explain the idea in your words:** *"The server runs a traffic model called IDM — each car
looks at the gap to the car ahead and decides to speed up or slow down. Traffic jams aren't
drawn on; they happen naturally when too many cars meet, just like real life."*

### Likely "gotcha" questions

- **"Is this real live traffic?"** → *No. The roads are real (from OpenStreetMap), but the cars
  are a simulation. I never present simulated cars as real traffic — the app even labels data
  as "OSM data" or "Sample data".* (Examiners love this honesty.)
- **"Why is the backend in charge of the simulation?"** → *So every user sees the same thing and
  the browser can't cheat; the browser just displays what the server calculates.*
- **"What happens if the internet/map is down?"** → *It falls back to a clearly-labelled sample
  road network so the demo still works.*

---

## 7. If something breaks (quick fixes)

| Problem | Fix |
|---|---|
| "port 5000 already in use" | An old server is still running. Close other terminals, or restart your PC. |
| Website won't open | Make sure `npm run dev` is still running and you opened **http://localhost:5173**. |
| Can't register/login | Needs the database. It's on by default (`USE_MEMORY_DB=true` in `server/.env`). Guest mode always works. |
| Real city won't load | OpenStreetMap was slow — it uses a sample map instead. Try again, or just demo with the sample. |
| 3D view is blank | Give it a second to load; make sure a network is loaded (visit Geographic Twin first). |

---

## 8. One-line summary to memorise

> *"Traffic Twin is a MERN web app that builds a live digital twin of real city roads from
> OpenStreetMap and runs a genuine traffic simulation on them — React for the interface,
> Express + Socket.IO + a custom simulation engine on the backend, and MongoDB for storage."*

You've got this. 🚦
