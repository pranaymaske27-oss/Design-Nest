import React from 'react';
import {
  Bookmark,
  Box,
  Calculator,
  Camera,
  Clock,
  FolderOpen,
  Plus,
  Ruler,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { SafeImage } from './SafeImage';

export function DashboardView({ mode = 'dashboard' }: { mode?: 'dashboard' | 'saved' | 'history' }) {
  const {
    user,
    setPage,
    designsHistory,
    refreshDesigns,
    setActiveDesign,
    budgetItems,
    budgetLimitInr,
    showToast,
  } = useApp();

  const savedDesigns = designsHistory.filter((d) => d.is_saved === 1);
  const displayedDesigns = mode === 'saved' ? savedDesigns : designsHistory;
  const totalBudget = budgetItems.reduce((sum, it) => sum + it.quantity * it.unitPriceInr, 0);

  const handleToggleSave = async (designId: number, currentSaved: number) => {
    try {
      await api.updateDesign(designId, { is_saved: currentSaved ? 0 : 1 });
      await refreshDesigns();
      showToast(currentSaved ? 'Removed from Saved Designs.' : 'Saved to My Designs.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update design.', 'error');
    }
  };

  const handleDeleteDesign = async (designId: number) => {
    try {
      await api.deleteDesign(designId);
      await refreshDesigns();
      showToast('Design deleted permanently.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete design.', 'error');
    }
  };

  if (!user && mode !== 'dashboard') {
    return (
      <div className="max-w-xl mx-auto my-12 p-8 rounded-xl border border-[#E5DFD5] dark:border-[#2A2723] bg-white dark:bg-[#191714] text-center">
        <FolderOpen className="w-8 h-8 mx-auto mb-3 text-[#B08D57]" />
        <h2 className="font-display text-2xl font-semibold mb-2">Sign in to view your design archive</h2>
        <p className="text-sm text-[#6B6359] dark:text-[#9E9589] mb-6">
          Your saved room analyses, 3D scenes, and renovation history are stored privately under your account.
        </p>
        <div className="flex justify-center gap-3">
          <button
            onClick={() => setPage('login')}
            className="px-5 py-2.5 bg-[#181715] dark:bg-[#C9A76C] text-white dark:text-[#121110] text-xs font-semibold rounded-lg cursor-pointer"
          >
            Sign In
          </button>
          <button
            onClick={() => setPage('register')}
            className="px-5 py-2.5 border border-[#D7CFC2] dark:border-[#34302A] text-xs font-semibold rounded-lg cursor-pointer"
          >
            Create Account
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header Row */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#9A7843] dark:text-[#C9A76C] mb-1">
            {mode === 'saved'
              ? 'Curated Collection'
              : mode === 'history'
              ? 'Chronological Archive'
              : `Studio Overview · ${user ? user.name : 'Guest Preview'}`}
          </p>
          <h1 className="font-display text-3xl lg:text-4xl font-semibold tracking-tight">
            {mode === 'saved'
              ? 'My Saved Designs'
              : mode === 'history'
              ? 'Design History'
              : user
              ? `Welcome back, ${user.name.split(' ')[0]}`
              : 'Welcome to Design Nest Studio'}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => setPage('upload')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border border-[#D7CFC2] dark:border-[#34302A] rounded-lg hover:border-[#B08D57] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload Room</span>
          </button>
          <button
            onClick={() => setPage('studio')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#181715] dark:bg-[#C9A76C] text-white dark:text-[#121110] rounded-lg hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create New Design</span>
          </button>
        </div>
      </div>

      {mode === 'dashboard' && (
        <>
          {/* Clean Stat Row (Single-Elevation, Tabular Numerals) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-[#E5DFD5] dark:border-[#2A2723] rounded-xl bg-white dark:bg-[#191714] divide-y sm:divide-y-0 sm:divide-x divide-[#E5DFD5] dark:divide-[#2A2723]">
            <div className="p-6">
              <p className="text-xs text-[#6B6359] dark:text-[#9E9589]">Saved Designs</p>
              <p className="mt-2 font-mono-tabular text-2xl font-semibold">{savedDesigns.length}</p>
              <p className="mt-1 text-xs text-[#8E8579]">Bookmarked concepts</p>
            </div>
            <div className="p-6">
              <p className="text-xs text-[#6B6359] dark:text-[#9E9589]">Total Studio Sessions</p>
              <p className="mt-2 font-mono-tabular text-2xl font-semibold">{designsHistory.length}</p>
              <p className="mt-1 text-xs text-[#8E8579]">Generated concepts</p>
            </div>
            <div className="p-6">
              <p className="text-xs text-[#6B6359] dark:text-[#9E9589]">Active Budget Draft</p>
              <p className="mt-2 font-mono-tabular text-2xl font-semibold">₹{totalBudget.toLocaleString('en-IN')}</p>
              <p className="mt-1 text-xs text-[#8E8579]">Limit ₹{budgetLimitInr.toLocaleString('en-IN')}</p>
            </div>
            <div className="p-6">
              <p className="text-xs text-[#6B6359] dark:text-[#9E9589]">Preferred Style</p>
              <p className="mt-2 font-display text-2xl font-semibold capitalize">
                {(user?.preferred_style || 'modern-minimalist').replace('-', ' ')}
              </p>
              <p className="mt-1 text-xs text-[#8E8579]">Default aesthetic</p>
            </div>
          </div>

          {/* Quick Actions */}
          <div>
            <h2 className="text-sm font-semibold mb-3 text-[#5A534A] dark:text-[#B8B0A4]">Quick Studio Actions</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { icon: Camera, title: 'Live Camera Capture', desc: 'Photograph your room directly', target: 'camera' as const },
                { icon: Box, title: 'Interactive 3D Room', desc: 'Move, rotate & style 3D pieces', target: 'viewer3d' as const },
                { icon: Ruler, title: '2D Floor Planner', desc: 'Draft walls, doors & furniture scale', target: 'floorplan' as const },
                { icon: Calculator, title: 'INR Budget Estimator', desc: 'Calculate item & labour costs', target: 'budget' as const },
              ].map((qa) => (
                <button
                  key={qa.title}
                  onClick={() => setPage(qa.target)}
                  className="p-5 text-left rounded-xl border border-[#E5DFD5] dark:border-[#2A2723] bg-white dark:bg-[#191714] hover:border-[#B08D57] transition-colors cursor-pointer"
                >
                  <qa.icon className="w-5 h-5 text-[#B08D57] mb-3" />
                  <h3 className="text-sm font-semibold">{qa.title}</h3>
                  <p className="mt-1 text-xs text-[#6B6359] dark:text-[#9E9589]">{qa.desc}</p>
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {/* Projects / Saved / History Grid */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-[#5A534A] dark:text-[#B8B0A4]">
            {mode === 'saved' ? 'Saved Concepts' : mode === 'history' ? 'All Generated Projects' : 'Recent Projects'}
          </h2>
          {!user && (
            <button
              onClick={() => setPage('login')}
              className="text-xs font-medium text-[#9A7843] dark:text-[#C9A76C] hover:underline cursor-pointer"
            >
              Sign in to persist across sessions →
            </button>
          )}
        </div>

        {displayedDesigns.length === 0 ? (
          <div className="p-10 rounded-xl border border-dashed border-[#D7CFC2] dark:border-[#34302A] bg-white/50 dark:bg-[#191714]/50 text-center">
            <Clock className="w-7 h-7 mx-auto mb-3 text-[#B08D57]" />
            <h3 className="font-display text-xl font-semibold mb-1">No designs recorded yet</h3>
            <p className="text-xs text-[#6B6359] dark:text-[#9E9589] mb-5 max-w-md mx-auto">
              Start in the AI Design Studio by uploading or capturing a room photo, running Gemini Vision analysis, and generating your first tailored room concept.
            </p>
            <button
              onClick={() => setPage('studio')}
              className="px-5 py-2.5 bg-[#B08D57] text-white text-xs font-semibold rounded-lg hover:bg-[#9A7843] transition-colors cursor-pointer"
            >
              Launch AI Design Studio
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {displayedDesigns.map((design) => (
              <div
                key={design.id}
                className="rounded-xl border border-[#E5DFD5] dark:border-[#2A2723] bg-white dark:bg-[#191714] overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="aspect-[4/3] overflow-hidden bg-[#EFEBE2] dark:bg-[#221F1B]">
                    <SafeImage
                      src={design.rendered_image_path || design.room?.image_path || null}
                      alt={design.title}
                      fallbackLabel={`${design.room_type} · ${design.style_slug}`}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-5">
                    <div className="text-xs text-[#6B6359] dark:text-[#9E9589] mb-1">
                      <span>{design.room_type}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="capitalize">{design.style_slug.replace('-', ' ')}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono-tabular">₹{design.budget_inr.toLocaleString('en-IN')}</span>
                    </div>
                    <h3 className="font-display text-xl font-semibold mb-2">{design.title}</h3>
                    <p className="text-xs text-[#6B6359] dark:text-[#9E9589] line-clamp-2 leading-relaxed">
                      {design.concept_summary}
                    </p>
                  </div>
                </div>

                <div className="px-5 py-3.5 border-t border-[#E5DFD5] dark:border-[#2A2723] flex items-center justify-between gap-2">
                  <button
                    onClick={() => {
                      setActiveDesign(design);
                      setPage('viewer3d');
                    }}
                    className="text-xs font-semibold text-[#9A7843] dark:text-[#C9A76C] hover:underline cursor-pointer"
                  >
                    Open in 3D & Studio →
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleToggleSave(design.id, design.is_saved)}
                      title={design.is_saved ? 'Remove bookmark' : 'Save design'}
                      className={`p-1.5 rounded hover:bg-[#F2EFE9] dark:hover:bg-[#25221D] cursor-pointer ${
                        design.is_saved ? 'text-[#B08D57]' : 'text-[#8E8579]'
                      }`}
                    >
                      <Bookmark className="w-4 h-4" fill={design.is_saved ? 'currentColor' : 'none'} />
                    </button>
                    <button
                      onClick={() => handleDeleteDesign(design.id)}
                      title="Delete design"
                      className="p-1.5 rounded text-[#8E8579] hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
