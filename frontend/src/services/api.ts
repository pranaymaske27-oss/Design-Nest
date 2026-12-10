import type {
  BudgetLineItem,
  ChatCommand,
  ChatMessage,
  DesignRecord,
  FloorPlanConfig,
  FurnitureCatalogItem,
  InteriorStyle,
  LightingRecommendation,
  PaletteColor,
  RoomRecord,
  Scene3DConfig,
  User,
} from '../types';

// In-memory JWT token storage (never persisted in localStorage/sessionStorage)
let authToken: string | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  // Auth
  register: (payload: { name: string; email: string; password: string; preferredStyle?: string; defaultBudgetInr?: number }) =>
    apiFetch<{ token: string; user: User }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    apiFetch<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  me: () => apiFetch<{ user: User }>('/api/auth/me'),

  updateProfile: (payload: Partial<Pick<User, 'name' | 'preferred_style' | 'default_budget_inr' | 'theme_preference'>>) =>
    apiFetch<{ user: User }>('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  adminStatus: () => apiFetch<{ envConfigured: boolean; claimed: boolean }>('/api/auth/admin-status'),

  adminClaim: (payload: { passcode: string; email?: string }) =>
    apiFetch<{ token: string; user: User }>('/api/auth/admin-claim', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  adminLogin: (payload: { passcode: string; email?: string }) =>
    apiFetch<{ token: string; user: User }>('/api/auth/admin-login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Styles & Furniture
  getStyles: () => apiFetch<{ styles: InteriorStyle[] }>('/api/styles'),

  getFurniture: (params?: { category?: string; style?: string; maxBudget?: number; q?: string }) => {
    const qs = new URLSearchParams();
    if (params?.category) qs.set('category', params.category);
    if (params?.style) qs.set('style', params.style);
    if (params?.maxBudget) qs.set('maxBudget', String(params.maxBudget));
    if (params?.q) qs.set('q', params.q);
    return apiFetch<{ items: FurnitureCatalogItem[] }>(`/api/furniture?${qs.toString()}`);
  },

  // Rooms
  uploadRoom: (formData: FormData) =>
    apiFetch<{ room: RoomRecord }>('/api/rooms/upload', {
      method: 'POST',
      body: formData,
    }),

  captureRoom: (payload: { imageDataUrl: string; title?: string; roomCategory?: string }) =>
    apiFetch<{ room: RoomRecord }>('/api/rooms/capture', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createSampleRoom: (title?: string) =>
    apiFetch<{ room: RoomRecord }>('/api/rooms/sample', {
      method: 'POST',
      body: JSON.stringify({ title }),
    }),

  analyzeRoom: (payload: { roomId: number; widthFt?: number; lengthFt?: number; heightFt?: number }) =>
    apiFetch<{ room: RoomRecord }>('/api/rooms/analyze', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getRooms: () => apiFetch<{ rooms: RoomRecord[] }>('/api/rooms'),

  deleteRoom: (id: number) => apiFetch<{ deleted: boolean }>(`/api/rooms/${id}`, { method: 'DELETE' }),

  // Designs
  generateDesign: (payload: {
    roomId?: number | null;
    roomType: string;
    styleSlug: string;
    colorTheme: string;
    budgetInr: number;
    furniturePreferences: string;
    requirements: string;
    widthFt: number;
    lengthFt: number;
    heightFt: number;
  }) =>
    apiFetch<{ design: DesignRecord }>('/api/designs/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getDesigns: (savedOnly = false) =>
    apiFetch<{ designs: DesignRecord[] }>(`/api/designs${savedOnly ? '?saved=1' : ''}`),

  getDesign: (id: number) => apiFetch<{ design: DesignRecord }>(`/api/designs/${id}`),

  updateDesign: (
    id: number,
    payload: {
      title?: string;
      is_saved?: boolean | number;
      floor_plan?: FloorPlanConfig;
      scene_3d?: Scene3DConfig;
      palette?: PaletteColor[];
      lighting_plan?: LightingRecommendation[];
      snapshotDataUrl?: string;
    }
  ) =>
    apiFetch<{ design: DesignRecord }>(`/api/designs/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteDesign: (id: number) => apiFetch<{ deleted: boolean }>(`/api/designs/${id}`, { method: 'DELETE' }),

  // Recommendations & Budget
  getRecommendations: (payload: { styleSlug?: string; category?: string; maxBudgetInr?: number }) =>
    apiFetch<{ items: FurnitureCatalogItem[]; disclaimer: string }>('/api/recommendations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  calculateBudget: (payload: {
    designId?: number | null;
    title?: string;
    budgetLimitInr: number;
    items: BudgetLineItem[];
  }) =>
    apiFetch<{
      items: BudgetLineItem[];
      categoryTotals: Record<string, number>;
      totalInr: number;
      budgetLimitInr: number;
      overBudget: boolean;
      varianceInr: number;
    }>('/api/budget/calculate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Chat
  getChatHistory: () => apiFetch<{ messages: ChatMessage[] }>('/api/chat'),

  sendChat: (payload: {
    message: string;
    designId?: number | null;
    activeDesignContext?: string;
    history?: { role: 'user' | 'assistant'; content: string }[];
  }) =>
    apiFetch<{ reply: string; commands: ChatCommand[] }>('/api/chat', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Admin
  adminStats: () =>
    apiFetch<{
      counts: { users: number; rooms: number; designs: number; furniture: number; styles: number; aiCalls: number };
      aiRequests: Array<{
        id: number;
        user_id: number | null;
        endpoint: string;
        model_name: string;
        status: string;
        latency_ms: number;
        created_at: string;
      }>;
    }>('/api/admin/stats'),

  adminUsers: () =>
    apiFetch<{
      users: Array<User & { design_count: number; room_count: number }>;
    }>('/api/admin/users'),

  adminUpdateRole: (userId: number, role: 'user' | 'admin') =>
    apiFetch<{ updated: boolean }>(`/api/admin/users/${userId}/role`, {
      method: 'PUT',
      body: JSON.stringify({ role }),
    }),

  adminCreateStyle: (payload: { name: string; tagline: string; description: string; lighting_notes: string }) =>
    apiFetch<{ id: number; slug: string }>('/api/admin/styles', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  adminCreateFurniture: (payload: {
    name: string;
    category: string;
    style_slug: string;
    description: string;
    estimated_price_inr: number;
    dimensions: string;
    material: string;
    color_hex: string;
    model_type: string;
  }) =>
    apiFetch<{ item: FurnitureCatalogItem }>('/api/admin/furniture', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  adminDeleteFurniture: (id: number) =>
    apiFetch<{ deleted: boolean }>(`/api/admin/furniture/${id}`, { method: 'DELETE' }),
};
