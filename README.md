# ContentStudio AI — Instagram Content Automation Platform

**ContentStudio AI** is a full-stack AI-powered workspace for creating, designing, organizing, and exporting high-resolution **Instagram Carousels** and copy-paste **AI Reel Prompts** using **React 19**, **FastAPI**, **PostgreSQL**, **Pillow**, **Google Gemini**, and **OpenAI**.

> Everything runs from a **single multi-target [`Dockerfile`](./Dockerfile)** orchestrated by **[`docker-compose.yml`](./docker-compose.yml)** — start the database, backend API, migrations, and frontend UI with **one command**.

---

## Key Features

- **Profile-Based Niche & Smart Topic Bank** — Save niches in Profile & Settings, batch-generate unique Instagram topics (`10 / 20 / 30 / 50`), auto-select an unused topic during creation, prevent duplicate posts, and mark topics `used` only after a successful generation & DB save.
- **3 Content Creation Modes** (`/create`):
  1. **Generate Both *(Recommended)*** — Generates & saves an Instagram Carousel, then uses its actual slides/caption/CTA as context to create a **complementary** AI Reel Prompt linked via `original_post_id`. Includes **partial-success recovery** (if the Reel Prompt fails, the carousel stays saved and you can retry only the missing prompt — zero duplicate carousels).
  2. **Instagram Carousel** — Generates structured multi-slide carousels (`3–10` slides) saved as `draft`.
  3. **AI Reel Prompt** — Generates copy-paste-ready video-generation prompts (`15 / 30 / 45 / 60s`, 5 visual styles, `English / Hindi / Hinglish`, `9:16 / 16:9 / 1:1`) with full scene breakdowns, camera cues, voiceover, audio direction, and negative instructions. *(Text prompts only — no internal video generation or Veo/FFmpeg dependency.)*
- **Unified 3-Step Carousel Studio** (`/studio/:postId`):
  - **1. Write** — Edit title, topic, hook, caption, CTA, hashtags, and linked AI Reel Prompts.
  - **2. Visuals & Design** — Canva-inspired live preview with per-slide template overrides (`7` Pillow templates), typography controls, safe margins, Brand Kit colors, **AI background generation** (OpenAI / Gemini), **manual image upload**, `Background Prompts` (text-free + JSON import), and `Poster Prompts` (all-in-one bulk copy). Toggle text overlay and background image per slide independently.
  - **3. Export** — High-resolution `1080×1080` (`1:1`), `1080×1350` (`4:5`), and `1080×1920` (`9:16`) **PNG / JPG (95%)** slides or full **ZIP archives** with `caption.txt`.
- **Direct AI Posters** (`/direct-posters`) — Copy bulk poster prompts for external AI tools, upload finished posters/ZIPs, and keep them organized per post.
- **AI Reel Prompts Library** (`/reel-prompts`) & **Generate from Existing Posts** — Generate multiple Reel Prompt versions from any saved carousel in the Library or Studio, edit text inline, copy, regenerate, or delete.
- **Content Library & Post-Wise Gallery** (`/library`) — Grid/list views, search, status/provider/date filters, sort, live preview modal, duplicate, delete, and a post-wise image gallery.
- **Post Lifecycle & Scheduling Foundation** — Tracks `draft → approved → scheduled → published / failed` in PostgreSQL (ready for future background auto-publishing).
- **Global Search (`Ctrl+K`) & Dark/Light Theme** — Persisted theme + Default Brand Kit settings.

---

## System Architecture

```mermaid
flowchart LR
    U["Browser (localhost:5173)"] --> NGX["Nginx Container<br/>(Dockerfile target: frontend)"]

    subgraph DC["Docker Compose Network"]
        NGX -->|"Static SPA"| UI["React 19 + Vite 8 + Tailwind v4"]
        NGX -->|"/api/* , /media/* , /health"| API["FastAPI Backend :8001<br/>(Dockerfile target: backend)"]
        API --> SVC["Services Layer<br/>AIProvider · ReelPromptService<br/>ImageProvider · Pillow Renderer · Export"]
        SVC --> DB[("PostgreSQL 16 :5432<br/>Volume: instagram_pgdata")]
        SVC --> MEDIA[("Media Volume<br/>./media:/app/media")]
    end

    SVC -->|"Backend API Keys Only"| AI["Google Gemini API<br/>OpenAI API"]
```

