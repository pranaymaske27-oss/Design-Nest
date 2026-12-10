import { db } from './db.ts';

const STYLES_SEED = [
  {
    slug: 'modern-minimalist',
    name: 'Modern Minimalist',
    tagline: 'Restrained geometry, tactile plaster, and quiet architectural clarity',
    description:
      'Strips away visual noise in favor of calibrated negative space, monolithic stone surfaces, concealed storage, and sculptural low-profile seating.',
    palette: [
      { name: 'Warm Alabaster', hex: '#F6F4EF', role: 'Primary Wall' },
      { name: 'Limestone Putty', hex: '#DDD6CB', role: 'Secondary' },
      { name: 'Charcoal Slate', hex: '#262523', role: 'Contrast' },
      { name: 'Champagne Brass', hex: '#B5945B', role: 'Hardware Accent' },
    ],
    materials: ['Honed Travertine', 'Limewash Plaster', 'Matte Black Steel', 'Bouclé Wool'],
    lighting_notes: 'Recessed linear cove wash paired with a single sculptural pendant focal point at 2700K.',
    sample_image: '/src/assets/images/hero_luxury_living_1796474489521.jpg',
    sort_order: 1,
  },
  {
    slug: 'scandinavian',
    name: 'Scandinavian',
    tagline: 'Airy Nordic daylight, pale ash joinery, and honest woven textiles',
    description:
      'Maximizes natural light reflection with warm off-white walls, tapered pale timber furniture, soft wool textiles, and uncluttered functional warmth.',
    palette: [
      { name: 'Nordic Chalk', hex: '#FAF8F5', role: 'Primary Wall' },
      { name: 'Mist Grey', hex: '#D8D9D6', role: 'Textile' },
      { name: 'Birch Timber', hex: '#D4B48C', role: 'Floor & Joinery' },
      { name: 'Fjord Charcoal', hex: '#2F3337', role: 'Accent' },
    ],
    materials: ['Whitewashed Ash', 'Heathered Wool', 'Matte Ceramic', 'Clear Glass'],
    lighting_notes: 'Diffused northern daylight complemented by matte dome pendants and warm fabric shades.',
    sample_image: '/src/assets/images/style_scandinavian_loft_1796474488376.jpg',
    sort_order: 2,
  },
  {
    slug: 'luxury-classic',
    name: 'Luxury Classic',
    tagline: 'Tailored wall moldings, marble hearths, and champagne brass sconces',
    description:
      'Balances heritage architectural proportion with modern upholstery—boiserie paneling, velvet club seating, herringbone oak, and layered warm sconces.',
    palette: [
      { name: 'Salon Charcoal', hex: '#373938', role: 'Feature Wall' },
      { name: 'Ivory Parchment', hex: '#F2ECE1', role: 'Ceiling & Trim' },
      { name: 'Antique Champagne', hex: '#C29D59', role: 'Metallic Accent' },
      { name: 'Calacatta Vein', hex: '#EAE5DC', role: 'Stone Surface' },
    ],
    materials: ['Herringbone Oak', 'Honed Marble', 'Cotton Velvet', 'Brushed Brass'],
    lighting_notes: 'Symmetrical wall sconces and warm 2700K table lamps creating intimate salon pools.',
    sample_image: '/src/assets/images/style_luxury_classic_1796474489450.jpg',
    sort_order: 3,
  },
  {
    slug: 'industrial',
    name: 'Industrial',
    tagline: 'Raw architectural honesty, blackened steel frames, and patinated leather',
    description:
      'Celebrates structural transparency with lime-washed concrete textures, dark steel grid partitions, smoked oak planks, and warm filament task lighting.',
    palette: [
      { name: 'Raw Concrete', hex: '#B7B4AE', role: 'Wall Finish' },
      { name: 'Iron Oxide', hex: '#242322', role: 'Metal Framing' },
      { name: 'Saddle Cognac', hex: '#8E5332', role: 'Leather Seating' },
      { name: 'Smoked Oak', hex: '#6E5540', role: 'Flooring' },
    ],
    materials: ['Troweled Microcement', 'Powder-Coated Steel', 'Full-Grain Leather', 'Reclaimed Timber'],
    lighting_notes: 'Directional track spots and matte black articulated swing-arm sconces.',
    sample_image: null,
    sort_order: 4,
  },
  {
    slug: 'bohemian',
    name: 'Bohemian',
    tagline: 'Sun-baked earthen clay, layered handloom weaves, and botanical warmth',
    description:
      'Curates relaxed global craft with hand-knotted kilims, cane-webbed timber, terracotta tones, and lush indoor greenery.',
    palette: [
      { name: 'Warm Sand', hex: '#EFE5D6', role: 'Primary Wall' },
      { name: 'Terracotta Clay', hex: '#B86B4B', role: 'Accent' },
      { name: 'Olive Leaf', hex: '#636B4E', role: 'Botanical' },
      { name: 'Rattan Honey', hex: '#C69963', role: 'Furniture' },
    ],
    materials: ['Woven Rattan', 'Handloom Cotton', 'Terracotta Ceramic', 'Mango Wood'],
    lighting_notes: 'Woven pendant lanterns and warm floor lamps casting textured shadow patterns.',
    sample_image: null,
    sort_order: 5,
  },
  {
    slug: 'japandi',
    name: 'Japandi',
    tagline: 'Wabi-sabi serenity meets Scandinavian functional craftsmanship',
    description:
      'Unites low-slung timber silhouettes, organic linen textures, raw stoneware ceramics, and calm daylight rhythm.',
    palette: [
      { name: 'Oatmeal Plaster', hex: '#E9E0D2', role: 'Primary Wall' },
      { name: 'Natural Oak', hex: '#C8A77E', role: 'Timber' },
      { name: 'Sumi Ink', hex: '#232220', role: 'Linear Accent' },
      { name: 'Moss Stone', hex: '#8A897C', role: 'Textiles' },
    ],
    materials: ['White Oak', 'Washed Linen', 'Handmade Washi Paper', 'Stoneware Clay'],
    lighting_notes: 'Soft diffused Akari-inspired paper lanterns at 2700K paired with natural window light.',
    sample_image: '/src/assets/images/style_japandi_sanctuary_1796474487741.jpg',
    sort_order: 6,
  },
  {
    slug: 'contemporary',
    name: 'Contemporary',
    tagline: 'Fluid curved forms, tonal layering, and gallery-grade finishes',
    description:
      'Embraces current architectural softness—curved sofas, matte plaster walls, smoked glass tables, and tailored bronze details.',
    palette: [
      { name: 'Gallery White', hex: '#F5F4F0', role: 'Primary Wall' },
      { name: 'Taupe Greige', hex: '#C7BFB4', role: 'Upholstery' },
      { name: 'Obsidian Bronze', hex: '#2B2825', role: 'Trim' },
      { name: 'Champagne Gold', hex: '#B8955A', role: 'Lighting' },
    ],
    materials: ['Bouclé Fabric', 'Smoked Glass', 'Brushed Bronze', 'Wide-Plank Oak'],
    lighting_notes: 'Layered architectural downlights, linear wall grazing, and statement sculptural chandelier.',
    sample_image: '/src/assets/images/hero_luxury_living_1796474489521.jpg',
    sort_order: 7,
  },
  {
    slug: 'traditional-indian',
    name: 'Traditional Indian',
    tagline: 'Carved Burma teak, handloom silk accents, and timeless brass craftsmanship',
    description:
      'Honors regional heritage through rich teak wood joinery, Athangudi or hand-cut stone floors, carved jharokha motifs, and warm marigold-brass luminescence.',
    palette: [
      { name: 'Chunam Ivory', hex: '#F3ECE0', role: 'Primary Wall' },
      { name: 'Burma Teak', hex: '#7A4E2D', role: 'Woodwork' },
      { name: 'Temple Brass', hex: '#C69749', role: 'Metalwork' },
      { name: 'Deep Vermilion', hex: '#8D3B2E', role: 'Textile Accent' },
    ],
    materials: ['Seasoned Teakwood', 'Handwoven Cotton Dhurrie', 'Cast Brass', 'Kota & Marble Stone'],
    lighting_notes: 'Warm brass hanging diyas/pendants and cove lighting highlighting timber paneling.',
    sample_image: null,
    sort_order: 8,
  },
  {
    slug: 'modern-indian',
    name: 'Modern Indian',
    tagline: 'Contemporary architectural poise anchored by teak paneling and brushed brass jaali',
    description:
      'Reimagines Indian warmth for urban residences: clean teak wall slats, slim brass architectural screens, hand-tufted neutral rugs, and natural stone.',
    palette: [
      { name: 'Warm Plaster', hex: '#EFE9DE', role: 'Primary Wall' },
      { name: 'Seasoned Teak', hex: '#835433', role: 'Feature Paneling' },
      { name: 'Satin Brass', hex: '#BC9554', role: 'Jaali & Trim' },
      { name: 'Ochre Amber', hex: '#BA7A3C', role: 'Cushion Accent' },
    ],
    materials: ['Teak Veneer', 'Brushed Brass Screens', 'Jaisalmer/Travertine Stone', 'Handloom Linen'],
    lighting_notes: 'Perimeter ceiling coves paired with vertical brass wall sconces at 2800K.',
    sample_image: '/src/assets/images/style_modern_indian_1796474488849.jpg',
    sort_order: 9,
  },
  {
    slug: 'mid-century-modern',
    name: 'Mid-Century Modern',
    tagline: 'Tapered walnut legs, sculptural silhouettes, and confident organic warmth',
    description:
      'Iconic 1950s–60s proportion with clean horizontal credenzas, splayed walnut legs, molded lounge chairs, and geometric brass pendants.',
    palette: [
      { name: 'Crisp Cream', hex: '#F5F1E8', role: 'Primary Wall' },
      { name: 'American Walnut', hex: '#6D4730', role: 'Woodwork' },
      { name: 'Mustard Ochre', hex: '#C7923E', role: 'Accent' },
      { name: 'Sage Olive', hex: '#6E7A5E', role: 'Upholstery' },
    ],
    materials: ['Oiled Walnut', 'Tweed Upholstery', 'Spun Brass', 'Terrazzo'],
    lighting_notes: 'Sputnik or globe brass chandeliers paired with tripod floor lamps.',
    sample_image: null,
    sort_order: 10,
  },
];

