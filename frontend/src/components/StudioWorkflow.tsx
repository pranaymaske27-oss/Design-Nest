import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  Box,
  Camera,
  Check,
  Download,
  RefreshCw,
  Ruler,
  ScanEye,
  SlidersHorizontal,
  Sparkles,
  SwitchCamera,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { SafeImage } from './SafeImage';

type StudioTab = 'upload' | 'camera' | 'analysis' | 'generate' | 'compare';

const TAB_MAP: Record<string, StudioTab> = {
  studio: 'upload',
  upload: 'upload',
  camera: 'camera',
  analysis: 'analysis',
  generate: 'generate',
  compare: 'compare',
};

const ROOM_TYPES = [
  'Living Room',
  'Master Bedroom',
  'Dining Room',
  'Home Office / Study',
  'Kitchen & Lounge',
  'Guest Bedroom',
  'Studio Apartment',
];

const COLOR_THEMES = [
  'Warm Alabaster & Champagne Gold',
  'Oatmeal Plaster & Natural Oak',
  'Charcoal Salon & Antique Brass',
  'Nordic Chalk & Pale Ash',
  'Terracotta Clay & Olive',
  'Burma Teak & Warm Ivory',
];

export function StudioWorkflow({ initialSubPage }: { initialSubPage: string }) {
  const {
    styles,
    activeRoom,
    setActiveRoom,
    activeDesign,
    setActiveDesign,
    selectedStyleSlug,
    setSelectedStyleSlug,
    setScene3D,
    setFloorPlan,
    setBudgetItems,
    setBudgetLimitInr,
    snapshot3DUrl,
    refreshDesigns,
    setPage,
    showToast,
    user,
  } = useApp();

  const [tab, setTab] = useState<StudioTab>(TAB_MAP[initialSubPage] || 'upload');
  useEffect(() => {
    if (TAB_MAP[initialSubPage]) {
      setTab(TAB_MAP[initialSubPage]);
    }
  }, [initialSubPage]);

  // Upload state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [roomTitle, setRoomTitle] = useState('Living Room Project');
  const [roomCategory, setRoomCategory] = useState('Living Room');
  const [uploading, setUploading] = useState(false);

  // Camera state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [capturedDataUrl, setCapturedDataUrl] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);

  // Analysis & measurements state (never invented from a single photo)
  const [analyzing, setAnalyzing] = useState(false);
  const [widthFt, setWidthFt] = useState(14);
  const [lengthFt, setLengthFt] = useState(18);
  const [heightFt, setHeightFt] = useState(10);

  // Design Generation state
  const [colorTheme, setColorTheme] = useState(COLOR_THEMES[0]);
  const [budgetInr, setBudgetInr] = useState(user?.default_budget_inr || 250000);
  const [furniturePrefs, setFurniturePrefs] = useState('Modular sofa, travertine coffee table, warm ambient lighting');
  const [requirements, setRequirements] = useState('Maximize daylight flow and keep central circulation uncluttered');
  const [generating, setGenerating] = useState(false);
  const [activeVariationIdx, setActiveVariationIdx] = useState<number>(-1);
  const [compareSlider, setCompareSlider] = useState(50);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  useEffect(() => {
    if (tab !== 'camera') {
      stopCamera();
    }
  }, [tab]);

  const startCamera = async (mode: 'environment' | 'user' = facingMode) => {
    setCameraError(null);
    stopCamera();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Camera capture is not supported in this browser environment. Please upload a room photo instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: mode }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 50);
    } catch (err) {
      setCameraError(
        err instanceof Error
          ? `Camera permission denied or unavailable: ${err.message}`
          : 'Camera permission denied. Allow browser camera access or upload an image file.'
      );
    }
  };

  const handleSwitchCamera = async () => {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(next);
    if (cameraActive) {
      await startCamera(next);
    }
  };

  const handleCapturePhoto = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    setCapturedDataUrl(dataUrl);
    stopCamera();
  };

  const handleUploadCaptured = async () => {
    if (!capturedDataUrl) return;
    setUploading(true);
    try {
      const res = await api.captureRoom({
        imageDataUrl: capturedDataUrl,
        title: roomTitle || 'Live Camera Room Capture',
        roomCategory,
      });
      setActiveRoom(res.room);
      showToast('Captured photo uploaded. Running Gemini Vision analysis...', 'info');
      setTab('analysis');
      await runAnalysis(res.room.id);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to upload captured photo.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleFileUpload = async (file: File) => {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      fd.append('title', roomTitle || file.name.replace(/\.[^/.]+$/, ''));
      fd.append('roomCategory', roomCategory);
      fd.append('widthFt', String(widthFt));
      fd.append('lengthFt', String(lengthFt));
      fd.append('heightFt', String(heightFt));

      const res = await api.uploadRoom(fd);
      setActiveRoom(res.room);
      showToast('Room photo uploaded. Ready for AI Vision analysis.', 'success');
      setTab('analysis');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleLoadSampleRoom = async () => {
    setUploading(true);
    try {
      const res = await api.createSampleRoom('Urban Apartment Sample Room');
      setActiveRoom(res.room);
      showToast('Sample room loaded. Analyzing with Gemini Vision...', 'info');
      setTab('analysis');
      await runAnalysis(res.room.id);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load sample room.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const runAnalysis = async (targetRoomId?: number) => {
    const id = targetRoomId ?? activeRoom?.id;
    if (!id) {
      showToast('Upload or capture a room photo first.', 'error');
      return;
    }
    setAnalyzing(true);
    try {
      const res = await api.analyzeRoom({
        roomId: id,
        widthFt,
        lengthFt,
        heightFt,
      });
      setActiveRoom(res.room);
      if (res.room.analysis?.roomCategory) {
        setRoomCategory(res.room.analysis.roomCategory);
      }
      showToast('Gemini Vision room analysis complete.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Room analysis failed.', 'error');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleGenerateDesign = async () => {
    setGenerating(true);
    setActiveVariationIdx(-1);
    try {
      const res = await api.generateDesign({
        roomId: activeRoom?.id ?? null,
        roomType: roomCategory,
        styleSlug: selectedStyleSlug,
        colorTheme,
        budgetInr,
        furniturePreferences: furniturePrefs,
        requirements,
        widthFt,
        lengthFt,
        heightFt,
      });
      setActiveDesign(res.design);
      setScene3D(res.design.scene_3d);
      setFloorPlan(res.design.floor_plan);
      setBudgetLimitInr(res.design.budget_inr);
      if (res.design.recommendations && res.design.recommendations.length > 0) {
        setBudgetItems(
          res.design.recommendations.map((rec, i) => ({
            id: `gen_b_${i}`,
            category: rec.category === 'Lighting' ? 'Lighting' : 'Furniture',
            name: `${rec.item_name} (Sample Estimate)`,
            quantity: 1,
            unitPriceInr: rec.estimated_price_inr,
            isSampleEstimate: true,
          }))
        );
      }
      await refreshDesigns();
      showToast('AI interior design concept, 2D plan, and 3D room generated.', 'success');
      setTab('compare');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Design generation failed.', 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleApplyVariation = (idx: number) => {
    if (!activeDesign?.variations?.[idx]) return;
    const v = activeDesign.variations[idx];
    setActiveVariationIdx(idx);
    if (v.scene_3d) {
      setScene3D(v.scene_3d);
    }
    showToast(`Applied variation "${v.title}" to live 3D room.`, 'info');
  };

  const handleSaveDesign = async () => {
    if (!activeDesign) return;
    try {
      const res = await api.updateDesign(activeDesign.id, {
        is_saved: 1,
        scene_3d: activeDesign.scene_3d,
        floor_plan: activeDesign.floor_plan,
        snapshotDataUrl: snapshot3DUrl || undefined,
      });
      setActiveDesign(res.design);
      await refreshDesigns();
      showToast('Design saved to My Saved Designs.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save design.', 'error');
    }
  };

  const handleDownloadSpec = () => {
    if (!activeDesign) return;
    if (snapshot3DUrl || activeDesign.rendered_image_path) {
      const link = document.createElement('a');
      link.href = activeDesign.rendered_image_path || snapshot3DUrl || '';
      link.download = `${activeDesign.title.replace(/\s+/g, '_').toLowerCase()}_3d_concept.png`;
      link.click();
      return;
    }
    const blob = new Blob([JSON.stringify(activeDesign, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeDesign.title.replace(/\s+/g, '_').toLowerCase()}_spec.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const redesignedVisualSrc = activeDesign?.rendered_image_path || snapshot3DUrl || null;

  return (
    <div className="space-y-6">
      {/* Studio Step Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#9A7843] dark:text-[#C9A76C] mb-1">
            AI Interior Design Studio
          </p>
          <h1 className="font-display text-3xl font-semibold tracking-tight">
            Room Analysis & Concept Generator
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#EFEBE2] dark:bg-[#1E1C18] border border-[#E2DCD1] dark:border-[#2C2823]">
          {[
            { id: 'upload' as const, label: '01. Upload' },
            { id: 'camera' as const, label: '02. Camera' },
            { id: 'analysis' as const, label: '03. Analysis' },
            { id: 'generate' as const, label: '04. Generate' },
            { id: 'compare' as const, label: '05. Compare' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === t.id
                  ? 'bg-white dark:bg-[#2A2722] text-[#181715] dark:text-[#F5F2EC] shadow-sm'
                  : 'text-[#6B6359] dark:text-[#9E9589] hover:text-[#181715] dark:hover:text-[#F5F2EC]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: ROOM IMAGE UPLOAD */}
      {tab === 'upload' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 p-8 rounded-xl border border-[#E5DFD5] dark:border-[#2A2723] bg-white dark:bg-[#191714]">
            <h2 className="font-display text-2xl font-semibold mb-2">Upload Existing Room Photo</h2>
            <p className="text-xs text-[#6B6359] dark:text-[#9E9589] mb-6">
              Accepted formats: JPEG, PNG, or WEBP up to 8 MB. Files are stored securely for your Gemini Vision analysis.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
              <div>
                <label className="block text-xs font-medium mb-1.5">Project Title</label>
                <input
                  type="text"
                  value={roomTitle}
                  onChange={(e) => setRoomTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#D7CFC2] dark:border-[#34302A] bg-[#FAF9F6] dark:bg-[#121110]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">Room Category</label>
                <select
                  value={roomCategory}
                  onChange={(e) => setRoomCategory(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#D7CFC2] dark:border-[#34302A] bg-[#FAF9F6] dark:bg-[#121110]"
                >
                  {ROOM_TYPES.map((rt) => (
                    <option key={rt} value={rt}>
                      {rt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files?.[0];
                if (file) handleFileUpload(file);
              }}
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-[#D5CCB9] dark:border-[#38332C] hover:border-[#B08D57] rounded-xl p-10 text-center cursor-pointer transition-colors bg-[#FAF9F6] dark:bg-[#141311]"
            >
              <Upload className="w-8 h-8 mx-auto mb-3 text-[#B08D57]" />
              <p className="text-sm font-semibold mb-1">
                {uploading ? 'Uploading room photo...' : 'Drop room photograph here, or click to browse'}
              </p>
              <p className="text-xs text-[#6B6359] dark:text-[#9E9589]">
                Eye-level corner shots capture walls, ceiling height, and window daylight best.
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileUpload(file);
                }}
              />
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 pt-5 border-t border-[#E5DFD5] dark:border-[#2A2723]">
              <button
                onClick={() => setTab('camera')}
                className="inline-flex items-center gap-2 text-xs font-semibold text-[#5A534A] dark:text-[#B8B0A4] hover:text-[#181715] dark:hover:text-[#F5F2EC] cursor-pointer"
              >
                <Camera className="w-4 h-4 text-[#B08D57]" />
                <span>Or capture using live device camera →</span>
              </button>
              <button
                onClick={handleLoadSampleRoom}
                disabled={uploading}
                className="px-4 py-2 text-xs font-semibold border border-[#D7CFC2] dark:border-[#34302A] hover:border-[#B08D57] rounded-lg cursor-pointer"
              >
                Load Sample Apartment Room
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 p-6 rounded-xl border border-[#E5DFD5] dark:border-[#2A2723] bg-white dark:bg-[#191714] flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-[#9A7843] dark:text-[#C9A76C] mb-1">Active Room Reference</p>
              <h3 className="font-display text-xl font-semibold mb-4">
                {activeRoom ? activeRoom.title : 'No room selected yet'}
              </h3>
              <div className="aspect-[4/3] rounded-lg overflow-hidden border border-[#E5DFD5] dark:border-[#2A2723]">
                <SafeImage
                  src={activeRoom?.image_path || '/src/assets/images/room_before_sample_1796474488927.jpg'}
                  alt="Room preview"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
            <div className="mt-5 flex items-center justify-between gap-3">
              <span className="text-xs text-[#6B6359] dark:text-[#9E9589]">
                {activeRoom ? `${activeRoom.room_category} · Source: ${activeRoom.source_type}` : 'Sample reference preview'}
              </span>
              {activeRoom && (
                <button
                  onClick={() => setTab('analysis')}
                  className="px-4 py-2 text-xs font-semibold bg-[#181715] dark:bg-[#C9A76C] text-white dark:text-[#121110] rounded-lg cursor-pointer"
                >
                  Continue to Analysis
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: LIVE CAMERA CAPTURE */}
      {tab === 'camera' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 p-6 rounded-xl border border-[#E5DFD5] dark:border-[#2A2723] bg-white dark:bg-[#191714]">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="font-display text-2xl font-semibold">Live Room Camera Capture</h2>
                <p className="text-xs text-[#6B6359] dark:text-[#9E9589]">
                  Browser camera activates strictly on your permission. Frame the room corner for best AI analysis.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleSwitchCamera}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#D7CFC2] dark:border-[#34302A] rounded-lg cursor-pointer"
                >
                  <SwitchCamera className="w-3.5 h-3.5" />
                  <span>{facingMode === 'environment' ? 'Rear Cam' : 'Front Cam'}</span>
                </button>
              </div>
            </div>

            {cameraError && (
              <div className="mb-4 p-3 rounded-lg border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{cameraError}</span>
              </div>
            )}

            <div className="relative aspect-video rounded-xl overflow-hidden bg-[#141311] border border-[#2D2A25] flex items-center justify-center">
              {capturedDataUrl ? (
                <img src={capturedDataUrl} alt="Captured room frame" className="w-full h-full object-cover" />
              ) : cameraActive ? (
                <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
              ) : (
                <div className="text-center p-8 text-[#D7CFC2]">
                  <Camera className="w-10 h-10 mx-auto mb-3 text-[#C9A76C]" />
                  <p className="text-sm font-medium mb-1">Camera preview is paused</p>
                  <p className="text-xs text-[#9E9589] mb-4">Click below to request browser camera access.</p>
                  <button
                    onClick={() => startCamera()}
                    className="px-5 py-2.5 bg-[#B08D57] hover:bg-[#9A7843] text-white text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    Start Camera
                  </button>
                </div>
              )}
              <canvas ref={canvasRef} className="hidden" />
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              {cameraActive && !capturedDataUrl && (
                <>
                  <button
                    onClick={stopCamera}
                    className="px-4 py-2 text-xs font-medium border border-[#D7CFC2] dark:border-[#34302A] rounded-lg cursor-pointer"
                  >
                    Stop Camera
                  </button>
                  <button
                    onClick={handleCapturePhoto}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#B08D57] text-white text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Capture Room Photo</span>
                  </button>
                </>
              )}

              {capturedDataUrl && (
                <>
                  <button
                    onClick={() => {
                      setCapturedDataUrl(null);
                      startCamera();
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border border-[#D7CFC2] dark:border-[#34302A] rounded-lg cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Retake Photo</span>
                  </button>
                  <button
                    onClick={handleUploadCaptured}
                    disabled={uploading}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#181715] dark:bg-[#C9A76C] text-white dark:text-[#121110] text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    <ScanEye className="w-4 h-4" />
                    <span>{uploading ? 'Uploading...' : 'Use Photo & Analyze with AI'}</span>
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="lg:col-span-4 p-6 rounded-xl border border-[#E5DFD5] dark:border-[#2A2723] bg-white dark:bg-[#191714] space-y-4">
            <h3 className="font-display text-xl font-semibold">Capture Guidelines</h3>
            <ul className="space-y-3 text-xs text-[#5A534A] dark:text-[#B8B0A4] leading-relaxed">
              <li>01. Stand near a doorway or room corner to frame at least two walls and the floor plane.</li>
              <li>02. Open curtains or switch on ceiling lights so Gemini Vision can read material textures accurately.</li>
              <li>03. Camera access never starts automatically—it runs only while previewing.</li>
            </ul>
          </div>
        </div>
      )}

      {/* TAB 3: AI ROOM ANALYSIS */}
      {tab === 'analysis' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-5">
            <div className="p-5 rounded-xl border border-[#E5DFD5] dark:border-[#2A2723] bg-white dark:bg-[#191714]">
              <div className="aspect-[4/3] rounded-lg overflow-hidden mb-4 border border-[#E5DFD5] dark:border-[#2A2723]">
                <SafeImage
                  src={activeRoom?.image_path || null}
                  alt={activeRoom?.title || 'Room to analyze'}
                  fallbackLabel="Upload or load a room photo in Step 01"
                  className="w-full h-full object-cover"
                />
              </div>
              <button
                onClick={() => runAnalysis()}
                disabled={analyzing || !activeRoom}
                className="w-full inline-flex items-center justify-center gap-2 py-3 bg-[#181715] dark:bg-[#C9A76C] text-white dark:text-[#121110] text-xs font-semibold rounded-lg hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                <ScanEye className="w-4 h-4" />
                <span>{analyzing ? 'Analyzing with Gemini Vision...' : activeRoom?.analysis ? 'Re-Run Gemini Vision Analysis' : 'Analyze Room with Gemini Vision'}</span>
              </button>
            </div>

            {/* Honest Dimension Input Card */}
            <div className="p-5 rounded-xl border border-[#E5DFD5] dark:border-[#2A2723] bg-white dark:bg-[#191714]">
              <div className="flex items-center gap-2 mb-2">
                <Ruler className="w-4 h-4 text-[#B08D57]" />
                <h3 className="text-sm font-semibold">Verified Room Measurements (ft)</h3>
              </div>
              <p className="text-xs text-[#6B6359] dark:text-[#9E9589] mb-4 leading-relaxed">
                {activeRoom?.analysis?.measurementPrompt ||
                  'Exact dimensions cannot be reliably determined from a single 2D photo. Enter your measured room size for accurate 2D floor planning and 3D furniture scaling.'}
              </p>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-medium mb-1">Width (ft)</label>
                  <input
                    type="number"
                    min={6}
                    max={60}
                    value={widthFt}
                    onChange={(e) => setWidthFt(Number(e.target.value) || 12)}
                    className="w-full px-2.5 py-2 text-xs font-mono-tabular rounded-lg border border-[#D7CFC2] dark:border-[#34302A] bg-[#FAF9F6] dark:bg-[#121110]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium mb-1">Length (ft)</label>
                  <input
                    type="number"
                    min={6}
                    max={60}
                    value={lengthFt}
                    onChange={(e) => setLengthFt(Number(e.target.value) || 15)}
                    className="w-full px-2.5 py-2 text-xs font-mono-tabular rounded-lg border border-[#D7CFC2] dark:border-[#34302A] bg-[#FAF9F6] dark:bg-[#121110]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium mb-1">Height (ft)</label>
                  <input
                    type="number"
                    min={7}
                    max={24}
                    value={heightFt}
                    onChange={(e) => setHeightFt(Number(e.target.value) || 10)}
                    className="w-full px-2.5 py-2 text-xs font-mono-tabular rounded-lg border border-[#D7CFC2] dark:border-[#34302A] bg-[#FAF9F6] dark:bg-[#121110]"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 p-6 rounded-xl border border-[#E5DFD5] dark:border-[#2A2723] bg-white dark:bg-[#191714]">
            {!activeRoom?.analysis ? (
              <div className="h-full min-h-[320px] flex flex-col items-center justify-center text-center p-6">
                <ScanEye className="w-8 h-8 text-[#B08D57] mb-3" />
                <h3 className="font-display text-2xl font-semibold mb-2">AI Architectural Inspection</h3>
                <p className="text-xs text-[#6B6359] dark:text-[#9E9589] max-w-md mb-5">
                  {activeRoom
                    ? 'Click "Analyze Room with Gemini Vision" to extract walls, flooring, lighting, existing furniture, dominant colors, and renovation opportunities.'
                    : 'Upload a room photo, capture from your camera, or load the sample room first.'}
                </p>
                {!activeRoom && (
                  <button
                    onClick={handleLoadSampleRoom}
                    className="px-4 py-2 text-xs font-semibold bg-[#B08D57] text-white rounded-lg cursor-pointer"
                  >
                    Load & Analyze Sample Room
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#E5DFD5] dark:border-[#2A2723]">
                  <div>
                    <p className="text-xs text-[#9A7843] dark:text-[#C9A76C] font-medium">Gemini Vision Structured Audit</p>
                    <h2 className="font-display text-2xl font-semibold">{activeRoom.analysis.roomCategory}</h2>
                  </div>
                  <button
                    onClick={() => setTab('generate')}
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#B08D57] hover:bg-[#9A7843] text-white text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Proceed to Design Generator</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  {[
                    { label: 'Walls', value: activeRoom.analysis.walls },
                    { label: 'Flooring', value: activeRoom.analysis.floor },
                    { label: 'Ceiling', value: activeRoom.analysis.ceiling },
                    { label: 'Doors & Windows', value: activeRoom.analysis.doorsAndWindows },
                    { label: 'Lighting Conditions', value: activeRoom.analysis.lightingConditions },
                    { label: 'Available Space', value: activeRoom.analysis.availableSpace },
                  ].map((item) => (
                    <div key={item.label} className="p-3.5 rounded-lg bg-[#FAF9F6] dark:bg-[#141311] border border-[#EAE4D9] dark:border-[#282520]">
                      <p className="font-semibold text-[#181715] dark:text-[#F5F2EC] mb-1">{item.label}</p>
                      <p className="text-[#5A534A] dark:text-[#B8B0A4] leading-relaxed">{item.value}</p>
                    </div>
                  ))}
                </div>

                <div>
                  <p className="text-xs font-semibold mb-2">Detected Dominant Palette</p>
                  <div className="flex flex-wrap gap-3">
                    {activeRoom.analysis.dominantColors.map((c, idx) => (
                      <div key={idx} className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#E5DFD5] dark:border-[#2A2723] text-xs">
                        <span className="w-4 h-4 rounded border border-black/10" style={{ backgroundColor: c.hex }} />
                        <span>{c.name}</span>
                        <span className="font-mono-tabular text-[11px] text-[#8E8579]">{c.hex}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs font-semibold mb-2">Existing Elements</p>
                    <ul className="space-y-1.5 text-xs text-[#5A534A] dark:text-[#B8B0A4]">
                      {activeRoom.analysis.existingFurniture.length > 0 ? (
                        activeRoom.analysis.existingFurniture.map((f, i) => <li key={i}>· {f}</li>)
                      ) : (
                        <li>· Unfurnished / open shell</li>
                      )}
                    </ul>
                  </div>
                  <div>
                    <p className="text-xs font-semibold mb-2">Design Opportunities</p>
                    <ul className="space-y-1.5 text-xs text-[#5A534A] dark:text-[#B8B0A4]">
                      {activeRoom.analysis.designOpportunities.map((op, i) => (
                        <li key={i}>· {op}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: AI INTERIOR DESIGN GENERATOR */}
      {tab === 'generate' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 p-6 rounded-xl border border-[#E5DFD5] dark:border-[#2A2723] bg-white dark:bg-[#191714] space-y-4">
            <h2 className="font-display text-2xl font-semibold">Configure Design Brief</h2>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1.5">Room Type</label>
                <select
                  value={roomCategory}
                  onChange={(e) => setRoomCategory(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#D7CFC2] dark:border-[#34302A] bg-[#FAF9F6] dark:bg-[#121110]"
                >
                  {ROOM_TYPES.map((rt) => (
                    <option key={rt} value={rt}>{rt}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">Target Budget (INR ₹)</label>
                <input
                  type="number"
                  min={25000}
                  step={10000}
                  value={budgetInr}
                  onChange={(e) => setBudgetInr(Number(e.target.value) || 200000)}
                  className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[#D7CFC2] dark:border-[#34302A] bg-[#FAF9F6] dark:bg-[#121110]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5">Interior Design Style (10 Curated Aesthetics)</label>
              <select
                value={selectedStyleSlug}
                onChange={(e) => setSelectedStyleSlug(e.target.value)}
                className="w-full px-3 py-2.5 text-xs rounded-lg border border-[#D7CFC2] dark:border-[#34302A] bg-[#FAF9F6] dark:bg-[#121110]"
              >
                {styles.map((s) => (
                  <option key={s.slug} value={s.slug}>
                    {s.name} — {s.tagline}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5">Color Theme</label>
              <select
                value={colorTheme}
                onChange={(e) => setColorTheme(e.target.value)}
                className="w-full px-3 py-2.5 text-xs rounded-lg border border-[#D7CFC2] dark:border-[#34302A] bg-[#FAF9F6] dark:bg-[#121110]"
              >
                {COLOR_THEMES.map((ct) => (
                  <option key={ct} value={ct}>{ct}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5">Furniture Preferences</label>
              <input
                type="text"
                value={furniturePrefs}
                onChange={(e) => setFurniturePrefs(e.target.value)}
                placeholder="e.g., Curved sofa, oak study desk, pendant lamp"
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#D7CFC2] dark:border-[#34302A] bg-[#FAF9F6] dark:bg-[#121110]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5">Design & Space Requirements</label>
              <textarea
                rows={3}
                value={requirements}
                onChange={(e) => setRequirements(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#D7CFC2] dark:border-[#34302A] bg-[#FAF9F6] dark:bg-[#121110]"
              />
            </div>

            <button
              onClick={handleGenerateDesign}
              disabled={generating}
              className="w-full inline-flex items-center justify-center gap-2 py-3 bg-[#B08D57] hover:bg-[#9A7843] text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>{generating ? 'Generating Concept, 2D Plan & 3D Scene...' : 'Generate AI Interior Design'}</span>
            </button>
          </div>

          <div className="lg:col-span-7 p-6 rounded-xl border border-[#E5DFD5] dark:border-[#2A2723] bg-white dark:bg-[#191714]">
            {!activeDesign ? (
              <div className="h-full min-h-[340px] flex flex-col items-center justify-center text-center p-6">
                <Box className="w-9 h-9 text-[#B08D57] mb-3" />
                <h3 className="font-display text-2xl font-semibold mb-2">Multi-Variation Design Output</h3>
                <p className="text-xs text-[#6B6359] dark:text-[#9E9589] max-w-md">
                  Select your style, color theme, and INR budget on the left. Gemini will generate 3 distinct palette variations, lighting plans, a calibrated 2D floor plan, and an interactive 3D room model.
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#E5DFD5] dark:border-[#2A2723]">
                  <div>
                    <p className="text-xs text-[#9A7843] dark:text-[#C9A76C] font-medium">
                      {activeDesign.room_type} · {activeDesign.style_slug.replace('-', ' ')}
                    </p>
                    <h3 className="font-display text-2xl font-semibold">{activeDesign.title}</h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleGenerateDesign}
                      disabled={generating}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#D7CFC2] dark:border-[#34302A] rounded-lg cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Regenerate</span>
                    </button>
                    <button
                      onClick={handleSaveDesign}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#181715] dark:bg-[#C9A76C] text-white dark:text-[#121110] rounded-lg cursor-pointer"
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                      <span>{activeDesign.is_saved ? 'Saved' : 'Save Design'}</span>
                    </button>
                  </div>
                </div>

                <p className="text-sm text-[#5A534A] dark:text-[#B8B0A4] leading-relaxed">
                  {activeDesign.concept_summary}
                </p>

                {/* Variations */}
                <div>
                  <p className="text-xs font-semibold mb-3">Design Variations (Click to Apply to 3D Scene)</p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {(activeDesign.variations ?? []).map((v, idx) => (
                      <button
                        key={v.id || idx}
                        onClick={() => handleApplyVariation(idx)}
                        className={`p-3.5 text-left rounded-lg border transition-colors cursor-pointer ${
                          activeVariationIdx === idx
                            ? 'border-[#B08D57] bg-[#FAF6EE] dark:bg-[#242019]'
                            : 'border-[#E5DFD5] dark:border-[#2A2723] hover:border-[#B08D57]'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-xs font-semibold">{v.title}</span>
                          {activeVariationIdx === idx && <Check className="w-3.5 h-3.5 text-[#B08D57]" />}
                        </div>
                        <p className="text-[11px] text-[#6B6359] dark:text-[#9E9589] line-clamp-2 mb-2.5">
                          {v.concept_notes}
                        </p>
                        <div className="flex items-center gap-1.5">
                          {v.palette.slice(0, 4).map((c, ci) => (
                            <span
                              key={ci}
                              className="w-4 h-4 rounded-sm border border-black/10"
                              style={{ backgroundColor: c.hex }}
                              title={`${c.name} (${c.hex})`}
                            />
                          ))}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    onClick={() => setPage('viewer3d')}
                    className="px-4 py-2.5 bg-[#B08D57] text-white text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    Open Interactive 3D Room →
                  </button>
                  <button
                    onClick={() => setPage('floorplan')}
                    className="px-4 py-2.5 border border-[#D7CFC2] dark:border-[#34302A] text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    Edit 2D Floor Plan
                  </button>
                  <button
                    onClick={() => setTab('compare')}
                    className="px-4 py-2.5 border border-[#D7CFC2] dark:border-[#34302A] text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    Before / After Comparison
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: BEFORE & AFTER COMPARISON */}
      {tab === 'compare' && (
        <div className="p-6 rounded-xl border border-[#E5DFD5] dark:border-[#2A2723] bg-white dark:bg-[#191714] space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-semibold">Before & After Comparison</h2>
              <p className="text-xs text-[#6B6359] dark:text-[#9E9589]">
                Compare your original room photograph against your live 3D architectural redesign snapshot or rendered image.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setPage('viewer3d')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#B08D57] text-white rounded-lg cursor-pointer"
              >
                <Box className="w-3.5 h-3.5" />
                <span>{snapshot3DUrl ? 'Update 3D Snapshot' : 'Capture Live 3D Snapshot'}</span>
              </button>
              <button
                onClick={handleDownloadSpec}
                disabled={!activeDesign}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-[#D7CFC2] dark:border-[#34302A] rounded-lg disabled:opacity-50 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Design</span>
              </button>
            </div>
          </div>

          {activeDesign?.image_status === 'requires_paid_key' && !snapshot3DUrl && (
            <div className="p-4 rounded-lg border border-amber-300 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-3">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold mb-1">Photorealistic AI Image Render Requires Billing-Enabled Key</p>
                <p className="leading-relaxed">
                  {activeDesign.image_message} Meanwhile, open the <strong>3D Viewer</strong> and click <strong>Snapshot to Compare</strong> to inspect your real-time WebGL redesign side-by-side here.
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div>
              <p className="text-xs font-semibold mb-2">Original Room Photo</p>
              <div className="aspect-[4/3] rounded-xl overflow-hidden border border-[#E5DFD5] dark:border-[#2A2723]">
                <SafeImage
                  src={activeRoom?.image_path || '/src/assets/images/room_before_sample_1796474488927.jpg'}
                  alt="Original room before redesign"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold mb-2">
                {redesignedVisualSrc ? 'Redesigned 3D Room Concept (Draggable Comparison)' : 'Redesigned Concept Preview'}
              </p>
              {redesignedVisualSrc ? (
                <div className="relative aspect-[4/3] rounded-xl overflow-hidden border border-[#E5DFD5] dark:border-[#2A2723] select-none">
                  <img
                    src={redesignedVisualSrc}
                    alt="Redesigned room view"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  <div
                    className="absolute inset-0 overflow-hidden"
                    style={{ clipPath: `inset(0 ${100 - compareSlider}% 0 0)` }}
                  >
                    <SafeImage
                      src={activeRoom?.image_path || '/src/assets/images/room_before_sample_1796474488927.jpg'}
                      alt="Original room overlay"
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                  </div>
                  <div className="absolute inset-y-0 w-0.5 bg-white pointer-events-none" style={{ left: `${compareSlider}%` }}>
                    <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-[#181715] text-white border-2 border-white flex items-center justify-center">
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                    </div>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={95}
                    value={compareSlider}
                    onChange={(e) => setCompareSlider(Number(e.target.value))}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize"
                  />
                </div>
              ) : (
                <div className="aspect-[4/3] rounded-xl border border-dashed border-[#D7CFC2] dark:border-[#34302A] flex flex-col items-center justify-center text-center p-6 bg-[#FAF9F6] dark:bg-[#141311]">
                  <Box className="w-8 h-8 text-[#B08D57] mb-3" />
                  <p className="text-sm font-semibold mb-1">Capture your live 3D redesign snapshot</p>
                  <p className="text-xs text-[#6B6359] dark:text-[#9E9589] max-w-xs mb-4">
                    Open the interactive 3D Room Viewer to orbit your redesigned room and save a live WebGL snapshot for this Before/After slider.
                  </p>
                  <button
                    onClick={() => setPage('viewer3d')}
                    className="px-4 py-2 bg-[#181715] dark:bg-[#C9A76C] text-white dark:text-[#121110] text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    Open 3D Viewer
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
