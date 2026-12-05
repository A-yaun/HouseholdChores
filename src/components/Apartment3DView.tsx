import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  LogIn,
  LogOut,
  RotateCcw,
  Users,
} from 'lucide-react';
import {
  ChoreItem,
  RoomId,
  RoomOccupancyState,
  Roommate,
} from '../types/chore';
import { ROOM_DEFINITIONS, ROOM_MAP } from '../data/seedData';
import { summarizeRoomProgress } from '../utils/choreEngine';
import { createApartmentTextures } from '../three/proceduralTextures';
import { ApartmentSceneObjects, buildApartmentScene } from '../three/apartmentModels';

interface Apartment3DViewProps {
  chores: ChoreItem[];
  members: Roommate[];
  activeMemberId: string;
  occupancy: Record<RoomId, RoomOccupancyState>;
  isDark: boolean;
  onCompleteChore: (choreId: string) => void;
  onToggleRoomOccupancy: (roomId: RoomId, activityText?: string) => void;
  onOpenAddChoreForRoom: (roomId: RoomId) => void;
}

const OVERVIEW_CAM_POS = new THREE.Vector3(0.4, 10.6, 12.2);
const OVERVIEW_CAM_TARGET = new THREE.Vector3(0.1, 0.3, 0.2);

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function getStatusColorHex(percent: number, overdue: number): number {
  if (overdue > 0) return 0xdc2626; // Crimson overdue
  if (percent >= 100) return 0x16a34a; // Emerald clean
  if (percent >= 50) return 0x2563eb; // Royal blue in progress
  return 0xd97706; // Amber needs attention
}

