import time
from app.worker.celery_app import celery_app
from app.db.session import SessionLocal
from app.models.all_models import Resume, Application, ApplicationStatus, Job, Interview, InterviewQuestion

@celery_app.task(name="app.worker.tasks.analyze_resume", rate_limit='50/m')
def analyze_resume(resume_id: int):
    db = SessionLocal()
    try:
        resume = db.query(Resume).filter(Resume.id == resume_id).first()
        if resume:
            from app.core.config import settings
            import requests
            import json

            api_key = settings.CLAUDE_API_KEY
            if not api_key:
                print("CLAUDE_API_KEY is not configured.")
                resume.overall_score = 0
                resume.ai_analysis_json = json.dumps({"error": "AI not configured"})
                from app.services import usage
                usage.refund(db, usage.RESUME_ANALYSIS, resume.id)
                db.commit()
                return

            headers = {
                "x-api-key": api_key,
                "anthropic-version": "2023-06-01",
                "content-type": "application/json"
            }
            
            system_prompt = """You are an expert technical recruiter AI. Analyze the candidate's resume and strictly output ONLY valid JSON without any markdown wrapping.
The JSON must perfectly match this schema:
{
  "overall_score": <int 0-100>,
  "skills_score": <int 0-100>,
  "experience_score": <int 0-100>,
  "strengths": ["list", "of", "strings"],
  "weaknesses": ["list", "of", "strings"],
  "improvement_suggestions": ["list", "of", "strings"]
}"""
            
            payload = {
                "model": "claude-haiku-4-5-20251001",
                "system": system_prompt,
                "max_tokens": 1024,
                "messages": [
                    {
                        "role": "user",
                        "content": f"Here is the resume text to analyze:\n\n{resume.extracted_text or 'No text found in PDF.'}"
                    }
                ]
            }

            try:
                response = requests.post(
                    "https://api.anthropic.com/v1/messages",
                    headers=headers,
                    json=payload,
                    timeout=30
                )
                response.raise_for_status()
                data = response.json()
                
                result_text = data["content"][0]["text"].strip()
                
                # Strip markdown code blocks if the model ignored instructions
                if result_text.startswith("```json"):
                    result_text = result_text[7:]
                if result_text.startswith("```"):
                    result_text = result_text[3:]
                if result_text.endswith("```"):
                    result_text = result_text[:-3]
                result_text = result_text.strip()
                
                parsed_json = json.loads(result_text)
                
                resume.overall_score = float(parsed_json.get("overall_score", 0))
                resume.ai_analysis_json = json.dumps(parsed_json)
                
                db.commit()
            except Exception as e:
                print(f"Error calling Claude API: {e}")
                resume.overall_score = 0
                resume.ai_analysis_json = json.dumps({"error": f"AI Processing Failed: {str(e)}"})
                # Analysis failed, so the student gets this resume analysis back
                from app.services import usage
                usage.refund(db, usage.RESUME_ANALYSIS, resume.id)
                db.commit()
    finally:
        db.close()

@celery_app.task(name="app.worker.tasks.transcribe_audio", rate_limit='50/m')
def transcribe_audio(interview_id: int, question_id: int, audio_path: str):
    # This would invoke the Whisper service. Mocking for now.
    time.sleep(3)
    
    db = SessionLocal()
    try:
        # Mocking evaluation
        pass
    finally:
        db.close()

