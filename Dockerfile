# Stage 1: fetch the private data (see private-data.txt and scripts/fetch_data.py).
# The token only exists in this stage; the final image copies the data files
# out of it and nothing else, so the token is not in the image that runs.
FROM python:3.12-slim AS data

WORKDIR /app
COPY private-data.txt .
COPY scripts/ scripts/
RUN mkdir -p src

# Railway passes service variables to declared build args. Without a token the
# stage does nothing and the image uses the data already in the build context,
# unless NUZLIFY_REQUIRE_FULL_DATA=1, which fails the build instead.
ARG NUZLIFY_DATA_TOKEN
ARG NUZLIFY_DATA_REPO=chris-tela/nuzlify-data
ARG NUZLIFY_DATA_REF=main
ARG NUZLIFY_REQUIRE_FULL_DATA
RUN NUZLIFY_DATA_TOKEN="$NUZLIFY_DATA_TOKEN" \
    NUZLIFY_DATA_REPO="$NUZLIFY_DATA_REPO" \
    NUZLIFY_DATA_REF="$NUZLIFY_DATA_REF" \
    NUZLIFY_REQUIRE_FULL_DATA="$NUZLIFY_REQUIRE_FULL_DATA" \
    python scripts/fetch_data.py

# Stage 2: the app.
FROM python:3.12-slim

WORKDIR /app

# libpq for psycopg2
RUN apt-get update && apt-get install -y --no-install-recommends \
    libpq-dev \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# The code, then the private data from stage 1 over it
COPY src/ src/
COPY --from=data /app/src/ src/

# The backend imports its modules (pokesave, db, api) from src/backend.
ENV PYTHONPATH=/app/src/backend

# Railway's service variables override this.
ENV ENVIRONMENT=production

EXPOSE 8000

CMD ["uvicorn", "src.backend.api.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "4"]
