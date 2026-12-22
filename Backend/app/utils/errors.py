class RuleError(Exception):
    """A business rule was broken. The transaction is rolled back and the message is shown to the user."""

    def __init__(self, message, status=409, errors=None):
        super().__init__(message)
        self.message, self.status, self.errors = message, status, errors


def invalid(errors):
    """Stop with field errors, if there are any."""
    if errors:
        raise RuleError("Please correct the highlighted fields", 400, errors)
