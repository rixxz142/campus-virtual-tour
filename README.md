# BINUS Virtual Campus Tour

**A web-based 360° virtual campus tour with an AI virtual guide**
BINUS University @Bandung, Paskal campus

![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-r170-000000?logo=threedotjs&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-22.9%2B-339933?logo=nodedotjs&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-18-4169E1?logo=postgresql&logoColor=white)
![Qwen](https://img.shields.io/badge/AI-Qwen3%20via%20Ollama-7B3FE4)

---

## Table of contents

1. [Overview](#overview)
2. [Features](#features)
3. [Technology stack](#technology-stack)
4. [System design (UML)](#system-design-uml)
5. [Project structure](#project-structure)
6. [Getting started: step-by-step tutorial](#getting-started-step-by-step-tutorial)
7. [Daily workflow](#daily-workflow)
8. [Preparing 360° media](#preparing-360-media)
9. [Editing tour content](#editing-tour-content)
10. [API reference](#api-reference)
11. [Building and deploying](#building-and-deploying)
12. [Troubleshooting](#troubleshooting)
13. [Security notes](#security-notes)
14. [Roadmap](#roadmap)

---

## Overview

BINUS Virtual Campus Tour lets prospective students and visitors explore BINUS University @Bandung (Paskal) from a web browser, without an account or an app install.

Visitors walk through 360° video recordings of the campus, follow the floor plan and ask questions to **Bina**, a small animated fairy guide. Bina answers from the campus information stored in PostgreSQL, optionally phrased by a locally hosted Qwen language model.

The current version covers **three areas and 14 points**:

| Area | Points | Start point |
|---|---|---|
| Semi Basement | L.B (photo), L.B.1, L.B.2 | L.B.2, entrance area |
| Floor 1 | L.1.1, L.1.2, L.1.3 | L.1.1, entrance from the mall |
| Floor 4 | L.4.1, L.4.2, L.4.4 – L.4.7, L.4.10, L.4.11 | L.4.5, lift lobby |

## Features

| Feature | Description |
|---|---|
| 360° exploration | Drag, scroll or pinch to look around; arrow keys and `+`/`-` on a keyboard; the motion sensor on phones (HTTPS only). |
| Navigation hotspots | Walk to the next point, or take a lift to another floor. |
| Interactive floor plan | Pins for every point, a view cone showing where you are looking, and a visited-points progress bar. |
| Bina, the 3D fairy guide | Flies inside the panorama, greets you in each room, points at things and explains them. |
| AI question answering | Questions about the current room are answered from the database (Qwen when available, keyword search otherwise). |
| Adaptive video | Phones and small screens stream a lighter 2560×1280 encode; desktops get 3840×1920. |
| No login | Fully public, with deep links such as `/?at=L12`. |
| Responsive layout | Side panels on desktop, bottom sheets on phones, safe-area aware. |

## Technology stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite 6 |
| 3D / 360° rendering | Three.js (equirectangular sphere, `VideoTexture`, GLB character) |
| Backend | Node.js 22.9+ and Express 4 |
| Database | PostgreSQL 18 with node-postgres (`pg`) |
| AI guide | Qwen3 4B Instruct through Ollama (any OpenAI-compatible endpoint works) |
| Media pipeline | FFmpeg, H.264 (libx264) |
| Diagrams | Mermaid (sources in `docs/uml/`) |

## System design (UML)

All diagrams live in [`docs/uml/`](docs/uml/) as Mermaid sources (`.mmd`) and rendered images (`.png`).

### Use case diagram

![Use case diagram](docs/uml/01-use-case.png)

### Architecture (component and deployment view)

![Architecture diagram](docs/uml/02-architecture.png)

### Entity relationship diagram

![Entity relationship diagram](docs/uml/03-erd.png)

### Class diagram

![Class diagram](docs/uml/04-class.png)

### Sequence diagram: opening the tour and loading a location

![Sequence diagram: tour](docs/uml/05-sequence-tour.png)

### Sequence diagram: asking the virtual guide

![Sequence diagram: guide](docs/uml/06-sequence-guide.png)

### Activity diagram: a visitor's journey

![Activity diagram](docs/uml/07-activity-visit.png)

<details>
<summary>Re-rendering the diagrams after editing a <code>.mmd</code> file</summary>

```bash
npx -y @mermaid-js/mermaid-cli -i docs/uml/03-erd.mmd -o docs/uml/03-erd.png -b white -s 2
```

GitHub also renders Mermaid directly, so a `.mmd` file can be pasted into a ` ```mermaid ` block.
</details>

## Project structure

```text
.
├── api/                              # Node.js + Express API
│   ├── config/
│   │   ├── database.js               # PostgreSQL pool (settings from api/.env)
│   │   ├── dbError.js                # human-readable database errors
│   │   └── env.js                    # loads api/.env
│   ├── db/
│   │   ├── schema.sql                # tables; safe to re-run, never drops data
│   │   ├── seed.sql                  # initial campus data
│   │   ├── seed.js                   # loads seed.sql into an empty database
│   │   └── repository.js             # all SQL reads (parameterized)
│   ├── middleware/errorHandler.js
│   ├── routes/
│   │   ├── tourRoutes.js             # /api/tour, /floors, /locations, /pois
│   │   └── guideRoutes.js            # /api/guide/status, /api/guide/chat
│   ├── utils/qwen.js                 # Qwen client + knowledge-base fallback
│   ├── server.js
│   └── .env.example
├── docs/
│   ├── uml/                          # UML diagrams (.mmd sources + .png)
│   └── Tech Stack and Database Structure.docx.pdf
├── public/
│   ├── logos/
│   └── media/
│       ├── video/                    # web 360° videos: <id>.mp4 (desktop), <id>-m.mp4 (mobile)
│       ├── posters/                  # first frames, shown while a video loads
│       ├── plans/                    # cleaned floor plans
│       ├── character/campus_guide.glb
│       └── hero.jpg
├── scripts/prepare-media.mjs         # raw 360° recordings -> web videos + posters
├── source-media/                     # original material (raw .mp4 recordings are NOT in git)
│   ├── Basement/  Lantai 1/  Lantai 4/
│   ├── Denah/                        # annotated floor plans
│   └── campus_guide.glb
├── src/                              # React + Vite + Three.js
│   ├── components/
│   │   ├── tour/                     # PanoramaViewer, PhotoViewer, Hotspot, FloorPlan, FloorNavigation
│   │   ├── guide/                    # VirtualGuide, FairyBubble, ChatPanel
│   │   └── icons.jsx
│   ├── constants/                    # guide name, intro copy
│   ├── hooks/                        # useGuideInset, usePanels, useVisited
│   ├── pages/                        # Intro.jsx, VirtualTour.jsx
│   ├── three/                        # GuideActor.js (fairy), guideModel.js (GLB + wings)
│   ├── utils/                        # api.js, device.js
│   ├── styles/app.css
│   ├── App.jsx
│   └── main.jsx
├── .env.example                      # frontend settings
├── index.html
├── package.json
└── vite.config.js
```

## Getting started: step-by-step tutorial

This guide assumes Windows with PowerShell. On macOS or Linux the commands are the same apart from the paths.

### Step 1: Install the prerequisites

| Tool | Version | Download | Needed for |
|---|---|---|---|
| Node.js | 22.9 or newer (the API scripts use `--env-file-if-exists`; tested on 24) | https://nodejs.org | frontend and API |
| PostgreSQL | 16 or newer (tested on 18) | https://www.postgresql.org/download/ | campus data |
| pgAdmin | bundled with PostgreSQL | | editing data (optional) |
| Git | any | https://git-scm.com | cloning |
| Ollama | latest | https://ollama.com | AI answers (optional) |
| FFmpeg | 6 or newer | `winget install Gyan.FFmpeg` | re-encoding videos (optional) |

Check the installation:

```powershell
node -v
npm -v
psql --version
git --version
```

### Step 2: Clone the repository

```powershell
git clone https://github.com/rixxz142/campus-virtual-tour.git
cd campus-virtual-tour
```

### Step 3: Install the dependencies

```powershell
npm install               # frontend
npm run api:install       # API (same as: npm --prefix api install)
```

### Step 4: Start PostgreSQL

**Option A: the default PostgreSQL service** (port 5432) that the installer created. It is usually already running.

**Option B: a separate server for this project** (port 5433), so it does not touch other databases on the machine:

```powershell
# create the data folder once
& "C:\Program Files\PostgreSQL\18\bin\initdb.exe" -D "D:\Thesis\pgdata-project" -U postgres -W -E UTF8

# start it (every time you work on the project)
& "C:\Program Files\PostgreSQL\18\bin\pg_ctl.exe" -D "D:\Thesis\pgdata-project" -o "-p 5433" -l "D:\Thesis\pgdata-project\log.txt" start

# check: should print "accepting connections"
& "C:\Program Files\PostgreSQL\18\bin\pg_isready.exe" -h localhost -p 5433

# stop it when you are done
& "C:\Program Files\PostgreSQL\18\bin\pg_ctl.exe" -D "D:\Thesis\pgdata-project" stop
```

### Step 5: Create the database and tables

With `psql` (replace `5433` with `5432` if you use option A):

```powershell
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" -h localhost -p 5433 -U postgres -c "CREATE DATABASE \"campus-virtual\";"
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" -h localhost -p 5433 -U postgres -d campus-virtual -f api/db/schema.sql
```

Or in pgAdmin: register the server (`localhost`, your port), create the database `campus-virtual`, open its **Query Tool**, then load and run `api/db/schema.sql`.

### Step 6: Configure the environment files

```powershell
Copy-Item api/.env.example api/.env
Copy-Item .env.example .env
```

Open `api/.env` and set at least:

```ini
DB_HOST=localhost
DB_PORT=5433            # 5432 for the default service
DB_USER=postgres
DB_PASSWORD=your-password
DB_DATABASE=campus-virtual
```

The root `.env` only holds frontend settings (`VITE_*`); the defaults work for local development.

### Step 7: Load the initial campus data

```powershell
npm --prefix api run db:seed
```

Expected output: `Seeded 3 floors, 14 locations, 21 POIs, 12 knowledge rows.`
The command refuses to run when the tables already contain data. To reset everything to `seed.sql` on purpose, discarding your edits, run `npm --prefix api run db:seed -- --force`.

### Step 8 (optional): Enable the AI guide

```powershell
ollama pull qwen3:4b-instruct
```

Ollama runs in the background after installation. The settings in `api/.env` already point to it:

```ini
QWEN_BASE_URL=http://localhost:11434/v1
QWEN_MODEL=qwen3:4b-instruct
```

Leave `QWEN_BASE_URL` empty to switch the AI off; Bina then answers from the database text only (keyword matching over the location's POIs and knowledge rows). Optional tuning in the same file: `QWEN_API_KEY` (only for a hosted OpenAI-compatible server), `QWEN_TEMPERATURE` (default 0.3), `QWEN_MAX_TOKENS` (default 300) and `QWEN_TIMEOUT_MS` (default 60000).

### Step 9: Run the application

Use two terminals in the project folder:

```powershell
# terminal 1: API on http://localhost:3371
npm run api

# terminal 2: website on http://localhost:5173
npm run dev
```

Open **http://localhost:5173**. The API prints `data=postgres guide=qwen` (or `guide=knowledge`) when everything is connected; you can also open http://localhost:3371/api/health.

### Step 10 (optional): Try it on a phone

The motion sensor only works on HTTPS pages. Expose the dev server through a tunnel:

```powershell
cloudflared tunnel --url http://localhost:5173
```

## Daily workflow

```powershell
# 1. start the database (option B only)
& "C:\Program Files\PostgreSQL\18\bin\pg_ctl.exe" -D "D:\Thesis\pgdata-project" -o "-p 5433" -l "D:\Thesis\pgdata-project\log.txt" start

# 2. terminal 1
npm run api

# 3. terminal 2
npm run dev
```

| Script | What it does |
|---|---|
| `npm run dev` | Vite dev server with hot reload; proxies `/api` to the API |
| `npm run build` | production build into `dist/` |
| `npm run preview` | serves the production build locally |
| `npm run api` | API with auto-restart when files in `api/routes`, `utils`, `db`, `config` or `middleware` change |
| `npm run api:install` | installs the API dependencies |
| `npm run media` | converts raw 360° recordings into web videos (see below) |
| `npm --prefix api run db:seed` | loads the initial data into an empty database |

## Preparing 360° media

The raw Insta360 exports (3840×1920, 60 fps, about 400 MB each) are **not stored in Git**. Only photos, floor plans and the character model in `source-media/` are committed. The web-ready videos in `public/media/video/` are committed and are all the tour needs.

To re-create the web videos, put the raw files back in `source-media/<floor>/` and run:

```powershell
npm run media                    # only encodes what is missing
npm run media -- --force         # re-encodes everything
npm run media -- --only=L11,L12  # selected points
```

If `ffmpeg` is not on `PATH`, point to it: `$env:FFMPEG="C:\path\to\ffmpeg.exe"; npm run media`.

Every point produces two H.264 files and a poster:

| Output | Resolution | Target | Typical size (61 s) |
|---|---|---|---|
| `video/<id>.mp4` | 3840×1920, 30 fps | desktops | ~20–37 MB |
| `video/<id>-m.mp4` | 2560×1280, 30 fps | phones, screens ≤ 1366 px, Data Saver | ~11–20 MB |
| `posters/<id>.jpg` | full frame | shown instantly while the video loads | ~0.3–0.5 MB |

Why these settings:

- **H.264** is decoded in hardware on practically every phone and browser, so it keeps the CPU, battery and heat low on the visitor's device. AV1 and HEVC give smaller files but fall back to slow software decoding on many phones.
- A light **denoise** (`hqdn3d`) removes camera sensor noise, which was most of the bitrate in these tripod shots, at no visible cost.
- **`-preset slow`, CRF 27–28, 2-second keyframes and `+faststart`** keep the files small and let playback start before the download finishes.
- The viewer (`src/utils/device.js`) picks the lighter file on phones and falls back to the full one if a `-m` file is missing. Videos also pause while the browser tab is hidden.

Adding a new point: add it to `SOURCES` in `scripts/prepare-media.mjs`, run `npm run media`, then add a row to the `locations` table.

## Editing tour content

All tour content lives in PostgreSQL and can be edited in pgAdmin without touching code:

| Table | Holds |
|---|---|
| `campus` | campus name and site (one row) |
| `floors` | floor name, plan image and size, entry point |
| `locations` | each point: name, summary, media, plan position, initial view, hotspots |
| `pois` | info markers shown inside a location |
| `campus_knowledge` | extra facts for the guide, per location or campus-wide (`location_id` NULL) |

Hotspots are stored in `locations.hotspots` as JSON with `u`/`v` fractions of the 360° frame (`u` 0 = left edge, `v` 0 = top):

```json
[
  { "type": "nav",  "target": "L13", "label": "Lift lobby", "u": 0.44, "v": 0.6 },
  { "type": "nav",  "target": "L45", "label": "Take the lift to Floor 4", "u": 0.6, "v": 0.6, "floorChange": true },
  { "type": "info", "poi": "l11-reception", "u": 0.52, "v": 0.53 }
]
```

`plan_up` is the `u` value that faces the top of the floor plan; it drives the view cone on the map. Reload the browser after an edit.

<details>
<summary>Location map</summary>

| Code | Floor | Place | Media | Links to |
|---|---|---|---|---|
| L.B | Semi Basement | Entrance from the parking area | photo | L.B.2 |
| L.B.2 | Semi Basement | Entrance area, directory, security desk | 360° video | L.B, L.B.1 |
| L.B.1 | Semi Basement | SB lift lobby | 360° video | L.B.2, lift → L.1.3, L.4.5 |
| L.1.1 | Floor 1 | Entrance from the mall corridor | 360° video | L.1.2, L.1.3 |
| L.1.2 | Floor 1 | Reception area | 360° video | L.1.1, L.1.3 |
| L.1.3 | Floor 1 | Floor 1 lift lobby | 360° video | L.1.2, lift → L.B.1, L.4.5 |
| L.4.5 | Floor 4 | Floor 4 lift lobby | 360° video | L.4.4, lift → L.1.3 |
| L.4.4 | Floor 4 | West atrium (info: LKC library, Admissions room) | 360° video | L.4.5, L.4.11 |
| L.4.6 | Floor 4 | Hall, west side (info: Admissions room) | 360° video | L.4.11 |
| L.4.11 | Floor 4 | Main hall with stage | 360° video | L.4.7, L.4.10, L.4.6, L.4.4, L.4.1 |
| L.4.7 | Floor 4 | Tribune stairs | 360° video | L.4.11 |
| L.4.10 | Floor 4 | In front of the glass lounge (info: BINUS Support) | 360° video | L.4.11, L.4.7, L.4.2 |
| L.4.2 | Floor 4 | East corridor, meeting rooms | 360° video | L.4.10 |
| L.4.1 | Floor 4 | Terrace | 360° video | L.4.11 |

L.4.3 is crossed out on the floor plan and is not part of the tour. L.4.8 and L.4.9 (inside the Admissions room) were removed on 9 Dec 2026; their videos are still in `public/media/video/` but unused. Existing databases: apply `npm --prefix api run db:migrate -- 2026-12-09-revisi-lantai-4.sql`, then `2026-12-11-admisi-lkc-binus-support.sql` (Admissions room, LKC and BINUS Support texts).
</details>

## API reference

Base URL in development: `http://localhost:3371` (the `PORT` in `api/.env`; without it the API falls back to 3000)

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Database status and guide mode |
| GET | `/api/tour` | Campus, floors, locations and POIs in one call (used by the frontend) |
| GET | `/api/floors` | All floors |
| GET | `/api/locations?floor_id=floor-1` | Locations, optionally filtered by floor |
| GET | `/api/locations/:id` | One location |
| GET | `/api/pois?location_id=L12` | Points of interest, optionally per location |
| GET | `/api/guide/status` | `{ mode: "qwen" \| "knowledge", model }` |
| POST | `/api/guide/chat` | Ask the guide about a location |

Example:

```bash
curl -X POST http://localhost:3371/api/guide/chat \
  -H "Content-Type: application/json" \
  -d '{"locationId":"L12","message":"Where is the reception?","history":[]}'
```

```json
{ "reply": "The BINUS reception desk is ...", "source": "qwen" }
```

Validation: `locationId` must match `^[A-Za-z0-9_-]{1,40}$` (an unknown id returns 404), `message` must be 1–500 characters, and the request body is limited to 32 KB. `history` is optional: only `user`/`assistant` entries are kept, each cut to 1000 characters, and the last 6 are sent to Qwen. `source` is `"qwen"` or `"knowledge"` (used when Qwen is off or fails). The `id`, `floor_id` and `location_id` parameters of the tour endpoints use the same id pattern.

## Building and deploying

```powershell
npm run build      # outputs dist/
npm run preview    # check the build locally
```

### Free online deployment (current setup)

The public demo runs on free plans only (no credit card), so it stays online when the development laptop is off:

| Part | Host | Notes |
|---|---|---|
| Frontend + 360° videos | **GitHub Pages** | `.github/workflows/deploy-pages.yml` builds on every push to `main` with `VITE_BASE=/<repo>/` and `VITE_API_BASE` from the repository variable `API_BASE`. Pages serves the videos with range requests and CORS. |
| API (Express) | **Vercel** (Hobby, serverless) | Project root `api/`: `api/app.js` is the Express app, `api/api/index.js` exports it as one serverless function and `api/vercel.json` routes every path to it (region `sin1`). Locally `server.js` still runs the same app with `app.listen`. |
| Database | **Neon** (free PostgreSQL) | `DATABASE_URL=postgresql://...?sslmode=require`; load it with `schema.sql`, then `db:seed`. |
| AI guide | **Groq** (free tier, OpenAI-compatible) | Hosted Qwen3 (`qwen/qwen3.8-27b`, `QWEN_REASONING_EFFORT=none`). The laptop cannot run in the cloud, so the online demo uses this instead of local Ollama; the code is the same, only the `QWEN_*` variables differ. |

All public-file paths (`/media/...`, `/logos/...`) go through `src/utils/asset.js`, which adds the base path, so the same build works at `/` locally and at `/campus-virtual-tour/` on Pages.

### Self-hosted setup

1. **Frontend:** deploy `dist/` to any static host (GitHub Pages, Vercel, Netlify, Cloudflare Pages, Nginx); set `VITE_BASE` when the site is not at the domain root.
2. **Videos:** serve `public/media/video/` from a host that supports HTTP range requests and sends `Access-Control-Allow-Origin` (the viewer loads videos with `crossOrigin="anonymous"` for WebGL).
3. **API:** run `npm --prefix api start` on a Node host with the `api/.env` values set as environment variables, and set `CORS_ORIGINS` to the frontend origin.
4. **Database:** any managed PostgreSQL; run `schema.sql`, then `db:seed`. `DATABASE_URL` can replace the separate `DB_*` variables.
5. **Frontend → API:** set `VITE_API_BASE=https://your-api-host` before `npm run build`.
6. Serve the site over **HTTPS** so the phone motion sensor works.

## Troubleshooting

| Symptom | Fix |
|---|---|
| "Data tur belum bisa dimuat" on the intro page | The API or PostgreSQL is not running. Start both and press **Coba lagi**. Check http://localhost:3371/api/health. |
| `password authentication failed` | Wrong `DB_PASSWORD` in `api/.env`. |
| `database "campus-virtual" does not exist` | Repeat step 5. |
| `pg_isready` prints `no response` | The project server is stopped; start it with `pg_ctl ... start` (step 4). |
| `db:seed` says the database already has locations | Expected; it protects your edits. Use `-- --force` only to reset. |
| The guide answers but never uses Qwen | Check that Ollama is running (`ollama list`) and that `QWEN_BASE_URL` is set; the first answer can take a while as the model loads. |
| `npm run media`: "is in use" | A browser or the dev server is streaming that video. Close the tour and run the command again. |
| The motion sensor button does nothing | It only works over HTTPS (step 10) and, on iOS, after allowing motion access. |

## Security notes

- Secrets live only in `api/.env` and `.env`, which Git ignores; only the `.env.example` templates are committed.
- Only `VITE_*` variables reach the browser; never put passwords or API keys there.
- All SQL is parameterized (`api/db/repository.js`).
- API input is validated, the body size is capped, and CORS is restricted to `CORS_ORIGINS`.
- The guide's prompt limits Qwen to the database context of the active location.

## Roadmap

- [x] 360° viewer with hotspots, floor plan and lift navigation
- [x] Semi Basement, Floor 1 and Floor 4 content
- [x] PostgreSQL schema, seed data and REST API
- [x] 3D fairy guide with contextual speech bubbles
- [x] Qwen integration with knowledge-base fallback
- [x] Optimized H.264 media pipeline with a mobile tier
- [ ] Functional testing of every point and hotspot
- [ ] Usability and user experience evaluation
- [x] Production deployment (GitHub Pages + Vercel + Neon + Groq)

---

**Author:** [rixxz142](https://github.com/rixxz142)
**Institution:** BINUS University @Bandung, Paskal
**Status:** thesis project, private repository. All rights reserved.
