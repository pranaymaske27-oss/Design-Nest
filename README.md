# Design Nest — Photograph. Imagine. Design.

Full-stack AI-powered interior design platform built with React, TypeScript, Tailwind CSS, Three.js WebGL, Express, SQLite, and the Google Gemini API (`@google/genai`).

## Features

- **Room Image Upload & Live Camera Capture**: Upload JPEG/PNG/WEBP photographs or capture directly with browser `MediaDevices.getUserMedia` (front/rear camera switching, retake, and privacy-controlled deletion).
- **Gemini Vision Room Analysis**: Structured architectural inspection (room category, walls, floor, ceiling, doors/windows, lighting, existing furniture, dominant color swatches, and design opportunities). Never fabricates exact room measurements from a single 2D photograph; prompts for user-entered dimensions.
- **AI Interior Design Generator**: Generates tailored design concepts across 10 interior styles (*Modern Minimalist, Scandinavian, Luxury Classic, Industrial, Bohemian, Japandi, Contemporary, Traditional Indian, Modern Indian, Mid-Century Modern*) with 3 palette variations, layered lighting specs, 2D floor plan, 3D scene configuration, and INR (₹) budget estimates.
- **Interactive 2D Floor Planner**: Editable room dimensions, draggable doors and windows, draggable/resizable/rotatable furniture blocks, snap-to-grid, and one-click Sync to 3D Room.
- **Interactive 3D Room Visualization (Three.js)**: Composite procedural 3D furniture models (`THREE.Group`), procedural PBR floor & fabric textures, `OrbitControls`, `TransformControls` (move, rotate, scale), wall/floor material switchers, lighting presets, smooth damped camera presets, fullscreen mode, PNG snapshot capture, and scene persistence.
- **Smart Furniture Catalog & INR Budget Estimator**: 10 furniture categories with transparent sample-estimate labeling, plus a 7-category INR (₹) renovation calculator with budget-limit warnings and printable reports.
- **AI Design Chat Assistant**: Context-aware Gemini design advisor that executes live structured commands on the 3D room (e.g., wall paint color, flooring material, lighting mood, furniture filter).
- **JWT Authentication & Role-Protected Admin Console**: `scrypt` password hashing, in-memory Bearer JWT sessions, first-run Admin Passcode claim, user management, catalog management, and AI request monitoring.

## Project Structure

```text
design-nest/
├── frontend/
│   ├── index.html
│   └── src/
│       ├── assets/images/        # Architectural showcase & sample room imagery
│       ├── components/           # Pages & studio workflow UI components
│       ├── context/              # React state & live 3D/2D synchronization
│       ├── services/             # Typed REST API client (in-memory Bearer JWT)
│       ├── three/                # Three.js PBR room viewer & procedural furniture
│       ├── App.tsx
│       ├── index.css
│       ├── main.tsx
│       └── types.ts
├── backend/
│   ├── app/
│   │   ├── core/auth.ts          # JWT & scrypt authentication middleware
│   │   ├── database/db.ts        # SQLite connection & relational schema
│   │   ├── database/seed.ts      # 10 interior styles & furniture catalog seed
│   │   └── services/gemini.ts    # Gemini Vision, Concept Generator & Chat AI
│   └── server.ts                 # Express REST API & Vite dev/prod server
├── data/                         # Persistent SQLite database file
├── uploads/                      # Uploaded & camera-captured room images
├── .env.example
├── metadata.json
├── package.json
├── tsconfig.json
└── vite.config.ts
```

## Quick Start

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables (see `.env.example`):
   - `GEMINI_API_KEY`: Server-side Google Gemini API key
   - `ADMIN_PASSCODE` (optional): Server-side passcode for Admin Console access (if unset, use the first-run claim form inside Admin Console)
3. Start the full-stack server on port 3000:
   ```bash
   npm run dev
   ```
4. Build for production & run:
   ```bash
   npm run build
   npm start
   ```

## REST API Summary

- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `PUT /api/auth/profile`
- `GET /api/auth/admin-status`, `POST /api/auth/admin-claim`, `POST /api/auth/admin-login`
- `POST /api/rooms/upload`, `POST /api/rooms/capture`, `POST /api/rooms/sample`, `POST /api/rooms/analyze`, `GET /api/rooms`, `DELETE /api/rooms/:id`
- `POST /api/designs/generate`, `GET /api/designs`, `GET /api/designs/:id`, `PUT /api/designs/:id`, `DELETE /api/designs/:id`
- `GET /api/styles`, `GET /api/furniture`, `POST /api/recommendations`
- `POST /api/budget/calculate`, `GET /api/budgets`
- `GET /api/chat`, `POST /api/chat`
- `GET /api/admin/stats`, `GET /api/admin/users`, `PUT /api/admin/users/:id/role`, `POST /api/admin/styles`, `POST /api/admin/furniture`, `DELETE /api/admin/furniture/:id`
