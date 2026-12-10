import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  LampCeiling,
  Palette,
  Plus,
  Printer,
  Search,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import type { BudgetLineItem, FurnitureCatalogItem, Scene3DConfig } from '../types';
import { SafeImage } from './SafeImage';

export function StylesView() {
  const { styles, selectedStyleSlug, setSelectedStyleSlug, setPage, showToast } = useApp();

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-[#9A7843] dark:text-[#C9A76C] mb-1">Architectural Style Index</p>
        <h1 className="font-display text-3xl font-semibold tracking-tight">Interior Design Styles</h1>
        <p className="text-sm text-[#6B6359] dark:text-[#9E9589] mt-1">
          Select any of the 10 curated aesthetics below to apply its palette, materiality, and lighting language in the AI Studio.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {styles.map((style, idx) => {
          const isSelected = selectedStyleSlug === style.slug;
          return (
            <div
              key={style.slug}
              className={`rounded-xl border overflow-hidden bg-white dark:bg-[#191714] flex flex-col justify-between transition-colors ${
                isSelected ? 'border-[#B08D57]' : 'border-[#E5DFD5] dark:border-[#2A2723]'
              }`}
            >
              <div>
                {style.sample_image && (
                  <div className="aspect-[16/9] overflow-hidden">
                    <SafeImage src={style.sample_image} alt={style.name} className="w-full h-full object-cover" />
                  </div>
                )}
                <div className="p-6 space-y-4">
                  <div>
                    <p className="font-mono-tabular text-xs text-[#9A7843] dark:text-[#C9A76C] mb-1">
                      {String(idx + 1).padStart(2, '0')}. {style.slug.replace('-', ' ')}
                    </p>
                    <h2 className="font-display text-2xl font-semibold">{style.name}</h2>
                    <p className="text-xs text-[#6B6359] dark:text-[#9E9589] mt-1">{style.tagline}</p>
                  </div>

                  <p className="text-xs leading-relaxed text-[#5A534A] dark:text-[#B8B0A4]">{style.description}</p>

                  <div>
                    <p className="text-[11px] font-semibold mb-2">Signature Palette</p>
                    <div className="flex flex-wrap gap-2">
                      {style.palette.map((c, i) => (
                        <div key={i} className="flex items-center gap-1.5 text-[11px]">
                          <span className="w-4 h-4 rounded-sm border border-black/15" style={{ backgroundColor: c.hex }} />
                          <span>{c.name}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="text-[11px] text-[#6B6359] dark:text-[#9E9589]">
                    <span className="font-semibold text-[#181715] dark:text-[#F5F2EC]">Materials: </span>
                    {style.materials.join(' · ')}
                  </div>
                </div>
              </div>

              <div className="px-6 py-4 border-t border-[#E5DFD5] dark:border-[#2A2723] flex items-center justify-between">
                <span className="text-xs text-[#6B6359] dark:text-[#9E9589] truncate max-w-[60%]">
                  {style.lighting_notes}
                </span>
                <button
                  onClick={() => {
                    setSelectedStyleSlug(style.slug);
                    showToast(`${style.name} selected for Studio.`, 'success');
                    setPage('generate');
                  }}
                  className="px-4 py-2 text-xs font-semibold bg-[#181715] dark:bg-[#C9A76C] text-white dark:text-[#121110] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Apply in Studio
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const FURNITURE_CATEGORIES = [
  'All',
  'Sofa',
  'Bed',
  'Wardrobe',
  'Dining table',
  'Study table',
  'Chairs',
  'Lighting',
  'Curtains',
  'Wall decoration',
  'Storage',
];

export function FurnitureView() {
  const {
    furnitureCatalog,
    styles,
    selectedStyleSlug,
    furnitureMaxFilter,
    setFurnitureMaxFilter,
    setBudgetItems,
    setScene3D,
    setPage,
    showToast,
  } = useApp();

  const [category, setCategory] = useState('All');
  const [styleFilter, setStyleFilter] = useState('all');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    return furnitureCatalog.filter((item) => {
      if (category !== 'All' && item.category !== category) return false;
      if (styleFilter !== 'all' && item.style_slug !== styleFilter) return false;
      if (furnitureMaxFilter && item.estimated_price_inr > furnitureMaxFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        if (
          !item.name.toLowerCase().includes(q) &&
          !item.description.toLowerCase().includes(q) &&
          !item.material.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [furnitureCatalog, category, styleFilter, furnitureMaxFilter, search]);

  const handleAddToBudget = (item: FurnitureCatalogItem) => {
    setBudgetItems((prev) => [
      ...prev,
      {
        id: `cat_${item.id}_${Date.now()}`,
        category: item.category === 'Lighting' ? 'Lighting' : item.category === 'Curtains' || item.category === 'Wall decoration' ? 'Decoration' : 'Furniture',
        name: `${item.name} (Sample Estimate)`,
        quantity: 1,
        unitPriceInr: item.estimated_price_inr,
        isSampleEstimate: item.is_sample === 1,
      },
    ]);
    showToast(`Added "${item.name}" to INR Budget Estimator.`, 'success');
  };

  const handlePlaceIn3D = (item: FurnitureCatalogItem) => {
    setScene3D((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          id: `cat3d_${item.id}_${Date.now()}`,
          name: item.name,
          type: item.model_type,
          position: [0.3, 0, 0.3],
          rotationY: 0,
          scale: [1, 1, 1],
          color: item.color_hex || '#D5CBBF',
          materialFinish: item.category === 'Lighting' ? 'brass' : 'oak',
        },
      ],
    }));
    showToast(`Placed "${item.name}" into 3D room.`, 'success');
    setPage('viewer3d');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#9A7843] dark:text-[#C9A76C] mb-1">
            Curated Recommendations · Sample Market Estimates
          </p>
          <h1 className="font-display text-3xl font-semibold tracking-tight">Furniture & Decor Recommendations</h1>
        </div>
        <div className="text-xs text-[#6B6359] dark:text-[#9E9589]">
          Active style context: <span className="font-semibold capitalize">{selectedStyleSlug.replace('-', ' ')}</span>
        </div>
      </div>

      {/* Transparent Disclaimer */}
      <div className="p-3.5 rounded-lg border border-[#E5DFD5] dark:border-[#2A2723] bg-[#F5F2EC] dark:bg-[#1B1916] text-xs text-[#5A534A] dark:text-[#B8B0A4]">
        Items below represent curated <strong>sample furniture recommendations & estimated INR (₹) market pricing</strong> rather than live third-party retail inventory.
      </div>

      {/* Filters */}
      <div className="p-4 rounded-xl border border-[#E5DFD5] dark:border-[#2A2723] bg-white dark:bg-[#191714] space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#8E8579]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search sofa, teak, travertine..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-[#D7CFC2] dark:border-[#34302A] bg-[#FAF9F6] dark:bg-[#121110]"
            />
          </div>
          <select
            value={styleFilter}
            onChange={(e) => setStyleFilter(e.target.value)}
            className="px-3 py-2 text-xs rounded-lg border border-[#D7CFC2] dark:border-[#34302A] bg-[#FAF9F6] dark:bg-[#121110]"
          >
            <option value="all">All Interior Styles</option>
            {styles.map((s) => (
              <option key={s.slug} value={s.slug}>
                {s.name}
              </option>
            ))}
          </select>
          <div className="flex items-center gap-2">
            <input
              type="number"
              placeholder="Max price ₹ (optional)"
              value={furnitureMaxFilter ?? ''}
              onChange={(e) => setFurnitureMaxFilter(e.target.value ? Number(e.target.value) : null)}
              className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[#D7CFC2] dark:border-[#34302A] bg-[#FAF9F6] dark:bg-[#121110]"
            />
            {furnitureMaxFilter && (
              <button
                onClick={() => setFurnitureMaxFilter(null)}
                className="px-2.5 py-2 text-xs border border-[#D7CFC2] dark:border-[#34302A] rounded-lg cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 pt-1">
          {FURNITURE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === cat
                  ? 'bg-[#181715] dark:bg-[#C9A76C] text-white dark:text-[#121110] font-semibold'
                  : 'bg-[#F5F2EC] dark:bg-[#24211C] text-[#5A534A] dark:text-[#B8B0A4] hover:text-[#181715]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Results Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filtered.map((item) => (
          <div
            key={item.id}
            className="rounded-xl border border-[#E5DFD5] dark:border-[#2A2723] bg-white dark:bg-[#191714] overflow-hidden flex flex-col justify-between"
          >
            <div>
              <div className="aspect-[4/3] overflow-hidden">
                <SafeImage
                  src={item.image_url}
                  alt={item.name}
                  fallbackLabel={`${item.category} · ${item.material}`}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-5 space-y-2">
                <div className="text-[11px] text-[#6B6359] dark:text-[#9E9589]">
                  <span>{item.category}</span>
                  <span aria-hidden="true"> · </span>
                  <span className="capitalize">{item.style_slug.replace('-', ' ')}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{item.is_sample ? 'Sample Estimate' : 'Verified'}</span>
                </div>
                <h3 className="font-display text-xl font-semibold">{item.name}</h3>
                <p className="text-xs text-[#5A534A] dark:text-[#B8B0A4] leading-relaxed">{item.description}</p>
                <div className="pt-2 flex items-center justify-between text-xs">
                  <span className="font-mono-tabular text-base font-semibold text-[#181715] dark:text-[#F5F2EC]">
                    ₹{item.estimated_price_inr.toLocaleString('en-IN')}
                  </span>
                  <span className="font-mono-tabular text-[11px] text-[#8E8579]">{item.dimensions}</span>
                </div>
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-[#E5DFD5] dark:border-[#2A2723] flex items-center gap-2">
              <button
                onClick={() => handleAddToBudget(item)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold border border-[#D7CFC2] dark:border-[#34302A] hover:border-[#B08D57] rounded-lg cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add to Budget</span>
              </button>
              <button
                onClick={() => handlePlaceIn3D(item)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold bg-[#181715] dark:bg-[#C9A76C] text-white dark:text-[#121110] rounded-lg cursor-pointer"
              >
                <Box className="w-3.5 h-3.5" />
                <span>Place in 3D</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PaletteAndLightingView({ mode }: { mode: 'palette' | 'lighting' }) {
  const { activeDesign, styles, selectedStyleSlug, scene3D, setScene3D, setPage, showToast } = useApp();

  const currentStyle = styles.find((s) => s.slug === selectedStyleSlug) || styles[0];
  const activePalette =
    activeDesign?.palette && activeDesign.palette.length > 0
      ? activeDesign.palette
      : (currentStyle?.palette ?? []).map((p) => ({ ...p, finish: 'Matte Mineral' }));

  const lightingPlan =
    activeDesign?.lighting_plan && activeDesign.lighting_plan.length > 0
      ? activeDesign.lighting_plan
      : [
          {
            zone: 'Ambient Ceiling Wash',
            fixtureType: 'Recessed linear cove LED',
            kelvin: '2700K Warm White',
            lumens: '1800 lm',
            placementNote: 'Concealed along perimeter soffit to soften wall corners.',
          },
          {
            zone: 'Lounge Focal Point',
            fixtureType: 'Sculptural brushed brass pendant',
            kelvin: '2700K Dimmable',
            lumens: '1100 lm',
            placementNote: 'Centered 75 cm above coffee table plane.',
          },
          {
            zone: 'Reading & Task Corner',
            fixtureType: 'Weighted travertine arc floor lamp',
            kelvin: '2400K Warm Glow',
            lumens: '650 lm',
            placementNote: 'Positioned behind lounge armchair for glare-free evening reading.',
          },
        ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#9A7843] dark:text-[#C9A76C] mb-1">
            {mode === 'palette' ? 'Architectural Material & Paint System' : 'Illumination & Kelvin Calibration'}
          </p>
          <h1 className="font-display text-3xl font-semibold tracking-tight">
            {mode === 'palette' ? 'Color Palette Generator' : 'Lighting Recommendations'}
          </h1>
        </div>
        <button
          onClick={() => setPage('viewer3d')}
          className="px-4 py-2 text-xs font-semibold bg-[#181715] dark:bg-[#C9A76C] text-white dark:text-[#121110] rounded-lg cursor-pointer"
        >
          Preview in 3D Room →
        </button>
      </div>

      {/* Color Palette Section */}
      <div className="p-6 rounded-xl border border-[#E5DFD5] dark:border-[#2A2723] bg-white dark:bg-[#191714] space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Palette className="w-4 h-4 text-[#B08D57]" />
            <h2 className="font-display text-2xl font-semibold">
              {activeDesign ? `${activeDesign.title} Palette` : `${currentStyle?.name || 'Modern Minimalist'} Palette`}
            </h2>
          </div>
          <span className="text-xs text-[#6B6359] dark:text-[#9E9589]">Click any swatch to apply to 3D walls</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {activePalette.map((color, idx) => (
            <button
              key={idx}
              onClick={() => {
                setScene3D((prev) => ({ ...prev, wallColor: color.hex }));
                showToast(`Applied ${color.name} (${color.hex}) to 3D room walls.`, 'success');
              }}
              className="text-left rounded-xl border border-[#E5DFD5] dark:border-[#2A2723] overflow-hidden hover:border-[#B08D57] transition-colors cursor-pointer"
            >
              <div className="h-28 w-full" style={{ backgroundColor: color.hex }} />
              <div className="p-3.5">
                <p className="text-xs font-semibold">{color.name}</p>
                <p className="font-mono-tabular text-[11px] text-[#8E8579] mt-0.5">{color.hex}</p>
                <p className="text-[11px] text-[#6B6359] dark:text-[#9E9589] mt-1">{color.role}</p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Lighting Section */}
      <div className="p-6 rounded-xl border border-[#E5DFD5] dark:border-[#2A2723] bg-white dark:bg-[#191714] space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <LampCeiling className="w-4 h-4 text-[#B08D57]" />
            <h2 className="font-display text-2xl font-semibold">Layered Architectural Lighting Plan</h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(['daylight', 'golden_hour', 'warm_evening', 'gallery_crisp'] as Scene3DConfig['lightingPreset'][]).map((lp) => (
              <button
                key={lp}
                onClick={() => {
                  setScene3D((prev) => ({ ...prev, lightingPreset: lp }));
                  showToast(`3D lighting mood set to ${lp.replace('_', ' ')}.`, 'info');
                }}
                className={`px-3 py-1.5 text-xs rounded-md border capitalize cursor-pointer ${
                  scene3D.lightingPreset === lp
                    ? 'bg-[#B08D57] text-white border-[#B08D57] font-semibold'
                    : 'border-[#D7CFC2] dark:border-[#34302A]'
                }`}
              >
                {lp.replace('_', ' ')}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {lightingPlan.map((rec, i) => (
            <div key={i} className="p-4 rounded-xl bg-[#FAF9F6] dark:bg-[#141311] border border-[#EAE4D9] dark:border-[#26231E] space-y-2">
              <p className="text-xs font-semibold text-[#9A7843] dark:text-[#C9A76C]">{rec.zone}</p>
              <h3 className="text-sm font-semibold">{rec.fixtureType}</h3>
              <p className="font-mono-tabular text-[11px] text-[#6B6359] dark:text-[#9E9589]">
                {rec.kelvin} · {rec.lumens}
              </p>
              <p className="text-xs text-[#5A534A] dark:text-[#B8B0A4] leading-relaxed">{rec.placementNote}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const BUDGET_CATEGORIES: BudgetLineItem['category'][] = [
  'Furniture',
  'Lighting',
  'Paint and walls',
  'Flooring',
  'Decoration',
  'Labour',
  'Other expenses',
];

export function BudgetEstimatorView() {
  const { budgetItems, setBudgetItems, budgetLimitInr, setBudgetLimitInr, activeDesign, showToast } = useApp();
  const [newName, setNewName] = useState('');
  const [newCat, setNewCat] = useState<BudgetLineItem['category']>('Furniture');
  const [newQty, setNewQty] = useState(1);
  const [newPrice, setNewPrice] = useState(15000);
  const [syncing, setSyncing] = useState(false);

  const totalInr = budgetItems.reduce((sum, it) => sum + it.quantity * it.unitPriceInr, 0);
  const overBudget = totalInr > budgetLimitInr;
  const variance = totalInr - budgetLimitInr;

  const categoryBreakdown = useMemo(() => {
    const map: Record<string, number> = {};
    for (const c of BUDGET_CATEGORIES) map[c] = 0;
    for (const it of budgetItems) {
      map[it.category] = (map[it.category] || 0) + it.quantity * it.unitPriceInr;
    }
    return map;
  }, [budgetItems]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setBudgetItems((prev) => [
      ...prev,
      {
        id: `b_${Date.now()}`,
        category: newCat,
        name: newName.trim(),
        quantity: Math.max(1, newQty),
        unitPriceInr: Math.max(0, newPrice),
        isSampleEstimate: false,
      },
    ]);
    setNewName('');
  };

  const handlePersistCalculate = async () => {
    setSyncing(true);
    try {
      const res = await api.calculateBudget({
        designId: activeDesign?.id ?? null,
        title: activeDesign ? `${activeDesign.title} Budget` : 'Renovation Estimate',
        budgetLimitInr,
        items: budgetItems,
      });
      setBudgetItems(res.items);
      showToast('Budget verified and calculated on server.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Budget sync failed.', 'error');
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 no-print">
        <div>
          <p className="text-xs font-medium text-[#9A7843] dark:text-[#C9A76C] mb-1">INR (₹) Renovation Calculator</p>
          <h1 className="font-display text-3xl font-semibold tracking-tight">Smart Budget Estimator</h1>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={handlePersistCalculate}
            disabled={syncing}
            className="px-4 py-2 text-xs font-semibold bg-[#181715] dark:bg-[#C9A76C] text-white dark:text-[#121110] rounded-lg cursor-pointer"
          >
            {syncing ? 'Calculating...' : 'Save & Recalculate'}
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border border-[#D7CFC2] dark:border-[#34302A] rounded-lg cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* Summary & Limit Warning */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-5 rounded-xl border border-[#E5DFD5] dark:border-[#2A2723] bg-white dark:bg-[#191714]">
          <p className="text-xs text-[#6B6359] dark:text-[#9E9589]">Total Estimated Cost</p>
          <p className="mt-1.5 font-mono-tabular text-2xl font-semibold">₹{totalInr.toLocaleString('en-IN')}</p>
        </div>

        <div className="p-5 rounded-xl border border-[#E5DFD5] dark:border-[#2A2723] bg-white dark:bg-[#191714]">
          <label className="block text-xs text-[#6B6359] dark:text-[#9E9589] mb-1">Budget Limit (₹ INR)</label>
          <input
            type="number"
            min={10000}
            step={10000}
            value={budgetLimitInr}
            onChange={(e) => setBudgetLimitInr(Math.max(1000, Number(e.target.value) || 100000))}
            className="w-full px-3 py-1.5 font-mono-tabular text-lg font-semibold rounded-lg border border-[#D7CFC2] dark:border-[#34302A] bg-[#FAF9F6] dark:bg-[#121110]"
          />
        </div>

        <div
          className={`p-5 rounded-xl border ${
            overBudget
              ? 'border-red-300 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30'
              : 'border-emerald-300 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/20'
          }`}
        >
          <div className="flex items-center gap-2 text-xs font-semibold mb-1">
            {overBudget ? (
              <>
                <AlertTriangle className="w-4 h-4 text-red-600" />
                <span className="text-red-700 dark:text-red-300">Over Budget Warning</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span className="text-emerald-700 dark:text-emerald-300">Within Target Budget</span>
              </>
            )}
          </div>
          <p className="font-mono-tabular text-xl font-semibold">
            {overBudget ? `+₹${variance.toLocaleString('en-IN')} over` : `₹${Math.abs(variance).toLocaleString('en-IN')} remaining`}
          </p>
        </div>
      </div>

      {/* Category Breakdown & Line Items */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 p-6 rounded-xl border border-[#E5DFD5] dark:border-[#2A2723] bg-white dark:bg-[#191714] space-y-5">
          <h2 className="font-display text-2xl font-semibold">Itemized Bill of Quantities</h2>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5DFD5] dark:border-[#2A2723] text-[#6B6359] dark:text-[#9E9589]">
                  <th className="py-2.5 pr-3">Item</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3 text-right">Qty</th>
                  <th className="py-2.5 px-3 text-right">Unit Price (₹)</th>
                  <th className="py-2.5 px-3 text-right">Subtotal (₹)</th>
                  <th className="py-2.5 pl-2 no-print"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEBE2] dark:divide-[#26231E]">
                {budgetItems.map((it) => (
                  <tr key={it.id} className="hover:bg-[#FAF9F6] dark:hover:bg-[#1E1C18]">
                    <td className="py-3 pr-3 font-medium">{it.name}</td>
                    <td className="py-3 px-3 text-[#6B6359] dark:text-[#9E9589]">{it.category}</td>
                    <td className="py-3 px-3 text-right">
                      <input
                        type="number"
                        min={1}
                        value={it.quantity}
                        onChange={(e) =>
                          setBudgetItems((prev) =>
                            prev.map((x) => (x.id === it.id ? { ...x, quantity: Math.max(1, Number(e.target.value) || 1) } : x))
                          )
                        }
                        className="w-16 px-2 py-1 text-right font-mono-tabular rounded border border-[#D7CFC2] dark:border-[#34302A] bg-transparent"
                      />
                    </td>
                    <td className="py-3 px-3 text-right">
                      <input
                        type="number"
                        min={0}
                        step={500}
                        value={it.unitPriceInr}
                        onChange={(e) =>
                          setBudgetItems((prev) =>
                            prev.map((x) => (x.id === it.id ? { ...x, unitPriceInr: Math.max(0, Number(e.target.value) || 0) } : x))
                          )
                        }
                        className="w-24 px-2 py-1 text-right font-mono-tabular rounded border border-[#D7CFC2] dark:border-[#34302A] bg-transparent"
                      />
                    </td>
                    <td className="py-3 px-3 text-right font-mono-tabular font-semibold">
                      ₹{(it.quantity * it.unitPriceInr).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 pl-2 text-right no-print">
                      <button
                        onClick={() => setBudgetItems((prev) => prev.filter((x) => x.id !== it.id))}
                        className="p-1 text-[#8E8579] hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <form onSubmit={handleAdd} className="pt-4 border-t border-[#E5DFD5] dark:border-[#2A2723] grid grid-cols-1 sm:grid-cols-12 gap-2.5 no-print">
            <input
              type="text"
              required
              placeholder="Add custom item (e.g. Cove ceiling plaster)"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="sm:col-span-5 px-3 py-2 text-xs rounded-lg border border-[#D7CFC2] dark:border-[#34302A] bg-[#FAF9F6] dark:bg-[#121110]"
            />
            <select
              value={newCat}
              onChange={(e) => setNewCat(e.target.value as BudgetLineItem['category'])}
              className="sm:col-span-3 px-2.5 py-2 text-xs rounded-lg border border-[#D7CFC2] dark:border-[#34302A] bg-[#FAF9F6] dark:bg-[#121110]"
            >
              {BUDGET_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              value={newQty}
              onChange={(e) => setNewQty(Number(e.target.value) || 1)}
              className="sm:col-span-1 px-2 py-2 text-xs font-mono-tabular rounded-lg border border-[#D7CFC2] dark:border-[#34302A] bg-[#FAF9F6] dark:bg-[#121110]"
            />
            <input
              type="number"
              min={0}
              step={500}
              value={newPrice}
              onChange={(e) => setNewPrice(Number(e.target.value) || 0)}
              className="sm:col-span-2 px-2 py-2 text-xs font-mono-tabular rounded-lg border border-[#D7CFC2] dark:border-[#34302A] bg-[#FAF9F6] dark:bg-[#121110]"
            />
            <button
              type="submit"
              className="sm:col-span-1 py-2 bg-[#B08D57] text-white rounded-lg flex items-center justify-center cursor-pointer"
              title="Add line item"
            >
              <Plus className="w-4 h-4" />
            </button>
          </form>
        </div>

        <div className="lg:col-span-4 p-6 rounded-xl border border-[#E5DFD5] dark:border-[#2A2723] bg-white dark:bg-[#191714] space-y-4">
          <h3 className="font-display text-xl font-semibold">Category Breakdown</h3>
          <div className="space-y-3">
            {BUDGET_CATEGORIES.map((cat) => {
              const val = categoryBreakdown[cat] || 0;
              const pct = totalInr > 0 ? Math.round((val / totalInr) * 100) : 0;
              return (
                <div key={cat} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span>{cat}</span>
                    <span className="font-mono-tabular font-medium">
                      ₹{val.toLocaleString('en-IN')} ({pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#EFEBE2] dark:bg-[#2A2723] overflow-hidden">
                    <div className="h-full bg-[#B08D57]" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