@celery_app.task(name="app.worker.tasks.generate_interview_questions", rate_limit='50/m')
def generate_interview_questions(interview_id: int):
    db = SessionLocal()
    try:
        interview = db.query(Interview).filter(Interview.id == interview_id).first()
        if not interview:
            return
            
        try:
            application = db.query(Application).filter(Application.id == interview.application_id).first()
            job = db.query(Job).filter(Job.id == application.job_id).first() if application else None
            resume = db.query(Resume).filter(Resume.id == application.resume_id).first() if application else None
            
            job_title = job.title if job else "Software Engineer"
            job_reqs = job.requirements if job else "General requirements"
            job_skills = job.skills if job else "General skills"
            resume_text = resume.extracted_text if resume else "Candidate resume not available."
            
            from app.core.config import settings
            import requests
            import json

            api_key = settings.CLAUDE_API_KEY
            if not api_key:
                raise Exception("CLAUDE_API_KEY is not configured.")

            headers = {
                "x-api-key": api_key,
                "anthropic-version": "2023-06-01",
                "content-type": "application/json"
            }
            
            if job and job.source == "SYSTEM_RESUME_MOCK":
                system_prompt = """You are an expert AI interviewer.
Your task is to generate EXACTLY 5 interview questions based solely on the candidate's Resume.

STRICT RULES FOR QUESTIONS:
1. Exactly ONE question MUST explicitly ask the candidate to introduce themselves and walk you through their resume. You can place this as the 1st question, or insert it in the middle of the interview so it feels natural.
2. The other 4 questions must dive deep into specific projects, skills, and experiences mentioned in their resume.
3. HIGHLY TAILORED. Every question must explicitly reference a detail from their resume.
4. UNIQUE ANGLE. Ensure the questions are creative and different. Do not always ask the most obvious questions. Focus on unique intersections of their skills.

Do NOT include introductory or concluding speech. ONLY output valid JSON in the exact schema provided. No markdown wrapping.
Schema:
{
  "questions": [
    "Question 1 text...",
    "Question 2 text...",
    "Question 3 text...",
    "Question 4 text...",
    "Question 5 text..."
  ]
}"""
                import time
                user_content = f"Random Seed for Variety: {time.time()}\n\nCandidate Resume:\n{resume_text}"
            else:
                system_prompt = """You are an expert technical AI interviewer. 
Your task is to generate EXACTLY 5 interview questions for a candidate. 
You must analyze the provided Job Description and the Candidate's Resume. 

STRICT RULES FOR QUESTIONS:
1. NO GENERIC QUESTIONS. Do NOT ask "Tell me about yourself", "What are your strengths/weaknesses?", or generic behavioral questions.
2. HIGHLY TAILORED. Every single question MUST explicitly reference a specific technology, project, or experience from the candidate's Resume AND tie it to a requirement from the Job Description.
3. TECHNICAL DEPTH. Ask deep, technical questions based on their stated skills to verify their actual competence for this specific job role.
4. UNIQUE ANGLE. Treat every candidate as completely unique. Focus on unique intersections of their skills rather than obvious first-level questions, ensuring no two interviews ever feel exactly the same.

Do NOT include introductory or concluding speech. ONLY output valid JSON in the exact schema provided. No markdown wrapping.
Schema:
{
  "questions": [
    "Question 1 text...",
    "Question 2 text...",
    "Question 3 text...",
    "Question 4 text...",
    "Question 5 text..."
  ]
}"""
                user_content = f"Job Title: {job_title}\nJob Requirements: {job_reqs}\nJob Skills: {job_skills}\n\nCandidate Resume:\n{resume_text}"

            payload = {
                "model": "claude-haiku-4-5-20251001",
                "system": system_prompt,
                "max_tokens": 1024,
                "temperature": 0.7,
                "messages": [
                    {
                        "role": "user",
                        "content": user_content
                    }
                ]
            }

            response = requests.post(
                "https://api.anthropic.com/v1/messages",
                headers=headers,
                json=payload,
                timeout=45
            )
            response.raise_for_status()
            data = response.json()
            
            result_text = data["content"][0]["text"].strip()
            
            if result_text.startswith("```json"):
                result_text = result_text[7:]
            if result_text.startswith("```"):
                result_text = result_text[3:]
            if result_text.endswith("```"):
                result_text = result_text[:-3]
            result_text = result_text.strip()
            
            parsed_json = json.loads(result_text)
            questions = parsed_json.get("questions", [])
            
            if len(questions) < 5:
                raise Exception("AI generated less than 5 questions")
                
            # Only add first 5 if they generated more
            for i, q_text in enumerate(questions[:5]):
                q = InterviewQuestion(
                    interview_id=interview.id,
                    question_number=i+1,
                    question_text=q_text
                )
                db.add(q)
            
            db.commit()
            
        except Exception as e:
            print(f"Error generating questions: {e}")
            db.rollback()
            
            # Re-fetch interview inside exception block just to be safe
            failed_interview = db.query(Interview).filter(Interview.id == interview_id).first()
            if failed_interview:
                failed_interview.status = "FAILED"
                # Question generation failed, so the student gets this interview back
                from app.services import usage
                usage.refund(db, usage.INTERVIEW, interview_id)
                db.commit()
            
    finally:
        db.close()

