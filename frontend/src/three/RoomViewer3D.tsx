import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Maximize2,
  Minimize2,
  Move,
  Palette,
  Plus,
  RotateCw,
  Save,
  Scale,
  Sun,
  Trash2,
} from 'lucide-react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import type { Scene3DConfig, Scene3DItem } from '../types';
import { buildFurnitureGroup, createProceduralFloorTexture } from './proceduralRoom';

type DockTab = 'gizmo' | 'room' | 'lighting' | 'add';
type CameraPreset = 'overview' | 'eye_level' | 'top_down' | 'corner';

const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number]; label: string }> = {
  overview: { pos: [5.4, 4.3, 6.0], target: [0, 0.65, 0], label: 'Overview' },
  eye_level: { pos: [0.2, 1.55, 3.8], target: [0, 0.85, -1.1], label: 'Eye-Level' },
  top_down: { pos: [0.01, 7.6, 0.01], target: [0, 0, 0], label: 'Top Plan' },
  corner: { pos: [-4.2, 2.8, 4.4], target: [0.2, 0.65, -0.4], label: 'Corner View' },
};

const MATERIAL_SWATCHES: Array<{ label: string; color: string; finish: Scene3DItem['materialFinish'] }> = [
  { label: 'Bouclé Ivory', color: '#E8E2D6', finish: 'boucle' },
  { label: 'Charcoal Velvet', color: '#343537', finish: 'velvet' },
  { label: 'Warm Oak', color: '#C69F73', finish: 'oak' },
  { label: 'Smoked Walnut', color: '#694732', finish: 'walnut' },
  { label: 'Cognac Leather', color: '#8F5636', finish: 'leather' },
  { label: 'Travertine Stone', color: '#DFD5C5', finish: 'travertine' },
  { label: 'Champagne Brass', color: '#C29E5F', finish: 'brass' },
];

const WALL_SWATCHES = [
  { label: 'Warm Alabaster', hex: '#F3EFE7' },
  { label: 'Oatmeal Plaster', hex: '#E6DDD0' },
  { label: 'Nordic Chalk', hex: '#FAF9F6' },
  { label: 'Sage Mist', hex: '#DCE0D5' },
  { label: 'Salon Charcoal', hex: '#383A39' },
  { label: 'Clay Terracotta', hex: '#C68466' },
];

