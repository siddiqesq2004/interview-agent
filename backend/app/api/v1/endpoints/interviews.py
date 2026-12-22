from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect, UploadFile, File
from sqlalchemy.orm import Session
from app.api import deps
from app.services import plan
from app.models.user import User, UserRole
from app.models.all_models import Interview, Application, InterviewQuestion, Resume, Student, Job, ApplicationStatus
from pydantic import BaseModel
import PyPDF2
import io
from app.worker.tasks import generate_interview_questions
from app.services import usage

router = APIRouter()

class ConnectionManager:
    def __init__(self):
        self.active_connections: list[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)

    async def send_personal_message(self, message: str, websocket: WebSocket):
        await websocket.send_text(message)

manager = ConnectionManager()

@router.post("/resume-mock/start", dependencies=[Depends(plan.require("mock_interviews"))])
def start_resume_mock_interview(
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_student)
):
    student = db.query(Student).filter(Student.user_id == current_user.id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
        
    latest_resume = db.query(Resume).filter(Resume.student_id == student.id).order_by(Resume.created_at.desc()).first()
    if not latest_resume:
        raise HTTPException(status_code=400, detail="Please upload a resume first to start a resume-based interview.")

    # Weekly interview limit (raises 429 when used up)
    usage_event = usage.reserve(db, student.id, usage.INTERVIEW)
        
    # Get or create the SYSTEM_RESUME_MOCK job
    mock_job = db.query(Job).filter(Job.source == "SYSTEM_RESUME_MOCK").first()
    if not mock_job:
        mock_job = Job(
            title="Resume-Based AI Interview",
            description="A dynamically generated interview based entirely on your resume.",
            source="SYSTEM_RESUME_MOCK",
            is_active=False
        )
        db.add(mock_job)
        db.commit()
        db.refresh(mock_job)
        
    # Create application
    application = Application(
        student_id=student.id,
        job_id=mock_job.id,
        resume_id=latest_resume.id,
        is_mock=True,
        status="INTERVIEW_AVAILABLE"
    )
    db.add(application)
    db.commit()
    db.refresh(application)
    
    # Create interview
    interview = Interview(
        application_id=application.id,
        status="IN_PROGRESS"
    )
    db.add(interview)
    db.flush()
    usage_event.ref_id = interview.id
    db.commit()
    db.refresh(interview)
    
    generate_interview_questions.delay(interview.id)
    
    return {"interview_id": interview.id, "status": interview.status}

@router.post("/{app_id}/start", dependencies=[Depends(plan.require("mock_interviews"))])
def start_interview(
    app_id: int,
    restart: bool = False,
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_student)
):
    application = db.query(Application).filter(Application.id == app_id).first()
    if not application or application.student.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Application not found")
        
    # Get the latest interview
    interview = db.query(Interview).filter(Interview.application_id == app_id).order_by(Interview.created_at.desc()).first()
    
    is_new = False
    if not interview or (interview.status == "COMPLETED" and restart):
        # Weekly interview limit (raises 429 when used up)
        usage_event = usage.reserve(db, application.student_id, usage.INTERVIEW)
        interview = Interview(
            application_id=app_id,
            status="IN_PROGRESS"
        )
        db.add(interview)
        db.flush()
        usage_event.ref_id = interview.id
        db.commit()
        db.refresh(interview)
        is_new = True
        
    question_count = db.query(InterviewQuestion).filter(InterviewQuestion.interview_id == interview.id).count()
    if question_count == 0:
        if interview.status == "FAILED":
            # A failed interview was refunded; retrying it uses the limit again
            if not usage.is_charged(db, usage.INTERVIEW, interview.id):
                usage.reserve(db, application.student_id, usage.INTERVIEW, ref_id=interview.id)
            interview.status = "IN_PROGRESS"
            import datetime
            interview.created_at = datetime.datetime.utcnow()
            db.commit()
        # Trigger generation if questions don't exist yet
        generate_interview_questions.delay(interview.id)
        
    return {"interview_id": interview.id, "status": interview.status}