@celery_app.task(name="app.worker.tasks.evaluate_interview", rate_limit='50/m')
def evaluate_interview(interview_id: int):
    db = SessionLocal()
    try:
        interview = db.query(Interview).filter(Interview.id == interview_id).first()
        if not interview:
            return
            
        application = db.query(Application).filter(Application.id == interview.application_id).first()
        job = db.query(Job).filter(Job.id == application.job_id).first() if application else None
        resume = db.query(Resume).filter(Resume.id == application.resume_id).first() if application else None
        questions = db.query(InterviewQuestion).filter(InterviewQuestion.interview_id == interview_id).order_by(InterviewQuestion.question_number).all()
        
        from app.core.config import settings
        import requests
        import json

        api_key = settings.CLAUDE_API_KEY
        if not api_key:
            print("CLAUDE_API_KEY is not configured for interview evaluation.")
            return

        # Prepare transcript format for Claude
        transcript_text = ""
        for q in questions:
            transcript_text += f"\n--- Question {q.question_number} ---\n"
            transcript_text += f"Question: {q.question_text}\n"
            transcript_text += f"Candidate Answer: {q.answer_transcript or '[No Answer / Skipped]'}\n"

        if job and job.source == "SYSTEM_RESUME_MOCK":
            system_prompt = """You are an expert Chief Technology Officer and Communication Coach. 
You will evaluate a candidate's complete technical interview transcript based solely on their resume.

Score the candidate rigorously across these 4 distinct dimensions (0 to 100 points each):
1. fluency_score (0-100): Speaking confidence, verbal articulation, coherence, structure of answers, and clarity.
2. conceptual_score (0-100): How detailed they are when explaining concepts (avoiding one-word answers), and depth of knowledge shown.
3. technical_score (0-100): Technical accuracy and correctness of domain knowledge related to their resume.
4. problem_solving_score (0-100): Analytical approach, reasoning ability, and how well they handled dynamic follow-ups.

Overall Score (0-100): A weighted score prioritizing communication and detail:
overall_score = (fluency_score * 0.40) + (conceptual_score * 0.30) + (technical_score * 0.15) + (problem_solving_score * 0.15)

Strictly output ONLY valid JSON matching this schema with NO markdown wrapping:
{
  "overall_score": <float 0-100>,
  "fluency_score": <float 0-100>,
  "conceptual_score": <float 0-100>,
  "technical_score": <float 0-100>,
  "problem_solving_score": <float 0-100>,
  "recommendation": "STRONG_HIRE" | "HIRE" | "BORDERLINE" | "REJECT",
  "executive_summary": "Comprehensive 2-3 paragraph summary of candidate performance, focusing heavily on their speaking confidence and explanation details...",
  "strengths": ["Key strength 1", "Key strength 2", "Key strength 3"],
  "weaknesses": ["Area for improvement 1", "Area for improvement 2"],
  "speech_and_fluency_improvements": ["Specific tip on how to speak more clearly", "Tip on providing more detailed answers instead of single words", "Observation on pacing or filler words"],
  "question_evaluations": [
    {
      "question_number": 1,
      "score": <float 0-100>,
      "feedback": "Specific feedback on how well the candidate answered this question, including what they missed or how they could have explained it better..."
    }
  ]
}"""
        else:
            system_prompt = """You are an expert Chief Technology Officer and AI Technical Hiring Assessor. 
You will evaluate a candidate's complete technical interview transcript against the Job Requirements and their Resume.

Score the candidate rigorously across these 4 distinct dimensions (0 to 100 points each):
1. fluency_score (0-100): Verbal articulation, coherence, structure of answers, clarity, and communication confidence.
2. conceptual_score (0-100): Deep mastery of foundational concepts, core engineering principles, and theoretical understanding.
3. technical_score (0-100): Technical accuracy, correctness of domain knowledge, syntax/tool familiarity, and handling edge cases.
4. problem_solving_score (0-100): Analytical approach, reasoning ability, adaptability, and how well they handled dynamic follow-ups.

Overall Score (0-100): A weighted score combining all dimensions:
overall_score = (technical_score * 0.35) + (conceptual_score * 0.30) + (problem_solving_score * 0.20) + (fluency_score * 0.15)

Strictly output ONLY valid JSON matching this schema with NO markdown wrapping:
{
  "overall_score": <float 0-100>,
  "fluency_score": <float 0-100>,
  "conceptual_score": <float 0-100>,
  "technical_score": <float 0-100>,
  "problem_solving_score": <float 0-100>,
  "recommendation": "STRONG_HIRE" | "HIRE" | "BORDERLINE" | "REJECT",
  "executive_summary": "Comprehensive 2-3 paragraph summary of candidate performance...",
  "strengths": ["Key strength 1", "Key strength 2", "Key strength 3"],
  "weaknesses": ["Area for improvement 1", "Area for improvement 2"],
  "speech_and_fluency_improvements": ["Specific tip on how to speak more clearly", "Tip on structuring answers better", "Observation on pacing or filler words"],
  "question_evaluations": [
    {
      "question_number": 1,
      "score": <float 0-100>,
      "feedback": "Specific feedback on how well the candidate answered this question, including what they missed or how they could have explained it better..."
    }
  ]
}"""

        user_content = f"""JOB DETAILS:
Title: {job.title if job else 'Software Engineer'}
Requirements: {job.requirements if job else 'General engineering requirements'}
Required Skills: {job.skills if job else 'General technical skills'}

CANDIDATE RESUME SUMMARY:
{resume.extracted_text[:2000] if (resume and resume.extracted_text) else 'Resume details not provided.'}

INTERVIEW TRANSCRIPT:
{transcript_text}"""

        payload = {
            "model": "claude-haiku-4-5-20251001",
            "system": system_prompt,
            "max_tokens": 2048,
            "messages": [
                {"role": "user", "content": user_content}
            ]
        }

        headers = {
            "x-api-key": api_key,
            "anthropic-version": "2023-06-01",
            "content-type": "application/json"
        }

        response = requests.post(
            "https://api.anthropic.com/v1/messages",
            headers=headers,
            json=payload,
            timeout=60
        )
        response.raise_for_status()
        data = response.json()
        
        result_text = data["content"][0]["text"].strip()
        if "```json" in result_text:
            result_text = result_text.split("```json")[1].split("```")[0].strip()
        elif "```" in result_text:
            result_text = result_text.split("```")[1].strip()
            
        # Extract exact JSON object boundaries
        start_idx = result_text.find('{')
        end_idx = result_text.rfind('}')
        if start_idx != -1 and end_idx != -1 and end_idx >= start_idx:
            result_text = result_text[start_idx:end_idx + 1]
            
        parsed_eval = json.loads(result_text)
        
        # Merge evaluation report with existing report_json (which may contain snapshots/proctoring)
        existing_report = {}
        if interview.report_json:
            try:
                existing_report = json.loads(interview.report_json)
            except:
                existing_report = {}
                
        existing_report["evaluation"] = parsed_eval
        interview.report_json = json.dumps(existing_report)
        interview.overall_score = float(parsed_eval.get("overall_score", 0.0))
        interview.status = "COMPLETED"
        
        # Update question records with individual scores
        q_evals = {item.get("question_number"): item for item in parsed_eval.get("question_evaluations", [])}
        for q in questions:
            if q.question_number in q_evals:
                q.ai_evaluation_score = float(q_evals[q.question_number].get("score", 0.0))
                q.ai_feedback = q_evals[q.question_number].get("feedback", "")
                
        if application:
            application.status = ApplicationStatus.INTERVIEW_COMPLETED
            application.match_score = float(parsed_eval.get("overall_score", 0.0))
            
        db.commit()
        print(f"Interview {interview_id} successfully evaluated with score {interview.overall_score}")
    except Exception as e:
        print(f"Error evaluating interview {interview_id}: {e}")
        db.rollback()
    finally:
        db.close()

