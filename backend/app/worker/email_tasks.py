import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from app.worker.celery_app import celery_app
from app.core.config import settings

@celery_app.task(name="app.worker.email_tasks.send_verification_email")
def send_verification_email(to_email: str, otp: str):
    try:
        msg = MIMEMultipart()
        msg['From'] = settings.SMTP_USERNAME
        msg['To'] = to_email
        msg['Subject'] = "Your Interview Agent Verification Code"

        body = f"""
        <html>
          <body>
            <h2>Welcome to Interview Agent!</h2>
            <p>Your verification code is: <strong>{otp}</strong></p>
            <p>This code will expire in 10 minutes.</p>
          </body>
        </html>
        """
        msg.attach(MIMEText(body, 'html'))

        with smtplib.SMTP_SSL(settings.SMTP_HOST, 465) as server:
            server.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
            server.send_message(msg)
            
        print(f"Verification email sent successfully to {to_email}")
        return True
    except Exception as e:
        print(f"Failed to send verification email to {to_email}: {e}")
        return False

@celery_app.task(name="app.worker.email_tasks.send_password_reset_email")
def send_password_reset_email(to_email: str, token: str):
    try:
        msg = MIMEMultipart()
        msg['From'] = settings.SMTP_USERNAME
        msg['To'] = to_email
        msg['Subject'] = "Reset your Interview Agent Password"

        reset_link = f"{settings.FRONTEND_URL}/auth/reset-password?token={token}"

        body = f"""
        <html>
          <body>
            <h2>Password Reset Request</h2>
            <p>Click the link below to reset your password:</p>
            <p><a href="{reset_link}">{reset_link}</a></p>
            <p>If you did not request this, please ignore this email.</p>
            <p>This link will expire in 1 hour.</p>
          </body>
        </html>
        """
        msg.attach(MIMEText(body, 'html'))

        with smtplib.SMTP_SSL(settings.SMTP_HOST, 465) as server:
            server.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
            server.send_message(msg)
            
        print(f"Password reset email sent successfully to {to_email}")
        return True
    except Exception as e:
        print(f"Failed to send password reset email to {to_email}: {e}")
        return False
