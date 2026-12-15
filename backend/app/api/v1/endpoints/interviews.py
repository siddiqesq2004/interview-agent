from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect, UploadFile, File
from sqlalchemy.orm import Session
from app.api import deps
from app.models.user import User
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
        self.active_connections.remove(websocket)

    async def send_personal_message(self, message: str, websocket: WebSocket):
        await websocket.send_text(message)

manager = ConnectionManager()

@router.post("/resume-mock/start")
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

@router.post("/{app_id}/start")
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

@router.post("/{interview_id}/resume")
async def upload_interview_resume(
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

    content = await file.read()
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
        if time_diff.total_seconds() > 60:
            interview.status = "FAILED"
            # The student never got this interview, so give the unit back
            usage.refund(db, usage.INTERVIEW, interview.id)
            db.commit()
    
    return {
        "status": interview.status,
        "question_count": question_count,
        "is_ready": question_count >= 5,
        "is_mock": interview.application.is_mock
    }

# --- AI Models Lazy Loading ---
_whisper_model = None
_kokoro_pipeline = None

def get_whisper_model():
    global _whisper_model
    if _whisper_model is None:
        import whisper
        _whisper_model = whisper.load_model("small")
    return _whisper_model

def get_kokoro_pipeline():
    global _kokoro_pipeline
    if _kokoro_pipeline is None:
        from kokoro import KPipeline
        _kokoro_pipeline = KPipeline(lang_code='a')
    return _kokoro_pipeline

def text_to_base64_audio(text: str) -> str:
    try:
        pipeline = get_kokoro_pipeline()
        generator = pipeline(text, voice='af_heart', speed=1)
        
        import soundfile as sf
        import numpy as np
        import io
        
        audio_data = []
        for i, (gs, ps, audio) in enumerate(generator):
            audio_data.append(audio)
            
        if not audio_data:
            return ""
            
        combined_audio = np.concatenate(audio_data)
        wav_io = io.BytesIO()
        sf.write(wav_io, combined_audio, 24000, format='WAV')
        wav_io.seek(0)
        import base64
        return base64.b64encode(wav_io.read()).decode('utf-8')
    except Exception as e:
        print(f"TTS Error: {e}")
        return ""

@router.get("/ws-check")
def check_ws():
    try:
        import websockets
        return {"status": "ok", "websockets_installed": True}
    except ImportError:
        return {"status": "ok", "websockets_installed": False}

_is_preloading = False

@router.get("/preload-models")
async def preload_models():
    global _is_preloading
    if _is_preloading:
        return {"status": "started"}
        
    global _whisper_model, _kokoro_pipeline
    if _whisper_model is not None and _kokoro_pipeline is not None:
        return {"status": "ready"}
        
    _is_preloading = True
    import asyncio
    loop = asyncio.get_running_loop()
    
    def _preload():
        global _is_preloading
        try:
            get_whisper_model()
            get_kokoro_pipeline()
        finally:
            _is_preloading = False
            
    # Fire and forget in the background
    loop.run_in_executor(None, _preload)
    return {"status": "started"}

@router.get("/preload-status")
def get_preload_status():
    global _whisper_model, _kokoro_pipeline
    is_ready = _whisper_model is not None and _kokoro_pipeline is not None
    return {"status": "ready" if is_ready else "loading"}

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

@router.websocket("/{interview_id}/ws")
async def websocket_endpoint(websocket: WebSocket, interview_id: int):
    await manager.connect(websocket)
    from app.db.session import SessionLocal
    from datetime import datetime
    db = SessionLocal()
    current_question_index = -1
    
    try:
        interview = db.query(Interview).filter(Interview.id == interview_id).first()
        if not interview:
            await websocket.send_json({"type": "error", "message": "Interview not found"})
            await websocket.close()
            return

        application = db.query(Application).filter(Application.id == interview.application_id).first()
        job = db.query(Job).filter(Job.id == application.job_id).first() if application else None
        resume = db.query(Resume).filter(Resume.id == application.resume_id).first() if application else None

        job_title = job.title if job else "Software Engineer"
        job_skills = job.skills if job else "Technical Skills"
        resume_text = resume.extracted_text if (resume and resume.extracted_text) else ""

        questions = db.query(InterviewQuestion).filter(InterviewQuestion.interview_id == interview_id).order_by(InterviewQuestion.id).all()
        if not questions:
            await websocket.send_json({"type": "error", "message": "No questions found"})
            await websocket.close()
            return
            
        import asyncio
        loop = asyncio.get_running_loop()
        
        async def generate_audio_with_keepalive(text: str):
            async def _run_blocking():
                return await loop.run_in_executor(None, text_to_base64_audio, text)
                
            task = asyncio.create_task(_run_blocking())
            while not task.done():
                try:
                    await asyncio.wait_for(asyncio.shield(task), timeout=5.0)
                except asyncio.TimeoutError:
                    try:
                        await websocket.send_json({"type": "status", "status": "AI is preparing voice..."})
                    except:
                        pass
            return task.result()

        # Initial connection greeting
        if job and job.source == "SYSTEM_RESUME_MOCK":
            intro_text = "Hello! I am your AI interviewer for this Resume-Based mock interview. I have reviewed your resume and prepared a customized technical interview. Let's begin when you are ready."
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
        
        import json
        import base64
        import tempfile
        import os
        
        while True:
            data_str = await websocket.receive_text()
            data = json.loads(data_str)
            action = data.get("action")
            
            if action == "next_question":
                current_question_index += 1
                if current_question_index < len(questions):
                    q_text = questions[current_question_index].question_text
                    
                    if current_question_index > 0:
                        # Freshly query the database for the previous question to ensure transcript is present
                        prev_q_num = current_question_index # previous question number (1-based)
                        prev_q = db.query(InterviewQuestion).filter(
                            InterviewQuestion.interview_id == interview_id,
                            InterviewQuestion.question_number == prev_q_num
                        ).first()
                        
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
                                q_text = dynamic_q
                                questions[current_question_index].question_text = q_text
                                db.commit()

                    await websocket.send_json({"type": "status", "status": "AI is speaking..."})
                    audio_b64 = await generate_audio_with_keepalive(q_text)
                    await websocket.send_json({
                        "type": "ai_speech",
                        "text": q_text,
                        "audio_b64": audio_b64,
                        "state": f"QUESTION_{current_question_index + 1}",
                        "question_id": questions[current_question_index].id
                    })
                else:
                    outro_text = "Thank you for your time and thoughtful responses! That concludes our technical interview. Our AI evaluation engine is now analyzing your results. Have a great day!"
                    await websocket.send_json({"type": "status", "status": "AI is speaking..."})
                    audio_b64 = await generate_audio_with_keepalive(outro_text)
                    await websocket.send_json({
                        "type": "ai_speech",
                        "text": outro_text,
                        "audio_b64": audio_b64,
                        "state": "CONCLUSION"
                    })
                    
                    # Mark interview completed and trigger async evaluation
                    interview.status = "COMPLETED"
                    db.commit()
                    try:
                        from app.worker.tasks import evaluate_interview
                        evaluate_interview.delay(interview_id)
                        
                        # Award 50 points for completing a mock interview
                        student = interview.application.student
                        if student:
                            student.total_points = (student.total_points or 0) + 50
                            db.commit()
                            
                    except Exception as e:
                        print(f"Failed to queue evaluation task: {e}")
                    
            elif action == "answer":
                answer_audio_b64 = data.get("audio_b64")
                question_id = data.get("question_id")
                
                if answer_audio_b64 and question_id:
                    await websocket.send_json({"type": "status", "status": "AI is transcribing your answer..."})
                    
                    if "," in answer_audio_b64:
                        answer_audio_b64 = answer_audio_b64.split(",")[1]
                    audio_bytes = base64.b64decode(answer_audio_b64)
                    
                    def process_audio(b_data):
                        with tempfile.NamedTemporaryFile(delete=False, suffix=".webm") as tmp:
                            tmp.write(b_data)
                            tmp_path = tmp.name
                        try:
                            whisper_model = get_whisper_model()
                            result = whisper_model.transcribe(tmp_path)
                            return result["text"].strip(), tmp_path
                        except Exception as e:
                            return f"[Transcription Failed]: {e}", tmp_path
                            
                    transcript, tmp_path = await loop.run_in_executor(None, process_audio, audio_bytes)
                    
                    try:
                        os.remove(tmp_path)
                    except:
                        pass
                        
                    q_record = db.query(InterviewQuestion).filter(InterviewQuestion.id == question_id).first()
                    if q_record:
                        q_record.answer_transcript = transcript
                        db.commit()
                        db.refresh(q_record)
                        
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
                        import time
                        filename = f"interview_{interview_id}_{int(time.time())}.jpg"
                        filepath = os.path.join(uploads_dir, filename)
                        with open(filepath, "wb") as f:
                            f.write(image_bytes)
                            
                        # Save path to interview.report_json
                        interview = db.query(Interview).filter(Interview.id == interview_id).first()
                        if interview:
                            report_data = {}
                            if interview.report_json:
                                try:
                                    report_data = json.loads(interview.report_json)
                                except:
                                    pass
                            if "snapshots" not in report_data:
                                report_data["snapshots"] = []
                            report_data["snapshots"].append({
                                "url": f"/uploads/snapshots/{filename}",
                                "timestamp": datetime.utcnow().isoformat()
                            })
                            interview.report_json = json.dumps(report_data)
                            db.commit()
                    except Exception as e:
                        print(f"Failed to save snapshot: {e}")
                        
            elif action == "tab_warning":
                warning_count = data.get("warning_count", 1)
                interview = db.query(Interview).filter(Interview.id == interview_id).first()
                if interview:
                    report_data = {}
                    if interview.report_json:
                        try:
                            report_data = json.loads(interview.report_json)
                        except:
                            pass
                    if "proctoring_logs" not in report_data:
                        report_data["proctoring_logs"] = []
                    report_data["proctoring_logs"].append({
                        "type": "TAB_SWITCH_WARNING",
                        "count": warning_count,
                        "timestamp": datetime.utcnow().isoformat()
                    })
                    interview.report_json = json.dumps(report_data)
                    db.commit()
                        
            elif action == "disqualify":
                interview = db.query(Interview).filter(Interview.id == interview_id).first()
                if interview:
                    interview.status = "DISQUALIFIED"
                    interview.overall_score = 0.0
                    report_data = {}
                    if interview.report_json:
                        try:
                            report_data = json.loads(interview.report_json)
                        except:
                            pass
                    if "proctoring_logs" not in report_data:
                        report_data["proctoring_logs"] = []
                    report_data["proctoring_logs"].append({
                        "type": "DISQUALIFIED",
                        "reason": "Exceeded maximum allowed tab-switching warnings",
                        "timestamp": datetime.utcnow().isoformat()
                    })
                    interview.report_json = json.dumps(report_data)
                    db.commit()
                    
                if application:
                    application.status = ApplicationStatus.REJECTED
                    db.commit()
                    
                await websocket.send_json({"type": "error", "message": "Disqualified due to proctoring violation."})
                await websocket.close()
                break
                    
    except WebSocketDisconnect:
        manager.disconnect(websocket)
    except Exception as e:
        print(f"WS Error: {e}")
        try:
            await websocket.send_json({"type": "error", "message": str(e)})
        except:
            pass
        manager.disconnect(websocket)
    finally:
        db.close()