@celery_app.task(name="app.worker.tasks.sync_external_jobs")
def sync_external_jobs():
    from app.db.session import SessionLocal
    from app.models.all_models import Job, JSearchUsage, Resume
    from app.utils.jsearch import search_jsearch_jobs, parse_jsearch_job_to_db_schema
    import datetime
    from collections import Counter
    import json

    db = SessionLocal()
    try:
        now = datetime.datetime.utcnow()
        year_month = now.strftime("%Y-%m")
        
        # 1. Check Limits (180 requests/month)
        usage = db.query(JSearchUsage).filter(JSearchUsage.year_month == year_month).first()
        if not usage:
            usage = JSearchUsage(year_month=year_month, request_count=0)
            db.add(usage)
            db.commit()
            db.refresh(usage)
            
        if usage.request_count >= 180:
            print("JSearch safety limit of 180 requests reached for this month. Skipping sync.")
            return

        # 2. Extract Top Skills from Resumes dynamically
        resumes = db.query(Resume).filter(Resume.ai_analysis_json.isnot(None)).all()
        all_skills = []
        for r in resumes:
            try:
                data = json.loads(r.ai_analysis_json)
                strengths = data.get("strengths", [])
                for s in strengths:
                    all_skills.append(s.lower())
            except:
                pass
                
        # Get top 3 most common words/skills
        top_skills = [item[0] for item in Counter(all_skills).most_common(5)]
        
        queries = []
        if not top_skills:
            queries = ["Software Developer", "Data Analyst"]
        else:
            valid_roles = []
            for skill in top_skills[:5]:
                skill = skill.lower().strip()
                if "react" in skill or "javascript" in skill or "frontend" in skill:
                    valid_roles.append("Frontend Developer")
                elif "python" in skill or "fastapi" in skill or "django" in skill or "backend" in skill:
                    valid_roles.append("Backend Developer")
                elif "data" in skill or "sql" in skill or "machine" in skill or "ai" in skill or "ml" in skill:
                    valid_roles.append("Data Scientist")
                elif "cloud" in skill or "aws" in skill or "docker" in skill:
                    valid_roles.append("DevOps Engineer")
                elif "design" in skill or "ui" in skill or "ux" in skill:
                    valid_roles.append("UI/UX Designer")
                elif "embedded" in skill or "hardware" in skill or "microcontroller" in skill or "iot" in skill:
                    valid_roles.append("Embedded Systems Engineer")
                else:
                    # If it's a short exact skill (like "C++", "MATLAB", "AutoCAD"), just use it!
                    # Ignore massive run-on sentences Claude sometimes hallucinates.
                    if len(skill.split()) <= 3:
                        valid_roles.append(f"{skill.title()} Jobs")
            
            if valid_roles:
                queries = valid_roles
            else:
                queries = ["Software Engineer", "Full Stack Developer"]
                    
        queries = list(set(queries))
        if not queries:
            queries = ["Software Engineer"]
            
        import random
        selected_query = random.choice(queries)
        
        # Add location modifiers (Mainly India, but also others)
        location_modifiers = ["in India", "in India", "in India", "Remote", "Global", "in US"]
        selected_modifier = random.choice(location_modifiers)
        if selected_modifier != "Global":
            selected_query = f"{selected_query} {selected_modifier}"
        
        print(f"Syncing external jobs for query: {selected_query} (Usage: {usage.request_count}/180)")
        
        j_jobs = search_jsearch_jobs(query=selected_query, page=1, num_pages=1)
        usage.request_count += 1
        usage.last_sync = now
        db.commit()

        if not j_jobs:
            empty_job = Job(title="DEBUG_EMPTY", description="JSearch returned empty list or error", source="JSearchError")
            db.add(empty_job)
            db.commit()
            return
            
        if "error" in j_jobs[0]:
            err_job = Job(title="DEBUG_ERROR_API", description=j_jobs[0]["error"], source="JSearchError")
            db.add(err_job)
            db.commit()
            return
            
        # 3. Deduplicate and Save
        new_jobs_added = 0
        for j_job in j_jobs:
            try:
                parsed = parse_jsearch_job_to_db_schema(j_job)
                
                exists = db.query(Job).filter(
                    Job.title == parsed["title"],
                    Job.description.like(f"%{j_job.get('employer_name') or ''}%"),
                    Job.source == "JSearch"
                ).first()
                
                if not exists:
                    new_job = Job(**parsed)
                    db.add(new_job)
                    new_jobs_added += 1
            except Exception as e:
                import traceback
                db.rollback()
                err_job = Job(title="DEBUG_ERROR_PARSING", description=traceback.format_exc(), source="JSearchError")
                db.add(err_job)
                db.commit()
                continue
                
        db.commit()
        print(f"Successfully synced {new_jobs_added} new external jobs.")

    except Exception as e:
        import traceback
        with open("/app/uploads/celery_error.txt", "w") as f:
            f.write(traceback.format_exc())
        print(f"Error syncing external jobs: {e}")
        db.rollback()
    finally:
        db.close()

