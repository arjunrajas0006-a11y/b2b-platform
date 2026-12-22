"""Run from the Backend folder: python -m scripts.seed_catalogue

Adds missing products. Existing ones are left as they are, so it is safe to run again.
The groups match the public site (Frontend/src/config/materials.js).
"""
from app import create_app
from app.extensions import db
from app.models.catalogue import Product

CATALOGUE = {
    "metals": {
        "Long steel": ["TMT bars", "Angles", "Channels", "Beams", "MS pipes"],
        "Flat steel": ["HR coils", "CR sheets", "Plates", "Galvanised sheets"],
        "Stainless steel": ["Coils", "Sheets", "Bars"],
        "Aluminium": ["Ingots", "Wire rods", "Extrusions"],
        "Copper": ["Cathodes", "Rods", "Wires"],
        "Zinc": ["Ingots", "Alloys"],
    },
    "chemicals": {
        "Bulk chemicals": ["Methanol", "Caustic soda", "Acetic acid"],
        "Polymers": ["PVC", "Polypropylene", "Polyethylene"],
        "Bitumen": ["Bulk bitumen", "Packed bitumen", "Emulsions"],
        "Agrochemicals": ["Fertilisers", "Crop protection", "Micronutrients"],
        "Lubricants": ["Hydraulic oils", "Gear oils", "Greases"],
        "Coal": ["Thermal coal", "Coking coal", "Pet coke"],
    },
    "apparel": {
        "Knits": ["T-shirts", "Polos", "Sweatshirts"],
        "Wovens": ["Shirts", "Trousers", "Workwear"],
        "Outerwear": ["Jackets", "Safety vests", "Rainwear"],
        "Footwear": ["Safety shoes", "Casual shoes", "Sandals"],
        "Home textiles": ["Bed linen", "Towels", "Curtains"],
        "Accessories": ["Bags", "Belts", "Caps"],
    },
    "processed-food": {
        "Pulses": ["Chickpeas", "Lentils", "Pigeon peas"],
        "Oil seeds": ["Soybean", "Mustard", "Groundnut"],
        "Processed vegetables": ["Dried onion", "Garlic powder", "Frozen peas"],
        "Dry fruits": ["Cashews", "Almonds", "Raisins"],
        "Plant extracts": ["Turmeric extract", "Guar gum", "Essential oils"],
        "Bulk foods": ["Rice", "Wheat flour", "Sugar"],
    },
}
UNITS = {"apparel": "Piece", "Footwear": "Pair", "Lubricants": "Litre"}  # by group or category, otherwise MT


def seed_catalogue():
    added = 0
    for category, groups in CATALOGUE.items():
        for group, names in groups.items():
            unit = UNITS.get(group) or UNITS.get(category, "MT")
            for name in names:
                if not Product.query.filter_by(category=category, group_name=group, name=name).first():
                    db.session.add(Product(category=category, group_name=group, name=name, unit=unit))
                    added += 1
    db.session.commit()
    return added


if __name__ == "__main__":
    with create_app().app_context():
        print(f"Added {seed_catalogue()} products.")
