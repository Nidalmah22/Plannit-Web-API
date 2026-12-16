# PLANNIT — Production-Ready Frontend & AI Chat API

**PLANNIT** is a responsive, bilingual (**English LTR / Arabic RTL**) AI-powered event planning web application featuring dual **Light Mode** & **Cosmic Space Dark Mode**, a **Smart Bilingual Fuzzy Search** engine, and dedicated **Customer** & **Provider Studio** workflows.

---

## Key Features

- **Responsive Across All Screens**: Mobile-first (`100dvh`, safe-area bottom navigation, zero horizontal overflow) + Tablet & Desktop (`Sidebar` layout, multi-column responsive grids, split-screen login showcase).
- **Dual Visual Themes**:
  - **Light Mode**: Clean crisp white & royal purple (`#6036de` / `#8c3ddd`) identity.
  - **Cosmic Space Dark Mode**: Deep obsidian-violet-magenta gradients with twinkling starfield, orbital accents, and transparent glowing brand logos.
- **Full Bilingual Support (EN / AR)**: Persistent language toggle with automatic `dir="rtl"` / `dir="ltr"`, localized catalog data, and paired typography (`Plus Jakarta Sans` + `Cairo`).
- **Smart Fuzzy Search** (`src/utils/smartSearch.js`): Handles Arabic normalization (`أ/إ/آ` → `ا`, `ة` → `ه`, `ى` → `ي`, `ال`), English/Arabic typos (Damerau-Levenshtein + subsequence), and event synonyms.
- **Zero Dead Buttons**: Every interactive control is wired end-to-end — Auth (Sign In, Sign Up, Forgot Password, Social Demo OAuth, Protected Routes), Global Search, Notifications, Service Details, Availability Booking Requests, Saved List & Action Menus, Profile Settings & Logout, Provider Studio (Add/Pause/Delete Services, Accept/Decline Requests), and AI Planner Chat (Quick Templates, Image Attachment, Voice Dictation, Latest Services Picker, Live API + automatic Demo fallback).

---

## Project Structure

```text
plannit/
├── public/
│   ├── icon.png                 # App & browser favicon
│   └── manifest.json            # PWA manifest for mobile Add-to-Home-Screen
├── src/
│   ├── assets/
│   │   ├── logo1.png            # Login brand logo (transparent PNG)
│   │   ├── logo2.png            # AI Chat header logo (transparent PNG)
│   │   └── logo3.png            # Header & Sidebar logo (transparent PNG)
│   ├── components/
│   │   ├── AppShell.jsx         # Responsive Sidebar (desktop) + BottomNav (mobile)
│   │   ├── BottomNav.jsx        # Mobile bottom navigation bar
│   │   ├── CosmicBackdrop.jsx   # Space starfield & orbital decor
│   │   ├── ErrorBoundary.jsx    # Global runtime error recovery UI
│   │   ├── GlobalModals.jsx     # Smart Search, Service Details, Availability & Toasts
│   │   ├── HeaderActions.jsx    # Theme, Search & Interactive Notifications
│   │   ├── Icons.jsx            # Unified SVG icon set
│   │   ├── LanguageButton.jsx   # EN/AR toggle
│   │   └── ThemeButton.jsx      # Light / Cosmic Dark toggle
│   ├── context/
│   │   ├── AppDataContext.jsx   # Catalog, Saved, Bookings, Notifications, Provider state
│   │   ├── AuthContext.jsx      # Session & role management (Customer / Provider)
│   │   ├── LanguageContext.jsx  # Language + RTL/LTR persistence
│   │   └── ThemeContext.jsx     # Light / Cosmic Dark persistence
│   ├── data/
│   │   └── mockData.js          # Bilingual demo catalog & initial data
│   ├── i18n/
│   │   └── translations.js      # Complete EN & AR UI dictionary
│   ├── pages/
│   │   ├── Login.jsx            # Auth + Forgot Password + Account Type selector
│   │   ├── Home.jsx             # Cosmic AI Hero, Categories & Featured Services
│   │   ├── Explore.jsx          # Filterable catalog with Smart Fuzzy Search
│   │   ├── Saved.jsx            # Synced saved services, filters & action menu
│   │   ├── Dashboard.jsx        # Customer Account, Bookings & Profile Settings
│   │   ├── ProviderDashboard.jsx# Provider Studio: Listings & Client Requests
│   │   └── Chat.jsx             # AI Planner Chat with Live API + Demo fallback
│   ├── services/
│   │   └── api.js               # Centralized backend API layer
│   ├── utils/
│   │   ├── images.js            # Inline cosmic SVG fallback (offline-safe)
│   │   └── smartSearch.js       # Bilingual fuzzy & synonym search engine
│   ├── App.jsx                  # Routes + ProtectedRoute / PublicOnlyRoute
│   ├── main.jsx                 # App root & providers
│   └── index.css                # Tailwind layers + cosmic theme utilities
├── server/
│   ├── main.py                  # FastAPI proxy for AI Chat (/api/chat, /api/health)
│   ├── requirements.txt
│   └── .env.example
├── API_CONTRACT.md              # Backend integration contract for the engineering team
├── .env.example
├── package.json
├── tailwind.config.js
└── vite.config.js
```

---

## Getting Started (Frontend)

### Prerequisites
- Node.js `18+` (tested on Node `20+` and `26`)

### Run Locally
```bash
npm install
cp .env.example .env      # Optional (defaults to http://localhost:8000)
npm run dev
```
Open `http://localhost:5173`.
> **Windows PowerShell tip**: If script execution is restricted, run `npm.cmd install` and `npm.cmd run dev`. Note that `package.json` uses `@rollup/wasm-node` so Vite builds reliably even on Windows machines with Smart App Control enabled.

### Production Build
```bash
npm run build
npm run preview
```

---

## Running the Optional AI Chat Backend (FastAPI)

The frontend Chat works immediately in **Demo Mode** when the backend is offline, and automatically switches to **Live API** when the FastAPI server is running:

```bash
cd server
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS / Linux:
# source .venv/bin/activate

pip install -r requirements.txt
copy .env.example .env
# Edit server/.env and add your real GROQ_API_KEY
uvicorn main:app --reload --port 8000
```

> **Security**: Never commit `.env` or `server/.env`. Both are already ignored in `.gitignore`. See `API_CONTRACT.md` for full backend integration specs.
