"""Interview waiting room.

Only MAX_ACTIVE_INTERVIEWS live voice interviews run at once, because voice
processing is the heaviest work on the server. Anyone else waits in a fair
first-come-first-served line and starts automatically when a slot opens.

State lives in Redis so every API process (and both API containers) share one
line. Keys:
  iq:active      sorted set  interview_id -> last heartbeat (unix seconds)
  iq:waiting     sorted set  interview_id -> time they joined the line
  iq:waiting_hb  sorted set  interview_id -> last heartbeat while waiting
  iq:avg_secs    average interview length, used for the wait estimate
  iq:progress:<id>  which question the interview is on, so a dropped
                    connection can continue where it left off

A slot is kept for ACTIVE_GRACE seconds after a connection drops, so a student
whose Wi-Fi blips (or who is reconnected during a deploy) gets straight back in.
If Redis is unreachable the waiting room is skipped, never blocking interviews.
"""
import json
import math
import time
from typing import Optional

import redis.asyncio as aioredis

from app.core.config import settings

ACTIVE_KEY = "iq:active"
WAITING_KEY = "iq:waiting"
WAITING_HB_KEY = "iq:waiting_hb"
AVG_KEY = "iq:avg_secs"
PROGRESS_KEY = "iq:progress:{}"

ACTIVE_GRACE = 120   # seconds a live interview keeps its slot without a heartbeat
WAITING_GRACE = 30   # seconds a waiting student keeps their place after leaving
PROGRESS_TTL = 6 * 3600

# Returns 0 if the interview now holds a slot, otherwise its place in line (1 = next).
_ACQUIRE_LUA = """
local active, waiting, waiting_hb = KEYS[1], KEYS[2], KEYS[3]
local id, now, max_active = ARGV[1], tonumber(ARGV[2]), tonumber(ARGV[3])
local active_grace, waiting_grace = tonumber(ARGV[4]), tonumber(ARGV[5])

redis.call('ZREMRANGEBYSCORE', active, '-inf', now - active_grace)
local gone = redis.call('ZRANGEBYSCORE', waiting_hb, '-inf', now - waiting_grace)
for _, g in ipairs(gone) do
  redis.call('ZREM', waiting, g)
  redis.call('ZREM', waiting_hb, g)
end

if redis.call('ZSCORE', active, id) then
  redis.call('ZADD', active, now, id)
  redis.call('ZREM', waiting, id)
  redis.call('ZREM', waiting_hb, id)
  return 0
end

redis.call('ZADD', waiting, 'NX', now, id)
redis.call('ZADD', waiting_hb, now, id)
local free = max_active - redis.call('ZCARD', active)
local rank = redis.call('ZRANK', waiting, id)
if rank < free then
  redis.call('ZADD', active, now, id)
  redis.call('ZREM', waiting, id)
  redis.call('ZREM', waiting_hb, id)
  return 0
end
if free < 0 then free = 0 end
return rank - free + 1
"""

_client: Optional[aioredis.Redis] = None


def _redis() -> aioredis.Redis:
    global _client
    if _client is None:
        _client = aioredis.from_url(settings.REDIS_URL, socket_timeout=5,
                                    socket_connect_timeout=5, decode_responses=True)
    return _client


async def try_acquire(interview_id: int) -> int:
    """0 = go ahead now; N > 0 = N-th in line. Fails open (returns 0) if Redis is down."""
    try:
        return int(await _redis().eval(
            _ACQUIRE_LUA, 3, ACTIVE_KEY, WAITING_KEY, WAITING_HB_KEY,
            str(interview_id), int(time.time()), settings.MAX_ACTIVE_INTERVIEWS,
            ACTIVE_GRACE, WAITING_GRACE,
        ))
    except Exception as e:
        print(f"Waiting room unavailable, letting interview {interview_id} in: {e}")
        return 0


async def heartbeat(interview_id: int) -> None:
    try:
        await _redis().zadd(ACTIVE_KEY, {str(interview_id): int(time.time())}, xx=True)
    except Exception:
        pass


async def release(interview_id: int, started_at: Optional[float] = None) -> None:
    """Free the slot now (interview finished or ended)."""
    try:
        r = _redis()
        await r.zrem(ACTIVE_KEY, str(interview_id))
        await r.zrem(WAITING_KEY, str(interview_id))
        await r.zrem(WAITING_HB_KEY, str(interview_id))
        if started_at:
            duration = time.time() - started_at
            if 120 < duration < 3 * 3600:
                old = await r.get(AVG_KEY)
                avg = float(old) if old else settings.AVG_INTERVIEW_MINUTES * 60
                await r.set(AVG_KEY, 0.8 * avg + 0.2 * duration)
    except Exception:
        pass


async def wait_estimate(position: int) -> dict:
    try:
        r = _redis()
        avg_raw = await r.get(AVG_KEY)
        active = await r.zcard(ACTIVE_KEY)
        waiting = await r.zcard(WAITING_KEY)
    except Exception:
        avg_raw, active, waiting = None, 0, 0
    avg = float(avg_raw) if avg_raw else settings.AVG_INTERVIEW_MINUTES * 60
    slots = max(1, settings.MAX_ACTIVE_INTERVIEWS)
    eta_minutes = max(1, math.ceil(position * avg / slots / 60))
    return {
        "position": position,
        "eta_minutes": eta_minutes,
        "active": int(active),
        "waiting": int(waiting),
        "capacity": slots,
    }


async def save_progress(interview_id: int, index: int, question_id: int) -> None:
    try:
        await _redis().set(PROGRESS_KEY.format(interview_id),
                           json.dumps({"index": index, "question_id": question_id}),
                           ex=PROGRESS_TTL)
    except Exception:
        pass


async def get_progress(interview_id: int) -> Optional[dict]:
    try:
        raw = await _redis().get(PROGRESS_KEY.format(interview_id))
        return json.loads(raw) if raw else None
    except Exception:
        return None


async def clear_progress(interview_id: int) -> None:
    try:
        await _redis().delete(PROGRESS_KEY.format(interview_id))
    except Exception:
        pass