@router.post("/{interview_id}/resume", dependencies=[Depends(plan.require("mock_interviews"))])
def upload_interview_resume(
    interview_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_student)
):
    interview = db.query(Interview).filter(Interview.id == interview_id).first()
    if not interview or interview.application.student.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Interview not found")
        
    if not file.filename.endswith('.pdf'):
        raise HTTPException(status_code=400, detail="Only PDF files are supported")

    content = file.file.read()  # sync endpoint: runs in a worker thread, not blocking others
    text = ""
    try:
        pdf_reader = PyPDF2.PdfReader(io.BytesIO(content))
        for page in pdf_reader.pages:
            page_text = page.extract_text()
            if page_text:
                text += page_text + "\n"
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to parse PDF: {str(e)}")

    # Monthly resume analysis limit (raises 429 when used up)
    usage_event = usage.reserve(db, interview.application.student_id, usage.RESUME_ANALYSIS)

    # Save the file to disk so it can be downloaded later
    import os
    import time
    uploads_dir = os.path.join(os.getcwd(), "uploads", "resumes")
    os.makedirs(uploads_dir, exist_ok=True)
    
    # Clean the filename and make it unique
    safe_filename = "".join([c for c in file.filename if c.isalpha() or c.isdigit() or c=='.']).rstrip()
    unique_filename = f"resume_{interview_id}_{int(time.time())}_{safe_filename}"
    filepath = os.path.join(uploads_dir, unique_filename)
    
    with open(filepath, "wb") as f:
        f.write(content)
        
    relative_url = f"/uploads/resumes/{unique_filename}"

    resume = Resume(
        student_id=interview.application.student_id,
        file_url=relative_url,
        extracted_text=text,
        overall_score=0.0
    )
    db.add(resume)
    db.flush()
    usage_event.ref_id = resume.id
    db.commit()
    db.refresh(resume)
    
    interview.application.resume_id = resume.id
    interview.status = "IN_PROGRESS"
    import datetime
    interview.created_at = datetime.datetime.utcnow()
    db.commit()
    
    # Re-trigger questions
    generate_interview_questions.delay(interview.id)
    
    # Also trigger AI analysis on the resume to generate scores
    from app.worker.tasks import analyze_resume
    analyze_resume.delay(resume.id)
    
    return {"message": "Resume uploaded, analyzing resume and generating questions", "status": interview.status}

@router.get("/{interview_id}/status")
def get_interview_status(
    interview_id: int,
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_student)
):
    interview = db.query(Interview).filter(Interview.id == interview_id).first()
    if not interview or interview.application.student.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Interview not found")
        
    question_count = db.query(InterviewQuestion).filter(InterviewQuestion.interview_id == interview_id).count()
    
    import datetime
    if interview.status == "IN_PROGRESS" and question_count == 0:
        time_diff = datetime.datetime.utcnow() - interview.created_at
        from app.core.config import settings
        if time_diff.total_seconds() > settings.QUESTION_GENERATION_TIMEOUT_SECONDS:
            interview.status = "FAILED"
            # The student never got this interview, so give the unit back
            usage.refund(db, usage.INTERVIEW, interview.id)
            db.commit()
    
    failure_reason = None
    if interview.status == "FAILED":
        # Only ask for a new resume when the resume really is the problem.
        resume = db.query(Resume).filter(Resume.id == interview.application.resume_id).first()
        has_text = bool(resume and (resume.extracted_text or "").strip())
        failure_reason = "AI_UNAVAILABLE" if has_text else "RESUME_UNREADABLE"

    return {
        "status": interview.status,
        "failure_reason": failure_reason,
        "application_id": interview.application_id,
        "question_count": question_count,
        "is_ready": question_count >= 5,
        "is_mock": interview.application.is_mock
    }

# --- Speech (voice) ---
# Whisper and Kokoro run in the separate speech_worker container in production
# (SPEECH_MODE=worker), or inside this process when SPEECH_MODE=local.
from app.services import speech_client, interview_queue


@router.get("/ws-check")
def check_ws():
    try:
        import websockets
        return {"status": "ok", "websockets_installed": True}
    except ImportError:
        return {"status": "ok", "websockets_installed": False}


@router.get("/preload-models")
def preload_models():
    if speech_client.is_ready():
        return {"status": "ready"}
    speech_client.start_preload()
    return {"status": "started"}