- **Same-origin API proxying**: In Docker, Nginx serves the compiled React SPA on port `5173` and proxies `/api/*`, `/media/*`, `/health`, and `/db-health` directly to `http://backend:8001` (with generous timeouts for AI calls and `50 MB` uploads for bulk ZIPs).
- **Security**: AI API keys (`GEMINI_API_KEY`, `OPENAI_API_KEY`) stay strictly on the FastAPI backend and are never exposed to React.

---

## Complete Web App Flow

```mermaid
flowchart TD
    A["Profile & Settings (/settings)"] -->|"1. Add Niche + Generate Topics"| B[("PostgreSQL: niches & topics")]
    B -->|"2. Auto-pick unused topic"| C["Create Content (/create)"]

    C -->|"Mode: Carousel"| D["POST /api/v1/content/generate"]
    C -->|"Mode: Generate Both (Recommended)"| E["POST /api/v1/reel-prompts/generate-both"]
    C -->|"Mode: AI Reel Prompt"| F["POST /api/v1/reel-prompts/generate"]

    D --> G["Save Carousel (draft)"]
    G --> H["Mark Topic Used"]
    H --> I["3-Step Studio (/studio/:postId)"]

    E --> J["Save Carousel (draft) + Mark Topic Used"]
    J --> K{"Generate Complementary<br/>Reel Prompt"}
    K -->|"Success"| L["Combined Results (/results/:postId)<br/>Carousel + Linked Reel Prompt"]
    K -->|"Fail (Partial Success)"| M["Carousel Saved Safely<br/>+ Retry Reel Prompt Button"]
    M -->|"Retry only prompt (no duplicate)"| L

    F --> N["Save Standalone Prompt<br/>+ Mark Topic Used"]
    N --> O["Reel Prompts Library (/reel-prompts)"]

    I --> P["1. Write -> 2. Visuals & Design -> 3. Export"]
    P --> Q["PNG / JPG / Carousel ZIP + caption.txt"]

    R["Content Library (/library)"] -->|"Generate Reel Prompt"| L
    R -->|"Open / Preview / Duplicate"| I
    R -->|"Post-Wise Gallery"| S["Attached & Standalone Images"]
```

---

## Post Lifecycle State Diagram

```mermaid
stateDiagram-v2
    [*] --> draft : Generated / Imported / Duplicated
    draft --> approved : Review approved
    approved --> draft : Re-open for edits
    approved --> scheduled : Set future scheduled_at (UTC)
    approved --> published : Published manually / API
    approved --> failed : Publishing error
    scheduled --> approved : Cancel schedule
    scheduled --> draft : Move back to draft
    scheduled --> published : Publishing succeeded
    scheduled --> failed : Publishing failed
    failed --> draft : Revise post
    failed --> approved : Ready to retry
    failed --> scheduled : Reschedule
    published --> [*]
```

---

## Database ER Diagram

```mermaid
erDiagram
    niches ||--o{ topics : contains
    generated_posts ||--o{ topics : consumes
    generated_posts ||--o{ generated_images : attaches
    generated_posts ||--o{ reel_prompts : inspires

    niches {
        int id PK
        varchar name UK
        text description
        timestamptz created_at
        timestamptz updated_at
    }
    topics {
        int id PK
        int niche_id FK
        varchar title
        varchar status "unused | used"
        int generated_post_id FK "nullable"
        timestamptz created_at
        timestamptz used_at
    }
    generated_posts {
        int id PK
        varchar topic
        varchar title
        text hook
        json slides
        text caption
        json hashtags
        text call_to_action
        text image_style
        varchar provider_used
        varchar niche
        varchar audience
        varchar status "draft..failed"
        timestamptz scheduled_at
        timestamptz published_at
        text publish_error
        timestamptz created_at
        timestamptz updated_at
    }
    generated_images {
        int id PK
        int post_id FK "nullable"
        int slide_number "0=cover, 1..N=slide"
        varchar image_path
        text image_prompt
        varchar provider
        varchar style
        varchar aspect_ratio
        int width
        int height
        timestamptz created_at
    }
    reel_prompts {
        int id PK
        int original_post_id FK "nullable (ON DELETE SET NULL)"
        varchar topic
        text prompt
        int duration "15 | 30 | 45 | 60"
        varchar visual_style
        varchar language
        varchar aspect_ratio "9:16 | 16:9 | 1:1"
        varchar provider_used
        timestamptz created_at
        timestamptz updated_at
    }
```