from app.utils.email import send_status_update_email, send_job_recommendations_email
from app.models.user import User

@celery_app.task(name="app.worker.tasks.send_status_email_task", rate_limit='10/m')
def send_status_email_task(app_id: int, new_status: str):
    db = SessionLocal()
    try:
        application = db.query(Application).filter(Application.id == app_id).first()
        if not application:
            return
            
        from app.models.all_models import Student, Company, Job
        student = db.query(Student).filter(Student.id == application.student_id).first()
        user = db.query(User).filter(User.id == student.user_id).first()
        job = db.query(Job).filter(Job.id == application.job_id).first()
        company = db.query(Company).filter(Company.id == job.company_id).first()
        
        send_status_update_email(
            candidate_email=user.email,
            candidate_name=student.name,
            company_name=company.name if company else "Company",
            job_title=job.title,
            status=new_status
        )
    except Exception as e:
        print(f"Error sending status email: {e}")
    finally:
        db.close()

@celery_app.task(name="app.worker.tasks.send_weekly_job_recommendations")
def send_weekly_job_recommendations():
    db = SessionLocal()
    import json
    try:
        from app.models.all_models import Student, Job, Resume
        # Get all students
        students = db.query(Student).all()
        jobs = db.query(Job).filter(Job.is_active == True).all()
        
        for student in students:
            user = db.query(User).filter(User.id == student.user_id).first()
            resume = db.query(Resume).filter(Resume.student_id == student.id).order_by(Resume.created_at.desc()).first()
            
            if not resume or not user:
                continue
                
            base_score = resume.overall_score
            candidate_skills = []
            if resume.ai_analysis_json:
                try:
                    data = json.loads(resume.ai_analysis_json)
                    candidate_skills = [s.lower() for s in data.get("strengths", [])]
                except:
                    pass
            
            if not candidate_skills:
                continue
                
            results = []
            for job in jobs:
                job_skills = set()
                if job.title:
                    job_skills.update([w.lower() for w in job.title.split()])
                if job.skills:
                    job_skills.update([w.lower().strip() for w in job.skills.split(",")])
                    
                overlap = 0
                for s in candidate_skills:
                    if any(s in js or js in s for js in job_skills):
                        overlap += 1
                        
                match_score = int((overlap / len(candidate_skills)) * 50) + int(base_score * 0.5)
                match_score = max(0, min(99, match_score))
                
                if match_score > 50:
                    clean_desc = job.description
                    if job.source == 'JSearch' and clean_desc.startswith('**Company:**'):
                        parts = clean_desc.split('\n\n', 1)
                        if len(parts) > 1:
                            clean_desc = parts[1]
                            
                    results.append({
                        "id": job.id,
                        "title": job.title,
                        "company_name": job.company.name if job.company else (job.description.split('\n')[0].replace('**Company:**', '').strip() if job.source == 'JSearch' else "Mock Interview"),
                        "location": job.location,
                        "match_score": match_score,
                        "description": clean_desc,
                        "external_link": job.external_link or "#"
                    })
            
            results.sort(key=lambda x: x["match_score"], reverse=True)
            top_jobs = results[:3] # Ensure only top 3 recommendations are sent
            if top_jobs:
                send_job_recommendations_email(user.email, student.name, top_jobs)
                
    except Exception as e:
        print(f"Error sending job recommendations email: {e}")
    finally:
        db.close()
