import React, { useState } from 'react';
import { ArrowRight, Box, Camera, Compass, Layers, Ruler, SlidersHorizontal } from 'lucide-react';
import { motion } from 'motion/react';
import { useApp } from '../context/AppContext';
import { SafeImage } from './SafeImage';

export function LandingPage() {
  const { setPage, user, styles, setSelectedStyleSlug } = useApp();
  const [sliderPos, setSliderPos] = useState(52);

  const featuredStyles = styles.filter((s) => s.sample_image).slice(0, 4);

  return (
    <div className="min-h-screen bg-[#FAF9F6] dark:bg-[#121110] text-[#181715] dark:text-[#F5F2EC]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-[#E5DFD5] dark:border-[#2A2723] bg-[#FAF9F6]/95 dark:bg-[#121110]/95">
        <div className="max-w-[1440px] mx-auto px-6 lg:px-12 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Wordmark */}
          <button
            onClick={() => setPage('landing')}
            className="font-display text-2xl font-semibold tracking-tight text-[#181715] dark:text-[#F5F2EC] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Design Nest
          </button>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5A534A] dark:text-[#B8B0A4]">
            <button
              onClick={() => setPage('studio')}
              className="hover:text-[#181715] dark:hover:text-[#F5F2EC] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              AI Studio
            </button>
            <button
              onClick={() => setPage('styles')}
              className="hover:text-[#181715] dark:hover:text-[#F5F2EC] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Styles
            </button>
            <button
              onClick={() => setPage('viewer3d')}
              className="hover:text-[#181715] dark:hover:text-[#F5F2EC] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              3D Viewer
            </button>
            <button
              onClick={() => setPage('floorplan')}
              className="hover:text-[#181715] dark:hover:text-[#F5F2EC] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Floor Plan
            </button>
            <button
              onClick={() => setPage('budget')}
              className="hover:text-[#181715] dark:hover:text-[#F5F2EC] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Budget
            </button>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              onClick={() => setPage(user ? 'dashboard' : 'studio')}
              className="px-5 py-2.5 text-xs font-semibold tracking-wide bg-[#181715] dark:bg-[#C9A76C] text-[#FAF9F6] dark:text-[#121110] rounded-lg hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
            >
              {user ? 'Open Workspace' : 'Launch Studio'}
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section: Balanced 2-Column Split + Full-Width Proof Strip Below */}
      <section className="max-w-[1440px] mx-auto px-6 lg:px-12 pt-10 pb-16 lg:pt-16 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="lg:col-span-5 flex flex-col justify-between py-2"
          >
            <div>
              <p className="text-xs font-medium tracking-wider text-[#9A7843] dark:text-[#C9A76C] mb-4">
                Architectural AI Studio · 2D Floor Planning · Interactive 3D WebGL
              </p>
              <h1
                className="font-display font-semibold tracking-tight leading-[1.04] text-[#181715] dark:text-[#F5F2EC] mb-6"
                style={{ fontSize: 'clamp(2.5rem, 4.4vw, 4.1rem)', textWrap: 'balance' }}
              >
                Photograph. Imagine. Design.
              </h1>
              <p className="text-base leading-relaxed text-[#5A534A] dark:text-[#B8B0A4] max-w-xl mb-8">
                Capture any existing room with your camera or upload a photo. Design Nest analyzes architecture, lighting,
                and spatial flow with Gemini Vision, then generates curated interior concepts, editable 2D floor plans,
                real-time 3D furniture layouts, and itemized INR budgets.
              </p>
            </div>

            <div className="space-y-6">
              <div className="flex flex-wrap items-center gap-4">
                <button
                  onClick={() => setPage('studio')}
                  className="inline-flex items-center gap-2.5 px-6 py-3.5 bg-[#B08D57] hover:bg-[#9A7843] text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Start Designing Room</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setPage(user ? 'dashboard' : 'login')}
                  className="inline-flex items-center gap-2 px-5 py-3.5 border border-[#D7CFC2] dark:border-[#34302A] hover:border-[#B08D57] text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {user ? `Signed in as ${user.name.split(' ')[0]}` : 'Sign In to Save Projects'}
                </button>
              </div>

              <div className="pt-5 border-t border-[#E5DFD5] dark:border-[#2A2723] flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#6B6359] dark:text-[#9E9589]">
                <span>10 Curated Interior Styles</span>
                <span aria-hidden="true">·</span>
                <span>Live MediaDevices Camera</span>
                <span aria-hidden="true">·</span>
                <span>Interactive 3D Transform Gizmos</span>
                <span aria-hidden="true">·</span>
                <span>INR (₹) Renovation Calculator</span>
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.99 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-7 relative overflow-hidden rounded-xl border border-[#E5DFD5] dark:border-[#2A2723] min-h-[320px] lg:min-h-[480px]"
          >
            <SafeImage
              src="/src/assets/images/hero_luxury_living_1796474489521.jpg"
              alt="Design Nest luxury architectural living room showcase"
              className="w-full h-full lg:h-full object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent p-6 sm:p-8 text-white">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-[#E4CFA8] mb-1">Featured Concept · Modern Minimalist</p>
                  <p className="font-display text-2xl font-medium">Warm Limewash Salon with Honed Travertine</p>
                </div>
                <button
                  onClick={() => setPage('viewer3d')}
                  className="px-4 py-2 text-xs font-medium bg-white/15 hover:bg-white/25 text-white border border-white/25 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Inspect 3D Room
                </button>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Full-Width Workflow Strip Below Hero */}
        <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-[#E5DFD5] dark:border-[#2A2723] rounded-xl bg-white dark:bg-[#191714] divide-y sm:divide-y-0 sm:divide-x divide-[#E5DFD5] dark:divide-[#2A2723]">
          {[
            { num: '01', title: 'Capture or Upload', desc: 'Use live device camera or upload room photos', action: () => setPage('camera') },
            { num: '02', title: 'Gemini Vision Audit', desc: 'Inspect walls, lighting, openings & finishes', action: () => setPage('analysis') },
            { num: '03', title: '2D Plan & 3D WebGL', desc: 'Arrange, rotate, scale & re-texture furniture', action: () => setPage('viewer3d') },
            { num: '04', title: 'INR Budget & Chat', desc: 'Track costs in ₹ and command your AI architect', action: () => setPage('budget') },
          ].map((step) => (
            <button
              key={step.num}
              onClick={step.action}
              className="p-6 text-left hover:bg-[#F5F2EC] dark:hover:bg-[#211E1A] transition-colors cursor-pointer"
            >
              <span className="font-mono-tabular text-xs font-medium text-[#9A7843] dark:text-[#C9A76C]">{step.num}</span>
              <h3 className="mt-1.5 text-sm font-semibold text-[#181715] dark:text-[#F5F2EC]">{step.title}</h3>
              <p className="mt-1 text-xs text-[#6B6359] dark:text-[#9E9589] leading-relaxed">{step.desc}</p>
            </button>
          ))}
        </div>
      </section>

      {/* Interactive Before & After Architectural Comparison Demo */}
      <section className="border-t border-[#E5DFD5] dark:border-[#2A2723] bg-[#F2EFE9] dark:bg-[#171512] py-16 lg:py-24">
        <div className="max-w-[1440px] mx-auto px-6 lg:px-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5 space-y-5">
              <p className="text-xs font-medium tracking-wider text-[#9A7843] dark:text-[#C9A76C]">
                Before & After Spatial Transformation
              </p>
              <h2 className="font-display text-3xl lg:text-4xl font-semibold tracking-tight leading-tight" style={{ textWrap: 'balance' }}>
                From bare shell to curated residence
              </h2>
              <p className="text-sm leading-relaxed text-[#5A534A] dark:text-[#B8B0A4]">
                Drag the comparison divider to inspect how Design Nest transforms plain apartment walls and tile floors into warm architectural interiors—backed by real 3D spatial layouts and itemized renovation estimates.
              </p>
              <div className="pt-2 space-y-3 text-sm">
                <div className="flex items-start gap-3">
                  <Camera className="w-4 h-4 mt-0.5 text-[#B08D57] shrink-0" />
                  <span>Browser getUserMedia live capture with front/rear camera switching</span>
                </div>
                <div className="flex items-start gap-3">
                  <Ruler className="w-4 h-4 mt-0.5 text-[#B08D57] shrink-0" />
                  <span>Honest spatial proportions—user-entered room measurements drive 2D & 3D scale</span>
                </div>
                <div className="flex items-start gap-3">
                  <Box className="w-4 h-4 mt-0.5 text-[#B08D57] shrink-0" />
                  <span>Interactive Three.js WebGL room with wall, floor, lighting & furniture gizmos</span>
                </div>
              </div>
              <div className="pt-3">
                <button
                  onClick={() => setPage('studio')}
                  className="inline-flex items-center gap-2 px-5 py-3 bg-[#181715] dark:bg-[#C9A76C] text-white dark:text-[#121110] text-xs font-semibold rounded-lg hover:opacity-90 transition-opacity cursor-pointer"
                >
                  <span>Try With Your Room</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="relative aspect-[4/3] rounded-xl overflow-hidden border border-[#DED7CB] dark:border-[#2E2A24] select-none">
                <SafeImage
                  src="/src/assets/images/hero_luxury_living_1796474489521.jpg"
                  alt="Redesigned architectural living room"
                  className="absolute inset-0 w-full h-full object-cover"
                />
                <div
                  className="absolute inset-0 overflow-hidden"
                  style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
                >
                  <SafeImage
                    src="/src/assets/images/room_before_sample_1796474488927.jpg"
                    alt="Original unfurnished apartment room"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                </div>

                {/* Slider Handle */}
                <div
                  className="absolute inset-y-0 w-0.5 bg-white shadow-md pointer-events-none"
                  style={{ left: `${sliderPos}%` }}
                >
                  <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-9 h-9 rounded-full bg-[#181715] text-white border-2 border-white flex items-center justify-center shadow-lg">
                    <SlidersHorizontal className="w-4 h-4" />
                  </div>
                </div>

                <input
                  type="range"
                  min={5}
                  max={95}
                  value={sliderPos}
                  onChange={(e) => setSliderPos(Number(e.target.value))}
                  aria-label="Before and after comparison slider"
                  className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize"
                />

                <div className="absolute top-4 left-4 px-3 py-1 bg-black/65 text-white text-xs font-medium rounded pointer-events-none">
                  Original Room
                </div>
                <div className="absolute top-4 right-4 px-3 py-1 bg-black/65 text-[#E4CFA8] text-xs font-medium rounded pointer-events-none">
                  Modern Minimalist Concept
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Asymmetric Capabilities & Curated Styles Showcase */}
      <section className="max-w-[1440px] mx-auto px-6 lg:px-12 py-16 lg:py-24">
        <div className="flex flex-wrap items-end justify-between gap-6 mb-10">
          <div>
            <p className="text-xs font-medium tracking-wider text-[#9A7843] dark:text-[#C9A76C] mb-2">
              Curated Interior Library
            </p>
            <h2 className="font-display text-3xl lg:text-4xl font-semibold tracking-tight">
              Signature architectural styles
            </h2>
          </div>
          <button
            onClick={() => setPage('styles')}
            className="text-sm font-medium text-[#9A7843] dark:text-[#C9A76C] hover:underline underline-offset-4 cursor-pointer"
          >
            Explore all 10 interior styles →
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {(featuredStyles.length > 0
            ? featuredStyles
            : [
                {
                  slug: 'japandi',
                  name: 'Japandi',
                  tagline: 'Wabi-sabi serenity meets Scandinavian craft',
                  sample_image: '/src/assets/images/style_japandi_sanctuary_1796474487741.jpg',
                },
                {
                  slug: 'modern-indian',
                  name: 'Modern Indian',
                  tagline: 'Teak paneling and brushed brass jaali',
                  sample_image: '/src/assets/images/style_modern_indian_1796474488849.jpg',
                },
                {
                  slug: 'scandinavian',
                  name: 'Scandinavian',
                  tagline: 'Airy Nordic daylight and pale ash joinery',
                  sample_image: '/src/assets/images/style_scandinavian_loft_1796474488376.jpg',
                },
                {
                  slug: 'luxury-classic',
                  name: 'Luxury Classic',
                  tagline: 'Tailored wall moldings and marble hearths',
                  sample_image: '/src/assets/images/style_luxury_classic_1796474489450.jpg',
                },
              ]
          ).map((style) => (
            <button
              key={style.slug}
              onClick={() => {
                setSelectedStyleSlug(style.slug);
                setPage('studio');
              }}
              className="group text-left rounded-xl border border-[#E5DFD5] dark:border-[#2A2723] bg-white dark:bg-[#191714] overflow-hidden hover:border-[#B08D57] transition-colors cursor-pointer"
            >
              <div className="aspect-[4/3] overflow-hidden">
                <SafeImage
                  src={style.sample_image}
                  alt={style.name}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                />
              </div>
              <div className="p-5">
                <h3 className="font-display text-xl font-semibold text-[#181715] dark:text-[#F5F2EC]">{style.name}</h3>
                <p className="mt-1.5 text-xs text-[#6B6359] dark:text-[#9E9589] leading-relaxed line-clamp-2">
                  {style.tagline}
                </p>
              </div>
            </button>
          ))}
        </div>

        {/* Core Platform Capabilities Bento */}
        <div className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 p-8 rounded-xl border border-[#E5DFD5] dark:border-[#2A2723] bg-white dark:bg-[#191714] flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs text-[#9A7843] dark:text-[#C9A76C] font-medium mb-3">
                <Layers className="w-4 h-4" />
                <span>01. Spatial Precision</span>
              </div>
              <h3 className="font-display text-2xl font-semibold mb-2">
                Synchronized 2D Floor Planning & 3D WebGL Room Viewer
              </h3>
              <p className="text-sm text-[#5A534A] dark:text-[#B8B0A4] leading-relaxed max-w-2xl">
                Draft wall dimensions, place doors and windows on a calibrated grid, drag and resize furniture in 2D, and switch immediately into a full Three.js PBR room with OrbitControls, TransformControls gizmos, procedural oak/travertine textures, and lighting presets.
              </p>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                onClick={() => setPage('floorplan')}
                className="px-4 py-2 text-xs font-semibold border border-[#D7CFC2] dark:border-[#34302A] rounded-lg hover:border-[#B08D57] transition-colors cursor-pointer"
              >
                Open 2D Floor Planner
              </button>
              <button
                onClick={() => setPage('viewer3d')}
                className="px-4 py-2 text-xs font-semibold bg-[#181715] dark:bg-[#C9A76C] text-white dark:text-[#121110] rounded-lg hover:opacity-90 transition-opacity cursor-pointer"
              >
                Open 3D Room Viewer
              </button>
            </div>
          </div>

          <div className="p-8 rounded-xl border border-[#E5DFD5] dark:border-[#2A2723] bg-white dark:bg-[#191714] flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs text-[#9A7843] dark:text-[#C9A76C] font-medium mb-3">
                <Compass className="w-4 h-4" />
                <span>02. AI Design Architect</span>
              </div>
              <h3 className="font-display text-2xl font-semibold mb-2">
                Conversational Room Updates
              </h3>
              <p className="text-sm text-[#5A534A] dark:text-[#B8B0A4] leading-relaxed">
                Ask for beige limewash walls, warm evening lighting, or furniture under ₹50,000—the assistant responds with grounded advice and updates your 3D room live.
              </p>
            </div>
            <div className="mt-6">
              <button
                onClick={() => setPage('chat')}
                className="px-4 py-2 text-xs font-semibold border border-[#D7CFC2] dark:border-[#34302A] rounded-lg hover:border-[#B08D57] transition-colors cursor-pointer"
              >
                Open AI Chat Assistant
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Architectural Footer */}
      <footer className="border-t border-[#E5DFD5] dark:border-[#2A2723] py-10">
        <div className="max-w-[1440px] mx-auto px-6 lg:px-12 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6B6359] dark:text-[#9E9589]">
          <div className="flex items-center gap-3">
            <span className="font-display text-base font-semibold text-[#181715] dark:text-[#F5F2EC]">Design Nest</span>
            <span aria-hidden="true">·</span>
            <span>Photograph. Imagine. Design.</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <button onClick={() => setPage('roadmap')} className="hover:text-[#181715] dark:hover:text-[#F5F2EC] cursor-pointer">
              Future Architecture
            </button>
            <button onClick={() => setPage('admin')} className="hover:text-[#181715] dark:hover:text-[#F5F2EC] cursor-pointer">
              Admin Console
            </button>
            <button onClick={() => setPage('register')} className="hover:text-[#181715] dark:hover:text-[#F5F2EC] cursor-pointer">
              Create Account
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
