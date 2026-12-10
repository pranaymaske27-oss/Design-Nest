import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, setAuthToken } from '../services/api';
import type {
  BudgetLineItem,
  ChatCommand,
  ChatMessage,
  DesignRecord,
  FloorPlanConfig,
  FurnitureCatalogItem,
  InteriorStyle,
  PageId,
  RoomRecord,
  Scene3DConfig,
  Scene3DItem,
  User,
} from '../types';

export const DEFAULT_SCENE_3D: Scene3DConfig = {
  roomWidthM: 4.6,
  roomDepthM: 5.5,
  roomHeightM: 3.0,
  wallColor: '#F3EFE7',
  ceilingColor: '#FAF8F4',
  floorMaterial: 'herringbone_oak',
  lightingPreset: 'golden_hour',
  items: [
    {
      id: 'default_rug',
      name: 'Woven Wool Area Rug',
      type: 'rug',
      position: [0, 0, 0.2],
      rotationY: 0,
      scale: [1, 1, 1],
      color: '#D7CEC0',
      materialFinish: 'linen',
    },
    {
      id: 'default_sofa',
      name: 'Aurelia 3-Seater Sofa',
      type: 'sofa',
      position: [0, 0, -1.25],
      rotationY: 0,
      scale: [1, 1, 1],
      color: '#3A3936',
      materialFinish: 'boucle',
    },
    {
      id: 'default_coffee',
      name: 'Travertine Coffee Table',
      type: 'coffee_table',
      position: [0, 0, 0.25],
      rotationY: 0,
      scale: [1, 1, 1],
      color: '#DFD5C5',
      materialFinish: 'travertine',
    },
    {
      id: 'default_chair',
      name: 'Sculpted Lounge Armchair',
      type: 'armchair',
      position: [1.45, 0, 0.35],
      rotationY: -0.65,
      scale: [1, 1, 1],
      color: '#C7B8A1',
      materialFinish: 'linen',
    },
    {
      id: 'default_lamp',
      name: 'Champagne Brass Floor Lamp',
      type: 'floor_lamp',
      position: [-1.65, 0, -1.55],
      rotationY: 0,
      scale: [1, 1, 1],
      color: '#B5945B',
      materialFinish: 'brass',
    },
    {
      id: 'default_plant',
      name: 'Indoor Olive Tree',
      type: 'planter',
      position: [1.75, 0, -1.75],
      rotationY: 0,
      scale: [1, 1, 1],
      color: '#636B4E',
      materialFinish: 'travertine',
    },
  ],
};

export const DEFAULT_FLOOR_PLAN: FloorPlanConfig = {
  widthFt: 15,
  lengthFt: 18,
  heightFt: 10,
  openings: [
    { id: 'win_1', type: 'window', wall: 'north', offsetRatio: 0.5, widthFt: 6 },
    { id: 'door_1', type: 'door', wall: 'south', offsetRatio: 0.2, widthFt: 3 },
  ],
  furniture: [
    { id: 'default_sofa', label: '3-Seater Sofa', type: 'sofa', xFt: 4, yFt: 2.5, widthFt: 7, depthFt: 3.2, rotationDeg: 0, color: '#3A3936' },
    { id: 'default_coffee', label: 'Coffee Table', type: 'coffee_table', xFt: 5.5, yFt: 7.2, widthFt: 3.8, depthFt: 2.5, rotationDeg: 0, color: '#DFD5C5' },
    { id: 'default_chair', label: 'Lounge Chair', type: 'armchair', xFt: 10.5, yFt: 7, widthFt: 2.8, depthFt: 2.8, rotationDeg: -35, color: '#C7B8A1' },
    { id: 'default_lamp', label: 'Floor Lamp', type: 'floor_lamp', xFt: 1.5, yFt: 2.2, widthFt: 1.6, depthFt: 1.6, rotationDeg: 0, color: '#B5945B' },
  ],
};

export const DEFAULT_BUDGET_ITEMS: BudgetLineItem[] = [
  { id: 'b1', category: 'Furniture', name: '3-Seater Bouclé Sofa (Sample Estimate)', quantity: 1, unitPriceInr: 68500, isSampleEstimate: true },
  { id: 'b2', category: 'Furniture', name: 'Honed Travertine Coffee Table (Sample Estimate)', quantity: 1, unitPriceInr: 32000, isSampleEstimate: true },
  { id: 'b3', category: 'Lighting', name: 'Brass Floor Lamp & 2700K Cove Strips', quantity: 1, unitPriceInr: 18500, isSampleEstimate: true },
  { id: 'b4', category: 'Paint and walls', name: 'Limewash Mineral Wall Finish (2 Coats)', quantity: 1, unitPriceInr: 24000, isSampleEstimate: true },
  { id: 'b5', category: 'Flooring', name: 'Engineered Herringbone Oak Planks', quantity: 270, unitPriceInr: 280, isSampleEstimate: true },
  { id: 'b6', category: 'Decoration', name: 'Sheer Linen Drapery & Botanicals', quantity: 1, unitPriceInr: 19000, isSampleEstimate: true },
  { id: 'b7', category: 'Labour', name: 'Installation, Carpentry & Painting Crew', quantity: 1, unitPriceInr: 35000, isSampleEstimate: true },
];

