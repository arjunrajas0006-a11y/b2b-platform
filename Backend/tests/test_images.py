from io import BytesIO

import cloudinary.exceptions
import cloudinary.uploader
import pytest

from tests.test_trade import make_trader, market, place_order, product  # noqa: F401 (fixtures)

PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 20


@pytest.fixture
def cloud(monkeypatch):
    """Stands in for Cloudinary and remembers the calls."""
    class Cloud:
        uploads, deleted, error = [], [], None
    cloud = Cloud()
    cloud.uploads, cloud.deleted = [], []

    def upload(content, **options):
        if cloud.error:
            raise cloud.error
        cloud.uploads.append(options)
        key = f"{options['folder']}/{len(cloud.uploads)}"
        return {"secure_url": f"https://res.cloudinary.com/test/image/upload/{key}.png", "public_id": key}
    monkeypatch.setattr(cloudinary.uploader, "upload", upload)
    monkeypatch.setattr(cloudinary.uploader, "destroy", lambda key, **options: cloud.deleted.append(key))
    return cloud


def send(client, path, content=PNG, name="photo.png"):
    response = client.raw("PUT", path, data={"image": (BytesIO(content), name)} if content else {})
    return response.status_code, response.get_json()


def test_product_photo(api, make_user, product, cloud):  # noqa: F811
    admin, path = make_user("admin"), f"/catalogue/manage/products/{product}/image"
    status, body = send(admin, path)
    assert status == 200, body
    assert "image_public_id" not in body["data"]
    assert cloud.uploads[0]["folder"] == "tests/products"
    assert api.get("/catalogue/products")[1]["data"][0]["image_url"] == body["data"]["image_url"]
    assert send(admin, path)[0] == 200
    assert cloud.deleted == ["tests/products/1"]  # the replaced photo
    assert admin.delete(path)[1]["data"]["image_url"] is None
    assert cloud.deleted[-1] == "tests/products/2"
    assert send(make_user("supplier"), path)[0] == 403


@pytest.mark.parametrize("content", [None, b"<svg onload=alert(1)>", b"%PDF-1.4", b"RIFF0000WAVE", b""])
def test_only_photos_are_accepted(make_user, product, cloud, content):  # noqa: F811
    status, body = send(make_user("admin"), f"/catalogue/manage/products/{product}/image", content)
    assert status == 400 and body["errors"]["image"]
    assert not cloud.uploads


def test_cloudinary_problems_keep_the_old_photo(app, api, make_user, product, cloud, monkeypatch):  # noqa: F811
    admin, path = make_user("admin"), f"/catalogue/manage/products/{product}/image"
    url = send(admin, path)[1]["data"]["image_url"]
    cloud.error = cloudinary.exceptions.AuthorizationRequired("secret detail")
    status, body = send(admin, path)
    assert status == 502 and "secret" not in body["message"]
    monkeypatch.setitem(app.config, "CLOUDINARY_API_KEY", "")
    assert send(admin, path)[0] == 503
    assert api.get("/catalogue/products")[1]["data"][0]["image_url"] == url and not cloud.deleted


def test_listing_photo_is_shown_with_the_quotation(market, make_trader, cloud):  # noqa: F811
    m = market
    path = f"/listings/{m.listing}/image"
    assert send(make_trader("supplier", "other@example.com"), path)[0] == 404
    status, body = send(m.supplier, path)
    assert status == 200, body
    place_order(m)
    assert m.customer.get(m.path)[1]["data"]["quotations"][0]["items"][0]["image_url"] == body["data"]["image_url"]
