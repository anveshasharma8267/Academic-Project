# FemSense AI — Enhancement & Redesign Progress

## Phase 1: Baseline Audit, Git Checkpoint & Dependencies
- [x] Inspected existing backend (`FastAPI`, `MySQL` dual DBs, `ChromaDB`, `google-genai`) and frontend (`Next.js 15`, `React 19`, `Tailwind`, `Recharts`, `Leaflet`).
- [x] Diagnosed chatbot root cause: missing conversational `/api/user/chat` backend endpoint and floating `FemSense Assistant` frontend component (only single-shot `/api/user/assess-risk` existed), plus transient Gemini model availability needing retry/fallback handling.
- [x] Created isolated Git checkpoint `49205c1` inside workspace (excluding `.env`, `.venv`, `node_modules`, uploads, vector store).
- [x] Installed `framer-motion` and `react-markdown` in `frontend/`.

## Phase 2: Next Period Date Prediction & Chatbot Backend Fix
- [x] Implemented deterministic cycle prediction (`GET /api/user/cycle-prediction` + dashboard integration) with insufficient history, irregular cycle, suspicious interval, overdue, and leap-year handling.
- [x] Implemented `POST /api/user/chat` connecting authenticated cycle records, predictions, ChromaDB RAG, deterministic safety engine, and Gemini LLM with transient fallback (`22 passed` in `pytest -v`).

## Phase 3: FemSense Assistant Floating Chat UI
- [x] Built floating animated pink/lavender `FemSense Assistant` widget with markdown, 5 suggested prompts, retry, clear, consent prompt, verified source links, and mobile responsiveness.

## Phase 4: Premium Animated Butterfly Landing Page
- [x] Built dark plum hero (`#14071B`) with glowing 3D-styled animated SVG butterfly, wing movement, floating motion, cursor parallax, ambient particles, and reduced-motion/mobile fallback.

## Phase 5: User Dashboard & Interactive Menstrual Calendar
- [ ] Redesign `/user` dashboard for visual clarity, quick period/symptom logging, cycle prediction card, and clickable interactive calendar.

## Phase 6: NGO & Government Portal Redesign
- [ ] Refresh NGO (teal + lavender) and Government (navy + lavender) portals while preserving all workflows and database isolation.

## Phase 7: End-to-End Testing & Visual Verification
- [ ] Run backend `pytest`, frontend `typecheck`/`vitest`/`next build`, live multi-turn chatbot tests, and Playwright desktop/mobile visual & interaction checks.