export const Apartment3DView: React.FC<Apartment3DViewProps> = ({
  chores,
  members,
  activeMemberId,
  occupancy,
  isDark,
  onCompleteChore,
  onToggleRoomOccupancy,
  onOpenAddChoreForRoom,
}) => {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const [selectedRoomId, setSelectedRoomId] = useState<RoomId | null>('kitchen');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [activityInput, setActivityInput] = useState('');
  const [webglError, setWebglError] = useState<string | null>(null);

  const roomProgress = useMemo(() => summarizeRoomProgress(chores), [chores]);

  // Refs synced to Three.js without tearing down WebGL context
  const selectedRoomRef = useRef<RoomId | null>(selectedRoomId);
  const hoveredRoomRef = useRef<RoomId | null>(null);
  const occupancyRef = useRef(occupancy);
  const progressRef = useRef(roomProgress);
  const isDarkRef = useRef(isDark);
  const triggerRenderRef = useRef<() => void>(() => {});
  const setCameraTargetRef = useRef<(roomId: RoomId | null) => void>(() => {});
  const syncSceneVisualsRef = useRef<() => void>(() => {});

  selectedRoomRef.current = selectedRoomId;
  occupancyRef.current = occupancy;
  progressRef.current = roomProgress;
  isDarkRef.current = isDark;

  // Mount Three.js scene once
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true,
      });
    } catch {
      setWebglError('WebGL is unavailable in this browser. Use the room controls below.');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    let lastW = Math.max(container.clientWidth, 320);
    let lastH = Math.max(container.clientHeight, 320);
    renderer.setSize(lastW, lastH);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const bgHex = isDarkRef.current ? 0x0b1120 : 0xe8eff7;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.Fog(bgHex, 22, 42);

    // Mandatory studio environment reflections (on every device)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmrem.dispose();
    renderer.setRenderTarget(null);

    const camera = new THREE.PerspectiveCamera(38, lastW / lastH, 0.1, 100);
    camera.position.copy(OVERVIEW_CAM_POS);
    camera.lookAt(OVERVIEW_CAM_TARGET);

    // 3-Point Warm/Cool Studio Lighting Rig
    const hemiLight = new THREE.HemisphereLight(
      isDarkRef.current ? 0x94a3b8 : 0xdbeafe,
      isDarkRef.current ? 0x1e293b : 0xb8a99a,
      isDarkRef.current ? 0.65 : 0.95,
    );
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff5e4, isDarkRef.current ? 1.15 : 1.75);
    keyLight.position.set(9, 14, 8);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -9;
    keyLight.shadow.camera.right = 9;
    keyLight.shadow.camera.top = 9;
    keyLight.shadow.camera.bottom = -9;
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 32;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, isDarkRef.current ? 0.75 : 0.45);
    rimLight.position.set(-10, 8, -9);
    scene.add(rimLight);

    // Build procedural textures & apartment geometry
    const textures = createApartmentTextures(renderer.capabilities.getMaxAnisotropy());
    const apartment: ApartmentSceneObjects = buildApartmentScene(textures, isDarkRef.current);
    scene.add(apartment.root);

    // OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(OVERVIEW_CAM_TARGET);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 5.5;
    controls.maxDistance = 21;
    controls.maxPolarAngle = Math.PI / 2.25;
    controls.minPolarAngle = 0.25;
    controls.update();

    // Scratch vectors outside render loop (zero GC)
    const desiredCamPos = OVERVIEW_CAM_POS.clone();
    const desiredTarget = OVERVIEW_CAM_TARGET.clone();
    let isTransitioning = false;
    let disposed = false;

    // On-demand coalesced rendering with software-WebGL fence pacing
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let lastTickMs = performance.now();

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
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
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;

        const now = performance.now();
        const delta = Math.min((now - lastTickMs) / 1000, 0.1);
        lastTickMs = now;

        if (isTransitioning) {
          const step = isSoftwareGl ? 0.35 : 1 - Math.exp(-6.5 * delta);
          camera.position.lerp(desiredCamPos, step);
          controls.target.lerp(desiredTarget, step);
          if (
            camera.position.distanceTo(desiredCamPos) < 0.04 &&
            controls.target.distanceTo(desiredTarget) < 0.04
          ) {
            camera.position.copy(desiredCamPos);
            controls.target.copy(desiredTarget);
            isTransitioning = false;
          } else {
            renderDirty = true;
          }
        }

        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty && !disposed) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    function syncSceneVisuals() {
      const dark = isDarkRef.current;
      const nextBg = dark ? 0x0b1120 : 0xedf2f8;
      if (scene.background instanceof THREE.Color) {
        scene.background.setHex(nextBg);
      }
      if (scene.fog instanceof THREE.Fog) {
        scene.fog.color.setHex(nextBg);
      }
      hemiLight.color.setHex(dark ? 0x94a3b8 : 0xdbeafe);
      hemiLight.groundColor.setHex(dark ? 0x1e293b : 0xb8a99a);
      hemiLight.intensity = dark ? 0.65 : 0.95;
      keyLight.intensity = dark ? 1.15 : 1.75;
      rimLight.intensity = dark ? 0.75 : 0.45;
      apartment.wallMaterial.color.setHex(dark ? 0x263245 : 0xf6f8fb);
      apartment.plinthMaterial.color.setHex(dark ? 0x1e293b : 0xdbe2ec);
      apartment.warmLampLights[0].intensity = dark ? 1.9 : 0.45;
      apartment.warmLampLights[1].intensity = dark ? 1.5 : 0.35;

      const prog = progressRef.current;
      const occ = occupancyRef.current;
      const selected = selectedRoomRef.current;
      const hovered = hoveredRoomRef.current;

      for (const def of ROOM_DEFINITIONS) {
        const handle = apartment.roomHandles[def.id];
        const roomStat = prog[def.id];
        const roomOcc = occ[def.id];

        // Update room completion beacon color & scale
        const statusHex = getStatusColorHex(roomStat.percent, roomStat.overdue);
        handle.progressArcMaterial.color.setHex(statusHex);
        handle.progressArcMaterial.emissive.setHex(statusHex);
        handle.beaconMaterial.color.setHex(statusHex);
        handle.beaconMaterial.emissive.setHex(statusHex);
        const arcScale = 0.72 + (roomStat.percent / 100) * 0.35;
        handle.progressArcMesh.scale.setScalar(arcScale);

        // Selection / hover floor highlight
        const fMat = handle.highlightFrame.material as THREE.MeshBasicMaterial;
        if (selected === def.id) {
          fMat.opacity = 0.24;
        } else if (hovered === def.id) {
          fMat.opacity = 0.13;
        } else {
          fMat.opacity = 0.0;
        }

        // Real-time roommate occupancy avatar visibility & tint
        if (roomOcc && roomOcc.occupied) {
          handle.avatarGroup.visible = true;
          const colorStr = roomOcc.occupantColor || '#2563EB';
          handle.avatarShirtMaterial.color.set(colorStr);
          handle.avatarRingMaterial.color.set(colorStr);
          handle.avatarRingMaterial.emissive.set(colorStr);
        } else {
          handle.avatarGroup.visible = false;
        }
      }

      requestRender();
    }

    triggerRenderRef.current = requestRender;
    syncSceneVisualsRef.current = syncSceneVisuals;
    setCameraTargetRef.current = (roomId: RoomId | null) => {
      if (!roomId) {
        desiredCamPos.copy(OVERVIEW_CAM_POS);
        desiredTarget.copy(OVERVIEW_CAM_TARGET);
      } else {
        const def = ROOM_MAP[roomId];
        desiredCamPos.set(...def.cameraPosition);
        desiredTarget.set(...def.cameraTarget);
      }
      isTransitioning = true;
      lastTickMs = performance.now();
      requestRender();
    };

    // Cancel scripted transition when user manually orbits
    const onControlStart = () => {
      isTransitioning = false;
    };
    const onControlChange = () => {
      requestRender();
    };
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('change', onControlChange);

    // Raycasting on dedicated layer 1 (hitBoxes only)
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };
    let lastHoverCheck = 0;

    const updatePointer = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (ev: PointerEvent) => {
      pointerDownPos = { x: ev.clientX, y: ev.clientY };
    };

    const onPointerUp = (ev: PointerEvent) => {
      const dist = Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y);
      if (dist > 6) return; // User dragged to orbit
      updatePointer(ev);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(apartment.hitBoxes, false);
      if (hits.length > 0) {
        const hitRoom = hits[0].object.userData.roomId as RoomId;
        setSelectedRoomId(hitRoom);
        setCameraTargetRef.current(hitRoom);
      }
    };

    const onPointerMove = (ev: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverCheck < 65) return;
      lastHoverCheck = now;
      updatePointer(ev);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(apartment.hitBoxes, false);
      const nextHover = hits.length > 0 ? (hits[0].object.userData.roomId as RoomId) : null;
      if (nextHover !== hoveredRoomRef.current) {
        hoveredRoomRef.current = nextHover;
        renderer.domElement.style.cursor = nextHover ? 'pointer' : 'grab';
        syncSceneVisuals();
      }
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('3D graphics context was paused. Reload or click a room tab to resume.');
    };
    const onContextRestored = () => {
      setWebglError(null);
      syncSceneVisuals();
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    // ResizeObserver for crisp responsive viewport (skip no-op calls that wipe drawing buffer)
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry || disposed) return;
      const w = Math.max(Math.floor(entry.contentRect.width), 280);
      const h = Math.max(Math.floor(entry.contentRect.height), 260);
      if (w === lastW && h === lastH) return;
      lastW = w;
      lastH = h;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    resizeObserver.observe(container);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    syncSceneVisuals();
    controls.update();
    renderer.render(scene, camera);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('change', onControlChange);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      apartment.dispose();
      textures.dispose();
      envRT.dispose();
      renderer.dispose();
    };
  }, []);

  // Re-sync 3D visuals whenever chores, occupancy, dark mode, or selected room changes
  useEffect(() => {
    syncSceneVisualsRef.current();
  }, [chores, occupancy, isDark, selectedRoomId]);

  const activeMember = members.find((m) => m.id === activeMemberId) ?? members[0];
  const selectedRoomDef = selectedRoomId ? ROOM_MAP[selectedRoomId] : null;
  const selectedRoomChores = selectedRoomId
    ? chores.filter((c) => c.roomId === selectedRoomId)
    : [];
  const selectedRoomOcc = selectedRoomId ? occupancy[selectedRoomId] : null;
  const selectedRoomStats = selectedRoomId ? roomProgress[selectedRoomId] : null;
  const isCurrentUserInRoom =
    selectedRoomOcc?.occupied && selectedRoomOcc.occupantId === activeMember?.id;

  const occupiedCount = Object.values(occupancy).filter((o) => o.occupied).length;

  const handleSelectRoom = (roomId: RoomId | null) => {
    setSelectedRoomId(roomId);
    setCameraTargetRef.current(roomId);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
      {/* 3D Interactive Floor Plan Viewport */}
      <div className="lg:col-span-8 relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 min-h-[440px] lg:min-h-[580px] flex flex-col">
        {/* Top-left minimal viewport title (no backdrop-blur over WebGL) */}
        <div className="absolute top-4 left-4 z-10 pointer-events-none flex items-center gap-3">
          <div className="px-3.5 py-2 rounded-xl bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-800">
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 leading-tight">
              Interactive 3D Floor Plan
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
              {occupiedCount} of 5 rooms occupied · Drag to orbit · Click any room
            </p>
          </div>
        </div>

        {/* Dedicated isolated mount div for Three.js canvas */}
        {webglError ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">{webglError}</p>
          </div>
        ) : (
          <div
            ref={canvasMountRef}
            data-testid="apartment-3d-canvas"
            data-selected-room={selectedRoomId ?? 'overview'}
            data-occupied-count={occupiedCount}
            className="w-full h-full flex-1 min-h-[440px] lg:min-h-[580px]"
          />
        )}

        {/* Collapsible Bottom Control Dock (Zero Mid-Screen Occlusion) */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 w-[min(94%,680px)] flex flex-col items-center pointer-events-none">
          <button
            type="button"
            onClick={() => setDockCollapsed((c) => !c)}
            aria-label={dockCollapsed ? 'Show 3D room controls' : 'Hide 3D room controls'}
            className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span className="whitespace-nowrap">{dockCollapsed ? 'Show Controls' : 'Hide Controls'}</span>
          </button>

          {!dockCollapsed && (
            <div className="pointer-events-auto w-full rounded-xl bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-800 p-2 flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex items-center gap-1 flex-wrap">
                <button
                  type="button"
                  onClick={() => handleSelectRoom(null)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    selectedRoomId === null
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  Overview
                </button>
                {ROOM_DEFINITIONS.map((room) => {
                  const stat = roomProgress[room.id];
                  const occ = occupancy[room.id];
                  const isActive = selectedRoomId === room.id;
                  return (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => handleSelectRoom(room.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span>{room.shortLabel}</span>
                      <span
                        className={`text-[11px] font-mono tabular-nums ${
                          isActive ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {stat.percent}%
                      </span>
                      {occ.occupied && (
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: occ.occupantColor || '#2563EB' }}
                          title={`${occ.occupantName} is in ${room.name}`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => handleSelectRoom(null)}
                aria-label="Reset camera view"
                className="p-1.5 rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                title="Reset Camera"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Side Architectural Room Inspector (Outside WebGL canvas so 3D viewport stays 100% clear) */}
      <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-5">
        {selectedRoomDef && selectedRoomStats && selectedRoomOcc ? (
          <>
            <div className="space-y-5">
              {/* Room Header */}
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Selected Room
                  </p>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                    {selectedRoomDef.name}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {selectedRoomDef.description}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {selectedRoomStats.percent}%
                  </span>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {selectedRoomStats.completed}/{selectedRoomStats.total} done
                  </p>
                </div>
              </div>

              {/* Real-Time Room Occupancy Control */}
              <div className="space-y-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    Room Occupancy
                  </span>
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    {selectedRoomOcc.occupied ? `Occupied by ${selectedRoomOcc.occupantName}` : 'Available now'}
                  </span>
                </div>

                {selectedRoomOcc.occupied && (
                  <div className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800/70 rounded-xl px-3 py-2.5">
                    <span
                      className="w-7 h-7 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0"
                      style={{ backgroundColor: selectedRoomOcc.occupantColor || '#2563EB' }}
                    >
                      {selectedRoomOcc.occupantName.slice(0, 1).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="font-medium truncate">{selectedRoomOcc.occupantName}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {selectedRoomOcc.activity || 'Working on room chores'}
                      </p>
                    </div>
                  </div>
                )}

                <div className="flex gap-2">
                  {!isCurrentUserInRoom && (
                    <input
                      type="text"
                      value={activityInput}
                      onChange={(e) => setActivityInput(e.target.value)}
                      placeholder="Optional activity (e.g. Wiping counters)"
                      maxLength={80}
                      aria-label="Room activity note"
                      className="flex-1 min-w-0 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      onToggleRoomOccupancy(
                        selectedRoomDef.id,
                        activityInput.trim() || `Checked in to ${selectedRoomDef.name}`,
                      );
                      setActivityInput('');
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      isCurrentUserInRoom
                        ? 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 w-full'
                        : 'bg-blue-600 text-white hover:bg-blue-700'
                    }`}
                  >
                    {isCurrentUserInRoom ? (
                      <>
                        <LogOut className="w-3.5 h-3.5" />
                        Leave {selectedRoomDef.shortLabel}
                      </>
                    ) : (
                      <>
                        <LogIn className="w-3.5 h-3.5" />
                        Check In ({activeMember?.name ?? 'Me'})
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Chores in Selected Room */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Chores in {selectedRoomDef.name}
                  </h3>
                  <button
                    type="button"
                    onClick={() => onOpenAddChoreForRoom(selectedRoomDef.id)}
                    className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    + Add to room
                  </button>
                </div>

                {selectedRoomChores.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                    No active chores assigned to this room.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                    {selectedRoomChores.map((chore) => {
                      const assignee = members.find((m) => m.id === chore.assigneeId);
                      const isDone = chore.status === 'completed';
                      return (
                        <li
                          key={chore.id}
                          className="py-2.5 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p
                              className={`text-sm font-medium truncate ${
                                isDone
                                  ? 'line-through text-slate-400 dark:text-slate-500'
                                  : 'text-slate-900 dark:text-slate-100'
                              }`}
                            >
                              {chore.title}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                              {assignee?.name ?? 'Unassigned'} · {chore.priority} priority · +{chore.points} pts
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={isDone}
                            onClick={() => onCompleteChore(chore.id)}
                            aria-label={`Mark ${chore.title} done`}
                            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                              isDone
                                ? 'bg-emerald-600 text-white cursor-default'
                                : 'border border-slate-300 dark:border-slate-700 text-slate-400 hover:border-blue-600 hover:text-blue-600 cursor-pointer'
                            }`}
                          >
                            <Check className="w-4 h-4" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>

            {/* Room Color Legend */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
              <span>Ring status:</span>
              <span className="text-emerald-600 dark:text-emerald-400 font-medium">Green 100%</span>
              <span className="text-blue-600 dark:text-blue-400 font-medium">Blue Active</span>
              <span className="text-amber-600 dark:text-amber-400 font-medium">Amber &lt;50%</span>
              <span className="text-red-600 dark:text-red-400 font-medium">Red Overdue</span>
            </div>
          </>
        ) : (
          /* Overview Summary when no single room is focused */
          <div className="space-y-4">
            <div className="pb-3 border-b border-slate-200 dark:border-slate-800">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Apartment Overview
              </p>
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                All 5 Rooms Live
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Click any room in the 3D scene or select one below to inspect tasks and live presence.
              </p>
            </div>
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {ROOM_DEFINITIONS.map((room) => {
                const stat = roomProgress[room.id];
                const occ = occupancy[room.id];
                return (
                  <li key={room.id} className="py-3">
                    <button
                      type="button"
                      onClick={() => handleSelectRoom(room.id)}
                      className="w-full flex items-center justify-between gap-3 text-left group cursor-pointer"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                          {room.name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {occ.occupied ? `${occ.occupantName} · ${occ.activity || 'Present'}` : 'Vacant'}
                        </p>
                      </div>
                      <span className="text-sm font-mono font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                        {stat.percent}%
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
};
