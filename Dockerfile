FROM node:24-bookworm-slim AS web
WORKDIR /web
COPY FRONTEND/package*.json ./
RUN npm ci --no-audit --no-fund
COPY FRONTEND/ ./
ARG VITE_GOOGLE_CLIENT_ID
RUN npm run build

FROM python:3.11-slim-bookworm
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1 \
    SERVE_FRONTEND=1 PYTHON_DOTENV_DISABLED=1 WHISPER_PROVIDER=groq PORT=8080 OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 \
    HF_HOME=/home/hireiq/.cache/huggingface
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg libgl1 libglib2.0-0 libportaudio2 libgomp1 libsndfile1 whois \
    && rm -rf /var/lib/apt/lists/* && useradd --create-home hireiq
WORKDIR /app
COPY BACKEND/requirements.txt .
ARG INCLUDE_EMBEDDINGS=0
RUN if [ "$INCLUDE_EMBEDDINGS" = "1" ]; then \
      pip install torch==2.11.0 --index-url https://download.pytorch.org/whl/cpu && pip install -r requirements.txt; \
    else \
      grep -vE '^(sentence-transformers|transformers)==' requirements.txt > /tmp/web-requirements.txt && pip install -r /tmp/web-requirements.txt; \
    fi && pip check
RUN mkdir -p uploads/audio && chown -R hireiq:hireiq uploads
USER hireiq
RUN if [ "$INCLUDE_EMBEDDINGS" = "1" ]; then \
      python -c "from sentence_transformers import SentenceTransformer; SentenceTransformer('all-MiniLM-L6-v2')"; \
    fi
COPY --chown=hireiq:hireiq BACKEND/ ./
COPY --from=web /web/dist ./dist
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=120s CMD python -c "import os, urllib.request; urllib.request.urlopen('http://127.0.0.1:'+os.environ['PORT']+'/api/health', timeout=4)"
# Prepare the Railway volume, then drop privileges before starting Flask.
USER root
ENTRYPOINT ["python", "-I", "/app/docker_start.py"]
