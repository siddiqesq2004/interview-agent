FROM python:3.11-slim

WORKDIR /app

# Install system dependencies (e.g. ffmpeg for whisper, libpq-dev for postgres)
RUN apt-get update && apt-get install -y \
    ffmpeg \
    espeak-ng \
    libpq-dev \
    gcc \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .

# Install dependencies in two steps to save memory, and increase timeout for slow networks
RUN pip install --no-cache-dir --default-timeout=1000 torch torchaudio --index-url https://download.pytorch.org/whl/cpu
RUN pip install --no-cache-dir --default-timeout=1000 -r requirements.txt

COPY . .

# Run the API by default
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
