import React, { useState } from 'react';
import {
  Armchair,
  Bookmark,
  Box,
  Calculator,
  Camera,
  Clock,
  Compass,
  LampCeiling,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Palette,
  Ruler,
  ScanEye,
  Settings,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Sun,
  SwatchBook,
  Upload,
  User as UserIcon,
  X,
} from 'lucide-react';
import { AuthPages } from './components/AuthPages';
import {
  AdminDashboardView,
  ChatAssistantView,
  FutureRoadmapView,
  ProfileAndSettingsView,
} from './components/ChatAndAccountViews';
import { DashboardView } from './components/DashboardView';
import { FloorPlan2D } from './components/FloorPlan2D';
import { LandingPage } from './components/LandingPage';
import { StudioWorkflow } from './components/StudioWorkflow';
import { BudgetEstimatorView, FurnitureView, PaletteAndLightingView, StylesView } from './components/ToolsViews';
import { AppProvider, useApp } from './context/AppContext';
import { RoomViewer3D } from './three/RoomViewer3D';
import type { PageId } from './types';

interface NavGroup {
  heading: string;
  items: { id: PageId; label: string; icon: React.ComponentType<{ className?: string }> }[];
}

const SIDEBAR_GROUPS: NavGroup[] = [
  {
    heading: 'Overview',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'saved', label: 'My Saved Designs', icon: Bookmark },
      { id: 'history', label: 'Design History', icon: Clock },
    ],
  },
  {
    heading: 'AI Design Studio',
    items: [
      { id: 'studio', label: 'Studio Workspace', icon: Sparkles },
      { id: 'upload', label: 'Room Upload', icon: Upload },
      { id: 'camera', label: 'Live Camera', icon: Camera },
      { id: 'analysis', label: 'AI Room Analysis', icon: ScanEye },
      { id: 'generate', label: 'Generate Design', icon: Sparkles },
      { id: 'compare', label: 'Before & After', icon: SlidersHorizontal },
    ],
  },
  {
    heading: '2D & 3D Spatial',
    items: [
      { id: 'floorplan', label: '2D Floor Plan', icon: Ruler },
      { id: 'viewer3d', label: '3D Room Viewer', icon: Box },
    ],
  },
  {
    heading: 'Curate & Budget',
    items: [
      { id: 'styles', label: 'Interior Styles', icon: SwatchBook },
      { id: 'furniture', label: 'Furniture Catalog', icon: Armchair },
      { id: 'palette', label: 'Color Palette', icon: Palette },
      { id: 'lighting', label: 'Lighting Plan', icon: LampCeiling },
      { id: 'budget', label: 'Budget Estimator', icon: Calculator },
    ],
  },
  {
    heading: 'Assistant & Account',
    items: [
      { id: 'chat', label: 'AI Chat Assistant', icon: MessageSquare },
      { id: 'roadmap', label: 'Future Roadmap', icon: Compass },
      { id: 'profile', label: 'User Profile', icon: UserIcon },
      { id: 'settings', label: 'Settings', icon: Settings },
      { id: 'admin', label: 'Admin Console', icon: Shield },
    ],
  },
];