const FURNITURE_SEED = [
  {
    name: 'Aurelia Curved 3-Seater Bouclé Sofa',
    category: 'Sofa',
    style_slug: 'modern-minimalist',
    description: 'Deep-seated sculptural sofa upholstered in heavy-weight oatmeal bouclé over a solid kiln-dried oak plinth.',
    estimated_price_inr: 68500,
    dimensions: '225 × 96 × 76 cm',
    material: 'Bouclé Wool & White Oak',
    color_hex: '#E6E0D4',
    model_type: 'sofa',
    image_url: '/src/assets/images/hero_luxury_living_1796474489521.jpg',
  },
  {
    name: 'Kanso Low-Profile Teak & Linen Sofa',
    category: 'Sofa',
    style_slug: 'modern-indian',
    description: 'Clean-lined three-seater on a visible Burma teak frame with removable Belgian-blend linen cushions.',
    estimated_price_inr: 54000,
    dimensions: '210 × 90 × 74 cm',
    material: 'Burma Teak & Oatmeal Linen',
    color_hex: '#D8CFC2',
    model_type: 'sofa',
    image_url: '/src/assets/images/style_modern_indian_1796474488849.jpg',
  },
  {
    name: 'Kyoto Floating Oak Platform Bed (Queen)',
    category: 'Bed',
    style_slug: 'japandi',
    description: 'Minimalist joinery bed frame with integrated angled backrest and flush side ledges in matte natural oak.',
    estimated_price_inr: 62000,
    dimensions: '214 × 172 × 92 cm',
    material: 'Solid White Oak & Linen',
    color_hex: '#C8A77E',
    model_type: 'bed',
    image_url: '/src/assets/images/style_japandi_sanctuary_1796474487741.jpg',
  },
  {
    name: 'Atelier Fluted 3-Door Wardrobe',
    category: 'Wardrobe',
    style_slug: 'contemporary',
    description: 'Full-height architectural wardrobe with matte putty lacquer panels and slender brushed champagne pulls.',
    estimated_price_inr: 74000,
    dimensions: '180 × 60 × 220 cm',
    material: 'Veneered Engineered Oak & Brass',
    color_hex: '#CFC7BA',
    model_type: 'wardrobe',
    image_url: null,
  },
  {
    name: 'Fjord Solid Ash 6-Seater Dining Table',
    category: 'Dining table',
    style_slug: 'scandinavian',
    description: 'Chamfered-edge solid ash tabletop anchored by dual architectural slab legs for generous legroom.',
    estimated_price_inr: 46500,
    dimensions: '190 × 95 × 75 cm',
    material: 'Whitewashed Ash Timber',
    color_hex: '#D9BC96',
    model_type: 'dining_table',
    image_url: '/src/assets/images/style_scandinavian_loft_1796474488376.jpg',
  },
  {
    name: 'Verona Honed Travertine Coffee Table',
    category: 'Storage',
    style_slug: 'modern-minimalist',
    description: 'Circular natural stone coffee table resting on interlocking architectural travertine fins.',
    estimated_price_inr: 32000,
    dimensions: '105 × 105 × 36 cm',
    material: 'Honed Italian Travertine',
    color_hex: '#DFD5C5',
    model_type: 'coffee_table',
    image_url: '/src/assets/images/hero_luxury_living_1796474489521.jpg',
  },
  {
    name: 'Draftsman Walnut & Brass Study Desk',
    category: 'Study table',
    style_slug: 'mid-century-modern',
    description: 'Writing desk with twin soft-close drawers, cable routing channel, and tapered solid walnut legs.',
    estimated_price_inr: 28500,
    dimensions: '140 × 65 × 75 cm',
    material: 'Oiled Walnut & Satin Brass',
    color_hex: '#7A5138',
    model_type: 'study_desk',
    image_url: null,
  },
  {
    name: 'Savoy Tufted Charcoal Velvet Armchair',
    category: 'Chairs',
    style_slug: 'luxury-classic',
    description: 'Deep-tufted lounge armchair upholstered in matte charcoal velvet with turned walnut feet.',
    estimated_price_inr: 34000,
    dimensions: '84 × 88 × 82 cm',
    material: 'Cotton Velvet & Walnut',
    color_hex: '#363738',
    model_type: 'armchair',
    image_url: '/src/assets/images/style_luxury_classic_1796474489450.jpg',
  },
  {
    name: 'Solstice Brushed Brass Arc Floor Lamp',
    category: 'Lighting',
    style_slug: 'contemporary',
    description: 'Weighted travertine cylinder base supporting a slender satin brass stem and warm 2700K linen drum shade.',
    estimated_price_inr: 14800,
    dimensions: '42 × 42 × 168 cm',
    material: 'Brushed Brass, Travertine & Linen',
    color_hex: '#C49F60',
    model_type: 'floor_lamp',
    image_url: null,
  },
  {
    name: 'Sheer Belgian Linen Floor-to-Ceiling Drapes (Pair)',
    category: 'Curtains',
    style_slug: 'scandinavian',
    description: 'Ripple-fold sheer architectural drapery that softens harsh glare while preserving natural daylight.',
    estimated_price_inr: 12400,
    dimensions: '280 × 275 cm (pair)',
    material: '100% Woven Flax Linen',
    color_hex: '#EAE4D8',
    model_type: 'planter',
    image_url: null,
  },
  {
    name: 'Relief Plaster & Gilded Frame Wall Art',
    category: 'Wall decoration',
    style_slug: 'modern-indian',
    description: 'Hand-troweled monochromatic lime-plaster canvas framed in slim champagne gold aluminum.',
    estimated_price_inr: 9600,
    dimensions: '90 × 120 × 4 cm',
    material: 'Lime Plaster & Brushed Brass Frame',
    color_hex: '#DDD6CA',
    model_type: 'cabinet',
    image_url: '/src/assets/images/style_modern_indian_1796474488849.jpg',
  },
  {
    name: 'Copenhagen Fluted Walnut Media Credenza',
    category: 'Storage',
    style_slug: 'mid-century-modern',
    description: 'Low-slung storage console with sliding slatted doors and concealed acoustic ventilation.',
    estimated_price_inr: 41000,
    dimensions: '180 × 44 × 62 cm',
    material: 'Smoked Walnut Veneer',
    color_hex: '#6B4832',
    model_type: 'cabinet',
    image_url: null,
  },
];

