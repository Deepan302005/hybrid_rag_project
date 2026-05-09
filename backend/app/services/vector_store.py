"""
services/vector_store.py
Handles PDF text extraction (PyMuPDF) and FAISS vector indexing
using sentence-transformers (all-MiniLM-L6-v2).

Flow:
  PDF file → extract text chunks → embed with MiniLM → store in FAISS index
  Query      → embed query         → FAISS similarity search → top-k chunks
"""

import os
import pickle
import numpy as np
import fitz  # PyMuPDF
import faiss
from sentence_transformers import SentenceTransformer
from typing import List, Tuple

# --------------------------------------------------------------------------- #
# Configuration
# --------------------------------------------------------------------------- #
MODEL_NAME = "all-MiniLM-L6-v2"
CHUNK_SIZE = 500          # characters per chunk
CHUNK_OVERLAP = 50        # overlap between consecutive chunks
TOP_K = 5                 # number of chunks to retrieve per query
INDEX_DIR = "faiss_indexes"  # directory where per-user indexes are stored
os.makedirs(INDEX_DIR, exist_ok=True)

# Load the embedding model once at import time
_embedder = SentenceTransformer(MODEL_NAME)


# --------------------------------------------------------------------------- #
# Text utilities
# --------------------------------------------------------------------------- #

def extract_text_from_pdf(pdf_path: str) -> str:
    """Extract all text from a PDF using PyMuPDF."""
    doc = fitz.open(pdf_path)
    pages = [page.get_text() for page in doc]
    doc.close()
    return "\n".join(pages)


def chunk_text(text: str, chunk_size: int = CHUNK_SIZE, overlap: int = CHUNK_OVERLAP) -> List[str]:
    """Split text into overlapping character-level chunks."""
    chunks = []
    start = 0
    while start < len(text):
        end = start + chunk_size
        chunks.append(text[start:end])
        start += chunk_size - overlap
    return [c.strip() for c in chunks if c.strip()]


# --------------------------------------------------------------------------- #
# Per-user FAISS store helpers
# --------------------------------------------------------------------------- #

def _index_path(user_id: int) -> str:
    return os.path.join(INDEX_DIR, f"user_{user_id}.index")


def _chunks_path(user_id: int) -> str:
    return os.path.join(INDEX_DIR, f"user_{user_id}_chunks.pkl")


def _load_store(user_id: int) -> Tuple[faiss.Index, List[str]]:
    """Load an existing FAISS index and its chunk list for a user."""
    idx_p = _index_path(user_id)
    chk_p = _chunks_path(user_id)
    if os.path.exists(idx_p) and os.path.exists(chk_p):
        index = faiss.read_index(idx_p)
        with open(chk_p, "rb") as f:
            chunks = pickle.load(f)
        return index, chunks
    return None, []


def _save_store(user_id: int, index: faiss.Index, chunks: List[str]) -> None:
    """Persist the FAISS index and chunk list to disk."""
    faiss.write_index(index, _index_path(user_id))
    with open(_chunks_path(user_id), "wb") as f:
        pickle.dump(chunks, f)


# --------------------------------------------------------------------------- #
# Public API
# --------------------------------------------------------------------------- #

def index_pdf(user_id: int, pdf_path: str) -> int:
    """
    Extract text from a PDF, chunk it, embed each chunk, and add
    the embeddings to this user's FAISS index.

    Returns the number of new chunks added.
    """
    text = extract_text_from_pdf(pdf_path)
    new_chunks = chunk_text(text)
    if not new_chunks:
        return 0

    # Embed new chunks
    embeddings = _embedder.encode(new_chunks, show_progress_bar=False)
    embeddings = np.array(embeddings, dtype="float32")

    # Load or create the user's index
    index, existing_chunks = _load_store(user_id)
    dim = embeddings.shape[1]
    if index is None:
        # Create a flat L2 index (exact search — good for project scale)
        index = faiss.IndexFlatL2(dim)

    index.add(embeddings)
    all_chunks = existing_chunks + new_chunks
    _save_store(user_id, index, all_chunks)
    return len(new_chunks)


def search_index(user_id: int, query: str, top_k: int = TOP_K) -> List[str]:
    """
    Embed a query and retrieve the top-k most relevant chunks
    from the user's FAISS index.

    Returns an empty list if no index exists yet.
    """
    index, chunks = _load_store(user_id)
    if index is None or index.ntotal == 0:
        return []

    query_vec = _embedder.encode([query], show_progress_bar=False)
    query_vec = np.array(query_vec, dtype="float32")

    k = min(top_k, index.ntotal)
    distances, indices = index.search(query_vec, k)

    results = [chunks[i] for i in indices[0] if i != -1 and i < len(chunks)]
    return results


def get_all_chunks(user_id: int) -> List[str]:
    """Return all stored chunks for a user (for summarization)."""
    _, chunks = _load_store(user_id)
    return chunks


def get_embeddings(texts: List[str]):
    """Expose the embedder for semantic search in other services."""
    return _embedder.encode(texts, show_progress_bar=False)

