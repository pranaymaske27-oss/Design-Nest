import React, { useRef, useState } from 'react';
import { Box, DoorOpen, Grid, Plus, RotateCw, Save, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import type { FloorPlanFurniture, FloorPlanOpening, Scene3DItem } from '../types';

const PX_PER_FT = 28;

export function FloorPlan2D() {
  const { floorPlan, setFloorPlan, scene3D, setScene3D, activeDesign, setActiveDesign, refreshDesigns, setPage, showToast } =
    useApp();

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(floorPlan.furniture[0]?.id || null);
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [dragState, setDragState] = useState<{
    kind: 'furniture' | 'opening';
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const [saving, setSaving] = useState(false);

  const svgW = floorPlan.widthFt * PX_PER_FT;
  const svgH = floorPlan.lengthFt * PX_PER_FT;

  const snap = (val: number) => (snapToGrid ? Math.round(val * 2) / 2 : Number(val.toFixed(1)));

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragState || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const scaleX = svgW / rect.width;
    const scaleY = svgH / rect.height;
    const dxFt = ((e.clientX - dragState.startX) * scaleX) / PX_PER_FT;
    const dyFt = ((e.clientY - dragState.startY) * scaleY) / PX_PER_FT;

    if (dragState.kind === 'furniture') {
      setFloorPlan((prev) => ({
        ...prev,
        furniture: prev.furniture.map((f) => {
          if (f.id !== dragState.id) return f;
          const nextX = Math.max(0.2, Math.min(prev.widthFt - f.widthFt - 0.2, snap(dragState.origX + dxFt)));
          const nextY = Math.max(0.2, Math.min(prev.lengthFt - f.depthFt - 0.2, snap(dragState.origY + dyFt)));
          return { ...f, xFt: nextX, yFt: nextY };
        }),
      }));
    } else if (dragState.kind === 'opening') {
      setFloorPlan((prev) => ({
        ...prev,
        openings: prev.openings.map((op) => {
          if (op.id !== dragState.id) return op;
          const delta = op.wall === 'north' || op.wall === 'south' ? dxFt / prev.widthFt : dyFt / prev.lengthFt;
          const nextRatio = Math.max(0.12, Math.min(0.88, Number((dragState.origX + delta).toFixed(2))));
          return { ...op, offsetRatio: nextRatio };
        }),
      }));
    }
  };

  const handlePointerUp = () => setDragState(null);

  const selectedFurniture = floorPlan.furniture.find((f) => f.id === selectedId) || null;

  const handleAddItem = (type: Scene3DItem['type'], label: string, wFt: number, dFt: number, color: string) => {
    const newItem: FloorPlanFurniture = {
      id: `fp_${Date.now()}`,
      label,
      type,
      xFt: Math.max(0.5, Number((floorPlan.widthFt / 2 - wFt / 2).toFixed(1))),
      yFt: Math.max(0.5, Number((floorPlan.lengthFt / 2 - dFt / 2).toFixed(1))),
      widthFt: wFt,
      depthFt: dFt,
      rotationDeg: 0,
      color,
    };
    setFloorPlan((prev) => ({ ...prev, furniture: [...prev.furniture, newItem] }));
    setSelectedId(newItem.id);
  };

  const handleAddOpening = (type: 'door' | 'window') => {
    const op: FloorPlanOpening = {
      id: `op_${Date.now()}`,
      type,
      wall: type === 'window' ? 'west' : 'east',
      offsetRatio: 0.5,
      widthFt: type === 'window' ? 4 : 3,
    };
    setFloorPlan((prev) => ({ ...prev, openings: [...prev.openings, op] }));
  };

  const handleSyncTo3D = () => {
    const wM = Number((floorPlan.widthFt * 0.3048).toFixed(2));
    const dM = Number((floorPlan.lengthFt * 0.3048).toFixed(2));
    const hM = Number((floorPlan.heightFt * 0.3048).toFixed(2));

    const mappedItems: Scene3DItem[] = floorPlan.furniture.map((f) => {
      const centerXFt = f.xFt + f.widthFt / 2 - floorPlan.widthFt / 2;
      const centerZFt = f.yFt + f.depthFt / 2 - floorPlan.lengthFt / 2;
      return {
        id: f.id,
        name: f.label,
        type: f.type,
        position: [Number((centerXFt * 0.3048).toFixed(2)), 0, Number((centerZFt * 0.3048).toFixed(2))],
        rotationY: Number(((-f.rotationDeg * Math.PI) / 180).toFixed(2)),
        scale: [1, 1, 1],
        color: f.color,
        materialFinish: f.type === 'floor_lamp' ? 'brass' : f.type === 'coffee_table' ? 'travertine' : 'oak',
      };
    });

    setScene3D({
      ...scene3D,
      roomWidthM: wM,
      roomDepthM: dM,
      roomHeightM: hM,
      items: mappedItems,
    });
    showToast('2D floor plan synced with 3D room viewer.', 'success');
    setPage('viewer3d');
  };

  const handleSaveFloorPlan = async () => {
    if (!activeDesign) {
      showToast('Floor plan updated locally. Generate or open a design to persist to your account.', 'info');
      return;
    }
    setSaving(true);
    try {
      const res = await api.updateDesign(activeDesign.id, { floor_plan: floorPlan, is_saved: 1 });
      setActiveDesign(res.design);
      await refreshDesigns();
      showToast('2D floor plan saved to project.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save floor plan.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const areaSqFt = Math.round(floorPlan.widthFt * floorPlan.lengthFt);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#9A7843] dark:text-[#C9A76C] mb-1">
            Interactive 2D Architectural Blueprint
          </p>
          <h1 className="font-display text-3xl font-semibold tracking-tight">2D Floor Planner</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => setSnapToGrid((s) => !s)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border cursor-pointer ${
              snapToGrid ? 'border-[#B08D57] bg-[#FAF6EE] dark:bg-[#242019]' : 'border-[#D7CFC2] dark:border-[#34302A]'
            }`}
          >
            <Grid className="w-3.5 h-3.5 text-[#B08D57]" />
            <span>Snap 0.5 ft: {snapToGrid ? 'On' : 'Off'}</span>
          </button>
          <button
            onClick={handleSaveFloorPlan}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border border-[#D7CFC2] dark:border-[#34302A] rounded-lg hover:border-[#B08D57] cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : 'Save Floor Plan'}</span>
          </button>
          <button
            onClick={handleSyncTo3D}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#181715] dark:bg-[#C9A76C] text-white dark:text-[#121110] rounded-lg cursor-pointer"
          >
            <Box className="w-3.5 h-3.5" />
            <span>Sync to 3D Room →</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Interactive SVG Canvas */}
        <div className="lg:col-span-8 p-6 rounded-xl border border-[#E5DFD5] dark:border-[#2A2723] bg-white dark:bg-[#191714] overflow-auto">
          <div className="flex items-center justify-between mb-4 text-xs text-[#6B6359] dark:text-[#9E9589]">
            <span>Drag furniture blocks or wall doors/windows directly</span>
            <span className="font-mono-tabular">
              {floorPlan.widthFt} ft × {floorPlan.lengthFt} ft · {areaSqFt} sq.ft
            </span>
          </div>

          <div className="flex justify-center bg-[#FAF9F6] dark:bg-[#121110] p-6 rounded-lg border border-[#EAE4D9] dark:border-[#26231E]">
            <svg
              ref={svgRef}
              viewBox={`-36 -36 ${svgW + 72} ${svgH + 72}`}
              className="w-full max-w-[680px] h-auto select-none touch-none"
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
            >
              {/* Grid lines every 1 ft */}
              {Array.from({ length: Math.floor(floorPlan.widthFt) + 1 }).map((_, i) => (
                <line
                  key={`vx_${i}`}
                  x1={i * PX_PER_FT}
                  y1={0}
                  x2={i * PX_PER_FT}
                  y2={svgH}
                  stroke={i % 5 === 0 ? 'rgba(176,141,87,0.28)' : 'rgba(140,130,115,0.14)'}
                  strokeWidth={1}
                />
              ))}
              {Array.from({ length: Math.floor(floorPlan.lengthFt) + 1 }).map((_, j) => (
                <line
                  key={`hy_${j}`}
                  x1={0}
                  y1={j * PX_PER_FT}
                  x2={svgW}
                  y2={j * PX_PER_FT}
                  stroke={j % 5 === 0 ? 'rgba(176,141,87,0.28)' : 'rgba(140,130,115,0.14)'}
                  strokeWidth={1}
                />
              ))}

              {/* Perimeter Room Walls */}
              <rect
                x={0}
                y={0}
                width={svgW}
                height={svgH}
                fill="none"
                stroke="currentColor"
                strokeWidth={8}
                className="text-[#181715] dark:text-[#E5DFD5]"
              />

              {/* Dimension Guides */}
              <text x={svgW / 2} y={-14} textAnchor="middle" fontSize="11" fill="#9A7843" className="font-mono-tabular">
                {floorPlan.widthFt.toFixed(1)} ft
              </text>
              <text
                x={-16}
                y={svgH / 2}
                textAnchor="middle"
                fontSize="11"
                fill="#9A7843"
                transform={`rotate(-90, -16, ${svgH / 2})`}
                className="font-mono-tabular"
              >
                {floorPlan.lengthFt.toFixed(1)} ft
              </text>

              {/* Doors & Windows */}
              {floorPlan.openings.map((op) => {
                const lenPx = op.widthFt * PX_PER_FT;
                let x = 0;
                let y = 0;
                let w = lenPx;
                let h = 10;
                if (op.wall === 'north') {
                  x = op.offsetRatio * svgW - lenPx / 2;
                  y = -5;
                } else if (op.wall === 'south') {
                  x = op.offsetRatio * svgW - lenPx / 2;
                  y = svgH - 5;
                } else if (op.wall === 'west') {
                  x = -5;
                  y = op.offsetRatio * svgH - lenPx / 2;
                  w = 10;
                  h = lenPx;
                } else {
                  x = svgW - 5;
                  y = op.offsetRatio * svgH - lenPx / 2;
                  w = 10;
                  h = lenPx;
                }
                return (
                  <g
                    key={op.id}
                    className="cursor-grab active:cursor-grabbing"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setDragState({
                        kind: 'opening',
                        id: op.id,
                        startX: e.clientX,
                        startY: e.clientY,
                        origX: op.offsetRatio,
                        origY: op.offsetRatio,
                      });
                    }}
                  >
                    <rect
                      x={x}
                      y={y}
                      width={w}
                      height={h}
                      fill={op.type === 'window' ? '#7BB6D9' : '#B08D57'}
                      rx={2}
                    />
                  </g>
                );
              })}

              {/* Furniture Blocks */}
              {floorPlan.furniture.map((f) => {
                const x = f.xFt * PX_PER_FT;
                const y = f.yFt * PX_PER_FT;
                const w = f.widthFt * PX_PER_FT;
                const h = f.depthFt * PX_PER_FT;
                const cx = x + w / 2;
                const cy = y + h / 2;
                const isSel = selectedId === f.id;

                return (
                  <g
                    key={f.id}
                    transform={`rotate(${f.rotationDeg}, ${cx}, ${cy})`}
                    className="cursor-move"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setSelectedId(f.id);
                      setDragState({
                        kind: 'furniture',
                        id: f.id,
                        startX: e.clientX,
                        startY: e.clientY,
                        origX: f.xFt,
                        origY: f.yFt,
                      });
                    }}
                  >
                    <rect
                      x={x}
                      y={y}
                      width={w}
                      height={h}
                      rx={4}
                      fill={f.color}
                      fillOpacity={0.85}
                      stroke={isSel ? '#B08D57' : '#181715'}
                      strokeWidth={isSel ? 2.5 : 1}
                    />
                    <text
                      x={cx}
                      y={cy - 2}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="600"
                      fill="#181715"
                      stroke="#FAF9F6"
                      strokeWidth={2}
                      paintOrder="stroke"
                    >
                      {f.label}
                    </text>
                    <text
                      x={cx}
                      y={cy + 11}
                      textAnchor="middle"
                      fontSize="9"
                      fill="#444"
                      stroke="#FAF9F6"
                      strokeWidth={2}
                      paintOrder="stroke"
                      className="font-mono-tabular"
                    >
                      {f.widthFt}×{f.depthFt} ft
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Side Controls Panel */}
        <div className="lg:col-span-4 space-y-5">
          <div className="p-5 rounded-xl border border-[#E5DFD5] dark:border-[#2A2723] bg-white dark:bg-[#191714] space-y-4">
            <h3 className="text-sm font-semibold">Room Dimensions (ft)</h3>
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] mb-1">Width</label>
                <input
                  type="number"
                  min={8}
                  max={40}
                  value={floorPlan.widthFt}
                  onChange={(e) => setFloorPlan((p) => ({ ...p, widthFt: Math.max(8, Number(e.target.value) || 12) }))}
                  className="w-full px-2.5 py-2 text-xs font-mono-tabular rounded-lg border border-[#D7CFC2] dark:border-[#34302A] bg-[#FAF9F6] dark:bg-[#121110]"
                />
              </div>
              <div>
                <label className="block text-[11px] mb-1">Length</label>
                <input
                  type="number"
                  min={8}
                  max={40}
                  value={floorPlan.lengthFt}
                  onChange={(e) => setFloorPlan((p) => ({ ...p, lengthFt: Math.max(8, Number(e.target.value) || 14) }))}
                  className="w-full px-2.5 py-2 text-xs font-mono-tabular rounded-lg border border-[#D7CFC2] dark:border-[#34302A] bg-[#FAF9F6] dark:bg-[#121110]"
                />
              </div>
              <div>
                <label className="block text-[11px] mb-1">Height</label>
                <input
                  type="number"
                  min={7}
                  max={20}
                  value={floorPlan.heightFt}
                  onChange={(e) => setFloorPlan((p) => ({ ...p, heightFt: Math.max(7, Number(e.target.value) || 10) }))}
                  className="w-full px-2.5 py-2 text-xs font-mono-tabular rounded-lg border border-[#D7CFC2] dark:border-[#34302A] bg-[#FAF9F6] dark:bg-[#121110]"
                />
              </div>
            </div>
            <div className="flex gap-2 pt-1">
              <button
                onClick={() => handleAddOpening('door')}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium border border-[#D7CFC2] dark:border-[#34302A] rounded-lg cursor-pointer"
              >
                <DoorOpen className="w-3.5 h-3.5 text-[#B08D57]" />
                <span>Add Door</span>
              </button>
              <button
                onClick={() => handleAddOpening('window')}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium border border-[#D7CFC2] dark:border-[#34302A] rounded-lg cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-[#7BB6D9]" />
                <span>Add Window</span>
              </button>
            </div>
          </div>

          {selectedFurniture && (
            <div className="p-5 rounded-xl border border-[#E5DFD5] dark:border-[#2A2723] bg-white dark:bg-[#191714] space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">{selectedFurniture.label}</h3>
                <button
                  onClick={() => {
                    setFloorPlan((p) => ({ ...p, furniture: p.furniture.filter((f) => f.id !== selectedFurniture.id) }));
                    setSelectedId(null);
                  }}
                  className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 rounded cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] mb-1">Width (ft)</label>
                  <input
                    type="number"
                    min={1}
                    max={14}
                    step={0.5}
                    value={selectedFurniture.widthFt}
                    onChange={(e) =>
                      setFloorPlan((p) => ({
                        ...p,
                        furniture: p.furniture.map((f) =>
                          f.id === selectedFurniture.id ? { ...f, widthFt: Math.max(1, Number(e.target.value) || 2) } : f
                        ),
                      }))
                    }
                    className="w-full px-2.5 py-1.5 text-xs font-mono-tabular rounded-lg border border-[#D7CFC2] dark:border-[#34302A] bg-[#FAF9F6] dark:bg-[#121110]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] mb-1">Depth (ft)</label>
                  <input
                    type="number"
                    min={1}
                    max={14}
                    step={0.5}
                    value={selectedFurniture.depthFt}
                    onChange={(e) =>
                      setFloorPlan((p) => ({
                        ...p,
                        furniture: p.furniture.map((f) =>
                          f.id === selectedFurniture.id ? { ...f, depthFt: Math.max(1, Number(e.target.value) || 2) } : f
                        ),
                      }))
                    }
                    className="w-full px-2.5 py-1.5 text-xs font-mono-tabular rounded-lg border border-[#D7CFC2] dark:border-[#34302A] bg-[#FAF9F6] dark:bg-[#121110]"
                  />
                </div>
              </div>
              <button
                onClick={() =>
                  setFloorPlan((p) => ({
                    ...p,
                    furniture: p.furniture.map((f) =>
                      f.id === selectedFurniture.id ? { ...f, rotationDeg: (f.rotationDeg + 45) % 360 } : f
                    ),
                  }))
                }
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium border border-[#D7CFC2] dark:border-[#34302A] rounded-lg cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>Rotate +45° ({selectedFurniture.rotationDeg}°)</span>
              </button>
            </div>
          )}

          <div className="p-5 rounded-xl border border-[#E5DFD5] dark:border-[#2A2723] bg-white dark:bg-[#191714]">
            <h3 className="text-sm font-semibold mb-3">Add Furniture to Plan</h3>
            <div className="grid grid-cols-2 gap-2">
              {[
                { type: 'sofa' as const, label: 'Sofa', w: 7, d: 3.2, c: '#3A3936' },
                { type: 'bed' as const, label: 'Queen Bed', w: 5.5, d: 6.8, c: '#C8A77E' },
                { type: 'dining_table' as const, label: 'Dining Table', w: 6, d: 3.2, c: '#D9BC96' },
                { type: 'coffee_table' as const, label: 'Coffee Table', w: 3.5, d: 2.5, c: '#DFD5C5' },
                { type: 'wardrobe' as const, label: 'Wardrobe', w: 6, d: 2, c: '#CFC7BA' },
                { type: 'study_desk' as const, label: 'Study Desk', w: 4.5, d: 2.2, c: '#7A5138' },
                { type: 'armchair' as const, label: 'Armchair', w: 2.8, d: 2.8, c: '#C7B8A1' },
                { type: 'planter' as const, label: 'Planter', w: 1.8, d: 1.8, c: '#636B4E' },
              ].map((item) => (
                <button
                  key={item.label}
                  onClick={() => handleAddItem(item.type, item.label, item.w, item.d, item.c)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs text-left rounded-lg border border-[#E5DFD5] dark:border-[#2A2723] hover:border-[#B08D57] cursor-pointer"
                >
                  <Plus className="w-3 h-3 text-[#B08D57] shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
