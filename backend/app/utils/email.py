import smtplib
from app.core.config import settings

import html as _html
import re
import time
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from email.utils import formataddr, formatdate, make_msgid


def _from_address() -> str:
    return settings.EMAIL_FROM_ADDRESS or settings.SMTP_USERNAME


def html_to_text(html_content: str) -> str:
    """Rough plain-text version of an HTML email (spam filters expect one)."""
    text = re.sub(r"(?is)<(style|script).*?</\1>", "", html_content)
    text = re.sub(r"(?i)<a [^>]*href=\"([^\"]+)\"[^>]*>(.*?)</a>", r"\2 (\1)", text)
    text = re.sub(r"(?i)<br\s*/?>|</p>|</h[1-6]>|</div>|</tr>", "\n", text)
    text = re.sub(r"<[^>]+>", "", text)
    text = _html.unescape(text)
    lines = [ln.strip() for ln in text.splitlines()]
    out, blank = [], False
    for ln in lines:
        if not ln:
            if not blank:
                out.append("")
            blank = True
        else:
            out.append(ln)
            blank = False
    return "\n".join(out).strip() + "\n"


def build_message(to_email: str, subject: str, html_content: str, text_content: str = None,
                  unsubscribe_url: str = None) -> MIMEMultipart:
    from_addr = _from_address()
    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = formataddr((settings.EMAIL_FROM_NAME, from_addr))
    msg["To"] = to_email
    msg["Date"] = formatdate(localtime=False)
    domain = from_addr.split("@")[-1] if "@" in from_addr else None
    msg["Message-ID"] = make_msgid(domain=domain)
    if settings.EMAIL_REPLY_TO:
        msg["Reply-To"] = settings.EMAIL_REPLY_TO
    if unsubscribe_url:
        # Gmail and Yahoo require one-click unsubscribe for bulk senders.
        msg["List-Unsubscribe"] = f"<{unsubscribe_url}>"
        msg["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click"
    msg.attach(MIMEText(text_content or html_to_text(html_content), "plain", "utf-8"))
    msg.attach(MIMEText(html_content, "html", "utf-8"))
    return msg


class Mailer:
    """Sends many emails over few SMTP connections, with a pause between them.

    Use as a context manager. send() returns True, False (this address failed),
    and raises MailboxLimitReached when the server says we hit a sending limit.
    """

    def __init__(self, seconds_between: float = 0.0, per_connection: int = 40):
        self.seconds_between = seconds_between
        self.per_connection = max(1, per_connection)
        self._server = None
        self._sent_on_conn = 0
        self._last_send = 0.0

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        self.close()

    def _connect(self):
        self.close()
        if settings.SMTP_PORT == 465:
            server = smtplib.SMTP_SSL(settings.SMTP_HOST, 465, timeout=30)
        else:
            server = smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=30)
            server.starttls()
        server.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
        self._server = server
        self._sent_on_conn = 0

    def close(self):
        if self._server is not None:
            try:
                self._server.quit()
            except Exception:
                pass
            self._server = None

    def send(self, msg) -> bool:
        if not settings.SMTP_HOST or not settings.SMTP_USERNAME or not settings.SMTP_PASSWORD:
            print("SMTP settings are not configured. Cannot send email.")
            return False
        wait = self.seconds_between - (time.monotonic() - self._last_send)
        if wait > 0:
            time.sleep(wait)
        for attempt in range(2):
            try:
                if self._server is None or self._sent_on_conn >= self.per_connection:
                    self._connect()
                self._server.sendmail(_from_address(), [msg["To"]], msg.as_string())
                self._sent_on_conn += 1
                self._last_send = time.monotonic()
                return True
            except smtplib.SMTPRecipientsRefused as e:
                print(f"Recipient refused {msg['To']}: {e}")
                self._last_send = time.monotonic()
                return False
            except smtplib.SMTPResponseException as e:
                text = str(e.smtp_error).lower()
                if any(k in text for k in ("limit", "quota", "rate", "too many")):
                    raise MailboxLimitReached(str(e))
                print(f"Failed to send email to {msg['To']}: {e}")
                self.close()
                if attempt == 1:
                    return False
            except (smtplib.SMTPServerDisconnected, OSError) as e:
                print(f"SMTP connection problem, reconnecting: {e}")
                self.close()
                if attempt == 1:
                    return False
        return False


class MailboxLimitReached(Exception):
    pass


def send_email(to_email: str, subject: str, html_content: str, text_content: str = None,
               unsubscribe_url: str = None):
    try:
        with Mailer() as mailer:
            ok = mailer.send(build_message(to_email, subject, html_content, text_content, unsubscribe_url))
        if ok:
            print(f"Email successfully sent to {to_email}")
        return ok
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
                <a href="{settings.PUBLIC_SITE_URL}/student/dashboard" style="background-color: {color}; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 16px; display: inline-block;">View Dashboard</a>
            </center>
            <br><br>
            <p style="font-size: 14px; color: #6b7280; border-top: 1px solid #e5e7eb; padding-top: 20px; text-align: center;">
                Interview Agent
            </p>
        </div>
    </div>
    """
    return send_email(candidate_email, subject, html)
