import { useEffect, useRef, useState } from 'react';
import {
  Box,
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { PART_INSPECT_CATALOG, SCENARIO_MAP } from '../data/repairScenarios';
import { MotorcycleScene } from '../engine/MotorcycleScene';
import type {
  MotorcycleModel,
  PartInspectInfo,
  ScenarioId,
  StepPhase,
} from '../types/repair';

interface Viewport3DProps {
  motorcycle: MotorcycleModel;
  scenarioId: ScenarioId | null;
  stepIndex: number;
  isPlaying: boolean;
  xrayEnabled: boolean;
  customGlbFile: { name: string; url: string } | null;
  onTogglePlay: () => void;
  onStepChange: (index: number) => void;
  onToggleXray: () => void;
  onResetAll: () => void;
  onAskAboutPart: (part: PartInspectInfo) => void;
  onClearCustomGlb: () => void;
  onCustomGlbLoaded?: (info: { name: string; meshCount: number }) => void;
  onCustomGlbError?: (errMessage: string) => void;
}

const PHASE_BADGE: Record<
  StepPhase,
  { label: string; className: string }
> = {
  idle: {
    label: 'MODE UTUH',
    className: 'bg-slate-800/90 text-slate-200 border-slate-600/60',
  },
  diagnose: {
    label: 'DIAGNOSA AREA',
    className: 'bg-sky-500/20 text-sky-300 border-sky-400/40',
  },
  disassemble: {
    label: 'BONGKAR KOMPONEN',
    className: 'bg-amber-500/20 text-amber-300 border-amber-400/40',
  },
  replace: {
    label: 'GANTI PART BARU',
    className: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40',
  },
  reassemble: {
    label: 'PASANG KEMBALI',
    className: 'bg-indigo-500/20 text-indigo-300 border-indigo-400/40',
  },
  complete: {
    label: 'PERBAIKAN SELESAI · UTUH',
    className: 'bg-emerald-500/25 text-emerald-200 border-emerald-400/60',
  },
};

export function Viewport3D({
  motorcycle,
  scenarioId,
  stepIndex,
  isPlaying,
  xrayEnabled,
  customGlbFile,
  onTogglePlay,
  onStepChange,
  onToggleXray,
  onResetAll,
  onAskAboutPart,
  onClearCustomGlb,
  onCustomGlbLoaded,
  onCustomGlbError,
}: Viewport3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<MotorcycleScene | null>(null);
  const [hoveredPartId, setHoveredPartId] = useState<string | null>(null);
  const [selectedPart, setSelectedPart] = useState<PartInspectInfo | null>(null);
  const [customMeshNames, setCustomMeshNames] = useState<string[]>([]);
  const [selectedCustomMesh, setSelectedCustomMesh] = useState<string | null>(null);
  const [hiddenCustomMeshes, setHiddenCustomMeshes] = useState<string[]>([]);
  const [customExplode, setCustomExplode] = useState<number>(0);
  const [loadingCustomGlb, setLoadingCustomGlb] = useState<boolean>(false);

  const scenario = scenarioId ? SCENARIO_MAP[scenarioId] : null;
  const activeStep = scenario ? scenario.steps[stepIndex] : null;
  const phaseStyle = PHASE_BADGE[activeStep?.phase ?? 'idle'];

  // Initialize Three.js scene once
  useEffect(() => {
    if (!containerRef.current) return;
    const scene = new MotorcycleScene(containerRef.current, motorcycle, {
      onPartHover: (partId) => setHoveredPartId(partId),
      onPartSelected: (partId) => {
        const info = PART_INSPECT_CATALOG[partId];
        if (info) setSelectedPart(info);
      },
      onCustomMeshSelected: (meshName) => {
        setSelectedCustomMesh(meshName);
      },
    });
    sceneRef.current = scene;

    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load or clear external .GLB/.GLTF model
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    if (!customGlbFile) {
      scene.clearCustomGLB(true);
      setCustomMeshNames([]);
      setSelectedCustomMesh(null);
      setHiddenCustomMeshes([]);
      setCustomExplode(0);
      setLoadingCustomGlb(false);
      return;
    }

    let cancelled = false;
    setLoadingCustomGlb(true);
    setSelectedPart(null);
    setSelectedCustomMesh(null);
    setHiddenCustomMeshes([]);
    setCustomExplode(0);

    scene
      .loadCustomGLB(customGlbFile.url)
      .then(({ meshNames }) => {
        if (cancelled) return;
        setCustomMeshNames(meshNames);
        setLoadingCustomGlb(false);
        onCustomGlbLoaded?.({ name: customGlbFile.name, meshCount: meshNames.length });
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadingCustomGlb(false);
        onCustomGlbError?.(
          err instanceof Error ? err.message : 'Gagal memuat file .glb/.gltf'
        );
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customGlbFile]);

  // Sync custom explode slider
  useEffect(() => {
    sceneRef.current?.setCustomExplode(customExplode / 100);
  }, [customExplode]);

  // Update motorcycle paint/scale/visor whenever model changes
  useEffect(() => {
    sceneRef.current?.applyMotorcycleStyle(motorcycle);
  }, [motorcycle]);

  // Update X-ray mode
  useEffect(() => {
    sceneRef.current?.setXray(xrayEnabled);
  }, [xrayEnabled]);

  // Update 3D disassembly/replacement state whenever scenario or step changes
  useEffect(() => {
    if (!sceneRef.current) return;
    if (!scenario || !activeStep) {
      sceneRef.current.applyRepairState(null, 0, {
        cameraFocus: 'overview',
        highlightedParts: [],
        faultParts: [],
        newParts: [],
      });
      return;
    }

    sceneRef.current.applyRepairState(scenario.id, stepIndex, {
      cameraFocus: activeStep.cameraFocus,
      highlightedParts: activeStep.highlightedParts,
      faultParts: activeStep.faultParts,
      newParts: activeStep.newParts,
    });
  }, [scenario, activeStep, stepIndex]);

  const hoveredInfo = hoveredPartId ? PART_INSPECT_CATALOG[hoveredPartId] : null;

  return (
    <div className="relative flex-1 h-full overflow-hidden bg-slate-950 select-none">
      {/* Three.js WebGL Mount */}
      <div ref={containerRef} className="w-full h-full" />

      {/* Top-Left HUD: Active Bike or Custom CAD Model & Phase Status */}
      <div className="pointer-events-none absolute top-4 left-4 flex flex-col gap-2 max-w-md">
        <div className="pointer-events-auto inline-flex items-center gap-2.5 rounded-xl border border-slate-700/70 bg-slate-900/80 px-3.5 py-2 backdrop-blur-md shadow-lg">
          <span
            className="h-2.5 w-2.5 rounded-full shrink-0"
            style={{
              backgroundColor: customGlbFile ? '#38bdf8' : motorcycle.badgeColor,
            }}
          />
          <div className="leading-tight min-w-0">
            <div className="text-xs font-semibold text-white truncate">
              {customGlbFile ? customGlbFile.name : motorcycle.name}
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              {customGlbFile
                ? `${customMeshNames.length} sub-mesh terdeteksi · Explode & Inspeksi 3D`
                : motorcycle.engineSpec}
            </div>
          </div>
          <span
            className={`ml-2 shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-bold tracking-wider ${
              customGlbFile
                ? 'bg-sky-500/20 text-sky-200 border-sky-400/50'
                : phaseStyle.className
            }`}
          >
            {customGlbFile ? 'MODEL CAD .GLB' : phaseStyle.label}
          </span>
        </div>

        {/* Color Legend Pill */}
        <div className="inline-flex flex-wrap items-center gap-3 rounded-lg border border-slate-800/80 bg-slate-900/65 px-3 py-1.5 text-[11px] text-slate-300 backdrop-blur-md w-fit">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-sky-400 shadow-[0_0_8px_#38bdf8]" />
            Area Fokus
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-red-500 shadow-[0_0_8px_#ef4444]" />
            Part Rusak / Aus
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
            Part Pengganti Baru
          </span>
        </div>
      </div>

      {/* Top-Right HUD: Quick 3D Camera & X-Ray Controls */}
      <div className="absolute top-4 right-4 flex items-center gap-2">
        <button
          onClick={onToggleXray}
          title="Mode X-Ray Transparan"
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium backdrop-blur-md transition cursor-pointer ${
            xrayEnabled
              ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-200 shadow-[0_0_16px_rgba(6,182,212,0.25)]'
              : 'border-slate-700/80 bg-slate-900/80 text-slate-200 hover:border-slate-500 hover:bg-slate-800/90'
          }`}
        >
          <Eye className="w-3.5 h-3.5" />
          <span>{xrayEnabled ? 'X-Ray Aktif' : 'X-Ray'}</span>
        </button>

        <button
          onClick={() => sceneRef.current?.focusCamera('overview')}
          title="Reset Sudut Kamera"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/80 px-3 py-2 text-xs font-medium text-slate-200 backdrop-blur-md transition hover:border-slate-500 hover:bg-slate-800/90 cursor-pointer"
        >
          <Camera className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Kamera Penuh</span>
        </button>

        <button
          onClick={onResetAll}
          title="Kembalikan Motor Utuh"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/80 px-3 py-2 text-xs font-medium text-slate-200 backdrop-blur-md transition hover:border-slate-500 hover:bg-slate-800/90 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Reset Utuh</span>
        </button>
      </div>

      {/* Hover Tooltip Pill */}
      {hoveredInfo && !selectedPart && (
        <div className="pointer-events-none absolute top-20 left-1/2 -translate-x-1/2 rounded-full border border-sky-500/40 bg-slate-900/85 px-3.5 py-1 text-xs text-sky-200 backdrop-blur-md shadow-lg">
          <span className="font-semibold">{hoveredInfo.name}</span>
          <span className="text-slate-400"> — Klik untuk inspeksi</span>
        </div>
      )}

      {/* Selected Part Inspection Popover */}
      {selectedPart && (
        <div className="absolute top-20 right-4 w-72 rounded-2xl border border-sky-500/40 bg-slate-900/92 p-4 backdrop-blur-lg shadow-2xl">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-sky-400">
                {selectedPart.category}
              </div>
              <h4 className="text-sm font-bold text-white mt-0.5">
                {selectedPart.name}
              </h4>
            </div>
            <button
              onClick={() => setSelectedPart(null)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-300">
            {selectedPart.description}
          </p>
          {selectedPart.relatedScenarioId && (
            <button
              onClick={() => {
                onAskAboutPart(selectedPart);
                setSelectedPart(null);
              }}
              className="mt-3 w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 px-3 py-2 text-xs font-semibold text-slate-950 transition cursor-pointer"
            >
              <Wrench className="w-3.5 h-3.5" />
              Simulasikan Perbaikan Part Ini
            </button>
          )}
        </div>
      )}

      {/* Selected Custom .GLB Mesh Inspector Popover */}
      {customGlbFile && selectedCustomMesh && (
        <div className="absolute top-20 right-4 w-72 rounded-2xl border border-emerald-500/40 bg-slate-900/92 p-4 backdrop-blur-lg shadow-2xl">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                Node Mesh .GLB Terdeteksi
              </div>
              <h4 className="text-sm font-bold text-white mt-0.5 break-all">
                {selectedCustomMesh}
              </h4>
            </div>
            <button
              onClick={() => setSelectedCustomMesh(null)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="mt-2 text-xs text-slate-300 leading-relaxed">
            Sembunyikan komponen ini untuk melihat bagian di balik bodi/casing model 3D Anda.
          </p>
          <button
            onClick={() => {
              sceneRef.current?.setCustomMeshVisible(selectedCustomMesh, false);
              setHiddenCustomMeshes((prev) =>
                prev.includes(selectedCustomMesh) ? prev : [...prev, selectedCustomMesh]
              );
              setSelectedCustomMesh(null);
            }}
            className="mt-3 w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 px-3 py-2 text-xs font-semibold text-slate-950 transition cursor-pointer"
          >
            <EyeOff className="w-3.5 h-3.5" />
            Lepas / Sembunyikan Part Ini
          </button>
        </div>
      )}

      {/* Loading Indicator for External .GLB */}
      {loadingCustomGlb && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm">
          <div className="rounded-2xl border border-cyan-500/40 bg-slate-900 px-5 py-3.5 text-xs font-semibold text-cyan-200 shadow-2xl">
            Memuat & mengoptimalkan model 3D (.glb)...
          </div>
        </div>
      )}

      {/* Bottom Interactive Step & Playback Controller */}
      <div className="absolute bottom-4 left-4 right-4">
        {customGlbFile ? (
          <div className="mx-auto max-w-3xl rounded-2xl border border-emerald-500/40 bg-slate-900/90 p-3.5 backdrop-blur-xl shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <Box className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="text-xs font-bold text-white truncate">
                  Model Kustom: {customGlbFile.name}
                </span>
                <span className="rounded-md bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                  {customMeshNames.length} Sub-Mesh
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                {hiddenCustomMeshes.length > 0 && (
                  <button
                    onClick={() => {
                      sceneRef.current?.showAllCustomMeshes();
                      setHiddenCustomMeshes([]);
                    }}
                    className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-medium text-amber-200 hover:bg-amber-500/25 cursor-pointer"
                  >
                    Tampilkan Semua ({hiddenCustomMeshes.length} dilepas)
                  </button>
                )}
                <button
                  onClick={onClearCustomGlb}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-cyan-400/50 hover:text-white cursor-pointer"
                >
                  Kembali ke Simulasi Bawaan
                </button>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5 text-xs text-slate-300 shrink-0">
                <SlidersHorizontal className="w-3.5 h-3.5 text-cyan-400" />
                <span>Bongkar / Explode:</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={customExplode}
                onChange={(e) => setCustomExplode(Number(e.target.value))}
                className="flex-1 accent-cyan-400 cursor-pointer"
              />
              <span className="w-10 text-right font-mono text-xs font-semibold text-cyan-300">
                {customExplode}%
              </span>
            </div>
            <p className="mt-1.5 text-[11px] text-slate-400">
              Tip: Klik bagian mana pun pada model `.glb` untuk melihat nama mesh-nya dan menyembunyikannya satu per satu.
            </p>
          </div>
        ) : scenario && activeStep ? (
          <div className="mx-auto max-w-3xl rounded-2xl border border-slate-700/80 bg-slate-900/88 p-3.5 backdrop-blur-xl shadow-2xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-2 min-w-0">
                {activeStep.phase === 'complete' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <Sparkles className="w-4 h-4 text-sky-400 shrink-0" />
                )}
                <span className="text-xs font-bold text-white truncate">
                  Langkah {stepIndex}/{scenario.steps.length - 1}: {activeStep.title}
                </span>
              </div>

              {/* Playback Transport Buttons */}
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => onStepChange(Math.max(0, stepIndex - 1))}
                  disabled={stepIndex === 0}
                  className="rounded-lg border border-slate-700 bg-slate-800/90 p-1.5 text-slate-200 hover:bg-slate-700 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                  title="Langkah Sebelumnya"
                >
                  <SkipBack className="w-3.5 h-3.5" />
                </button>

                <button
                  onClick={onTogglePlay}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    isPlaying
                      ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                      : 'bg-cyan-400 text-slate-950 hover:bg-cyan-300'
                  }`}
                >
                  {isPlaying ? (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      Jeda
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      {stepIndex === scenario.steps.length - 1
                        ? 'Putar Ulang'
                        : 'Auto-Play'}
                    </>
                  )}
                </button>

                <button
                  onClick={() =>
                    onStepChange(Math.min(scenario.steps.length - 1, stepIndex + 1))
                  }
                  disabled={stepIndex === scenario.steps.length - 1}
                  className="rounded-lg border border-slate-700 bg-slate-800/90 p-1.5 text-slate-200 hover:bg-slate-700 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                  title="Langkah Berikutnya"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Description & Mechanic Tip */}
            <p className="text-xs text-slate-300 leading-relaxed">
              {activeStep.description}
            </p>
            <div className="mt-1.5 flex items-start gap-1.5 text-[11px] text-amber-300/90">
              <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{activeStep.mechanicTip}</span>
            </div>

            {/* Interactive Stepper Bar */}
            <div className="mt-3 grid grid-cols-7 gap-1.5">
              {scenario.steps.map((s) => {
                const isActive = s.index === stepIndex;
                const isDone = s.index < stepIndex;
                return (
                  <button
                    key={s.index}
                    onClick={() => onStepChange(s.index)}
                    title={`Langkah ${s.index}: ${s.title}`}
                    className="group flex flex-col items-center gap-1 cursor-pointer"
                  >
                    <div
                      className={`h-1.5 w-full rounded-full transition-all ${
                        isActive
                          ? s.phase === 'replace' || s.phase === 'complete'
                            ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
                            : 'bg-cyan-400 shadow-[0_0_8px_#22d3ee]'
                          : isDone
                            ? 'bg-sky-600/80'
                            : 'bg-slate-700 group-hover:bg-slate-600'
                      }`}
                    />
                    <span
                      className={`text-[10px] font-medium ${
                        isActive ? 'text-white' : 'text-slate-500 group-hover:text-slate-300'
                      }`}
                    >
                      {s.index === 0
                        ? 'Utuh'
                        : s.index === 5
                          ? 'Ganti'
                          : s.index === 6
                            ? 'Rakit'
                            : `Step ${s.index}`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="mx-auto w-fit rounded-xl border border-slate-800 bg-slate-900/75 px-4 py-2 text-xs text-slate-300 backdrop-blur-md">
            Geser untuk memutar 3D · Scroll untuk zoom · Klik komponen atau ketik keluhan di chatbot →
          </div>
        )}
      </div>
    </div>
  );
}