@router.get("/preload-status")
def get_preload_status():
    return {"status": "ready" if speech_client.is_ready() else "loading"}

def generate_dynamic_followup_question(
    resume_summary: str, 
    job_context: str, 
    previous_question: str, 
    previous_answer: str, 
    planned_question: str
) -> str:
    from app.core.config import settings
    import requests
    api_key = settings.CLAUDE_API_KEY
    if not api_key:
        return planned_question
        
    system_prompt = """You are an expert AI Technical Interviewer conducting a live technical interview.
The candidate just answered your previous technical question. 

YOUR TASK:
Generate the EXACT spoken response you will say next.
1. Briefly acknowledge/critique their specific answer (e.g., "Good explanation of how indexing speeds up reads," or "You touched on state management, but...").
2. Then, seamlessly bridge to and ask the NEXT planned technical question.
3. Incorporate context from their resume and job requirements to make it feel deeply personalized and conversational.

STRICT FORMAT:
- Output ONLY what you will speak out loud.
- Do NOT include any quotation marks, stage directions, markdown, or commentary.
- Keep it concise, natural, and professional (2-4 sentences total)."""

    user_content = f"""TARGET JOB CONTEXT:
{job_context}

CANDIDATE RESUME HIGHLIGHTS:
{resume_summary}

PREVIOUS QUESTION ASKED:
{previous_question}

CANDIDATE'S ACTUAL SPOKEN ANSWER:
{previous_answer}

PLANNED TARGET QUESTION:
{planned_question}

Generate your spoken response:"""
    
    payload = {
        "model": "claude-haiku-4-5-20251001",
        "system": system_prompt,
        "max_tokens": 512,
        "messages": [
            {"role": "user", "content": user_content}
        ]
    }
    
    headers = {
        "x-api-key": api_key,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json"
    }
    
    try:
        response = requests.post(
            "https://api.anthropic.com/v1/messages",
            headers=headers,
            json=payload,
            timeout=15
        )
        response.raise_for_status()
        data = response.json()
        return data["content"][0]["text"].strip()
    except Exception as e:
        print(f"Error generating dynamic followup: {e}")
        return planned_question


INTRO_RESUME_MOCK = "Hello! I am your AI interviewer for this Resume-Based mock interview. I have reviewed your resume and prepared a customized technical interview. Let's begin when you are ready."
OUTRO_TEXT = "Thank you for your time and thoughtful responses! That concludes our technical interview. Our AI evaluation engine is now analyzing your results. Have a great day!"


def _append_report(db, interview_id: int, key: str, entry: dict):
    import json
    interview = db.query(Interview).filter(Interview.id == interview_id).first()
    if not interview:
        return None
    report_data = {}
    if interview.report_json:
        try:
            report_data = json.loads(interview.report_json)
        except Exception:
            pass
    report_data.setdefault(key, []).append(entry)
    interview.report_json = json.dumps(report_data)
    db.commit()
    return interview


# The room page sends its login token as the first message, right after connecting.
WS_AUTH_TIMEOUT_SECONDS = 10


async def _receive_login(websocket: WebSocket):
    """Wait for the first message, {"action": "auth", "token": "..."}.
    Returns (user id or None, whether a login was sent at all). The token travels
    as a message, not in the address, so it never ends up in server logs."""
    import asyncio
    import json
    try:
        data = json.loads(await asyncio.wait_for(websocket.receive_text(), timeout=WS_AUTH_TIMEOUT_SECONDS))
    except (asyncio.TimeoutError, ValueError, KeyError):
        return None, False
    if not isinstance(data, dict) or data.get("action") != "auth":
        return None, False
    token = data.get("token")
    return (deps.user_id_from_token(token) if isinstance(token, str) else None), True


