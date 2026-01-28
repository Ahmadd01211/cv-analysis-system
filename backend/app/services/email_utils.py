import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
import logging

from app.core.config import settings

logger = logging.getLogger(__name__)


def _dispatch_email(subject: str, recipient: str, body: str, html: str | None = None) -> None:
    """Send an email using Gmail SMTP. Fails silently if not configured."""
    try:
        if not settings.email_username or not settings.email_password:
            logger.warning(f"Email not configured, skipping email to {recipient}")
            return
        
        message = MIMEMultipart("alternative")
        message["Subject"] = subject
        message["From"] = f"Recruiter CV Analyzer <{settings.email_username}>"
        message["To"] = recipient
        
        # Add plain text part
        message.attach(MIMEText(body, "plain"))
        
        # Add HTML part if provided
        if html:
            message.attach(MIMEText(html, "html"))
        
        with smtplib.SMTP(settings.email_host, settings.email_port) as server:
            server.starttls()
            server.login(settings.email_username, settings.email_password)
            server.sendmail(settings.email_username, recipient, message.as_string())
        
        logger.info(f"Email sent to {recipient}: {subject}")
    except Exception as e:
        logger.error(f"Failed to send email to {recipient}: {e}")
        # Don't raise - email failures shouldn't break the app


def send_password_reset(email: str, token: str) -> None:
    reset_link = f"{settings.frontend_url}/reset-password?token={token}"
    body = f"Use the following link to reset your password: {reset_link}\n\nThis link expires soon."
    _dispatch_email("Recruiter CV Analyzer Password Reset", email, body)


def send_analysis_complete(email: str, job_title: str, processed: int) -> None:
    subject = f"CV Analysis Ready for {job_title}"
    body = f"We finished analyzing {processed} documents for {job_title}. Check your dashboard for the ATS ranking."
    _dispatch_email(subject, email, body)


def send_fraud_notification(email: str, reason: str) -> None:
    subject = "Recruiter CV Analyzer Fraud Alert"
    body = f"We noticed suspicious activity for {email}: {reason}. Review the admin dashboard for more details."
    _dispatch_email(subject, email, body)


def send_verification_email(email: str, token: str) -> None:
    """Send email verification link to new users."""
    verify_link = f"{settings.frontend_url}/verify-email?token={token}"
    subject = "Verify Your Email - Recruiter CV Analyzer"
    
    html = f"""
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #2563eb;">Welcome to Recruiter CV Analyzer!</h2>
        <p>Please verify your email address by clicking the button below:</p>
        <a href="{verify_link}" 
           style="display: inline-block; background-color: #2563eb; color: white; 
                  padding: 12px 24px; text-decoration: none; border-radius: 6px; 
                  margin: 16px 0;">
            Verify Email
        </a>
        <p style="color: #666; font-size: 14px;">
            Or copy this link: <a href="{verify_link}">{verify_link}</a>
        </p>
        <p style="color: #999; font-size: 12px;">
            If you didn't create an account, you can safely ignore this email.
        </p>
    </div>
    """
    
    body = f"""Welcome to Recruiter CV Analyzer!

Please verify your email address by clicking the link below:

{verify_link}

If you didn't create an account, you can safely ignore this email.
"""
    _dispatch_email(subject, email, body, html)
