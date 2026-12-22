// The categories on the public site. Add, rename or remove entries here; menus, pages and search follow.
// Each group shows the photo with its name from photos.js. `cover` is the group whose photo stands for the category.
export const categories = [
  {
    slug: 'metals', cover: 'Long steel', name: 'Metals', summary: 'Structural, sheet and non-ferrous metal for construction and fabrication.',
    groups: [
      { name: 'Long steel', items: ['TMT bars', 'Angles', 'Channels', 'Beams', 'MS pipes'] },
      { name: 'Flat steel', items: ['HR coils', 'CR sheets', 'Plates', 'Galvanised sheets'] },
      { name: 'Stainless steel', items: ['Coils', 'Sheets', 'Bars'] },
      { name: 'Aluminium', items: ['Ingots', 'Wire rods', 'Extrusions'] },
      { name: 'Copper', items: ['Cathodes', 'Rods', 'Wires'] },
      { name: 'Zinc', items: ['Ingots', 'Alloys'] },
    ],
  },
  {
    slug: 'chemicals', cover: 'Lubricants', name: 'Chemicals', summary: 'Bulk inputs for manufacturing, farming and road building.',
    groups: [
      { name: 'Bulk chemicals', items: ['Methanol', 'Caustic soda', 'Acetic acid'] },
      { name: 'Polymers', items: ['PVC', 'Polypropylene', 'Polyethylene'] },
      { name: 'Bitumen', items: ['Bulk bitumen', 'Packed bitumen', 'Emulsions'] },
      { name: 'Agrochemicals', items: ['Fertilisers', 'Crop protection', 'Micronutrients'] },
      { name: 'Lubricants', items: ['Hydraulic oils', 'Gear oils', 'Greases'] },
      { name: 'Coal', items: ['Thermal coal', 'Coking coal', 'Pet coke'] },
    ],
  },
  {
    slug: 'apparel', cover: 'Wovens', name: 'Apparel', summary: 'Fabric and finished goods for brands, retailers and uniforms.',
    groups: [
      { name: 'Knits', items: ['T-shirts', 'Polos', 'Sweatshirts'] },
      { name: 'Wovens', items: ['Shirts', 'Trousers', 'Workwear'] },
      { name: 'Outerwear', items: ['Jackets', 'Safety vests', 'Rainwear'] },
      { name: 'Footwear', items: ['Safety shoes', 'Casual shoes', 'Sandals'] },
      { name: 'Home textiles', items: ['Bed linen', 'Towels', 'Curtains'] },
      { name: 'Accessories', items: ['Bags', 'Belts', 'Caps'] },
    ],
  },
  {
    slug: 'processed-food', cover: 'Pulses', name: 'Processed food', summary: 'Bulk ingredients for food makers, wholesalers and kitchens.',
    groups: [
      { name: 'Pulses', items: ['Chickpeas', 'Lentils', 'Pigeon peas'] },
      { name: 'Oil seeds', items: ['Soybean', 'Mustard', 'Groundnut'] },
      { name: 'Processed vegetables', items: ['Dried onion', 'Garlic powder', 'Frozen peas'] },
      { name: 'Dry fruits', items: ['Cashews', 'Almonds', 'Raisins'] },
      { name: 'Plant extracts', items: ['Turmeric extract', 'Guar gum', 'Essential oils'] },
      { name: 'Bulk foods', items: ['Rice', 'Wheat flour', 'Sugar'] },
    ],
  },
];

/** The part of the address that names a group, for example long-steel. */
export const groupSlug = (group) => group.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
export const groupPath = (category, group) => `/materials/${category.slug}/${groupSlug(group)}`;

/** Groups matching a search, with their category. A match on the category or group name keeps all its items. */
export function searchMaterials(term) {
  const needle = term.toLowerCase();
  return categories.flatMap((category) => category.groups.flatMap((group) => {
    const items = `${category.name} ${group.name}`.toLowerCase().includes(needle)
      ? group.items
      : group.items.filter((item) => item.toLowerCase().includes(needle));
    return items.length ? [{ ...group, items, category }] : [];
  }));
}
