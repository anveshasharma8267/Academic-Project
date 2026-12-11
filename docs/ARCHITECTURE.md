# System Architecture — FemSense AI

## High-Level Architecture

```mermaid
flowchart LR
  subgraph Client["Next.js App Router Frontend (Port 3000)"]
    LP["Landing & Auth"]
    UP["User Health Portal (/user)"]
    NP["NGO Field Portal (/ngo)"]
    GP["Government Monitoring Portal (/government)"]
  end

  subgraph API["FastAPI REST Backend (Port 8000)"]
    MW["CORS + Rate Limiter + CSRF + JWT/RBAC Middleware"]
    RA["Auth Routes (/api/auth/*)"]
    RU["User Health Routes (/api/user/*)"]
    RN["NGO Routes (/api/ngo/*)"]
    RG["Government Routes (/api/gov/*)"]
    SAF["Deterministic Safety Engine"]
    RAG["RAG Service (ChromaDB Retriever)"]
    LLM["LLMProvider Adapter (GeminiProvider / google-genai)"]
  end

  subgraph Storage["Isolated Data Stores"]
    DBH[("MySQL A: femsense_health\n(User, Profile, Cycles, Symptoms, Assessments, Consents)")]
    DBW[("MySQL B: femsense_welfare\n(NGOs, Gov Accounts, Activities, Attendance, Distribution, Evidence, VerificationLogs)")]
    VEC[("ChromaDB Persistent Vector Store\n(Verified Medical Guidelines Only)")]
    FS[("Persistent Storage Adapter\n(./uploads - EXIF-stripped images)")]
  end

  EXT["Google Gemini API (De-identified Context Only)"]

  LP --> MW
  UP --> MW
  NP --> MW
  GP --> MW
  MW --> RA & RU & RN & RG
  RA --> DBH & DBW
  RU --> DBH
  RU --> SAF --> RAG --> VEC
  RU --> LLM --> EXT
  RN --> DBW & FS
  RG --> DBW & FS
```

## Key Architectural Principles
1. **Database Isolation:** `HealthBase` and `WelfareBase` live on completely independent SQLAlchemy engines (`health_engine`, `welfare_engine`), session factories (`get_health_db`, `get_welfare_db`), and MySQL credentials (`femsense_health_app`, `femsense_welfare_app`). There are no cross-database joins or foreign keys.
2. **RBAC Enforcement:** Route dependencies (`require_user_role`, `require_ngo_role`, `require_government_role`) validate JWT signature, server-side session revocation (`health_sessions` / `welfare_sessions`), and active account status on every request.
3. **LLM Provider Adapter:** `LLMProvider` decouples the screening orchestrator from `google-genai` (`GeminiProvider`), enabling alternative providers without modifying routes or schemas.
4. **Local Vector Embeddings:** ChromaDB computes embeddings locally via ONNX (`all-MiniLM-L6-v2`) so health query strings are embedded locally and never stored in ChromaDB.