export function RoomViewer3D() {
  const {
    scene3D,
    setScene3D,
    activeDesign,
    setActiveDesign,
    setSnapshot3DUrl,
    refreshDesigns,
    setPage,
    showToast,
  } = useApp();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);

  const [dockOpen, setDockOpen] = useState(true);
  const [dockTab, setDockTab] = useState<DockTab>('gizmo');
  const [selectedId, setSelectedId] = useState<string | null>(scene3D.items[1]?.id || scene3D.items[0]?.id || null);
  const [gizmoMode, setGizmoMode] = useState<'translate' | 'rotate' | 'scale'>('translate');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [webglLost, setWebglLost] = useState(false);
  const [saving, setSaving] = useState(false);

  // Refs bridging React state & stable WebGL lifecycle
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const orbitRef = useRef<OrbitControls | null>(null);
  const transformRef = useRef<TransformControls | null>(null);
  const furnitureRootRef = useRef<THREE.Group | null>(null);
  const roomShellRef = useRef<THREE.Group | null>(null);
  const lightsRef = useRef<{
    hemi: THREE.HemisphereLight;
    key: THREE.DirectionalLight;
    fill: THREE.PointLight;
  } | null>(null);
  const requestRenderRef = useRef<() => void>(() => {});
  const sceneStateRef = useRef<Scene3DConfig>(scene3D);
  sceneStateRef.current = scene3D;
  const selectedIdRef = useRef<string | null>(selectedId);
  selectedIdRef.current = selectedId;

  const camTransitionRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    pos: new THREE.Vector3(...CAMERA_PRESETS.overview.pos),
    target: new THREE.Vector3(...CAMERA_PRESETS.overview.target),
  });

  // Keyboard shortcut H to toggle Cinema / Zen HUD
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setDockOpen((o) => !o);
      } else if (e.key === 'g') {
        setGizmoMode('translate');
      } else if (e.key === 'r') {
        setGizmoMode('rotate');
      } else if (e.key === 's') {
        setGizmoMode('scale');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Initialize Three.js WebGLRenderer once in dedicated isolated ref container
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = mount.clientWidth || 960;
    const height = mount.clientHeight || 600;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#E8E4DC');
    scene.fog = new THREE.FogExp2('#E8E4DC', 0.028);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 60);
    camera.position.set(...CAMERA_PRESETS.overview.pos);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    rendererRef.current = renderer;

    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    // Studio Environment Reflection (RoomEnvironment)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    // Three-point warm/cool architectural lighting rig
    const hemi = new THREE.HemisphereLight(0xf6f3ed, 0x8f7e6b, 0.72);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff1dc, 1.55);
    key.position.set(4.5, 6.2, 4.2);
    key.castShadow = !isSoftwareGl;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 0.5;
    key.shadow.camera.far = 20;
    key.shadow.camera.left = -5;
    key.shadow.camera.right = 5;
    key.shadow.camera.top = 5;
    key.shadow.camera.bottom = -5;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    scene.add(key);

    const fill = new THREE.PointLight(0xffdca8, 0.9, 14, 1.6);
    fill.position.set(-1.8, 2.5, -1.2);
    scene.add(fill);

    lightsRef.current = { hemi, key, fill };

    const roomShell = new THREE.Group();
    roomShellRef.current = roomShell;
    scene.add(roomShell);

    const furnitureRoot = new THREE.Group();
    furnitureRootRef.current = furnitureRoot;
    scene.add(furnitureRoot);

    const orbit = new OrbitControls(camera, renderer.domElement);
    orbit.enableDamping = !isSoftwareGl;
    orbit.dampingFactor = 0.07;
    orbit.maxPolarAngle = Math.PI / 2 - 0.03;
    orbit.minDistance = 1.8;
    orbit.maxDistance = 13;
    orbit.target.set(...CAMERA_PRESETS.overview.target);
    orbitRef.current = orbit;

    const transform = new TransformControls(camera, renderer.domElement);
    transform.setSize(0.75);
    const transformHelper = transform.getHelper();
    scene.add(transformHelper);
    transformRef.current = transform;

    // On-demand coalesced rendering + software WebGL pacing
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function requestRender() {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame((now) => {
        const dt = Math.min(0.1, (now - lastTime) / 1000);
        lastTime = now;
        renderDirty = false;

        if (camTransitionRef.current.active) {
          const lambda = 6.5;
          camera.position.x = THREE.MathUtils.damp(camera.position.x, camTransitionRef.current.pos.x, lambda, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, camTransitionRef.current.pos.y, lambda, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, camTransitionRef.current.pos.z, lambda, dt);
          orbit.target.x = THREE.MathUtils.damp(orbit.target.x, camTransitionRef.current.target.x, lambda, dt);
          orbit.target.y = THREE.MathUtils.damp(orbit.target.y, camTransitionRef.current.target.y, lambda, dt);
          orbit.target.z = THREE.MathUtils.damp(orbit.target.z, camTransitionRef.current.target.z, lambda, dt);

          const dist = camera.position.distanceTo(camTransitionRef.current.pos);
          if (dist < 0.03) {
            camTransitionRef.current.active = false;
          } else {
            renderDirty = true;
          }
        }

        orbit.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    requestRenderRef.current = requestRender;

    orbit.addEventListener('start', () => {
      camTransitionRef.current.active = false;
    });
    orbit.addEventListener('change', () => requestRender());

    transform.addEventListener('dragging-changed', (event) => {
      orbit.enabled = !(event as unknown as { value: boolean }).value;
      if (!(event as unknown as { value: boolean }).value && transform.object) {
        const obj = transform.object;
        const halfW = sceneStateRef.current.roomWidthM / 2 - 0.35;
        const halfD = sceneStateRef.current.roomDepthM / 2 - 0.35;
        obj.position.x = THREE.MathUtils.clamp(obj.position.x, -halfW, halfW);
        obj.position.z = THREE.MathUtils.clamp(obj.position.z, -halfD, halfD);
        obj.position.y = 0;

        const id = obj.userData.itemId as string;
        setScene3D((prev) => ({
          ...prev,
          items: prev.items.map((it) =>
            it.id === id
              ? {
                  ...it,
                  position: [Number(obj.position.x.toFixed(2)), 0, Number(obj.position.z.toFixed(2))],
                  rotationY: Number(obj.rotation.y.toFixed(2)),
                  scale: [
                    Number(THREE.MathUtils.clamp(obj.scale.x, 0.5, 2).toFixed(2)),
                    Number(THREE.MathUtils.clamp(obj.scale.y, 0.5, 2).toFixed(2)),
                    Number(THREE.MathUtils.clamp(obj.scale.z, 0.5, 2).toFixed(2)),
                  ],
                }
              : it
          ),
        }));
      }
      requestRender();
    });

    transform.addEventListener('change', () => {
      if (transform.object) {
        transform.object.position.y = 0;
      }
      requestRender();
    });

    // Raycasting click-to-select furniture
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      if (transform.dragging) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const intersects = raycaster.intersectObjects(furnitureRoot.children, true);
      if (intersects.length > 0) {
        const hitId = intersects[0].object.userData?.itemId as string | undefined;
        if (hitId) {
          setSelectedId(hitId);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglLost(true);
    };
    const onContextRestored = () => {
      setWebglLost(false);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const handleResize = () => {
      if (!mount) return;
      const w = mount.clientWidth || 960;
      const h = mount.clientHeight || 600;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', handleResize);
    const resizeObs = new ResizeObserver(handleResize);
    resizeObs.observe(mount);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    requestRender();

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObs.disconnect();
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      transform.dispose();
      orbit.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, [setScene3D]);

  // Rebuild room walls, floor, window, ceiling, and lighting when scene3D changes
  useEffect(() => {
    const roomShell = roomShellRef.current;
    const furnitureRoot = furnitureRootRef.current;
    const renderer = rendererRef.current;
    const transform = transformRef.current;
    const lights = lightsRef.current;
    const scene = sceneRef.current;
    if (!roomShell || !furnitureRoot || !renderer || !transform || !lights || !scene) return;

    // Dispose previous shell meshes
    roomShell.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    roomShell.clear();

    const { roomWidthM: W, roomDepthM: D, roomHeightM: H, wallColor, ceilingColor, floorMaterial, lightingPreset } = scene3D;
    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // Floor with procedural PBR texture
    const floorTex = createProceduralFloorTexture(floorMaterial, maxAniso);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: floorMaterial === 'polished_concrete' ? 0.35 : 0.55,
      metalness: 0.04,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    roomShell.add(floor);

    // Subtle baseboard & walls (Back + Left + Right cutaway for unobstructed orbit viewing)
    const wallMat = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.85, metalness: 0 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#EAE5DC', roughness: 0.5 });

    // North back wall
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.12), wallMat);
    backWall.position.set(0, H / 2, -D / 2 - 0.06);
    backWall.receiveShadow = true;
    roomShell.add(backWall);

    // Architectural window frame on North wall
    const winFrame = new THREE.Mesh(new THREE.BoxGeometry(Math.min(2.2, W * 0.45), 1.45, 0.14), new THREE.MeshStandardMaterial({ color: '#262523', roughness: 0.4, metalness: 0.4 }));
    winFrame.position.set(0, H * 0.52, -D / 2 - 0.04);
    roomShell.add(winFrame);

    const winGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.min(2.04, W * 0.42), 1.3),
      new THREE.MeshStandardMaterial({
        color: lightingPreset === 'warm_evening' ? '#243045' : '#DCEBF7',
        emissive: new THREE.Color(lightingPreset === 'warm_evening' ? '#1A2438' : '#CFE2F2'),
        emissiveIntensity: lightingPreset === 'warm_evening' ? 0.25 : 0.55,
        roughness: 0.1,
      })
    );
    winGlass.position.set(0, H * 0.52, -D / 2 + 0.035);
    roomShell.add(winGlass);

    // West left wall
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.12, H, D), wallMat);
    leftWall.position.set(-W / 2 - 0.06, H / 2, 0);
    leftWall.receiveShadow = true;
    roomShell.add(leftWall);

    // Subtle right low architectural return wall (keeps scene open & unobstructed)
    const rightLowWall = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.9, D), wallMat);
    rightLowWall.position.set(W / 2 + 0.06, 0.45, 0);
    rightLowWall.receiveShadow = true;
    roomShell.add(rightLowWall);

    // Baseboard trim
    const backTrim = new THREE.Mesh(new THREE.BoxGeometry(W, 0.12, 0.03), trimMat);
    backTrim.position.set(0, 0.06, -D / 2 + 0.015);
    roomShell.add(backTrim);
    const leftTrim = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, D), trimMat);
    leftTrim.position.set(-W / 2 + 0.015, 0.06, 0);
    roomShell.add(leftTrim);

    // Floating architectural ceiling soffit (semi-transparent from above so Top Plan works!)
    const ceilingMat = new THREE.MeshStandardMaterial({
      color: ceilingColor,
      roughness: 0.9,
      side: THREE.FrontSide,
    });
    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(W, D), ceilingMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, H, 0);
    roomShell.add(ceiling);

    // Lighting presets
    if (lightingPreset === 'daylight') {
      scene.background = new THREE.Color('#EAECEF');
      scene.fog = new THREE.FogExp2('#EAECEF', 0.024);
      lights.hemi.color.setHex(0xf4f8ff);
      lights.hemi.intensity = 0.9;
      lights.key.color.setHex(0xffffff);
      lights.key.intensity = 1.65;
      lights.fill.intensity = 0.35;
    } else if (lightingPreset === 'warm_evening') {
      scene.background = new THREE.Color('#1B1917');
      scene.fog = new THREE.FogExp2('#1B1917', 0.028);
      lights.hemi.color.setHex(0x8c7b6b);
      lights.hemi.intensity = 0.42;
      lights.key.color.setHex(0xffcb8c);
      lights.key.intensity = 0.85;
      lights.fill.color.setHex(0xffb86c);
      lights.fill.intensity = 1.85;
    } else if (lightingPreset === 'gallery_crisp') {
      scene.background = new THREE.Color('#E8E6E1');
      scene.fog = new THREE.FogExp2('#E8E6E1', 0.022);
      lights.hemi.color.setHex(0xffffff);
      lights.hemi.intensity = 0.85;
      lights.key.color.setHex(0xfffaf2);
      lights.key.intensity = 1.5;
      lights.fill.intensity = 0.7;
    } else {
      // golden_hour
      scene.background = new THREE.Color('#E6E0D6');
      scene.fog = new THREE.FogExp2('#E6E0D6', 0.026);
      lights.hemi.color.setHex(0xf7efe4);
      lights.hemi.intensity = 0.72;
      lights.key.color.setHex(0xffe1b5);
      lights.key.intensity = 1.6;
      lights.fill.color.setHex(0xffd39a);
      lights.fill.intensity = 0.95;
    }

    // Rebuild furniture groups
    transform.detach();
    furnitureRoot.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    furnitureRoot.clear();

    scene3D.items.forEach((item) => {
      const grp = buildFurnitureGroup(item);
      furnitureRoot.add(grp);
      if (item.id === selectedIdRef.current) {
        transform.attach(grp);
      }
    });

    requestRenderRef.current();
  }, [scene3D]);

  // Attach TransformControls whenever selectedId or gizmoMode changes
  useEffect(() => {
    const transform = transformRef.current;
    const furnitureRoot = furnitureRootRef.current;
    if (!transform || !furnitureRoot) return;

    transform.setMode(gizmoMode);
    if (!selectedId) {
      transform.detach();
    } else {
      const target = furnitureRoot.children.find((c) => c.userData?.itemId === selectedId);
      if (target) transform.attach(target);
      else transform.detach();
    }
    requestRenderRef.current();
  }, [selectedId, gizmoMode, scene3D.items.length]);

  const selectedItem = scene3D.items.find((it) => it.id === selectedId) || null;

  const handleCameraPreset = (presetKey: CameraPreset) => {
    const p = CAMERA_PRESETS[presetKey];
    camTransitionRef.current.pos.set(...p.pos);
    camTransitionRef.current.target.set(...p.target);
    camTransitionRef.current.active = true;
    requestRenderRef.current();
  };

  const handleCaptureSnapshot = () => {
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    const transform = transformRef.current;
    if (!renderer || !scene || !camera || !transform) return;

    const prevAttached = transform.object;
    transform.detach();
    renderer.render(scene, camera);
    const dataUrl = renderer.domElement.toDataURL('image/png');
    if (prevAttached) transform.attach(prevAttached);
    renderer.render(scene, camera);

    setSnapshot3DUrl(dataUrl);
    showToast('3D room snapshot captured for Before/After comparison.', 'success');
  };

  const handleSave3DScene = async () => {
    if (!activeDesign) {
      showToast('Generate or open a design in AI Studio first to persist to your account.', 'info');
      return;
    }
    setSaving(true);
    try {
      const renderer = rendererRef.current;
      const scene = sceneRef.current;
      const camera = cameraRef.current;
      const transform = transformRef.current;
      let snap: string | undefined;
      if (renderer && scene && camera && transform) {
        const prev = transform.object;
        transform.detach();
        renderer.render(scene, camera);
        snap = renderer.domElement.toDataURL('image/png');
        if (prev) transform.attach(prev);
        renderer.render(scene, camera);
        setSnapshot3DUrl(snap);
      }
      const res = await api.updateDesign(activeDesign.id, {
        scene_3d: scene3D,
        is_saved: 1,
        snapshotDataUrl: snap,
      });
      setActiveDesign(res.design);
      await refreshDesigns();
      showToast('3D scene configuration & snapshot saved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save 3D scene.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleFullscreen = async () => {
    const el = containerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      await el.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      await document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const handleAddFurniture = (type: Scene3DItem['type'], label: string) => {
    const newItem: Scene3DItem = {
      id: `item_${Date.now()}`,
      name: label,
      type,
      position: [0, 0, 0],
      rotationY: 0,
      scale: [1, 1, 1],
      color: '#D5CBBF',
      materialFinish: type === 'floor_lamp' ? 'brass' : type === 'coffee_table' ? 'travertine' : 'oak',
    };
    setScene3D((prev) => ({ ...prev, items: [...prev.items, newItem] }));
    setSelectedId(newItem.id);
    showToast(`Added ${label} to 3D room.`, 'info');
  };

  const handleDeleteSelected = () => {
    if (!selectedId) return;
    setScene3D((prev) => ({
      ...prev,
      items: prev.items.filter((it) => it.id !== selectedId),
    }));
    setSelectedId(null);
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full h-[calc(100vh-7.5rem)] min-h-[560px] rounded-xl overflow-hidden border border-[#E5DFD5] dark:border-[#2A2723] bg-[#E8E4DC]"
    >
      {/* Isolated WebGL Mount Container */}
      <div ref={mountRef} className="w-full h-full" />

      {webglLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#181715]/90 text-white p-6 text-center z-20">
          <p className="text-sm">WebGL rendering context paused. Restoring scene...</p>
        </div>
      )}

      {/* Minimal Top-Left Title & Top-Right Utility Actions */}
      <div className="absolute top-4 left-4 right-4 flex flex-wrap items-center justify-between gap-3 pointer-events-none z-10">
        <div className="px-4 py-2 rounded-lg bg-[#181715]/85 text-[#F5F2EC] border border-white/10 pointer-events-auto">
          <p className="text-[11px] text-[#C9A76C] font-medium">
            {activeDesign ? activeDesign.title : 'Interactive 3D Architectural Studio'}
          </p>
          <p className="text-xs font-mono-tabular">
            {(scene3D.roomWidthM / 0.3048).toFixed(1)} ft × {(scene3D.roomDepthM / 0.3048).toFixed(1)} ft ·{' '}
            {scene3D.items.length} pieces
          </p>
        </div>

        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            onClick={handleCaptureSnapshot}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#181715]/85 hover:bg-[#181715] text-[#F5F2EC] text-xs font-medium border border-white/15 cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5 text-[#C9A76C]" />
            <span>Snapshot to Compare</span>
          </button>
          <button
            onClick={handleSave3DScene}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#B08D57] hover:bg-[#9A7843] text-white text-xs font-semibold cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : 'Save 3D Scene'}</span>
          </button>
          <button
            onClick={handleToggleFullscreen}
            title="Toggle fullscreen"
            className="p-2 rounded-lg bg-[#181715]/85 hover:bg-[#181715] text-[#F5F2EC] border border-white/15 cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Collapsible Unified Bottom Control Dock (Zero backdrop-blur over WebGL, zero side occlusion) */}
      <div
        className={`absolute left-1/2 -translate-x-1/2 z-10 w-[min(940px,95%)] transition-transform duration-200 ${
          dockOpen ? 'bottom-4 translate-y-0' : 'bottom-4 translate-y-[calc(100%-34px)]'
        }`}
      >
        <div className="flex justify-center">
          <button
            onClick={() => setDockOpen((o) => !o)}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-t-lg bg-[#181715]/92 text-[#F5F2EC] text-[11px] font-medium border border-b-0 border-white/15 cursor-pointer"
          >
            {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            <span>{dockOpen ? 'Hide Controls (H)' : 'Show 3D Controls (H)'}</span>
          </button>
        </div>

        <div className="rounded-xl bg-[#181715]/92 text-[#F5F2EC] border border-white/15 p-4 shadow-2xl space-y-3">
          {/* Dock Navigation Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'gizmo' as const, label: 'Object & Gizmo', icon: Move },
                { id: 'room' as const, label: 'Walls & Flooring', icon: Palette },
                { id: 'lighting' as const, label: 'Lighting & Cameras', icon: Sun },
                { id: 'add' as const, label: 'Add Furniture', icon: Plus },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setDockTab(t.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    dockTab === t.id ? 'bg-[#C9A76C] text-[#121110]' : 'text-[#CFC8BC] hover:bg-white/10'
                  }`}
                >
                  <t.icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              ))}
            </div>

            <button
              onClick={() => setPage('compare')}
              className="text-[11px] text-[#C9A76C] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Before/After →
            </button>
          </div>

          {/* TAB: GIZMO & SELECTED FURNITURE */}
          {dockTab === 'gizmo' && (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={selectedId || ''}
                  onChange={(e) => setSelectedId(e.target.value || null)}
                  className="px-3 py-1.5 text-xs rounded-md bg-[#262420] border border-white/15 text-white"
                >
                  <option value="">Select piece in scene...</option>
                  {scene3D.items.map((it) => (
                    <option key={it.id} value={it.id}>
                      {it.name}
                    </option>
                  ))}
                </select>

                <div className="flex items-center bg-[#262420] rounded-md p-0.5 border border-white/10">
                  {[
                    { mode: 'translate' as const, label: 'Move', icon: Move },
                    { mode: 'rotate' as const, label: 'Rotate', icon: RotateCw },
                    { mode: 'scale' as const, label: 'Scale', icon: Scale },
                  ].map((m) => (
                    <button
                      key={m.mode}
                      onClick={() => setGizmoMode(m.mode)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] rounded cursor-pointer ${
                        gizmoMode === m.mode ? 'bg-[#C9A76C] text-[#121110] font-semibold' : 'text-[#CFC8BC]'
                      }`}
                    >
                      <m.icon className="w-3 h-3" />
                      <span>{m.label}</span>
                    </button>
                  ))}
                </div>

                {selectedItem && (
                  <button
                    onClick={handleDeleteSelected}
                    title="Remove selected furniture"
                    className="p-1.5 rounded-md bg-red-950/60 hover:bg-red-900/80 text-red-200 border border-red-700/40 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {selectedItem && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] text-[#A89F92]">Finish:</span>
                  {MATERIAL_SWATCHES.map((sw) => (
                    <button
                      key={sw.label}
                      title={sw.label}
                      onClick={() =>
                        setScene3D((prev) => ({
                          ...prev,
                          items: prev.items.map((it) =>
                            it.id === selectedItem.id ? { ...it, color: sw.color, materialFinish: sw.finish } : it
                          ),
                        }))
                      }
                      className={`w-5 h-5 rounded-full border cursor-pointer ${
                        selectedItem.color.toLowerCase() === sw.color.toLowerCase()
                          ? 'border-[#C9A76C] ring-2 ring-[#C9A76C]/50'
                          : 'border-white/30'
                      }`}
                      style={{ backgroundColor: sw.color }}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB: WALLS & FLOORING */}
          {dockTab === 'room' && (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] text-[#A89F92]">Wall Paint:</span>
                {WALL_SWATCHES.map((ws) => (
                  <button
                    key={ws.hex}
                    onClick={() => setScene3D((prev) => ({ ...prev, wallColor: ws.hex }))}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] border cursor-pointer ${
                      scene3D.wallColor === ws.hex ? 'border-[#C9A76C] bg-white/10' : 'border-white/15'
                    }`}
                  >
                    <span className="w-3 h-3 rounded-sm border border-white/20" style={{ backgroundColor: ws.hex }} />
                    <span>{ws.label}</span>
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[11px] text-[#A89F92]">Flooring:</span>
                <select
                  value={scene3D.floorMaterial}
                  onChange={(e) =>
                    setScene3D((prev) => ({ ...prev, floorMaterial: e.target.value as Scene3DConfig['floorMaterial'] }))
                  }
                  className="px-2.5 py-1.5 text-xs rounded-md bg-[#262420] border border-white/15 text-white"
                >
                  <option value="herringbone_oak">Herringbone Oak</option>
                  <option value="walnut_plank">Smoked Walnut Plank</option>
                  <option value="travertine_tile">Honed Travertine Tile</option>
                  <option value="terrazzo">Warm Terrazzo</option>
                  <option value="polished_concrete">Polished Microcement</option>
                </select>
              </div>
            </div>
          )}

          {/* TAB: LIGHTING & CAMERA ANGLES */}
          {dockTab === 'lighting' && (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-[#A89F92] mr-1">Lighting:</span>
                {[
                  { id: 'daylight' as const, label: 'Daylight' },
                  { id: 'golden_hour' as const, label: 'Golden Hour' },
                  { id: 'warm_evening' as const, label: 'Warm Evening' },
                  { id: 'gallery_crisp' as const, label: 'Gallery Crisp' },
                ].map((lp) => (
                  <button
                    key={lp.id}
                    onClick={() => setScene3D((prev) => ({ ...prev, lightingPreset: lp.id }))}
                    className={`px-2.5 py-1 rounded-md text-[11px] border cursor-pointer ${
                      scene3D.lightingPreset === lp.id
                        ? 'border-[#C9A76C] bg-[#C9A76C] text-[#121110] font-semibold'
                        : 'border-white/15 text-[#CFC8BC]'
                    }`}
                  >
                    {lp.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-[#A89F92] mr-1">Camera:</span>
                {(Object.keys(CAMERA_PRESETS) as CameraPreset[]).map((key) => (
                  <button
                    key={key}
                    onClick={() => handleCameraPreset(key)}
                    className="px-2.5 py-1 rounded-md text-[11px] bg-[#262420] hover:bg-[#35312B] border border-white/15 text-[#F5F2EC] cursor-pointer"
                  >
                    {CAMERA_PRESETS[key].label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* TAB: ADD FURNITURE */}
          {dockTab === 'add' && (
            <div className="flex flex-wrap items-center gap-2">
              {[
                { type: 'sofa' as const, label: 'Sofa' },
                { type: 'armchair' as const, label: 'Armchair' },
                { type: 'coffee_table' as const, label: 'Coffee Table' },
                { type: 'dining_table' as const, label: 'Dining Table' },
                { type: 'bed' as const, label: 'Platform Bed' },
                { type: 'wardrobe' as const, label: 'Wardrobe' },
                { type: 'study_desk' as const, label: 'Study Desk' },
                { type: 'cabinet' as const, label: 'Credenza' },
                { type: 'floor_lamp' as const, label: 'Floor Lamp' },
                { type: 'planter' as const, label: 'Olive Planter' },
                { type: 'rug' as const, label: 'Area Rug' },
              ].map((item) => (
                <button
                  key={item.type}
                  onClick={() => handleAddFurniture(item.type, item.label)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#262420] hover:bg-[#35312B] border border-white/15 text-[11px] cursor-pointer"
                >
                  <Plus className="w-3 h-3 text-[#C9A76C]" />
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
