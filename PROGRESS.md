# FemSense AI — Enhancement & Redesign Progress

## Phase 1: Baseline Audit, Git Checkpoint & Dependencies
- [x] Inspected existing backend (`FastAPI`, `MySQL` dual DBs, `ChromaDB`, `google-genai`) and frontend (`Next.js 15`, `React 19`, `Tailwind`, `Recharts`, `Leaflet`).
- [x] Diagnosed chatbot root cause: missing conversational `/api/user/chat` backend endpoint and floating `FemSense Assistant` frontend component (only single-shot `/api/user/assess-risk` existed), plus transient Gemini model availability needing retry/fallback handling.
- [ ] Create isolated Git checkpoint inside workspace (excluding `.env`, `.venv`, `node_modules`, uploads, vector store).
- [ ] Install `framer-motion` and `react-markdown` in `frontend/`.

## Phase 2: Next Period Date Prediction & Chatbot Backend Fix
- [ ] Implement deterministic cycle prediction (`GET /api/user/cycle-prediction` + dashboard integration).
- [ ] Implement `POST /api/user/chat` connecting authenticated cycle records, predictions, ChromaDB RAG, deterministic safety engine, and Gemini LLM with retry/fallback.

## Phase 3: FemSense Assistant Floating Chat UI
- [ ] Build floating animated pink/lavender `FemSense Assistant` widget with markdown, suggested prompts, retry, clear, and mobile responsiveness.

## Phase 4: Premium Animated Butterfly Landing Page
- [ ] Build dark plum hero with glowing 3D-styled animated SVG butterfly, wing movement, floating motion, cursor parallax, ambient particles, and reduced-motion/mobile fallback.

## Phase 5: User Dashboard & Interactive Menstrual Calendar
- [ ] Redesign `/user` dashboard for visual clarity, quick period/symptom logging, cycle prediction card, and clickable interactive calendar.

## Phase 6: NGO & Government Portal Redesign
- [ ] Refresh NGO (teal + lavender) and Government (navy + lavender) portals while preserving all workflows and database isolation.

## Phase 7: End-to-End Testing & Visual Verification
- [ ] Run backend `pytest`, frontend `typecheck`/`vitest`/`next build`, live multi-turn chatbot tests, and Playwright desktop/mobile visual & interaction checks.
