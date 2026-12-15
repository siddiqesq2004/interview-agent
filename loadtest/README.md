# Load test

Simulates many students on a **local copy** of the site (never the live one).

```bash
# 1. Start the full site locally with a fake speech worker (no AI models needed)
export COMPOSE_FILE=docker-compose.yml:loadtest/docker-compose.loadtest.yml
docker compose build && SKIP_BUILD=1 bash scripts/deploy.sh

# 2. Create test students and interviews
docker run --rm --network interview-agent_ai_network -v $PWD/loadtest:/loadtest -w /app -e PYTHONPATH=/app \
  -e DATABASE_URL=postgresql://postgres:postgres@pgbouncer:5432/ai_recruitment \
  -e REDIS_URL=redis://redis:6379/0 -e JWT_SECRET=supersecretkey \
  interview-agent-backend-lite python /loadtest/seed.py 2000 40

# 3. Run: 2,000 students + 40 voice interviews (12 interview slots)
pip install aiohttp
python loadtest/run_load_test.py --students 2000 --duration 360 --ramp 150 --interviews 40
```

## Results (15 Dec 2026, 4-core test machine, load generator on the same machine)

| Test | Requests | Failed | p95 response | Interviews |
|---|---|---|---|---|
| 1,000 students online + 40 interviews | 40,718 | 0 | 30 ms | 40/40 completed, 25 waited in line (max #25), 8/8 dropped connections resumed |
| 2,000 students online + 40 interviews, **full deploy in the middle** | 93,213 | 0 | 60-80 ms | 40/40 completed, all 200 answers saved, 9/9 dropped connections resumed |

Speech was simulated (6 s per answer, 1.5 s per AI sentence). Real Whisper speed
on the VPS can be measured with `loadtest/speech_benchmark.py` (see the file).