---

## Quick Start (One-Command Docker Setup)

### Prerequisites
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (with Docker Compose v2)
- At least one AI API key: **Google Gemini** (`GEMINI_API_KEY`) and/or **OpenAI** (`OPENAI_API_KEY`)

### 1. Clone & Configure Environment
```bash
git clone <your-repo-url>
cd instagram_ai_automation

# Windows PowerShell:
Copy-Item .env.example .env
# macOS / Linux:
# cp .env.example .env
```

Edit `.env` and add your `POSTGRES_PASSWORD`, `GEMINI_API_KEY`, and/or `OPENAI_API_KEY`. *(Never commit `.env` — it is already listed in `.gitignore`.)*

### 2. Start Everything with One Command
```bash
docker compose up --build
```

Docker automatically:
1. Starts **PostgreSQL 16** (`instagram-postgres`, volume `instagram_pgdata`, host port `5435`).
2. Builds the **backend** target from `./Dockerfile`, waits until Postgres is healthy, runs `app.init_db` + all idempotent migrations (`add_post_status_fields`, `add_niches_and_topics`, `add_reel_prompts`), and starts **FastAPI** on port `8001`.
3. Builds the **frontend** target from the same `./Dockerfile` (Node 22 Vite build → Nginx 1.27 runtime) and starts the UI on port `5173`.

### 3. Open the App
| Service | URL |
|---|---|
| **Web App (React UI)** | http://localhost:5173 |
| **FastAPI Swagger Docs** | http://localhost:8001/docs |
| **API Health** | http://localhost:8001/health |
| **Database Health** | http://localhost:8001/db-health |
| **PostgreSQL (host access)** | `localhost:5435` |

### Useful Docker Commands
```bash
# Run detached in background
docker compose up --build -d

# View live logs
docker compose logs -f

# Stop containers (preserves database & media data)
docker compose down

# Stop and WIPE database volume (fresh reset)
docker compose down -v
```

---

## Local Development Setup (Without Docker for App Servers)

If you prefer hot-reload locally while keeping only Postgres in Docker:

```powershell
# 1. Start only PostgreSQL
docker compose up -d db

# 2. Backend setup & run
python -m venv venv
.\venv\Scripts\activate
pip install -r requirements.txt
python -m app.init_db
python -m app.migrations.add_post_status_fields
python -m app.migrations.add_niches_and_topics
python -m app.migrations.add_reel_prompts
uvicorn app.main:app --reload --port 8001

# 3. Frontend setup & run (new terminal)
cd frontend
npm install
npm run dev
```

---

## Environment Variables

Copy [`.env.example`](./.env.example) to `.env` and fill in your values:

| Variable | Default | Description |
|---|---|---|
| `POSTGRES_USER` | `postgres` | PostgreSQL username |
| `POSTGRES_PASSWORD` | — | PostgreSQL password |
| `POSTGRES_DB` | `instagram_ai` | PostgreSQL database name |
| `DATABASE_URL` | `...@localhost:5435/...` | Local dev DB URL (Docker Compose overrides host to `db:5432`) |
| `DEFAULT_AI_PROVIDER` | `gemini` | Default text provider (`gemini` or `openai`) |
| `GEMINI_API_KEY` | — | Google AI Studio API key |
| `GEMINI_MODEL` | `gemini-3.8-flash` | Primary Gemini text model |
| `GEMINI_FALLBACK_MODELS` | `gemini-3.8-flash,gemini-3.6-flash,gemini-3.1-flash-lite` | Automatic fallback order on `429`/`503`/`504`/timeout |
| `OPENAI_API_KEY` | — | OpenAI API key |
| `OPENAI_MODEL` | `gpt-4o-mini` | Primary OpenAI text model |
| `AI_REQUEST_TIMEOUT_SECONDS` | `45` | Per-model request timeout |
| `MEDIA_DIR` | `media` | Local directory for saved images (mounted in Docker) |
| `DEFAULT_IMAGE_PROVIDER` | `openai` | Default image provider (`openai` or `gemini`) |
| `GEMINI_IMAGE_MODEL` | `gemini-2.5-flash-image` | Primary Gemini image model |
| `OPENAI_IMAGE_MODEL` | `gpt-image-1-mini` | Primary OpenAI image model |

---

## Frontend Pages & Routes

| Route | Page | Purpose |
|---|---|---|
| `/` | Dashboard | Live metrics, post status breakdown, activity, quick actions |
| `/create` | Create Content | 3 modes: **Generate Both**, **Instagram Carousel**, **AI Reel Prompt** + smart topic selection |
| `/results/:postId` | Combined Results | Side-by-side saved Carousel + linked AI Reel Prompt(s) + partial-failure retry |
| `/studio/:postId` | 3-Step Studio | `?step=write`, `?step=design`, `?step=export` unified editor |
| `/reel-prompts` | AI Reel Prompts | Browse, search, filter, edit, copy, regenerate & delete Reel Prompts |
| `/direct-posters` | Direct Posters | Bulk direct-poster prompt pack + ZIP/image upload |
| `/library` | Content Library | Saved carousels (grid/list, filters, preview, duplicate, Reel Prompt trigger) + post-wise Gallery |
| `/settings` | Profile & Settings | Niche & Topic Bank management, Default Brand Kit, theme & API health |
| `/images` | AI Image Studio | Direct power-user access to AI image generation & uploads |
| `/templates` | Templates | Standalone Pillow template gallery & quick renderer |

---

## Backend REST API Reference

| Group | Method & Endpoint | Description |
|---|---|---|
| **Content** | `POST /api/v1/content/generate` | Generate & save carousel as `draft` (supports `topic_id`) |
| | `POST /api/v1/content/import` | Import manually generated JSON carousel as `draft` |
| | `GET /api/v1/content/` | List posts (`skip`, `limit`, `topic`, `provider`, `status`) |
| | `GET /api/v1/content/{post_id}` | Fetch single post |
| | `PATCH /api/v1/content/{post_id}` | Update post copy/slides |
| | `PATCH /api/v1/content/{post_id}/status` | Transition status (`draft` → `approved` → `scheduled` → `published` / `failed`) |
| | `POST /api/v1/content/{post_id}/duplicate` | Duplicate post as a new draft |
| | `POST /api/v1/content/{post_id}/generate-reel-prompt` | Generate a linked AI Reel Prompt from an existing carousel |
| | `DELETE /api/v1/content/{post_id}` | Delete post (`reel_prompts.original_post_id` set to `NULL`) |
| **Reel Prompts** | `POST /api/v1/reel-prompts/generate` | Generate standalone AI Reel Prompt |
| | `POST /api/v1/reel-prompts/generate-both` | Generate Carousel + complementary Reel Prompt (with partial-success recovery) |
| | `GET /api/v1/reel-prompts/` | List/filter prompts (`original_post_id`, `search`, `visual_style`, `aspect_ratio`, `provider`) |
| | `GET /api/v1/reel-prompts/{prompt_id}` | Fetch single prompt |
| | `PATCH /api/v1/reel-prompts/{prompt_id}` | Edit prompt text or metadata |
| | `DELETE /api/v1/reel-prompts/{prompt_id}` | Delete prompt |
| **Niches & Topics** | `GET / POST /api/v1/niches/` | List or create niches |
| | `PATCH / DELETE /api/v1/niches/{niche_id}` | Edit or delete a niche |
| | `GET /api/v1/niches/{niche_id}/topics` | List topics (`status=unused\|used`) |
| | `POST /api/v1/niches/{niche_id}/generate-topics` | Batch-generate unique AI topics (`10/20/30/50`) |
| **Images** | `GET /api/v1/images/styles` | Available image styles & aspect ratios |
| | `POST /api/v1/images/generate` | Generate single AI image |
| | `POST /api/v1/images/generate-carousel` | Generate cover + slide images |
| | `POST /api/v1/images/upload` & `/upload-bulk` | Manual image or bulk ZIP upload |
| | `GET /api/v1/images/post/{post_id}/zip` | Download raw attached images as ZIP |
| | `GET / DELETE /api/v1/images/{image_id}` | Fetch or delete image |
| **Render & Export** | `GET /api/v1/render/options` | Templates, dimensions & fonts |
| | `POST /api/v1/render/slide` & `/carousel` | Render high-res Pillow PNG previews |
| | `POST /api/v1/export/slide` & `/carousel-zip` | Export PNG/JPG or full ZIP with `caption.txt` |
| **Health** | `GET /health` & `GET /db-health` | Service and PostgreSQL health checks |

