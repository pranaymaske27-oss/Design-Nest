export type PageId =
  | 'landing'
  | 'login'
  | 'register'
  | 'dashboard'
  | 'studio'
  | 'upload'
  | 'camera'
  | 'styles'
  | 'analysis'
  | 'generate'
  | 'compare'
  | 'floorplan'
  | 'viewer3d'
  | 'furniture'
  | 'palette'
  | 'lighting'
  | 'budget'
  | 'saved'
  | 'history'
  | 'profile'
  | 'settings'
  | 'chat'
  | 'admin'
  | 'roadmap';

export interface User {
  id: number;
  name: string;
  email: string;
  role: 'user' | 'admin';
  preferred_style: string;
  default_budget_inr: number;
  theme_preference: 'light' | 'dark';
  created_at: string;
}

export interface InteriorStyle {
  id: number;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  palette: { name: string; hex: string; role: string }[];
  materials: string[];
  lighting_notes: string;
  sample_image: string | null;
  is_active: number;
  sort_order: number;
}

export interface FurnitureCatalogItem {
  id: number;
  name: string;
  category:
    | 'Sofa'
    | 'Bed'
    | 'Wardrobe'
    | 'Dining table'
    | 'Study table'
    | 'Chairs'
    | 'Lighting'
    | 'Curtains'
    | 'Wall decoration'
    | 'Storage';
  style_slug: string;
  description: string;
  estimated_price_inr: number;
  dimensions: string;
  material: string;
  color_hex: string;
  model_type:
    | 'sofa'
    | 'bed'
    | 'wardrobe'
    | 'dining_table'
    | 'study_desk'
    | 'armchair'
    | 'coffee_table'
    | 'floor_lamp'
    | 'planter'
    | 'rug'
    | 'cabinet';
  image_url: string | null;
  is_sample: number;
}

export interface RoomAnalysis {
  roomCategory: string;
  walls: string;
  floor: string;
  ceiling: string;
  doorsAndWindows: string;
  existingFurniture: string[];
  lightingConditions: string;
  availableSpace: string;
  dominantColors: { name: string; hex: string }[];
  designOpportunities: string[];
  measurementPrompt: string;
}

export interface RoomRecord {
  id: number;
  user_id: number | null;
  title: string;
  room_category: string;
  source_type: 'upload' | 'camera' | 'sample';
  image_path: string;
  width_ft: number | null;
  length_ft: number | null;
  height_ft: number | null;
  analysis: RoomAnalysis | null;
  created_at: string;
}

export interface Scene3DItem {
  id: string;
  name: string;
  type:
    | 'sofa'
    | 'bed'
    | 'wardrobe'
    | 'dining_table'
    | 'study_desk'
    | 'armchair'
    | 'coffee_table'
    | 'floor_lamp'
    | 'planter'
    | 'rug'
    | 'cabinet';
  position: [number, number, number];
  rotationY: number;
  scale: [number, number, number];
  color: string;
  materialFinish: 'boucle' | 'velvet' | 'leather' | 'oak' | 'walnut' | 'brass' | 'travertine' | 'linen';
}

export interface Scene3DConfig {
  roomWidthM: number;
  roomDepthM: number;
  roomHeightM: number;
  wallColor: string;
  ceilingColor: string;
  floorMaterial: 'herringbone_oak' | 'walnut_plank' | 'travertine_tile' | 'terrazzo' | 'polished_concrete';
  lightingPreset: 'daylight' | 'golden_hour' | 'warm_evening' | 'gallery_crisp';
  items: Scene3DItem[];
}

export interface FloorPlanOpening {
  id: string;
  type: 'door' | 'window';
  wall: 'north' | 'south' | 'east' | 'west';
  offsetRatio: number; // 0.1 to 0.9
  widthFt: number;
}

export interface FloorPlanFurniture {
  id: string;
  label: string;
  type: Scene3DItem['type'];
  xFt: number;
  yFt: number;
  widthFt: number;
  depthFt: number;
  rotationDeg: number;
  color: string;
}

export interface FloorPlanConfig {
  widthFt: number;
  lengthFt: number;
  heightFt: number;
  openings: FloorPlanOpening[];
  furniture: FloorPlanFurniture[];
}

export interface PaletteColor {
  name: string;
  hex: string;
  role: 'Primary Wall' | 'Secondary Surface' | 'Accent' | 'Trim & Metal' | 'Textile';
  finish: string;
}

export interface LightingRecommendation {
  zone: string;
  fixtureType: string;
  kelvin: string;
  lumens: string;
  placementNote: string;
}

export interface BudgetLineItem {
  id: string;
  category:
    | 'Furniture'
    | 'Lighting'
    | 'Paint and walls'
    | 'Flooring'
    | 'Decoration'
    | 'Labour'
    | 'Other expenses';
  name: string;
  quantity: number;
  unitPriceInr: number;
  isSampleEstimate: boolean;
}

export interface DesignVariation {
  id: number;
  design_id: number;
  variation_index: number;
  title: string;
  concept_notes: string;
  palette: PaletteColor[];
  scene_3d: Scene3DConfig;
  rendered_image_path: string | null;
}

export interface DesignRecommendation {
  id: number;
  design_id: number;
  furniture_id: number | null;
  item_name: string;
  category: string;
  rationale: string;
  estimated_price_inr: number;
  dimensions: string;
  style_match: string;
  is_sample: number;
}

export interface DesignRecord {
  id: number;
  user_id: number | null;
  room_id: number | null;
  title: string;
  room_type: string;
  style_slug: string;
  color_theme: string;
  budget_inr: number;
  requirements: string;
  concept_summary: string;
  palette: PaletteColor[];
  lighting_plan: LightingRecommendation[];
  floor_plan: FloorPlanConfig;
  scene_3d: Scene3DConfig;
  image_status: 'ready' | 'requires_paid_key' | 'snapshot_only' | 'error';
  image_message?: string;
  rendered_image_path: string | null;
  is_saved: number;
  created_at: string;
  updated_at: string;
  room?: RoomRecord | null;
  variations?: DesignVariation[];
  recommendations?: DesignRecommendation[];
}

export interface ChatCommand {
  action: 'set_wall_color' | 'set_floor_material' | 'set_lighting' | 'set_style' | 'filter_furniture' | 'add_furniture';
  value: string | number;
  label?: string;
}

export interface ChatMessage {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  commands: ChatCommand[];
  created_at: string;
}
