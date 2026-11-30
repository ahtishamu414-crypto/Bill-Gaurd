# GRIDWISE AI (Bill Guard)

> **Understand Your Energy. Control Your Future.**  
> An intelligent 3D energy digital twin, Pakistani DISCO tariff engine, AI bill scanner, and solar ROI advisor built to protect households and small businesses from Pakistan's **200-unit Protected Limit cliff**.

---

## Why GRIDWISE AI?

In Pakistan, crossing **200 units/month** even once removes **Protected Consumer** status for **6 consecutive billing cycles** and jumps electricity rates from **PKR 10.54–13.01/kWh** to **PKR 22.44–47.20/kWh** across progressive slabs plus FPA, QTR, FC surcharge, electricity duty, PTV fee, and 18% GST.

**GRIDWISE AI** gives households and small businesses real-time visibility, OCR bill/meter extraction, proactive WhatsApp slab alerts, deterministic what-if simulations, and city-specific solar sizing in both **English and Urdu (RTL)**.

---

## Key Features

- **3D Energy Digital Twin**: Interactive React Three Fiber home & commercial shop scenes (`SmartHome3D`, `SolarEnvironment3D`, `EnergyOrb3D`) reacting to live load, solar output, battery SOC, and load-shedding state.
- **Verified NEPRA Tariff Engine (`src/config/tariffs.ts` & `src/engine/energyEngine.ts`)**:
  - Supports **LESCO, IESCO, K-Electric, MEPCO, FESCO, and GEPCO**.
  - Models **A-1a(01) Protected (≤200 u)**, **Non-Protected progressive slabs**, **A-2(01) Commercial**, FPA, QTR, FC surcharge, electricity duty, PTV fee, and 18% GST.
  - Includes a **NEPRA Tariff Sources & Verification** panel on the Meter & Bills page.
- **Real Meter & Bill Scanner (`src/utils/billScanner.ts`)**:
  - **Primary**: Vision LLM (`POST /api/scan-bill`) with strict `zod` schema validation.
  - **Fallback**: Canvas-preprocessed **Tesseract.js OCR** tuned for Pakistani multi-column LESCO/DISCO & net-metering (`IMP (O)` / `IMP (P)`) bills, with an editable confirmation card.
- **Tool-Calling What-If AI Assistant (`src/pages/AssistantPage.tsx` & `src/engine/assistantTools.ts`)**:
  - Grounded tool calls (`calculate_bill`, `simulate_appliance_change`, `solar_sizing`, `compare_setups`) so the LLM never invents bill figures.
  - Supports **English & Urdu**, Web Speech API voice input, Before/After savings cards, and inline Recharts comparisons.
- **AI Anomaly Detection (`src/engine/anomaly.ts`)**:
  - Rolling **Z-Score & IQR** spike detection, faulty compressor/appliance detection, and overnight standby alerts with interactive **"Why flagged?"** explanations.
- **200-Unit WhatsApp Slab Guard (`src/utils/whatsappGuard.ts`)**:
  - Configurable threshold (`170–199` units) that computes the exact PKR penalty of crossing 200 units and dispatches via **Meta WhatsApp Cloud API** (`/api/alerts/whatsapp`) or a 1-click `wa.me` fallback.
- **Live Solar Irradiance & Impact Summary (`src/utils/solarIrradiance.ts`, `src/pages/ImpactPage.tsx`)**:
  - Fetches live solar radiation from **Open-Meteo** for 7 Pakistani cities (6-hour `localStorage` cache + static offline fallback).
  - Dedicated **Impact** page showing monthly PKR savings, solar payback years, annual CO₂ avoided, and WhatsApp/PDF export.
- **Real Auth + 1-Click Demo (`src/context/AuthContext.tsx` & `server/authRoutes.js`)**:
  - Supports **Supabase Auth + Postgres** (`supabase/schema.sql`), **Express `scrypt`-hashed backend auth** with 6-digit Forgot/Reset Password, and a single 1-click Demo Account (`ahmed@gridwise.pk` / `demo123`).
- **Installable Offline-Ready PWA**: `public/manifest.webmanifest` + `public/sw.js` service worker, Easy View mode, Reduced Motion support, and full **EN / اردو (RTL)** translations.

---

## System Architecture

```mermaid
flowchart LR
  UI["React 18 + TypeScript + Three.js PWA"] --> Engine["energyEngine.ts + anomaly.ts + tariffs.ts"]
  UI --> Proxy["Express /api Proxy (CORS, Rate Limit, 5MB Limit)"]
  Proxy --> Vision["Vision LLM Bill Scanner + Zod + Tesseract OCR"]
  Proxy --> Tools["Tool-Calling Assistant (calculate_bill, solar_sizing)"]
  Proxy --> Auth["scrypt Auth & Password Reset / WhatsApp Cloud API"]
  UI --> Meteo["Open-Meteo Live Solar Irradiance (6h Cache + Fallback)"]
  UI --> Supa["Supabase Auth & Postgres (Optional)"]
```

---

## Project Structure

```text
├── public/                 # PWA manifest, service worker, icons, 3D house.glb
├── server/                 # Node + Express backend proxy (zero keys in frontend)
│   ├── index.js            # /api/scan-bill, /api/assistant, /api/alerts/whatsapp
│   ├── authRoutes.js       # /api/auth/* (scrypt hashing, forgot/reset password)
│   ├── engineTools.js      # Deterministic DISCO & solar tools for LLM calls
│   └── .env.example        # Server environment template
├── src/
│   ├── config/tariffs.ts   # Single configurable NEPRA tariff & surcharge source
│   ├── context/            # AuthContext & EnergyContext
│   ├── engine/             # energyEngine.ts, anomaly.ts, assistantTools.ts, __tests__/
│   ├── pages/              # Overview, Appliances, Meter & Bills, Solar, Optimization, Impact, Assistant, Login
│   ├── components/         # 3D scenes, GlassCard, Motion, AnimatedNumber, TariffSourcesPanel
│   └── utils/              # billScanner.ts, solarIrradiance.ts, whatsappGuard.ts, celebrate.ts
├── supabase/schema.sql     # Postgres tables (users, readings, bills) + RLS policies
└── .env.example            # Frontend Supabase environment template
```

---

## Quick Start

### 1. Install Dependencies
```bash
npm install
npm --prefix server install
```

### 2. Configure Environment Variables (Optional)
- **Frontend (`.env` from `.env.example`)** — only needed if using Supabase:
  ```env
  VITE_SUPABASE_URL=
  VITE_SUPABASE_ANON_KEY=
  ```
- **Backend (`server/.env` from `server/.env.example`)** — enables live Vision AI, LLM tool calling, and automated WhatsApp API:
  ```env
  PORT=3001
  LLM_API_KEY=
  LLM_BASE_URL=https://api.openai.com/v1
  LLM_MODEL=gpt-4o-mini
  LLM_VISION_MODEL=gpt-4o-mini
  WHATSAPP_TOKEN=
  WHATSAPP_PHONE_ID=
  ```
  *(Without API keys, the app automatically falls back to preprocessed Tesseract OCR, local deterministic engine tools, local hashed auth, and 1-click `wa.me` alerts.)*

### 3. Run Locally
```bash
# Terminal 1: Start Express API proxy (port 3001)
npm --prefix server run dev

# Terminal 2: Start Vite frontend (port 5173)
npm run dev
```

---

## Testing & Production Build

```bash
# Run Vitest unit tests (NEPRA tariff slabs, solar sizing, anomaly detection)
npm test

# Type-check & build production bundle
npm run build
```