function WorkspaceShell() {
  const { page, setPage, user, logout, theme, toggleTheme, toast } = useApp();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const renderToast = toast && (
    <div
      className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-lg text-xs font-medium shadow-lg border ${
        toast.type === 'error'
          ? 'bg-red-950 text-red-100 border-red-700'
          : toast.type === 'success'
          ? 'bg-[#181715] text-[#E4CFA8] border-[#B08D57]'
          : 'bg-[#181715] text-white border-[#34302A]'
      }`}
    >
      {toast.message}
    </div>
  );

  if (page === 'landing') {
    return (
      <>
        <LandingPage />
        {renderToast}
      </>
    );
  }

  if (page === 'login' || page === 'register') {
    return (
      <>
        <AuthPages mode={page} />
        {renderToast}
      </>
    );
  }

  const renderMainContent = () => {
    switch (page) {
      case 'dashboard':
        return <DashboardView mode="dashboard" />;
      case 'saved':
        return <DashboardView mode="saved" />;
      case 'history':
        return <DashboardView mode="history" />;
      case 'studio':
      case 'upload':
      case 'camera':
      case 'analysis':
      case 'generate':
      case 'compare':
        return <StudioWorkflow initialSubPage={page} />;
      case 'floorplan':
        return <FloorPlan2D />;
      case 'viewer3d':
        return <RoomViewer3D />;
      case 'styles':
        return <StylesView />;
      case 'furniture':
        return <FurnitureView />;
      case 'palette':
        return <PaletteAndLightingView mode="palette" />;
      case 'lighting':
        return <PaletteAndLightingView mode="lighting" />;
      case 'budget':
        return <BudgetEstimatorView />;
      case 'chat':
        return <ChatAssistantView />;
      case 'profile':
        return <ProfileAndSettingsView mode="profile" />;
      case 'settings':
        return <ProfileAndSettingsView mode="settings" />;
      case 'roadmap':
        return <FutureRoadmapView />;
      case 'admin':
        return <AdminDashboardView />;
      default:
        return <DashboardView mode="dashboard" />;
    }
  };

  const navContent = (
    <div className="flex flex-col h-full">
      <div className="h-16 px-5 border-b border-[#E5DFD5] dark:border-[#2A2723] flex items-center justify-between shrink-0">
        <button
          onClick={() => setPage('landing')}
          className="font-display text-2xl font-semibold tracking-tight cursor-pointer whitespace-nowrap"
        >
          Design Nest
        </button>
        <button
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden p-1.5 rounded-md hover:bg-[#EFEBE2] dark:hover:bg-[#24211C] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {SIDEBAR_GROUPS.map((grp) => (
          <div key={grp.heading}>
            <p className="px-3 mb-1.5 text-[11px] font-semibold text-[#8E8579] tracking-wide">{grp.heading}</p>
            <div className="space-y-0.5">
              {grp.items.map((item) => {
                const active = page === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setPage(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#181715] dark:bg-[#C9A76C] text-white dark:text-[#121110]'
                        : 'text-[#5A534A] dark:text-[#B8B0A4] hover:bg-[#EFEBE2] dark:hover:bg-[#221F1A]'
                    }`}
                  >
                    <item.icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="p-4 border-t border-[#E5DFD5] dark:border-[#2A2723] space-y-2 text-xs shrink-0">
        {user ? (
          <div className="flex items-center justify-between gap-2">
            <div className="truncate">
              <p className="font-semibold truncate">{user.name}</p>
              <p className="text-[11px] text-[#8E8579] truncate">{user.email}</p>
            </div>
            <button
              onClick={logout}
              title="Sign Out"
              className="p-1.5 rounded-md hover:bg-[#EFEBE2] dark:hover:bg-[#24211C] text-[#6B6359] cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button
            onClick={() => setPage('login')}
            className="w-full py-2 bg-[#181715] dark:bg-[#C9A76C] text-white dark:text-[#121110] font-semibold rounded-lg cursor-pointer"
          >
            Sign In / Register
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAF9F6] dark:bg-[#121110] text-[#181715] dark:text-[#F5F2EC] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[248px] shrink-0 border-r border-[#E5DFD5] dark:border-[#2A2723] bg-white dark:bg-[#161412] sticky top-0 h-screen no-print">
        {navContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="fixed inset-0 bg-black/40" onClick={() => setMobileNavOpen(false)} />
          <aside className="relative w-64 max-w-[82vw] h-full bg-white dark:bg-[#161412] border-r border-[#E5DFD5] dark:border-[#2A2723] z-10">
            {navContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 px-6 border-b border-[#E5DFD5] dark:border-[#2A2723] bg-[#FAF9F6] dark:bg-[#121110] flex items-center justify-between gap-4 sticky top-0 z-20 no-print">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-[#D7CFC2] dark:border-[#34302A] cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="text-xs text-[#6B6359] dark:text-[#9E9589] flex items-center gap-2">
              <button onClick={() => setPage('dashboard')} className="hover:underline cursor-pointer">
                Workspace
              </button>
              <span aria-hidden="true">/</span>
              <span className="font-semibold text-[#181715] dark:text-[#F5F2EC] capitalize">{page}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={toggleTheme}
              title="Toggle light/dark theme"
              className="p-2 rounded-lg border border-[#D7CFC2] dark:border-[#34302A] hover:border-[#B08D57] transition-colors cursor-pointer"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4 text-[#C9A76C]" />}
            </button>
            <button
              onClick={() => setPage('studio')}
              className="px-4 py-2 text-xs font-semibold bg-[#B08D57] hover:bg-[#9A7843] text-white rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              AI Studio
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 lg:p-8 max-w-[1440px] w-full mx-auto">{renderMainContent()}</main>
      </div>
      {renderToast}
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <WorkspaceShell />
    </AppProvider>
  );
}
