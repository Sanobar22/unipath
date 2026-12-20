# UniPath – Study Abroad Application Tracker

Centralized MERN workspace for managing international university applications, deadlines, documents, SOP drafts, recommendation letters, and side-by-side university comparisons.

## Project Structure

- `client/` — React + Vite + Tailwind CSS frontend
- `server/` — Node.js + Express + Mongoose REST API

## Current Stage: Scaffolding & Health Check

### 1. Backend Setup

```bash
cd server
cp .env.example .env
npm install
npm run dev
```

Health check endpoint: `GET http://localhost:5000/api/health`

### 2. Frontend Setup

```bash
cd client
cp .env.example .env
npm install
npm run dev
```

Frontend runs at `http://localhost:5173` and proxies `/api` requests to the backend.
