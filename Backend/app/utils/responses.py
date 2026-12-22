from flask import jsonify


def success(data=None, message="Success", status=200, meta=None):
    payload = {"success": True, "message": message, "data": data}
    if meta is not None:
        payload["meta"] = meta
    return jsonify(payload), status


def failure(message="Request failed", status=400, errors=None, code=None):
    """`errors` maps field names to messages; `code` is for cases the frontend must recognise."""
    payload = {"success": False, "message": message}
    if errors is not None:
        payload["errors"] = errors
    if code is not None:
        payload["code"] = code
    return jsonify(payload), status
