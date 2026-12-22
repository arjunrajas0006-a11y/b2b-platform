"""Product and profile photos on Cloudinary.

Do not use this for KYC, invoice or other private documents: those stay in `uploads.py`.
"""
import cloudinary.exceptions
import cloudinary.uploader
import urllib3
from flask import current_app, request

from app.extensions import db
from app.utils import audit
from app.utils.errors import RuleError, invalid
from app.utils.uploads import read_upload

PHOTO = {"width": 1600, "height": 1600, "crop": "limit"}
PROFILE_PHOTO = {"width": 400, "height": 400, "crop": "fill", "gravity": "face"}  # square, centred on the face
TIMEOUT = 25  # seconds; the frontend waits longer than this
FAILURES = (cloudinary.exceptions.Error, urllib3.exceptions.HTTPError)


def _credentials():
    config = current_app.config
    values = {
        "cloud_name": config["CLOUDINARY_CLOUD_NAME"], "api_key": config["CLOUDINARY_API_KEY"],
        "api_secret": config["CLOUDINARY_API_SECRET"],
    }
    if not all(values.values()):
        raise RuleError("Photo upload is not set up yet. Add the Cloudinary settings to the backend.", 503)
    return values


def upload_image(file_storage, folder, transformation=PHOTO):
    """Check and upload one photo. Returns its `image_url` and `image_public_id`."""
    credentials = _credentials()
    try:
        content, _, _ = read_upload(file_storage, ("jpg", "png", "webp"))
    except ValueError as error:
        invalid({"image": str(error)})
    try:
        result = cloudinary.uploader.upload(
            content, resource_type="image", folder=f"{current_app.config['CLOUDINARY_FOLDER']}/{folder}",
            # Stored at a sensible size. Re-encoding also removes camera data such as the GPS position.
            transformation=transformation, timeout=TIMEOUT, **credentials,
        )
    except cloudinary.exceptions.BadRequest:
        invalid({"image": "This photo could not be read. Try another file"})
    except FAILURES as error:
        current_app.logger.error("Cloudinary upload failed: %s", error)
        raise RuleError("The photo could not be uploaded. Please try again.", 502) from None
    return {"image_url": result["secure_url"], "image_public_id": result["public_id"]}


def delete_image(public_id):
    """Remove a photo. A failure is only logged: the record no longer uses the photo."""
    if not public_id:
        return
    try:
        cloudinary.uploader.destroy(public_id, resource_type="image", invalidate=True, timeout=TIMEOUT, **_credentials())
    except (*FAILURES, RuleError) as error:
        current_app.logger.warning("Cloudinary photo %s was not deleted: %s", public_id, error)


def save_record_image(record, folder, transformation=PHOTO):
    """Set the photo of a product, listing or user from the request's `image` file, and delete the previous one."""
    image = upload_image(request.files.get("image"), folder, transformation)
    try:
        _change(record, **image)
    except Exception:
        db.session.rollback()
        delete_image(image["image_public_id"])
        raise


def remove_record_image(record):
    _change(record, image_url=None, image_public_id=None)


def save_profile_photo(user):
    save_record_image(user, "profiles", PROFILE_PHOTO)


def remove_profile_photo(user):
    remove_record_image(user)


def _change(record, image_url, image_public_id):
    previous = record.image_public_id
    record.image_url, record.image_public_id = image_url, image_public_id
    kind = type(record).__name__.lower()
    audit.record(f"{kind}.photo_{'changed' if image_url else 'removed'}", kind, record.id)
    db.session.commit()
    delete_image(previous)