@router.websocket("/{interview_id}/ws")
async def websocket_endpoint(websocket: WebSocket, interview_id: int):
    import asyncio
    import json
    import base64
    import os
    import time
    from datetime import datetime
    from app.db.session import SessionLocal

    await manager.connect(websocket)
    loop = asyncio.get_running_loop()

    def run_db(fn):
        """Database work runs in a worker thread so a slow database can never
        freeze the other students' connections handled by this process."""
        return loop.run_in_executor(None, fn)

    # expire_on_commit=False lets us commit after every step (which hands the
    # database connection back to the pool) while keeping the loaded objects.
    db = SessionLocal(expire_on_commit=False)
    current_question_index = -1
    slot_started_at = None
    finished = False
    heartbeat_task = None

    try:
        user_id, login_sent = await _receive_login(websocket)
        if user_id is None:
            # "not found" makes room pages opened before this check existed stop
            # and show their Reload button; after a reload the interview continues.
            message = (
                "Your login was not found or has expired. Please sign in again. Your progress is saved."
                if login_sent else
                "Your login was not found. Please reload this page and your interview will continue where you left off."
            )
            await websocket.send_json({"type": "error", "code": "login" if login_sent else "reload", "message": message})
            await websocket.close(code=1008)
            return

        def _load():
            iv = db.query(Interview).filter(Interview.id == interview_id).first()
            app_ = db.query(Application).filter(Application.id == iv.application_id).first() if iv else None
            # Only the student who owns the interview may enter the room.
            owner = db.query(User).join(Student, Student.user_id == User.id).filter(
                Student.id == app_.student_id, User.id == user_id, User.role == UserRole.STUDENT
            ).first() if app_ else None
            if not owner:
                db.commit()
                return None, None, None, None, []
            job_ = db.query(Job).filter(Job.id == app_.job_id).first() if app_ else None
            resume_ = db.query(Resume).filter(Resume.id == app_.resume_id).first() if app_ else None
            qs = db.query(InterviewQuestion).filter(InterviewQuestion.interview_id == interview_id).order_by(InterviewQuestion.id).all()
            db.commit()  # release the DB connection while the student waits / talks
            return iv, app_, job_, resume_, qs

        interview, application, job, resume, questions = await run_db(_load)
        if not interview:
            await websocket.send_json({"type": "error", "message": "Interview not found"})
            await websocket.close(code=1008)
            return

        if interview.status == "DISQUALIFIED":
            await websocket.send_json({"type": "error", "message": "Disqualified due to proctoring violation."})
            await websocket.close()
            return

        job_title = job.title if job else "Software Engineer"
        job_skills = job.skills if job else "Technical Skills"
        resume_text = resume.extracted_text if (resume and resume.extracted_text) else ""

        if not questions:
            await websocket.send_json({"type": "error", "message": "No questions found"})
            await websocket.close()
            return

        # A finished interview: show the end screen instead of starting over.
        if interview.status == "COMPLETED":
            await websocket.send_json({
                "type": "ai_speech",
                "text": OUTRO_TEXT,
                "audio_b64": "",
                "state": "CONCLUSION"
            })
            while True:
                await websocket.receive_text()

        # --- Waiting room: wait for a free interview slot ---
        position = await interview_queue.try_acquire(interview_id)
        last_sent = 0.0
        while position > 0:
            now = time.monotonic()
            if now - last_sent >= 3:
                info = await interview_queue.wait_estimate(position)
                await websocket.send_json({"type": "queue", **info})
                last_sent = now
            try:
                # Keep reading so we notice if the student leaves (pings arrive every 20s)
                await asyncio.wait_for(websocket.receive_text(), timeout=3)
            except asyncio.TimeoutError:
                pass
            position = await interview_queue.try_acquire(interview_id)
        slot_started_at = time.time()

        async def _keep_slot():
            while True:
                await asyncio.sleep(15)
                await interview_queue.heartbeat(interview_id)

        heartbeat_task = asyncio.create_task(_keep_slot())

        async def send_status_while(coro, status_text: str):
            """Await `coro`, sending a status message every 5s so the
            connection stays alive and the student sees progress."""
            task = asyncio.ensure_future(coro)
            while not task.done():
                try:
                    await asyncio.wait_for(asyncio.shield(task), timeout=5.0)
                except asyncio.TimeoutError:
                    try:
                        await websocket.send_json({"type": "status", "status": status_text})
                    except Exception:
                        pass
            return task.result()

        async def generate_audio_with_keepalive(text: str):
            return await send_status_while(speech_client.synthesize(text), "AI is preparing voice...")

        async def send_question(index: int, prefix: str = ""):
            q_text = questions[index].question_text
            await websocket.send_json({"type": "status", "status": "AI is speaking..."})
            spoken = f"{prefix}{q_text}" if prefix else q_text
            audio_b64 = await generate_audio_with_keepalive(spoken)
            await websocket.send_json({
                "type": "ai_speech",
                "text": spoken,
                "audio_b64": audio_b64,
                "state": f"QUESTION_{index + 1}",
                "question_id": questions[index].id
            })
            await interview_queue.save_progress(interview_id, index, questions[index].id)

        # --- Continue where we left off after a dropped connection ---
        progress = await interview_queue.get_progress(interview_id)
        resumed = False
        if progress:
            idx = progress.get("index", -1)
            if 0 <= idx < len(questions) and questions[idx].id == progress.get("question_id"):
                current_question_index = idx
                await send_question(idx, prefix="Welcome back! Let's continue where we left off. ")
                resumed = True

        if not resumed:
            # Initial connection greeting
            if job and job.source == "SYSTEM_RESUME_MOCK":
                intro_text = INTRO_RESUME_MOCK
            else:
                intro_text = f"Hello! I am your AI interviewer for the {job_title} position. I have reviewed your resume and prepared a customized technical interview. Let's begin when you are ready."
            await websocket.send_json({"type": "status", "status": "AI is ready..."})
            audio_b64 = await generate_audio_with_keepalive(intro_text)
            await websocket.send_json({
                "type": "ai_speech",
                "text": intro_text,
                "audio_b64": audio_b64,
                "state": "INTRODUCTION"
            })

        while True:
            data_str = await websocket.receive_text()
            await interview_queue.heartbeat(interview_id)
            data = json.loads(data_str)
            action = data.get("action")

            if action == "next_question":
                if finished:
                    continue
                current_question_index += 1
                if current_question_index < len(questions):
                    q_text = questions[current_question_index].question_text

                    if current_question_index > 0:
                        # Freshly query the database for the previous question to ensure transcript is present
                        prev_q_num = current_question_index  # previous question number (1-based)
                        def _prev():
                            q = db.query(InterviewQuestion).filter(
                                InterviewQuestion.interview_id == interview_id,
                                InterviewQuestion.question_number == prev_q_num
                            ).first()
                            db.commit()
                            return q
                        prev_q = await run_db(_prev)

                        if prev_q and prev_q.answer_transcript and len(prev_q.answer_transcript.strip()) > 3:
                            await websocket.send_json({"type": "status", "status": "AI is analyzing your answer..."})

                            def _get_transition():
                                return generate_dynamic_followup_question(
                                    resume_summary=resume_text[:1500] if resume_text else "",
                                    job_context=f"{job_title} - {job_skills}",
                                    previous_question=prev_q.question_text,
                                    previous_answer=prev_q.answer_transcript,
                                    planned_question=q_text
                                )

                            dynamic_q = await loop.run_in_executor(None, _get_transition)
                            if dynamic_q:
                                questions[current_question_index].question_text = dynamic_q
                                await run_db(db.commit)

                    await send_question(current_question_index)
                else:
                    await websocket.send_json({"type": "status", "status": "AI is speaking..."})
                    audio_b64 = await generate_audio_with_keepalive(OUTRO_TEXT)
                    await websocket.send_json({
                        "type": "ai_speech",
                        "text": OUTRO_TEXT,
                        "audio_b64": audio_b64,
                        "state": "CONCLUSION"
                    })

                    # Mark interview completed and trigger async evaluation
                    def _complete():
                        iv = db.query(Interview).filter(Interview.id == interview_id).first()
                        already = iv.status == "COMPLETED"
                        iv.status = "COMPLETED"
                        db.commit()
                        if already:
                            return
                        try:
                            from app.worker.tasks import evaluate_interview
                            evaluate_interview.delay(interview_id)

                            # Award 50 points for completing a mock interview
                            student = iv.application.student
                            if student:
                                student.total_points = (student.total_points or 0) + 50
                            db.commit()
                        except Exception as e:
                            db.rollback()
                            print(f"Failed to queue evaluation task: {e}")

                    await run_db(_complete)
                    finished = True
                    await interview_queue.clear_progress(interview_id)
                    await interview_queue.release(interview_id, slot_started_at)

            elif action == "answer":
                answer_audio_b64 = data.get("audio_b64")
                question_id = data.get("question_id")

                if answer_audio_b64 and question_id:
                    await websocket.send_json({"type": "status", "status": "AI is transcribing your answer..."})

                    if "," in answer_audio_b64:
                        answer_audio_b64 = answer_audio_b64.split(",")[1]
                    audio_bytes = base64.b64decode(answer_audio_b64)

                    transcript = await send_status_while(
                        speech_client.transcribe(audio_bytes), "AI is transcribing your answer..."
                    )

                    def _save_answer():
                        q_record = db.query(InterviewQuestion).filter(
                            InterviewQuestion.id == question_id,
                            InterviewQuestion.interview_id == interview_id
                        ).first()
                        if q_record:
                            q_record.answer_transcript = transcript
                        db.commit()
                    await run_db(_save_answer)

                    await websocket.send_json({
                        "type": "transcript",
                        "text": transcript
                    })

            elif action == "snapshot":
                image_b64 = data.get("image_b64")
                if image_b64:
                    if "," in image_b64:
                        image_b64 = image_b64.split(",")[1]
                    try:
                        image_bytes = base64.b64decode(image_b64)
                        uploads_dir = os.path.join(os.getcwd(), "uploads", "snapshots")
                        os.makedirs(uploads_dir, exist_ok=True)
                        filename = f"interview_{interview_id}_{int(time.time())}.jpg"
                        filepath = os.path.join(uploads_dir, filename)

                        def _write():
                            with open(filepath, "wb") as f:
                                f.write(image_bytes)
                        await loop.run_in_executor(None, _write)

                        # Save path to interview.report_json
                        entry = {
                            "url": f"/uploads/snapshots/{filename}",
                            "timestamp": datetime.utcnow().isoformat()
                        }
                        await run_db(lambda: _append_report(db, interview_id, "snapshots", entry))
                    except Exception as e:
                        await run_db(db.rollback)
                        print(f"Failed to save snapshot: {e}")

            elif action == "tab_warning":
                warning_count = data.get("warning_count", 1)
                entry = {
                    "type": "TAB_SWITCH_WARNING",
                    "count": warning_count,
                    "timestamp": datetime.utcnow().isoformat()
                }
                await run_db(lambda: _append_report(db, interview_id, "proctoring_logs", entry))

            elif action == "disqualify":
                def _disqualify():
                    iv = db.query(Interview).filter(Interview.id == interview_id).first()
                    if iv:
                        iv.status = "DISQUALIFIED"
                        iv.overall_score = 0.0
                        db.commit()
                        _append_report(db, interview_id, "proctoring_logs", {
                            "type": "DISQUALIFIED",
                            "reason": "Exceeded maximum allowed tab-switching warnings",
                            "timestamp": datetime.utcnow().isoformat()
                        })
                    if application:
                        db.query(Application).filter(Application.id == application.id).update(
                            {Application.status: ApplicationStatus.REJECTED}, synchronize_session=False)
                        db.commit()
                await run_db(_disqualify)

                await interview_queue.clear_progress(interview_id)
                await interview_queue.release(interview_id)
                await websocket.send_json({"type": "error", "message": "Disqualified due to proctoring violation."})
                await websocket.close()
                break

            # "ping" and anything unknown: nothing to do

    except WebSocketDisconnect:
        pass
    except Exception as e:
        print(f"WS Error: {e}")
        try:
            await run_db(db.rollback)
        except Exception:
            pass
        try:
            await websocket.send_json({"type": "error", "message": "Temporary server problem. Reconnecting..."})
        except Exception:
            pass
    finally:
        manager.disconnect(websocket)
        if heartbeat_task:
            heartbeat_task.cancel()
        # If the connection dropped mid-interview we keep the slot for a short
        # grace period (it simply stops being refreshed) so the student can
        # reconnect straight back in. It is freed automatically after that.
        try:
            await run_db(db.close)
        except Exception:
            db.close()
