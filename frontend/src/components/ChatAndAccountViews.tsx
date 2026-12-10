import React, { useEffect, useState } from 'react';
import {
  Check,
  Compass,
  Cpu,
  MessageSquare,
  Moon,
  Plus,
  Send,
  Shield,
  Sun,
  Trash2,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api, getAuthToken } from '../services/api';
import type { ChatMessage, RoomRecord, User } from '../types';

const SUGGESTED_PROMPTS = [
  'Change the wall color to warm beige.',
  'Recommend lighting for my bedroom.',
  'Suggest furniture under ₹50,000.',
  'Make my room look more spacious.',
  'Switch flooring to walnut plank and set warm evening lighting.',
];

export function ChatAssistantView() {
  const {
    activeDesign,
    activeRoom,
    scene3D,
    selectedStyleSlug,
    budgetLimitInr,
    chatMessages,
    setChatMessages,
    applyChatCommands,
    setPage,
    showToast,
  } = useApp();

  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  const handleSend = async (promptText?: string) => {
    const text = (promptText ?? input).trim();
    if (!text || sending) return;
    setInput('');

    const userMsg: ChatMessage = {
      id: Date.now(),
      role: 'user',
      content: text,
      commands: [],
      created_at: new Date().toISOString(),
    };
    setChatMessages((prev) => [...prev, userMsg]);
    setSending(true);

    try {
      const ctx = `Room: ${activeRoom?.room_category || activeDesign?.room_type || 'Living Room'}, Style: ${selectedStyleSlug}, Wall: ${scene3D.wallColor}, Floor: ${scene3D.floorMaterial}, Lighting: ${scene3D.lightingPreset}, Budget: ₹${budgetLimitInr}`;
      const res = await api.sendChat({
        message: text,
        designId: activeDesign?.id ?? null,
        activeDesignContext: ctx,
        history: chatMessages.slice(-6).map((m) => ({ role: m.role, content: m.content })),
      });

      const appliedNotes = applyChatCommands(res.commands);
      const assistantMsg: ChatMessage = {
        id: Date.now() + 1,
        role: 'assistant',
        content: res.reply,
        commands: res.commands,
        created_at: new Date().toISOString(),
      };
      setChatMessages((prev) => [...prev, assistantMsg]);

      if (appliedNotes.length > 0) {
        showToast(appliedNotes[0], 'success');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Chat assistant failed.', 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-[calc(100vh-10rem)] min-h-[540px]">
      <div className="lg:col-span-8 rounded-xl border border-[#E5DFD5] dark:border-[#2A2723] bg-white dark:bg-[#191714] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E5DFD5] dark:border-[#2A2723] flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-[#9A7843] dark:text-[#C9A76C]">Gemini Interior Architect</p>
            <h1 className="font-display text-2xl font-semibold">AI Design Chat Assistant</h1>
          </div>
          <button
            onClick={() => setPage('viewer3d')}
            className="px-3.5 py-1.5 text-xs font-semibold border border-[#D7CFC2] dark:border-[#34302A] rounded-lg hover:border-[#B08D57] cursor-pointer"
          >
            View Live 3D Changes →
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {chatMessages.length === 0 && (
            <div className="py-10 text-center max-w-md mx-auto">
              <MessageSquare className="w-8 h-8 mx-auto mb-3 text-[#B08D57]" />
              <h2 className="font-display text-xl font-semibold mb-2">Ask anything about your space</h2>
              <p className="text-xs text-[#6B6359] dark:text-[#9E9589] leading-relaxed">
                Ask for color harmonies, lighting Kelvin advice, furniture under ₹50,000, or command the assistant to update your 3D room walls, flooring, and lighting directly.
              </p>
            </div>
          )}

          {chatMessages.map((msg) => (
            <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[82%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-[#181715] dark:bg-[#C9A76C] text-white dark:text-[#121110]'
                    : 'bg-[#F5F2EC] dark:bg-[#23201B] text-[#181715] dark:text-[#F5F2EC] border border-[#E5DFD5] dark:border-[#2F2B25]'
                }`}
              >
                <p className="whitespace-pre-wrap">{msg.content}</p>
                {msg.commands && msg.commands.length > 0 && (
                  <div className="mt-2.5 pt-2 border-t border-black/10 dark:border-white/10 space-y-1">
                    {msg.commands.map((cmd, idx) => (
                      <div key={idx} className="flex items-center gap-1.5 text-[11px] font-medium text-[#9A7843] dark:text-[#C9A76C]">
                        <Check className="w-3 h-3" />
                        <span>
                          Applied: {cmd.action.replace(/_/g, ' ')} → {String(cmd.value)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}

          {sending && (
            <div className="text-xs text-[#8E8579]">Design Nest Architect is reviewing your room context...</div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="p-4 border-t border-[#E5DFD5] dark:border-[#2A2723] flex items-center gap-2.5"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask to change wall color, recommend lighting, or suggest furniture under ₹50,000..."
            className="flex-1 px-4 py-2.5 text-sm rounded-lg border border-[#D7CFC2] dark:border-[#34302A] bg-[#FAF9F6] dark:bg-[#121110] focus:outline-none focus:border-[#B08D57]"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="px-4 py-2.5 bg-[#B08D57] hover:bg-[#9A7843] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Send</span>
          </button>
        </form>
      </div>

      <div className="lg:col-span-4 space-y-4">
        <div className="p-5 rounded-xl border border-[#E5DFD5] dark:border-[#2A2723] bg-white dark:bg-[#191714]">
          <h3 className="text-sm font-semibold mb-3">Quick Design Commands</h3>
          <div className="space-y-2">
            {SUGGESTED_PROMPTS.map((p) => (
              <button
                key={p}
                onClick={() => handleSend(p)}
                className="w-full p-2.5 text-left text-xs rounded-lg border border-[#E5DFD5] dark:border-[#2A2723] hover:border-[#B08D57] transition-colors cursor-pointer"
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        <div className="p-5 rounded-xl border border-[#E5DFD5] dark:border-[#2A2723] bg-white dark:bg-[#191714] text-xs space-y-2">
          <h3 className="text-sm font-semibold">Live Room Context</h3>
          <p className="text-[#6B6359] dark:text-[#9E9589]">Style: {selectedStyleSlug.replace('-', ' ')}</p>
          <p className="text-[#6B6359] dark:text-[#9E9589]">Wall Color: <span className="font-mono-tabular">{scene3D.wallColor}</span></p>
          <p className="text-[#6B6359] dark:text-[#9E9589]">Flooring: {scene3D.floorMaterial.replace('_', ' ')}</p>
          <p className="text-[#6B6359] dark:text-[#9E9589]">Lighting: {scene3D.lightingPreset.replace('_', ' ')}</p>
        </div>
      </div>
    </div>
  );
}

export function ProfileAndSettingsView({ mode }: { mode: 'profile' | 'settings' }) {
  const { user, setSession, styles, theme, toggleTheme, showToast, setPage } = useApp();
  const [name, setName] = useState(user?.name || '');
  const [prefStyle, setPrefStyle] = useState(user?.preferred_style || 'modern-minimalist');
  const [budget, setBudget] = useState(String(user?.default_budget_inr || 250000));
  const [rooms, setRooms] = useState<RoomRecord[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setPrefStyle(user.preferred_style);
      setBudget(String(user.default_budget_inr));
      api.getRooms().then((r) => setRooms(r.rooms)).catch(() => {});
    }
  }, [user]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      const res = await api.updateProfile({
        name,
        preferred_style: prefStyle,
        default_budget_inr: Number(budget) || 250000,
        theme_preference: theme,
      });
      setSession(getAuthToken(), res.user);
      showToast('Profile preferences updated.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRoom = async (roomId: number) => {
    try {
      await api.deleteRoom(roomId);
      setRooms((prev) => prev.filter((r) => r.id !== roomId));
      showToast('Uploaded room photo permanently deleted.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete room.', 'error');
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <p className="text-xs font-medium text-[#9A7843] dark:text-[#C9A76C] mb-1">Workspace Preferences</p>
        <h1 className="font-display text-3xl font-semibold tracking-tight">
          {mode === 'profile' ? 'User Profile & Uploaded Rooms' : 'Platform Settings'}
        </h1>
      </div>

      {/* Theme & Display Settings */}
      <div className="p-6 rounded-xl border border-[#E5DFD5] dark:border-[#2A2723] bg-white dark:bg-[#191714] flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold">Appearance Theme</h2>
          <p className="text-xs text-[#6B6359] dark:text-[#9E9589]">
            Switch between Warm Alabaster Daylight and Obsidian Charcoal Dark Mode.
          </p>
        </div>
        <button
          onClick={toggleTheme}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold border border-[#D7CFC2] dark:border-[#34302A] rounded-lg cursor-pointer"
        >
          {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4 text-[#C9A76C]" />}
          <span>{theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}</span>
        </button>
      </div>

      {!user ? (
        <div className="p-6 rounded-xl border border-[#E5DFD5] dark:border-[#2A2723] bg-white dark:bg-[#191714] text-sm">
          <p className="mb-4 text-[#6B6359] dark:text-[#9E9589]">
            Sign in or create an account to save profile defaults and manage uploaded room photographs.
          </p>
          <button
            onClick={() => setPage('login')}
            className="px-4 py-2 bg-[#181715] dark:bg-[#C9A76C] text-white dark:text-[#121110] text-xs font-semibold rounded-lg cursor-pointer"
          >
            Sign In
          </button>
        </div>
      ) : (
        <>
          <form
            onSubmit={handleSaveProfile}
            className="p-6 rounded-xl border border-[#E5DFD5] dark:border-[#2A2723] bg-white dark:bg-[#191714] space-y-4"
          >
            <h2 className="font-display text-xl font-semibold">Account Details</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#D7CFC2] dark:border-[#34302A] bg-[#FAF9F6] dark:bg-[#121110]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Email</label>
                <input
                  type="email"
                  disabled
                  value={user.email}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#E5DFD5] dark:border-[#2A2723] bg-[#F2EFE9] dark:bg-[#141311] opacity-70"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Default Style</label>
                <select
                  value={prefStyle}
                  onChange={(e) => setPrefStyle(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#D7CFC2] dark:border-[#34302A] bg-[#FAF9F6] dark:bg-[#121110]"
                >
                  {styles.map((s) => (
                    <option key={s.slug} value={s.slug}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Default Budget (₹ INR)</label>
                <input
                  type="number"
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[#D7CFC2] dark:border-[#34302A] bg-[#FAF9F6] dark:bg-[#121110]"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 bg-[#181715] dark:bg-[#C9A76C] text-white dark:text-[#121110] text-xs font-semibold rounded-lg cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Preferences'}
            </button>
          </form>

          {/* Privacy & User-Controlled Room Deletion */}
          <div className="p-6 rounded-xl border border-[#E5DFD5] dark:border-[#2A2723] bg-white dark:bg-[#191714] space-y-4">
            <h2 className="font-display text-xl font-semibold">Privacy & Uploaded Room Images</h2>
            {rooms.length === 0 ? (
              <p className="text-xs text-[#6B6359] dark:text-[#9E9589]">No private room uploads stored.</p>
            ) : (
              <div className="divide-y divide-[#EFEBE2] dark:divide-[#26231E]">
                {rooms.map((r) => (
                  <div key={r.id} className="py-3 flex items-center justify-between gap-4 text-xs">
                    <div>
                      <p className="font-semibold">{r.title}</p>
                      <p className="text-[#6B6359] dark:text-[#9E9589]">
                        {r.room_category} · {r.source_type}
                      </p>
                    </div>
                    <button
                      onClick={() => handleDeleteRoom(r.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-red-600 border border-red-200 dark:border-red-900/50 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Photo</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export function FutureRoadmapView() {
  const modules = [
    {
      title: 'AR Furniture Placement',
      status: 'Planned Architecture',
      detail: 'WebXR / ARKit camera-anchored scale preview for placing 3D models onto real floors with real-world lighting probes.',
    },
    {
      title: 'AI Voice Design Assistant',
      status: 'Planned Architecture',
      detail: 'Multilingual speech-to-text room commands and spoken architectural walkthroughs powered by Gemini Live Audio.',
    },
    {
      title: 'Verified Furniture Marketplace',
      status: 'Planned Architecture',
      detail: 'Live SKU inventory, regional delivery lead times, and direct vendor price comparisons replacing sample estimates.',
    },
    {
      title: 'Designer Collaboration Boards',
      status: 'Planned Architecture',
      detail: 'Invite architects and family members to comment directly on 3D camera pins, share revisions, and co-edit budgets.',
    },
    {
      title: 'Smart Home & Sustainability',
      status: 'Planned Architecture',
      detail: 'Matter-compatible smart lighting scenes, low-VOC paint scoring, and FSC-certified timber material audits.',
    },
    {
      title: 'Multi-Room Residence Planning',
      status: 'Planned Architecture',
      detail: 'Whole-home circulation continuity linking living, kitchen, and bedroom palettes across a unified floor plan.',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-[#9A7843] dark:text-[#C9A76C] mb-1">Extensible Platform Blueprint</p>
        <h1 className="font-display text-3xl font-semibold tracking-tight">Planned Future Modules</h1>
        <p className="text-sm text-[#6B6359] dark:text-[#9E9589] mt-1">
          The items below are architectural extensions designed into Design Nest’s schema and API boundaries, marked transparently as planned until enabled.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {modules.map((m) => (
          <div key={m.title} className="p-6 rounded-xl border border-[#E5DFD5] dark:border-[#2A2723] bg-white dark:bg-[#191714] space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <Compass className="w-4 h-4 text-[#B08D57]" />
              <span className="text-[#8E8579] font-medium">{m.status}</span>
            </div>
            <h2 className="font-display text-xl font-semibold">{m.title}</h2>
            <p className="text-xs text-[#5A534A] dark:text-[#B8B0A4] leading-relaxed">{m.detail}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminDashboardView() {
  const { user, setSession, refreshCatalog, styles, furnitureCatalog, showToast } = useApp();
  const [adminStatus, setAdminStatus] = useState<{ envConfigured: boolean; claimed: boolean } | null>(null);
  const [passcode, setPasscode] = useState('');
  const [adminEmail, setAdminEmail] = useState(user?.email || 'admin@designnest.studio');
  const [authError, setAuthError] = useState<string | null>(null);

  const [stats, setStats] = useState<{
    counts: { users: number; rooms: number; designs: number; furniture: number; styles: number; aiCalls: number };
    aiRequests: Array<{ id: number; endpoint: string; model_name: string; status: string; latency_ms: number; created_at: string }>;
  } | null>(null);
  const [usersList, setUsersList] = useState<Array<User & { design_count: number; room_count: number }>>([]);

  // New Furniture Form
  const [fName, setFName] = useState('');
  const [fCategory, setFCategory] = useState('Sofa');
  const [fPrice, setFPrice] = useState('45000');
  const [fStyle, setFStyle] = useState('modern-minimalist');

  useEffect(() => {
    api.adminStatus().then(setAdminStatus).catch(() => {});
  }, []);

  const loadAdminData = async () => {
    try {
      const [sRes, uRes] = await Promise.all([api.adminStats(), api.adminUsers()]);
      setStats(sRes);
      setUsersList(uRes.users);
    } catch {
      // ignore if not admin yet
    }
  };

  useEffect(() => {
    if (user?.role === 'admin') {
      loadAdminData();
    }
  }, [user]);

  const handleAdminAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    try {
      const res =
        adminStatus && !adminStatus.envConfigured && !adminStatus.claimed
          ? await api.adminClaim({ passcode, email: adminEmail })
          : await api.adminLogin({ passcode, email: adminEmail });
      setSession(res.token, res.user);
      showToast('Admin console unlocked.', 'success');
      api.adminStatus().then(setAdminStatus).catch(() => {});
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Admin authentication failed.');
    }
  };

  const handleAddFurniture = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fName.trim()) return;
    try {
      await api.adminCreateFurniture({
        name: fName.trim(),
        category: fCategory,
        style_slug: fStyle,
        description: 'Added via Design Nest Admin Catalog Console.',
        estimated_price_inr: Number(fPrice) || 25000,
        dimensions: '160 × 80 × 76 cm',
        material: 'Solid Timber & Textile',
        color_hex: '#D8CFC2',
        model_type: fCategory === 'Lighting' ? 'floor_lamp' : fCategory === 'Bed' ? 'bed' : 'sofa',
      });
      setFName('');
      await refreshCatalog();
      await loadAdminData();
      showToast('Furniture item added to catalog.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to add furniture.', 'error');
    }
  };

  if (user?.role !== 'admin') {
    const isClaimMode = adminStatus && !adminStatus.envConfigured && !adminStatus.claimed;
    return (
      <div className="max-w-md mx-auto my-10 p-8 rounded-xl border border-[#E5DFD5] dark:border-[#2A2723] bg-white dark:bg-[#191714]">
        <div className="flex items-center gap-2 text-xs font-medium text-[#9A7843] dark:text-[#C9A76C] mb-2">
          <Shield className="w-4 h-4" />
          <span>Role-Protected Administration</span>
        </div>
        <h1 className="font-display text-2xl font-semibold mb-2">
          {isClaimMode ? 'Claim First-Run Admin Access' : 'Admin Console Sign-In'}
        </h1>
        <p className="text-xs text-[#6B6359] dark:text-[#9E9589] mb-5 leading-relaxed">
          {isClaimMode
            ? 'No server ADMIN_PASSCODE is configured yet. Set a secure admin passcode below to claim administrator privileges for this workspace.'
            : 'Enter the server administrator passcode to inspect AI logs, manage users, styles, and the furniture catalog.'}
        </p>
        {authError && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
            {authError}
          </div>
        )}
        <form onSubmit={handleAdminAuth} className="space-y-3">
          {!user && (
            <div>
              <label className="block text-xs font-medium mb-1">Admin Email</label>
              <input
                type="email"
                required
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#D7CFC2] dark:border-[#34302A] bg-[#FAF9F6] dark:bg-[#121110]"
              />
            </div>
          )}
          <div>
            <label className="block text-xs font-medium mb-1">
              {isClaimMode ? 'Create Admin Passcode (min 6 chars)' : 'Admin Passcode'}
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-[#D7CFC2] dark:border-[#34302A] bg-[#FAF9F6] dark:bg-[#121110]"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 bg-[#181715] dark:bg-[#C9A76C] text-white dark:text-[#121110] text-xs font-semibold rounded-lg cursor-pointer"
          >
            {isClaimMode ? 'Claim Admin & Open Console' : 'Unlock Admin Console'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-medium text-[#9A7843] dark:text-[#C9A76C] mb-1">Role-Verified System Console</p>
        <h1 className="font-display text-3xl font-semibold tracking-tight">Admin Dashboard</h1>
      </div>

      {/* Metrics Row */}
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-5 border border-[#E5DFD5] dark:border-[#2A2723] rounded-xl bg-white dark:bg-[#191714] divide-y lg:divide-y-0 lg:divide-x divide-[#E5DFD5] dark:divide-[#2A2723]">
          {[
            { label: 'Registered Users', val: stats.counts.users },
            { label: 'Uploaded Rooms', val: stats.counts.rooms },
            { label: 'Generated Designs', val: stats.counts.designs },
            { label: 'Interior Styles', val: stats.counts.styles },
            { label: 'Catalog Items', val: stats.counts.furniture },
          ].map((m) => (
            <div key={m.label} className="p-5">
              <p className="text-xs text-[#6B6359] dark:text-[#9E9589]">{m.label}</p>
              <p className="mt-1 font-mono-tabular text-2xl font-semibold">{m.val}</p>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* User Management */}
        <div className="p-6 rounded-xl border border-[#E5DFD5] dark:border-[#2A2723] bg-white dark:bg-[#191714] space-y-4">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#B08D57]" />
            <h2 className="font-display text-xl font-semibold">User Management</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5DFD5] dark:border-[#2A2723] text-[#6B6359]">
                  <th className="py-2">User</th>
                  <th className="py-2 text-right">Designs</th>
                  <th className="py-2 text-right">Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEBE2] dark:divide-[#26231E]">
                {usersList.map((u) => (
                  <tr key={u.id}>
                    <td className="py-2.5">
                      <p className="font-semibold">{u.name}</p>
                      <p className="text-[11px] text-[#8E8579]">{u.email}</p>
                    </td>
                    <td className="py-2.5 text-right font-mono-tabular">{u.design_count}</td>
                    <td className="py-2.5 text-right">
                      <select
                        value={u.role}
                        onChange={async (e) => {
                          await api.adminUpdateRole(u.id, e.target.value as 'user' | 'admin');
                          loadAdminData();
                        }}
                        className="px-2 py-1 text-xs rounded border border-[#D7CFC2] dark:border-[#34302A] bg-transparent"
                      >
                        <option value="user">user</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* AI Requests Monitor */}
        <div className="p-6 rounded-xl border border-[#E5DFD5] dark:border-[#2A2723] bg-white dark:bg-[#191714] space-y-4">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-[#B08D57]" />
            <h2 className="font-display text-xl font-semibold">AI Generation Requests</h2>
          </div>
          <div className="overflow-x-auto max-h-72">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5DFD5] dark:border-[#2A2723] text-[#6B6359]">
                  <th className="py-2">Endpoint</th>
                  <th className="py-2">Model</th>
                  <th className="py-2 text-right">Latency</th>
                  <th className="py-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEBE2] dark:divide-[#26231E]">
                {(stats?.aiRequests ?? []).map((r) => (
                  <tr key={r.id}>
                    <td className="py-2 font-mono-tabular text-[11px]">{r.endpoint}</td>
                    <td className="py-2 text-[11px]">{r.model_name}</td>
                    <td className="py-2 text-right font-mono-tabular text-[11px]">{r.latency_ms} ms</td>
                    <td className="py-2 text-right text-[11px]">{r.status}</td>
                  </tr>
                ))}
                {(stats?.aiRequests ?? []).length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-[#8E8579]">
                      No AI requests logged yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Manage Furniture Catalog */}
      <div className="p-6 rounded-xl border border-[#E5DFD5] dark:border-[#2A2723] bg-white dark:bg-[#191714] space-y-4">
        <h2 className="font-display text-xl font-semibold">Manage Furniture Catalog ({furnitureCatalog.length})</h2>
        <form onSubmit={handleAddFurniture} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <input
            type="text"
            required
            placeholder="Product name"
            value={fName}
            onChange={(e) => setFName(e.target.value)}
            className="sm:col-span-4 px-3 py-2 text-xs rounded-lg border border-[#D7CFC2] dark:border-[#34302A] bg-[#FAF9F6] dark:bg-[#121110]"
          />
          <select
            value={fCategory}
            onChange={(e) => setFCategory(e.target.value)}
            className="sm:col-span-3 px-3 py-2 text-xs rounded-lg border border-[#D7CFC2] dark:border-[#34302A] bg-[#FAF9F6] dark:bg-[#121110]"
          >
            {['Sofa', 'Bed', 'Wardrobe', 'Dining table', 'Study table', 'Chairs', 'Lighting', 'Curtains', 'Wall decoration', 'Storage'].map(
              (c) => (
                <option key={c} value={c}>{c}</option>
              )
            )}
          </select>
          <select
            value={fStyle}
            onChange={(e) => setFStyle(e.target.value)}
            className="sm:col-span-2 px-3 py-2 text-xs rounded-lg border border-[#D7CFC2] dark:border-[#34302A] bg-[#FAF9F6] dark:bg-[#121110]"
          >
            {styles.map((s) => (
              <option key={s.slug} value={s.slug}>{s.name}</option>
            ))}
          </select>
          <input
            type="number"
            value={fPrice}
            onChange={(e) => setFPrice(e.target.value)}
            placeholder="₹ Price"
            className="sm:col-span-2 px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[#D7CFC2] dark:border-[#34302A] bg-[#FAF9F6] dark:bg-[#121110]"
          />
          <button
            type="submit"
            className="sm:col-span-1 py-2 bg-[#B08D57] text-white rounded-lg flex items-center justify-center cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
