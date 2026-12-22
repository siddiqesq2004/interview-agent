"""Simulate many students using the site at the same time.

Two kinds of virtual students run together:
  * Browsing students: log in, open the dashboard (the same API calls the real
    page makes), then keep the dashboard open (it refreshes every 60s) and
    sometimes open the jobs or applications page.
  * Interview students: open the interview room (WebSocket), wait in the
    waiting room if all slots are busy, then answer every question with a
    recorded "answer", exactly like the browser does.

Usage (against a LOCAL copy of the site, seeded with loadtest/seed.py):
  python loadtest/run_load_test.py --base http://localhost:9005 \
      --seed loadtest/seed_output.json --students 1000 --duration 300 --ramp 120 \
      --interviews 30 --answer-seconds 10 --drop-fraction 0.2

Never point this at the live site while real students are using it.
"""
import argparse
import asyncio
import base64
import json
import os
import random
import re
import statistics
import time
from collections import defaultdict

import aiohttp

STATS = defaultdict(list)          # endpoint -> [latency seconds]
STATUS = defaultdict(lambda: defaultdict(int))  # endpoint -> status -> count
ERRORS = []
INTERVIEW_RESULTS = []
ACTIVE_USERS = 0
PEAK_USERS = 0

DASHBOARD_CALLS = [
    "/api/v1/students/me",
    "/api/v1/students/recommended-jobs",
    "/api/v1/students/resumes/latest",
    "/api/v1/students/interviews",
    "/api/v1/gamification/leaderboard",
    "/api/v1/prep/notes",
    "/api/v1/prep/daily-plan",
    "/api/v1/students/usage",
]


def record(name, status, started):
    STATS[name].append(time.monotonic() - started)
    STATUS[name][status] += 1


async def call(session, method, base, path, name=None, retries=True, **kw):
    """One request, with the same automatic retry the website now does."""
    name = name or path
    delays = [0.7, 1.5, 3, 5] if retries else []
    for attempt in range(len(delays) + 1):
        started = time.monotonic()
        try:
            async with session.request(method, base + path, **kw) as res:
                body = await res.read()
                retryable = res.status in (502, 503, 504) if method == "GET" else res.status in (502, 503)
                if retryable and attempt < len(delays):
                    record(name + " (retried)", res.status, started)
                    await asyncio.sleep(delays[attempt])
                    continue
                record(name, res.status, started)
                return res.status, body
        except Exception as e:
            if method == "GET" and attempt < len(delays):
                record(name + " (retried)", "network-error", started)
                await asyncio.sleep(delays[attempt])
                continue
            record(name, "network-error", started)
            ERRORS.append(f"{name}: {type(e).__name__} {e}")
            return None, b""
    return None, b""


async def dashboard(session, base, headers):
    await asyncio.gather(*(call(session, "GET", base, p, headers=headers) for p in DASHBOARD_CALLS))


