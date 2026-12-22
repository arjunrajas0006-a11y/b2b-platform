from flask import request


def paginate_query(query, default_per_page=20, max_per_page=100):
    page = min(max(request.args.get("page", 1, type=int), 1), 1_000_000)
    per_page = min(max(request.args.get("per_page", default_per_page, type=int), 1), max_per_page)
    pagination = query.paginate(page=page, per_page=per_page, error_out=False)
    return pagination.items, {
        "page": pagination.page,
        "per_page": pagination.per_page,
        "total": pagination.total,
        "pages": pagination.pages,
    }


def search_term():
    """Text from ?search= with LIKE wildcards escaped (use with escape='\\\\')."""
    term = request.args.get("search", "").replace("\x00", "").strip()
    return term.replace("\\", "\\\\").replace("%", r"\%").replace("_", r"\_")
