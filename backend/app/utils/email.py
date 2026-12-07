import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from app.core.config import settings

def send_email(to_email: str, subject: str, html_content: str):
    if not settings.SMTP_HOST or not settings.SMTP_USERNAME or not settings.SMTP_PASSWORD:
        print("SMTP settings are not configured. Cannot send email.")
        return False
        
    try:
        msg = MIMEMultipart("alternative")
        msg["Subject"] = subject
        msg["From"] = f"AI Recruitment Platform <{settings.SMTP_USERNAME}>"
        msg["To"] = to_email

        part = MIMEText(html_content, "html")
        msg.attach(part)

        server = smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT)
        server.starttls()
        server.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
        server.sendmail(settings.SMTP_USERNAME, to_email, msg.as_string())
        server.quit()
        print(f"Email successfully sent to {to_email}")
        return True
    except Exception as e:
        print(f"Failed to send email to {to_email}: {e}")
        return False

def get_status_message(status: str, company_name: str, job_title: str):
    if status == "HIRED":
        return f"Congratulations! <b>{company_name}</b> has reviewed your profile and interview for the <b>{job_title}</b> position and has decided to move forward with a hire. They will be reaching out to you shortly with the next steps."
    elif status == "WAITLISTED":
        return f"Update: <b>{company_name}</b> has placed your application for the <b>{job_title}</b> position on their waitlist. You are still in consideration, and they will contact you if an opening becomes available."
    elif status == "REJECTED":
        return f"Update: <b>{company_name}</b> has reviewed your application for the <b>{job_title}</b> position. Unfortunately, they have decided not to move forward at this time. Keep improving your skills and applying to more roles!"
    return f"Your application status for the <b>{job_title}</b> position at <b>{company_name}</b> has been updated to <b>{status}</b>."

def send_status_update_email(candidate_email: str, candidate_name: str, company_name: str, job_title: str, status: str):
    subject = f"Application Update: {job_title} at {company_name}"
    
    color = "#1B3B5C"
    if status == "HIRED": color = "#10b981"
    elif status == "REJECTED": color = "#ef4444"
    elif status == "WAITLISTED": color = "#f59e0b"
    
    html = f"""
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden;">
        <div style="background-color: {color}; padding: 20px; text-align: center;">
            <h1 style="color: white; margin: 0; font-size: 24px;">Application Update</h1>
        </div>
        <div style="padding: 30px; color: #374151; line-height: 1.6;">
            <p style="font-size: 16px;">Hi <b>{candidate_name}</b>,</p>
            <p style="font-size: 16px;">{get_status_message(status, company_name, job_title)}</p>
            <br>
            <center>
                <a href="https://interview-agent.rademics.ai/student/dashboard" style="background-color: {color}; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 16px; display: inline-block;">View Dashboard</a>
            </center>
            <br><br>
            <p style="font-size: 14px; color: #6b7280; border-top: 1px solid #e5e7eb; padding-top: 20px; text-align: center;">
                Powered by AI Recruitment Platform
            </p>
        </div>
    </div>
    """
    return send_email(candidate_email, subject, html)

def send_job_recommendations_email(candidate_email: str, candidate_name: str, recommended_jobs: list):
    subject = "Your Top Recommended Jobs This Week 🚀"
    
    cards_html = ""
    for job in recommended_jobs:
        score_color = "#10b981" if job['match_score'] >= 80 else "#f59e0b"
        desc = job.get('description', '')[:120] + "..." if len(job.get('description', '')) > 120 else job.get('description', '')
        
        cards_html += f"""
        <div style="border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px; margin-bottom: 20px; background-color: #f9fafb;">
            <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 10px;">
                <tr>
                    <td align="left" valign="top">
                        <h3 style="margin: 0; color: #1B3B5C; font-size: 18px; line-height: 1.4; padding-right: 15px;">{job['title']}</h3>
                    </td>
                    <td align="right" valign="top" width="100">
                        <span style="background-color: {score_color}; color: white; padding: 6px 12px; border-radius: 20px; font-weight: bold; font-size: 13px; display: inline-block; white-space: nowrap;">
                            {job['match_score']}% Match
                        </span>
                    </td>
                </tr>
            </table>
            <p style="margin: 0 0 10px 0; font-weight: bold; color: #4b5563;">{job['company_name']} • {job['location']}</p>
            <p style="color: #6b7280; font-size: 14px; margin-bottom: 15px;">{desc}</p>
            <a href="{job.get('external_link', '#')}" style="color: #1B3B5C; text-decoration: none; font-weight: bold; font-size: 14px;">Apply Now →</a>
        </div>
        """
        
    html = f"""
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden;">
        <div style="background-color: #1B3B5C; padding: 30px 20px; text-align: center;">
            <h1 style="color: white; margin: 0; font-size: 26px;">Career Opportunities Selected for You</h1>
            <p style="color: #cbd5e1; margin-top: 10px; font-size: 16px;">We matched your skills with these exciting roles!</p>
        </div>
        <div style="padding: 30px; color: #374151; line-height: 1.6;">
            <p style="font-size: 16px;">Hello <b>{candidate_name}</b>,</p>
            <p style="font-size: 16px; margin-bottom: 30px;">Based on our latest AI analysis of your resume and skills, we've found some outstanding opportunities where we think you'd be a great fit. Take a look at your top recommendations below!</p>
            
            {cards_html}
            
            <div style="text-align: center; margin-top: 30px;">
                <a href="https://interview-agent.rademics.ai/student/jobs" style="background-color: #1B3B5C; color: white; padding: 14px 28px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 16px; display: inline-block;">View All Jobs</a>
            </div>
            <br>
            <p style="font-size: 14px; color: #6b7280; border-top: 1px solid #e5e7eb; padding-top: 20px; text-align: center;">
                Keep learning and growing!<br>
                <b>AI Recruitment Platform Team</b>
            </p>
        </div>
    </div>
    """
    return send_email(candidate_email, subject, html)
