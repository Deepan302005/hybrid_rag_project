# 📚 Hybrid RAG-Based Study Assistant with Automated Quiz Generation

A full-stack final-year project that combines **local PDF vector search** (FAISS) with **Wikipedia retrieval** to answer study questions and auto-generate quizzes using an LLM.

---

## 🏗️ Architecture Overview

```
                  ┌─────────────┐
   User Query ───►│  FastAPI    │
                  │  Backend    │
                  └──────┬──────┘
                         │
           ┌─────────────┼─────────────┐
           ▼             ▼             ▼
    ┌─────────────┐ ┌─────────┐ ┌──────────┐
    │  FAISS      │ │Wikipedia│ │  OpenAI  │
    │  (PDF Index)│ │   API   │ │   LLM    │
    └─────────────┘ └─────────┘ └──────────┘
           │             │
           └──── merge ──┘
                  │ context
                  ▼
            LLM generates
            answer / quiz
```

**Hybrid RAG Flow:**
1. User uploads PDF → chunked → embedded (MiniLM) → stored in FAISS
2. User sends query → FAISS search (local) + Wikipedia summary (external)
3. Both contexts merged → passed to GPT-4o-mini for answer generation
4. Quiz mode: top-8 PDF chunks → LLM returns strict JSON (5 MCQ + 2 T/F + 2 SA)

---

## 📁 Folder Structure

```
hybrid_rag_project/
├── requirements.txt
├── backend/
│   ├── run.py                        # uvicorn entrypoint
│   ├── .env.example                  # copy to .env and fill keys
│   └── app/
│       ├── main.py                   # FastAPI app + all routes
│       ├── auth/
│       │   └── handler.py            # Session auth + bcrypt
│       ├── models/
│       │   ├── db_models.py          # SQLAlchemy ORM (User, Document)
│       │   └── database.py           # SQLite engine + session
│       └── services/
│           ├── vector_store.py       # PyMuPDF + FAISS indexing
│           └── rag_service.py        # Hybrid RAG + Quiz generation
└── frontend/
    ├── package.json
    ├── vite.config.js
    ├── tailwind.config.js
    └── src/
        ├── App.jsx                   # Root — auth check → route
        ├── main.jsx                  # ReactDOM entry
        ├── index.css                 # Tailwind + global styles
        └── pages/
            ├── Auth.jsx              # Login / Register
            └── Dashboard.jsx        # Chat + Quiz + Documents UI
```

---

## ⚙️ Setup & Installation

### Prerequisites
- Python 3.10+
- Node.js 18+
- An OpenAI API key (https://platform.openai.com)

---

### 1. Backend

```bash
# Create and activate virtual environment
cd hybrid_rag_project
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Configure environment variables
cd backend
cp .env.example .env
# Edit .env — add your OPENAI_API_KEY and a long SESSION_SECRET

# Start the backend
python run.py
# → API running at http://localhost:8000
# → Interactive docs at http://localhost:8000/docs
```

---

### 2. Frontend

```bash
cd hybrid_rag_project/frontend

# Install Node packages
npm install

# Start dev server
npm run dev
# → App running at http://localhost:5173
```

---

## 🔑 Environment Variables (backend/.env)

| Variable         | Description                                      |
|------------------|--------------------------------------------------|
| `OPENAI_API_KEY` | Your OpenAI API key (required for LLM + quiz)    |
| `SESSION_SECRET` | Long random string for signing session cookies   |

---

## 🛡️ Authentication Design

- **No JWT** — uses Starlette's `SessionMiddleware` with a signed, HttpOnly cookie
- Passwords hashed with **bcrypt** via `passlib`
- Session cookie (`study_session`) is set on login; cleared on logout
- React uses `withCredentials: true` in Axios so the cookie is sent cross-origin

---

## 🔌 API Endpoints

| Method | Path              | Description                          | Auth Required |
|--------|-------------------|--------------------------------------|---------------|
| POST   | `/auth/register`  | Create a new user account            | No            |
| POST   | `/auth/login`     | Login and start session              | No            |
| POST   | `/auth/logout`    | Clear session                        | Yes           |
| GET    | `/auth/me`        | Get current user info                | Yes           |
| POST   | `/docs/upload`    | Upload PDF, index into FAISS         | Yes           |
| GET    | `/docs/list`      | List user's documents                | Yes           |
| DELETE | `/docs/{doc_id}`  | Delete a document                    | Yes           |
| POST   | `/rag/query`      | Hybrid RAG Q&A                       | Yes           |
| POST   | `/rag/quiz`       | Generate structured quiz             | Yes           |

---

## 📝 Quiz JSON Schema

The `/rag/quiz` endpoint returns:

```json
{
  "mcq": [
    {
      "question": "What is backpropagation?",
      "options": ["A: ...", "B: ...", "C: ...", "D: ..."],
      "answer": "B"
    }
  ],
  "true_false": [
    { "question": "CNNs use recurrent connections.", "answer": false }
  ],
  "short_answer": [
    { "question": "Define overfitting.", "answer": "When a model..." }
  ]
}
```

---

## 🚀 Production Checklist

- [ ] Set `https_only=True` in `SessionMiddleware`
- [ ] Set `same_site="strict"` in `SessionMiddleware`
- [ ] Use PostgreSQL instead of SQLite (`DATABASE_URL`)
- [ ] Store FAISS indexes in object storage (S3/GCS) instead of local disk
- [ ] Add rate limiting to `/rag/*` routes
- [ ] Set `allow_origins` to your actual frontend domain in CORS config
- [ ] Use `gunicorn` with `uvicorn` workers in production

---

## 📦 Key Dependencies

| Package              | Purpose                                    |
|----------------------|--------------------------------------------|
| `fastapi`            | Web framework                              |
| `starlette`          | SessionMiddleware (session-based auth)     |
| `sqlalchemy`         | ORM (SQLite)                               |
| `bcrypt` / `passlib` | Password hashing                           |
| `sentence-transformers` | Text embeddings (all-MiniLM-L6-v2)     |
| `faiss-cpu`          | Vector similarity search                   |
| `pymupdf`            | PDF text extraction                        |
| `wikipedia-api`      | External knowledge retrieval               |
| `openai`             | LLM generation (GPT-4o-mini)               |
| `react` + `vite`     | Frontend framework                         |
| `tailwindcss`        | Utility-first CSS                          |
| `axios`              | HTTP client with `withCredentials` support |
