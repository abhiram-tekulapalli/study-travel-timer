# StudyTravel Simulator

<p align="center">
  <img src="assets/readme_assets/header.svg" alt="StudyTravel Simulator" width="100%" />
</p>

<p align="center">
  <a href="https://nodejs.org/"><img src="https://img.shields.io/badge/Node.js-18+-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js"></a>
  <a href="https://vitejs.dev/"><img src="https://img.shields.io/badge/Vite-5.4+-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite"></a>
  <a href="https://firebase.google.com/"><img src="https://img.shields.io/badge/Firebase-Backend-FFCA28?style=for-the-badge&logo=firebase&logoColor=black" alt="Firebase"></a>
  <a href="https://ai.google.dev/"><img src="https://img.shields.io/badge/Gemini%20API-AI-4285F4?style=for-the-badge&logo=google&logoColor=white" alt="Gemini API"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge" alt="License"></a>
</p>

---

## 🎯 Overview

A **gamified flight-simulator focus timer** that transforms study sessions into immersive journeys. Track progress, visualize your "flight path," and stay motivated with interactive sky visualizations and session analytics.

**Created by:** Tekulapalli Abhiram (@pokephantom98765)

---

## ✨ Features

| Feature | Description |
|---------|-------------|
| ✈️ **Flight Simulator Theme** | Study sessions become journeys — take off, cruise, land |
| 📊 **Journey Tracking** | Persistent analytics: duration, distance, sessions, streaks |
| 🌌 **Interactive Sky Visualization** | Dynamic sky with clouds, stars, weather based on session state |
| 💬 **Session Feedback** | Post-flight debrief with insights and motivation |
| 🔥 **Firebase Backend** | Real-time sync, auth, security rules, offline support |
| 🤖 **AI-Powered Insights** | Gemini API for personalized session summaries |

---

## 🚀 Quick Start

### Prerequisites

- **Node.js** 18+
- **npm** / **bun** / **pnpm**
- **Firebase Project** (for backend)
- **Gemini API Key** (for AI features)

### Installation

```bash
# Clone repository
git clone https://github.com/abhiram-tekulapalli/study-travel-timer.git
cd study-travel-timer

# Install dependencies
npm install

# Configure environment
cp .env.example .env.local
```

Edit `.env.local`:
```env
# Gemini API (used by the Express feedback endpoint only; never bundled into client JS)
GEMINI_API_KEY=your_gemini_api_key
```

### Development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) — the Express server serves the Vite app via middleware (see `server/index.ts`). Set `PORT` to change it. The Gemini endpoint returns 503 until `GEMINI_API_KEY` is set, and the app works without it.

### Production Preview

```bash
npm run build
npm run preview
```

---

## 🏗️ Project Structure

```
study travel timer/
├── public/                 # Static assets
├── server/
│   └── index.ts            # Express server: Gemini feedback endpoint + Vite/static serving
├── src/
│   ├── components/         # React components (screens/, Sky, BoardingPass, ...)
│   ├── constants/          # Static data
│   ├── hooks/              # useTimer, useFocusWatcher
│   ├── lib/                # Helpers and formatters
│   ├── services/           # Audio, notifications, feedback API client
│   ├── App.tsx             # Main app component
│   ├── main.tsx            # Entry point
│   └── types.ts            # Shared types
├── .env.example            # Environment template
├── firestore.rules         # Security rules
├── firebase-blueprint.json # Firestore data model
├── security_spec.md        # Security review notes
├── vite.config.ts          # Vite configuration
├── package.json
└── README.md
```

---

## 🔥 Firebase

**Firestore is not wired up in this build.** `src/services/firebaseService.ts` is a local-only stub and nothing in `src/` imports it — profiles, history and sessions live in browser state. The Firebase web config in `firebase-applet-config.json` is a public client config, not a secret.

If you re-enable Firestore, note that there is **no `firebase.json` or `.firebaserc`** in this repo, so rules are not deployed by any script here (`npm run deploy` publishes static files to GitHub Pages). Apply `firestore.rules` manually.

### Security Rules

- Users can only read/write their own profile and history
- `active_pilots` is owner-read, owner-write, with shape validation
- Signed-in users must have a verified email; session counts cannot be decremented
- Journey documents are shape-validated by field allowlist

---

## 🎮 How It Works

| Phase | Action | Visual |
|-------|--------|--------|
| **Pre-Flight** | Set goal, choose duration, select route | Airport terminal UI |
| **Takeoff** | Timer starts, plane ascends | Animated ascent |
| **Cruise** | Focus mode, sky visualization | Interactive sky, clouds, progress ring |
| **Descent** | Final minutes, wrap-up prompt | Gradual descent |
| **Landing** | Session complete, feedback form | Touchdown animation |
| **Debrief** | AI summary, stats, streak update | Journey log entry |

---

## 🛠️ Tech Stack

<div align="center">

| Category | Tools |
|----------|-------|
| **Frontend** | React 18, Vite, Tailwind CSS |
| **Backend** | Firebase Auth, Firestore, Functions |
| **AI** | Google Gemini API |
| **Charts** | Recharts / Chart.js |
| **Animations** | Framer Motion |
| **Deployment** | Firebase Hosting |

</div>

---

## 📄 License

MIT License — see [LICENSE](LICENSE) for details.

---

## 👨‍💻 Author

**Tekulapalli Abhiram**  
[@abhiram-tekulapalli](https://github.com/abhiram-tekulapalli)

---

<p align="center">
  <img src="assets/readme_assets/footer.svg" alt="Footer" width="100%" />
</p>