interface AppContextValue {
  page: PageId;
  setPage: (p: PageId) => void;
  user: User | null;
  setSession: (token: string | null, user: User | null) => void;
  logout: () => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  styles: InteriorStyle[];
  furnitureCatalog: FurnitureCatalogItem[];
  refreshCatalog: () => Promise<void>;
  activeRoom: RoomRecord | null;
  setActiveRoom: (r: RoomRecord | null) => void;
  activeDesign: DesignRecord | null;
  setActiveDesign: (d: DesignRecord | null) => void;
  designsHistory: DesignRecord[];
  refreshDesigns: () => Promise<void>;
  scene3D: Scene3DConfig;
  setScene3D: React.Dispatch<React.SetStateAction<Scene3DConfig>>;
  floorPlan: FloorPlanConfig;
  setFloorPlan: React.Dispatch<React.SetStateAction<FloorPlanConfig>>;
  budgetItems: BudgetLineItem[];
  setBudgetItems: React.Dispatch<React.SetStateAction<BudgetLineItem[]>>;
  budgetLimitInr: number;
  setBudgetLimitInr: (val: number) => void;
  snapshot3DUrl: string | null;
  setSnapshot3DUrl: (url: string | null) => void;
  selectedStyleSlug: string;
  setSelectedStyleSlug: (slug: string) => void;
  furnitureMaxFilter: number | null;
  setFurnitureMaxFilter: (val: number | null) => void;
  chatMessages: ChatMessage[];
  setChatMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  applyChatCommands: (commands: ChatCommand[]) => string[];
  toast: { message: string; type: 'info' | 'error' | 'success' } | null;
  showToast: (message: string, type?: 'info' | 'error' | 'success') => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [page, setPage] = useState<PageId>('landing');
  const [user, setUser] = useState<User | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [styles, setStyles] = useState<InteriorStyle[]>([]);
  const [furnitureCatalog, setFurnitureCatalog] = useState<FurnitureCatalogItem[]>([]);
  const [activeRoom, setActiveRoom] = useState<RoomRecord | null>(null);
  const [activeDesign, setActiveDesign] = useState<DesignRecord | null>(null);
  const [designsHistory, setDesignsHistory] = useState<DesignRecord[]>([]);
  const [scene3D, setScene3D] = useState<Scene3DConfig>(DEFAULT_SCENE_3D);
  const [floorPlan, setFloorPlan] = useState<FloorPlanConfig>(DEFAULT_FLOOR_PLAN);
  const [budgetItems, setBudgetItems] = useState<BudgetLineItem[]>(DEFAULT_BUDGET_ITEMS);
  const [budgetLimitInr, setBudgetLimitInr] = useState<number>(300000);
  const [snapshot3DUrl, setSnapshot3DUrl] = useState<string | null>(null);
  const [selectedStyleSlug, setSelectedStyleSlug] = useState<string>('modern-minimalist');
  const [furnitureMaxFilter, setFurnitureMaxFilter] = useState<number | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [toast, setToast] = useState<{ message: string; type: 'info' | 'error' | 'success' } | null>(null);

