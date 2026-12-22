from threading import Thread

from flask import current_app
from flask_mail import Message

from app.extensions import mail


def send_email(recipient, subject, body):
    """Send in the background where possible, so slow or failing SMTP neither delays nor breaks the request."""
    app = current_app._get_current_object()
    if app.testing or app.config["SERVERLESS"]:
        _deliver(app, recipient, subject, body)
    else:
        Thread(target=_deliver, args=(app, recipient, subject, body), daemon=True).start()


def _deliver(app, recipient, subject, body):
    with app.app_context():
        if not app.config["MAIL_SERVER"] and not app.testing:
            app.logger.info("EMAIL (not sent, MAIL_SERVER is empty)\nTo: %s\nSubject: %s\n\n%s", recipient, subject, body)
            return
        try:
            mail.send(Message(subject=subject, recipients=[recipient], body=body))
        except Exception:
            app.logger.exception("Email delivery failed: %s", subject)
