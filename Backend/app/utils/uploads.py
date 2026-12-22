"""Private documents, stored in the database. They are only ever returned by permission-checked endpoints.

A folder would not work on Vercel, where the disk is lost after a request.
"""
from io import BytesIO
from pathlib import Path
from uuid import uuid4

from flask import current_app, send_file

from app.extensions import db
from app.models.document import StoredFile

SIGNATURES = (
    (b"%PDF-", "pdf", "application/pdf"),
    (b"\x89PNG\r\n\x1a\n", "png", "image/png"),
    (b"\xff\xd8\xff", "jpg", "image/jpeg"),
    (b"RIFF", "webp", "image/webp"),
)


def read_upload(file_storage, extensions):
    """Return (content, extension, content type). The type comes from the content, not from the file name."""
    if not file_storage or not file_storage.filename:
        raise ValueError("Choose a file to upload")
    limit = current_app.config["MAX_UPLOAD_MB"] * 1024 * 1024
    content = file_storage.read(limit + 1)
    if len(content) > limit:
        raise ValueError(f"The file is too large. The limit is {current_app.config['MAX_UPLOAD_MB']} MB")
    for signature, extension, content_type in SIGNATURES:
        if extension in extensions and content.startswith(signature):
            if extension != "webp" or content[8:12] == b"WEBP":
                return content, extension, content_type
    *others, last = (extension.upper() for extension in extensions)
    raise ValueError(f"Upload a {', '.join(others)} or {last} file")


def save_document(file_storage, folder):
    """Add a private document to the current transaction and return its metadata."""
    content, extension, content_type = read_upload(file_storage, ("pdf", "jpg", "png"))
    key = f"{folder}/{uuid4().hex}.{extension}"
    db.session.add(StoredFile(key=key, content=content))

    stem = Path(file_storage.filename.replace("\\", "/").replace("\x00", "")).stem[:200] or "document"
    return {
        "file_name": f"{stem}.{extension}", "content_type": content_type, "size": len(content), "storage_key": key,
    }


def delete_document(key):
    """Remove the content in the current transaction."""
    StoredFile.query.filter_by(key=key).delete()


def send_document(document):
    response = send_file(
        BytesIO(db.get_or_404(StoredFile, document.storage_key).content),
        mimetype=document.content_type, as_attachment=True, download_name=document.file_name,
    )
    response.headers["Cache-Control"] = "private, no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response
