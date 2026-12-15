# API (base `http://localhost:5050/api`)
| Method | Path | Body | Purpose |
|---|---|---|---|
| GET | /health | – | status + database mode |
| GET | /simulation/network | – | static roads, nodes, buildings |
| GET | /simulation/state | – | current snapshot |
| GET | /simulation/metrics | – | current metrics |
| GET | /simulation/history | – | sampled metric history |
| POST | /simulation/control | `{action: start\|pause\|resume\|reset\|speed\|volume, value?}` | playback |
| GET | /signals | – | all signal states |
| POST | /signals/mode | `{mode: "manual"\|"smart"}` | switch control mode |
| POST | /signals/timing | `{nodeId, NS, EW}` | manual green times (6–26 s) |
| GET/POST | /incidents | `{type, edgeId?, severity?, duration?}` | list / create |
| DELETE | /incidents/:id | – | resolve |
| GET | /incidents/history | – | stored incident log |
| GET | /analytics | – | history, vehicle mix, intersection queues |
| GET | /prediction | – | 5/10/15 min forecast |
| POST | /optimization/compare | `{volume?, seed?, warmupSec?, measureSec?}` | before/after run |
| GET | /optimization/history | – | stored comparisons |
| POST/GET | /sessions | `{label?}` | save / list sessions |

Example: `POST /incidents {"type":"accident","edgeId":"n_1_2__n_2_2"}` → `201 {id,type,label,edgeId,x,z,...}`. Errors: `{ "error": "message" }`.
Socket events: server→client `sim:network` (once), `sim:snapshot` (every tick); client→server `sim:control`.