export function seedDatabase(): void {
  const styleCount = (db.prepare('SELECT COUNT(*) as c FROM interior_styles').get() as { c: number }).c;
  if (styleCount === 0) {
    const insertStyle = db.prepare(`
      INSERT INTO interior_styles (slug, name, tagline, description, palette_json, materials_json, lighting_notes, sample_image, is_active, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
    `);
    const tx = db.transaction(() => {
      for (const s of STYLES_SEED) {
        insertStyle.run(
          s.slug,
          s.name,
          s.tagline,
          s.description,
          JSON.stringify(s.palette),
          JSON.stringify(s.materials),
          s.lighting_notes,
          s.sample_image,
          s.sort_order
        );
      }
    });
    tx();
  }

  const furnitureCount = (db.prepare('SELECT COUNT(*) as c FROM furniture_catalog').get() as { c: number }).c;
  if (furnitureCount === 0) {
    const insertFurniture = db.prepare(`
      INSERT INTO furniture_catalog (name, category, style_slug, description, estimated_price_inr, dimensions, material, color_hex, model_type, image_url, is_sample)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `);
    const tx = db.transaction(() => {
      for (const f of FURNITURE_SEED) {
        insertFurniture.run(
          f.name,
          f.category,
          f.style_slug,
          f.description,
          f.estimated_price_inr,
          f.dimensions,
          f.material,
          f.color_hex,
          f.model_type,
          f.image_url
        );
      }
    });
    tx();
  }

  // Ensure admin_config row exists
  db.prepare(`INSERT OR IGNORE INTO admin_config (id, admin_passcode_hash, claimed_at) VALUES (1, NULL, NULL)`).run();
}