  const showToast = useCallback((message: string, type: 'info' | 'error' | 'success' = 'info') => {
    setToast({ message, type });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4200);
  }, []);

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'light' ? 'dark' : 'light';
      if (user) {
        api.updateProfile({ theme_preference: next }).catch(() => {});
      }
      return next;
    });
  }, [user]);

  const refreshCatalog = useCallback(async () => {
    try {
      const [sRes, fRes] = await Promise.all([api.getStyles(), api.getFurniture()]);
      setStyles(sRes.styles);
      setFurnitureCatalog(fRes.items);
    } catch {
      // Handled gracefully
    }
  }, []);

  const refreshDesigns = useCallback(async () => {
    if (!user) {
      setDesignsHistory([]);
      return;
    }
    try {
      const res = await api.getDesigns(false);
      setDesignsHistory(res.designs);
    } catch {
      // ignore
    }
  }, [user]);

  useEffect(() => {
    refreshCatalog();
  }, [refreshCatalog]);

  useEffect(() => {
    if (user) {
      refreshDesigns();
      api.getChatHistory().then((res) => setChatMessages(res.messages)).catch(() => {});
    }
  }, [user, refreshDesigns]);

  // Sync 3D & 2D when activeDesign changes
  useEffect(() => {
    if (activeDesign) {
      if (activeDesign.scene_3d && activeDesign.scene_3d.items) {
        setScene3D(activeDesign.scene_3d);
      }
      if (activeDesign.floor_plan && activeDesign.floor_plan.widthFt) {
        setFloorPlan(activeDesign.floor_plan);
      }
      if (activeDesign.room) {
        setActiveRoom(activeDesign.room);
      }
      setSelectedStyleSlug(activeDesign.style_slug);
      setBudgetLimitInr(activeDesign.budget_inr || 250000);
    }
  }, [activeDesign]);

  const setSession = useCallback((token: string | null, nextUser: User | null) => {
    setAuthToken(token);
    setUser(nextUser);
    if (nextUser?.theme_preference) {
      setTheme(nextUser.theme_preference);
    }
    if (nextUser?.preferred_style) {
      setSelectedStyleSlug(nextUser.preferred_style);
    }
    if (nextUser?.default_budget_inr) {
      setBudgetLimitInr(nextUser.default_budget_inr);
    }
  }, []);

  const logout = useCallback(() => {
    setAuthToken(null);
    setUser(null);
    setDesignsHistory([]);
    setChatMessages([]);
    setPage('landing');
    showToast('Signed out cleanly.', 'info');
  }, [showToast]);

  const applyChatCommands = useCallback((commands: ChatCommand[]): string[] => {
    const applied: string[] = [];
    for (const cmd of commands) {
      if (cmd.action === 'set_wall_color' && typeof cmd.value === 'string' && /^#[0-9A-Fa-f]{6}$/.test(cmd.value)) {
        setScene3D((prev) => ({ ...prev, wallColor: cmd.value as string }));
        applied.push(`Wall color updated to ${cmd.value}`);
      } else if (cmd.action === 'set_floor_material' && typeof cmd.value === 'string') {
        const valid = ['herringbone_oak', 'walnut_plank', 'travertine_tile', 'terrazzo', 'polished_concrete'];
        if (valid.includes(cmd.value)) {
          setScene3D((prev) => ({ ...prev, floorMaterial: cmd.value as Scene3DConfig['floorMaterial'] }));
          applied.push(`Flooring switched to ${cmd.value.replace('_', ' ')}`);
        }
      } else if (cmd.action === 'set_lighting' && typeof cmd.value === 'string') {
        const valid = ['daylight', 'golden_hour', 'warm_evening', 'gallery_crisp'];
        if (valid.includes(cmd.value)) {
          setScene3D((prev) => ({ ...prev, lightingPreset: cmd.value as Scene3DConfig['lightingPreset'] }));
          applied.push(`Lighting preset changed to ${cmd.value.replace('_', ' ')}`);
        }
      } else if (cmd.action === 'set_style' && typeof cmd.value === 'string') {
        setSelectedStyleSlug(cmd.value);
        applied.push(`Design style set to ${cmd.value}`);
      } else if (cmd.action === 'filter_furniture') {
        const max = Number(cmd.value);
        if (max > 0) {
          setFurnitureMaxFilter(max);
          applied.push(`Furniture filter updated: under ₹${max.toLocaleString('en-IN')}`);
        }
      } else if (cmd.action === 'add_furniture' && typeof cmd.value === 'string') {
        const newType = cmd.value as Scene3DItem['type'];
        const newItem: Scene3DItem = {
          id: `chat_item_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: cmd.label || newType.replace('_', ' '),
          type: newType,
          position: [0.4, 0, 0.4],
          rotationY: 0,
          scale: [1, 1, 1],
          color: '#D5CBBF',
          materialFinish: 'oak',
        };
        setScene3D((prev) => ({ ...prev, items: [...prev.items, newItem] }));
        applied.push(`Added ${newItem.name} to 3D scene`);
      }
    }
    return applied;
  }, []);

  return (
    <AppContext.Provider
      value={{
        page,
        setPage,
        user,
        setSession,
        logout,
        theme,
        toggleTheme,
        styles,
        furnitureCatalog,
        refreshCatalog,
        activeRoom,
        setActiveRoom,
        activeDesign,
        setActiveDesign,
        designsHistory,
        refreshDesigns,
        scene3D,
        setScene3D,
        floorPlan,
        setFloorPlan,
        budgetItems,
        setBudgetItems,
        budgetLimitInr,
        setBudgetLimitInr,
        snapshot3DUrl,
        setSnapshot3DUrl,
        selectedStyleSlug,
        setSelectedStyleSlug,
        furnitureMaxFilter,
        setFurnitureMaxFilter,
        chatMessages,
        setChatMessages,
        applyChatCommands,
        toast,
        showToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