---

## Project Structure

```text
instagram_ai_automation/
├── Dockerfile                  # Single multi-target Dockerfile (backend + frontend)
├── docker-compose.yml          # One-command stack: db + backend + frontend
├── docker/
│   ├── entrypoint.sh           # Runs init_db + idempotent migrations + Uvicorn
│   └── nginx.conf              # Serves React SPA + proxies /api, /media, /health
├── .env.example                # Safe environment variable template
├── .dockerignore
├── .gitignore
├── requirements.txt
├── app/
│   ├── main.py                 # FastAPI app, CORS, routers, /media static mount
│   ├── config.py               # Pydantic settings (.env loader)
│   ├── database.py             # SQLAlchemy engine & SessionLocal
│   ├── init_db.py              # Imports all models & creates tables
│   ├── migrations/             # Idempotent SQL schema migrations
│   ├── models/                 # GeneratedPost, GeneratedImage, Niche, Topic, ReelPrompt
│   ├── schemas/                # Pydantic v2 request/response schemas
│   ├── routers/                # content, reel_prompts, niches, images, render, export
│   └── services/               # AIProvider, Gemini/OpenAI, Pillow renderer, export, storage
└── frontend/
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── App.jsx             # React Router routes
        ├── layouts/            # AppLayout, Sidebar, TopNav
        ├── pages/              # Dashboard, Create, CombinedResults, Studio, ReelPrompts, Library, DirectPosters, Settings
        ├── components/         # ui/, content/, editor/, reel/, profile/, dashboard/
        ├── services/           # Axios API clients
        ├── store/              # Zustand stores (UI, Brand Kit, Editor, Toasts)
        ├── data/               # Options & presets
        └── utils/              # Schemas, prompt builders, formatters, constants
```

---

## Troubleshooting

- **Gemini `429 RESOURCE_EXHAUSTED` (Free Tier Quota)**: Free-tier keys have low daily limits on flagship text models and image models. Set `GEMINI_MODEL=gemini-3.1-flash-lite` (higher RPD), switch provider to `openai`, or use the built-in **Prompt / Import JSON** and **Direct Posters** copy-paste workflows.
- **Database already exists from local setup**: `docker-compose.yml` preserves the existing `instagram_pgdata` volume name and runs only `CREATE TABLE IF NOT EXISTS` / idempotent `ALTER TABLE` migrations on startup — your existing data stays intact.
- **Check backend startup / migrations**: Run `docker compose logs -f backend`.

---

## Roadmap (Optional Future Enhancements)
- Automatic scheduled Instagram publishing via **Celery + Redis + Instagram Graph API** (the database status/scheduling foundation is already in place).
- Frontend route-level code splitting for smaller initial bundle sizes.