async def browsing_student(session, base, student, password, end_at, do_login, static_paths):
    global ACTIVE_USERS, PEAK_USERS
    ACTIVE_USERS += 1
    PEAK_USERS = max(PEAK_USERS, ACTIVE_USERS)
    try:
        token = student["token"]
        # Open the login page and sign in (a share of students; the rest already have a token)
        if do_login:
            await call(session, "GET", base, "/auth/login", name="PAGE /auth/login")
            status, body = await call(session, "POST", base, "/api/v1/auth/login", name="POST /auth/login",
                                      data={"username": student["email"], "password": password})
            if status == 200:
                token = json.loads(body)["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        # Open the dashboard page (HTML + a couple of its script files) and its data
        await call(session, "GET", base, "/student/dashboard", name="PAGE /student/dashboard")
        for p in static_paths[:3]:
            await call(session, "GET", base, p, name="STATIC /_next/static/*")
        await call(session, "POST", base, "/api/v1/gamification/record-activity", headers=headers)
        await dashboard(session, base, headers)

        cycle = 0
        while time.monotonic() < end_at:
            await asyncio.sleep(random.uniform(50, 70))  # dashboard refreshes every 60s
            if time.monotonic() >= end_at:
                break
            cycle += 1
            r = random.random()
            if r < 0.15:
                await call(session, "GET", base, "/student/jobs", name="PAGE /student/jobs")
                await call(session, "GET", base, "/api/v1/students/jobs", headers=headers)
            elif r < 0.30:
                await call(session, "GET", base, "/api/v1/students/applications", headers=headers)
            else:
                await dashboard(session, base, headers)
    finally:
        ACTIVE_USERS -= 1


def fake_answer_audio(kb=60):
    return "data:audio/webm;base64," + base64.b64encode(os.urandom(kb * 1024)).decode()


async def interview_student(session, ws_base, iv, answer_seconds, drop_after_question):
    """Go through a whole interview like the browser does."""
    result = {"interview_id": iv["interview_id"], "queue_positions": [], "questions": 0,
              "completed": False, "resumed_ok": None, "errors": [], "transcripts": 0}
    url = f"{ws_base}/api/v1/interviews/{iv['interview_id']}/ws"
    t0 = time.monotonic()
    dropped = False
    attempt = 0
    while not result["completed"] and attempt < 10:
        attempt += 1
        try:
            async with session.ws_connect(url, heartbeat=None, max_msg_size=50 * 1024 * 1024) as ws:
                await ws.send_str(json.dumps({"action": "auth", "token": iv["token"]}))
                last_ping = time.monotonic()
                current_qid = None
                async for msg in ws:
                    if msg.type != aiohttp.WSMsgType.TEXT:
                        break
                    data = json.loads(msg.data)
                    if time.monotonic() - last_ping > 20:
                        await ws.send_str(json.dumps({"action": "ping"}))
                        last_ping = time.monotonic()
                    t = data.get("type")
                    if t == "queue":
                        result["queue_positions"].append(data["position"])
                        result.setdefault("first_eta_minutes", data["eta_minutes"])
                    elif t == "error":
                        result["errors"].append(data.get("message"))
                        break
                    elif t == "ai_speech":
                        state = data.get("state", "")
                        if state == "INTRODUCTION":
                            result.setdefault("waited_seconds", round(time.monotonic() - t0, 1))
                            await asyncio.sleep(1)  # listening to the intro
                            await ws.send_str(json.dumps({"action": "next_question"}))
                        elif state.startswith("QUESTION_"):
                            result.setdefault("waited_seconds", round(time.monotonic() - t0, 1))
                            n = int(state.split("_")[1])
                            if dropped and result["resumed_ok"] is None:
                                result["resumed_ok"] = data["text"].startswith("Welcome back") and n == drop_after_question
                            result["questions"] = max(result["questions"], n)
                            current_qid = data.get("question_id")
                            if drop_after_question and n == drop_after_question and not dropped:
                                dropped = True
                                await asyncio.sleep(2)
                                await ws.close()  # simulate Wi-Fi dropping mid-question
                                break
                            await asyncio.sleep(answer_seconds)  # student speaking
                            await ws.send_str(json.dumps({"action": "answer", "audio_b64": fake_answer_audio(),
                                                          "question_id": current_qid}))
                        elif state == "CONCLUSION":
                            result["completed"] = True
                            result["total_seconds"] = round(time.monotonic() - t0, 1)
                            break
                    elif t == "transcript":
                        result["transcripts"] += 1
                        if data.get("text", "").startswith("[Transcription Failed]"):
                            result["errors"].append("transcription failed")
                        await ws.send_str(json.dumps({"action": "next_question"}))
        except Exception as e:
            result["errors"].append(f"{type(e).__name__}: {e}")
        if not result["completed"]:
            await asyncio.sleep(min(2 ** attempt, 10))  # same back-off as the browser
    INTERVIEW_RESULTS.append(result)


def pct(values, p):
    if not values:
        return 0
    values = sorted(values)
    k = min(len(values) - 1, int(round(p / 100 * (len(values) - 1))))
    return values[k]


async def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://localhost:9005")
    ap.add_argument("--seed", default="loadtest/seed_output.json")
    ap.add_argument("--students", type=int, default=1000)
    ap.add_argument("--duration", type=int, default=300, help="seconds each student stays")
    ap.add_argument("--ramp", type=int, default=120, help="seconds over which students arrive")
    ap.add_argument("--login-fraction", type=float, default=0.25)
    ap.add_argument("--interviews", type=int, default=30)
    ap.add_argument("--answer-seconds", type=float, default=10)
    ap.add_argument("--drop-fraction", type=float, default=0.2, help="share of interviews that lose connection once")
    ap.add_argument("--max-connections", type=int, default=800,
                    help="open connections at once (like the host proxy's connection pool)")
    ap.add_argument("--out", default="loadtest/results.json")
    args = ap.parse_args()

    seed = json.load(open(args.seed))
    students = seed["students"][: args.students]
    interviews = seed["interviews"][: args.interviews]
    ws_base = args.base.replace("http", "ws", 1)

    connector = aiohttp.TCPConnector(limit=args.max_connections, ttl_dns_cache=300)
    timeout = aiohttp.ClientTimeout(total=120)
    async with aiohttp.ClientSession(connector=connector, timeout=timeout) as session:
        # Find a few real script files from the dashboard page
        _, html = await call(session, "GET", args.base, "/student/dashboard", name="warmup")
        static_paths = list(dict.fromkeys(re.findall(r'(/_next/static/[^"\']+\.js)', html.decode(errors="ignore"))))

        started = time.monotonic()
        end_at = started + args.ramp + args.duration
        tasks = []
        ws_session = aiohttp.ClientSession(connector=aiohttp.TCPConnector(limit=0), timeout=timeout)
        for i, iv in enumerate(interviews):
            drop = 2 if random.random() < args.drop_fraction else 0
            tasks.append(asyncio.create_task(interview_student(ws_session, ws_base, iv, args.answer_seconds, drop)))
            await asyncio.sleep(0.2)
        for i, st in enumerate(students):
            await asyncio.sleep(args.ramp / max(1, len(students)))
            tasks.append(asyncio.create_task(browsing_student(
                session, args.base, st, seed["password"],
                time.monotonic() + args.duration, random.random() < args.login_fraction, static_paths)))

        async def progress():
            while True:
                await asyncio.sleep(15)
                total = sum(len(v) for k, v in STATS.items())
                done_iv = sum(1 for r in INTERVIEW_RESULTS if r["completed"])
                print(f"[{int(time.monotonic() - started)}s] students online: {ACTIVE_USERS}  "
                      f"requests: {total}  interviews finished: {done_iv}/{len(interviews)}", flush=True)
        prog = asyncio.create_task(progress())
        await asyncio.gather(*tasks)
        prog.cancel()
        await ws_session.close()
        elapsed = time.monotonic() - started

    # ---- Report ----
    report = {"students": len(students), "peak_students_online": PEAK_USERS, "interviews": len(interviews),
              "elapsed_seconds": round(elapsed), "endpoints": {}, "interview_summary": {}}
    print("\n=== Browsing ===")
    print(f"{'endpoint':52} {'count':>7} {'p50':>7} {'p95':>7} {'p99':>7}  statuses")
    total_req, total_fail = 0, 0
    for name in sorted(STATS):
        if name == "warmup":
            continue
        lat = STATS[name]
        statuses = dict(STATUS[name])
        if "(retried)" not in name:
            total_req += len(lat)
            total_fail += sum(c for s, c in statuses.items() if not (isinstance(s, int) and s < 500))
        report["endpoints"][name] = {"count": len(lat), "p50": round(pct(lat, 50), 3), "p95": round(pct(lat, 95), 3),
                                     "p99": round(pct(lat, 99), 3), "statuses": {str(k): v for k, v in statuses.items()}}
        print(f"{name:52} {len(lat):7} {pct(lat,50):7.2f} {pct(lat,95):7.2f} {pct(lat,99):7.2f}  {statuses}")
    report["total_requests"] = total_req
    report["failed_requests_after_retry"] = total_fail
    print(f"\nTotal requests: {total_req}, failed after automatic retry: {total_fail}, "
          f"throughput: {total_req / elapsed:.1f} req/s, peak students online: {PEAK_USERS}")

    print("\n=== Interviews ===")
    done = [r for r in INTERVIEW_RESULTS if r["completed"]]
    waited = [r.get("waited_seconds", 0) for r in INTERVIEW_RESULTS if "waited_seconds" in r]
    queued = [r for r in INTERVIEW_RESULTS if r["queue_positions"]]
    resumed = [r for r in INTERVIEW_RESULTS if r["resumed_ok"] is not None]
    with_errors = [r for r in INTERVIEW_RESULTS if r["errors"]]
    summary = {
        "completed": len(done), "total": len(INTERVIEW_RESULTS),
        "waited_in_line": len(queued),
        "max_queue_position": max((max(r["queue_positions"]) for r in queued), default=0),
        "wait_seconds_p50": round(statistics.median(waited), 1) if waited else 0,
        "wait_seconds_max": max(waited, default=0),
        "interview_seconds_p50": round(statistics.median([r["total_seconds"] for r in done]), 1) if done else 0,
        "dropped_and_resumed_ok": sum(1 for r in resumed if r["resumed_ok"]),
        "dropped_total": len(resumed),
        "answers_transcribed": sum(r["transcripts"] for r in INTERVIEW_RESULTS),
        "interviews_with_errors": len(with_errors),
        "error_samples": [e for r in with_errors for e in r["errors"]][:10],
    }
    report["interview_summary"] = summary
    for k, v in summary.items():
        print(f"{k:28} {v}")
    if ERRORS:
        print("\nSample errors:", *ERRORS[:10], sep="\n  ")
    json.dump(report, open(args.out, "w"), indent=2)
    print(f"\nSaved {args.out}")


if __name__ == "__main__":
    asyncio.run(main())
