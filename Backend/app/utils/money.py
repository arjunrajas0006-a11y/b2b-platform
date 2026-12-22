from decimal import ROUND_HALF_UP, Decimal


def rupees(value):
    return Decimal(value).quantize(Decimal("0.01"), ROUND_HALF_UP)


def line_amounts(quantity, price, gst_rate):
    """Return (amount before tax, GST) for one line."""
    net = rupees(quantity * price)
    return net, rupees(net * gst_rate / 100)
