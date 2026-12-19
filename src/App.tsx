import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bike,
  CloudDownload,
  Cpu,
  ExternalLink,
  Layers,
  MessageSquare,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import { ChatbotPanel } from './components/ChatbotPanel';
import { Viewport3D } from './components/Viewport3D';
import { MOTORCYCLE_MAP, MOTORCYCLES } from './data/motorcycles';
import {
  COMMUNITY_3D_SOURCES,
  ONLINE_CAD_PRESETS,
  REPAIR_SCENARIOS,
  SCENARIO_MAP,
} from './data/repairScenarios';
import { diagnoseUserMessage } from './engine/diagnosticChatbot';
import type {
  ChatMessage,
  MotorcycleId,
  OnlineCadPreset,
  PartInspectInfo,
  ScenarioId,
} from './types/repair';

function nowTime() {
  return new Date().toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 'welcome',
    role: 'assistant',
    timestamp: nowTime(),
    text:
      'Halo! Saya **Asisten Mekanik MotoTwin 3D v0.2**.\n\n' +
      'Kini tersedia **6 model motor Indonesia** (*Vario 160, NMAX 155, BeAT 110, PCX 160, Aerox 155, & CB150R Sport*) serta **7 mekanisme bongkar–ganti–pasang 3D** termasuk **Ganti Oli Mesin**, **Filter Udara**, dan **Rantai & Gir Sport**.\n\n' +
      'Pilih motor & keluhan di bawah, atau coba tombol **CAD Online** untuk memuat model CAD mesin asli dari Khronos Group!',
    quickReplies: [
      'CB150R rantai berisik dan kendor',
      'PCX 160 mesin panas mau ganti oli',
      'Aerox 155 tarikan berat (filter udara)',
      'Vario 160 CVT gredek tarikan awal',
    ],
  },
];

export default function App() {
  const [motorcycleId, setMotorcycleId] = useState<MotorcycleId>('vario-160');
  const [scenarioId, setScenarioId] = useState<ScenarioId | null>(null);
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [xrayEnabled, setXrayEnabled] = useState<boolean>(false);
  const [showJsonInspector, setShowJsonInspector] = useState<boolean>(false);
  const [showArchModal, setShowArchModal] = useState<boolean>(false);
  const [showOnlineCadModal, setShowOnlineCadModal] = useState<boolean>(false);
  const [mobileChatOpen, setMobileChatOpen] = useState<boolean>(false);
  const [customGlbFile, setCustomGlbFile] = useState<{
    name: string;
    url: string;
    isObjectUrl: boolean;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);

  const activeMotorcycle = MOTORCYCLE_MAP[motorcycleId];
  const activeScenario = scenarioId ? SCENARIO_MAP[scenarioId] : null;

  // Auto-play step progression timer
  useEffect(() => {
    if (!isPlaying || !activeScenario) return;
    if (stepIndex >= activeScenario.steps.length - 1) {
      setIsPlaying(false);
      return;
    }

    const currentStep = activeScenario.steps[stepIndex];
    const timer = window.setTimeout(() => {
      setStepIndex((prev) =>
        Math.min(prev + 1, activeScenario.steps.length - 1)
      );
    }, currentStep.durationMs);

    return () => window.clearTimeout(timer);
  }, [isPlaying, activeScenario, stepIndex]);

  const handleClearCustomGlb = useCallback(() => {
    setCustomGlbFile((prev) => {
      if (prev?.isObjectUrl) URL.revokeObjectURL(prev.url);
      return null;
    });
  }, []);

  const handleGlbFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setIsPlaying(false);
    setCustomGlbFile((prev) => {
      if (prev?.isObjectUrl) URL.revokeObjectURL(prev.url);
      return { name: file.name, url, isObjectUrl: true };
    });
    e.target.value = '';
  };

  const handleLoadOnlineCad = (preset: OnlineCadPreset) => {
    setShowOnlineCadModal(false);
    setIsPlaying(false);
    setCustomGlbFile((prev) => {
      if (prev?.isObjectUrl) URL.revokeObjectURL(prev.url);
      return { name: preset.name, url: preset.glbUrl, isObjectUrl: false };
    });
  };

  const handleSelectMotorcycle = (id: MotorcycleId) => {
    handleClearCustomGlb();
    const moto = MOTORCYCLE_MAP[id];
    setMotorcycleId(id);

    // If active scenario doesn't match the new motorcycle's chassis, reset cleanly
    if (scenarioId && !SCENARIO_MAP[scenarioId].compatibleChassis.includes(moto.chassis)) {
      setIsPlaying(false);
      setScenarioId(null);
      setStepIndex(0);
    }

    setMessages((prev) => [
      ...prev,
      {
        id: `moto-${Date.now()}`,
        role: 'assistant',
        timestamp: nowTime(),
        text: `Model 3D diganti ke **${moto.name}** (*${moto.engineSpec}*). Silakan tulis keluhan atau pilih skenario servis di atas.`,
        actionCommand: {
          action: 'SWITCH_MOTORCYCLE',
          motorcycleId: id,
          scenarioId: null,
          stepIndex: 0,
          cameraFocus: 'overview',
          highlightPartIds: [],
        },
        quickReplies:
          moto.chassis === 'sport'
            ? ['Rantai berisik dan kendor', 'Ganti oli mesin', 'Rem depan berdecit']
            : ['CVT gredek tarikan awal', 'Filter udara kotor', 'Ganti oli mesin'],
      },
    ]);
  };

  const handleLaunchScenarioDirect = (id: ScenarioId) => {
    handleClearCustomGlb();
    const scenario = SCENARIO_MAP[id];

    let targetMotoId = motorcycleId;
    let switchText = '';
    if (!scenario.compatibleChassis.includes(activeMotorcycle.chassis)) {
      targetMotoId =
        scenario.defaultMotorcycleId ??
        (scenario.compatibleChassis.includes('sport') ? 'cb150r' : 'vario-160');
      setMotorcycleId(targetMotoId);
      switchText = `Dialihkan otomatis ke **${MOTORCYCLE_MAP[targetMotoId].name}** agar sesuai dengan sistem ${MOTORCYCLE_MAP[targetMotoId].chassis === 'sport' ? 'rantai sport' : 'matic CVT'}.\n\n`;
    }

    const targetMoto = MOTORCYCLE_MAP[targetMotoId];
    setScenarioId(id);
    setStepIndex(1);
    setIsPlaying(true);

    setMessages((prev) => [
      ...prev,
      {
        id: `sc-${Date.now()}`,
        role: 'assistant',
        timestamp: nowTime(),
        text:
          `${switchText}Menjalankan simulasi **${scenario.title}** pada **${targetMoto.name}**.\n\n` +
          `Animasi berjalan otomatis dari tahap **bongkar → ganti ${scenario.replacementPart} → pasang kembali hingga utuh**.`,
        scenarioId: id,
        tools: scenario.toolsRequired,
        estimatedCost: `${scenario.estimatedCostIdr} · ${scenario.estimatedTime}`,
        actionCommand: {
          action: 'START_REPAIR_SCENARIO',
          motorcycleId: targetMotoId,
          scenarioId: id,
          stepIndex: 1,
          cameraFocus: scenario.steps[1].cameraFocus,
          highlightPartIds: scenario.steps[1].highlightedParts,
          autoPlay: true,
        },
        quickReplies: ['Aktifkan X-Ray', 'Reset ke motor utuh'],
      },
    ]);
  };

  const handleSendMessage = useCallback(
    (text: string) => {
      handleClearCustomGlb();
      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        text,
        timestamp: nowTime(),
      };

      const result = diagnoseUserMessage(text, {
        currentMotorcycleId: motorcycleId,
        currentScenarioId: scenarioId,
        currentStepIndex: stepIndex,
        xrayEnabled,
      });

      const cmd = result.actionCommand;
      setMotorcycleId(cmd.motorcycleId);

      if (cmd.action === 'START_REPAIR_SCENARIO' && cmd.scenarioId) {
        setScenarioId(cmd.scenarioId);
        setStepIndex(cmd.stepIndex);
        setIsPlaying(Boolean(cmd.autoPlay));
      } else if (cmd.action === 'SET_STEP') {
        setIsPlaying(false);
        setStepIndex(cmd.stepIndex);
      } else if (cmd.action === 'TOGGLE_XRAY') {
        setXrayEnabled(Boolean(cmd.xray));
      } else if (cmd.action === 'RESET_VIEW') {
        setIsPlaying(false);
        setScenarioId(null);
        setStepIndex(0);
        setXrayEnabled(false);
      } else if (cmd.action === 'SWITCH_MOTORCYCLE') {
        setIsPlaying(false);
        setScenarioId(null);
        setStepIndex(0);
      }

      const botMsg: ChatMessage = {
        id: `a-${Date.now() + 1}`,
        role: 'assistant',
        text: result.replyText,
        timestamp: nowTime(),
        actionCommand: cmd,
        scenarioId: result.scenarioId,
        quickReplies: result.quickReplies,
        tools: result.tools,
        estimatedCost: result.estimatedCost,
      };

      setMessages((prev) => [...prev, userMsg, botMsg]);
    },
    [motorcycleId, scenarioId, stepIndex, xrayEnabled, handleClearCustomGlb]
  );

  const handleTogglePlay = () => {
    if (!activeScenario) return;
    if (!isPlaying && stepIndex >= activeScenario.steps.length - 1) {
      setStepIndex(0);
      setIsPlaying(true);
    } else {
      setIsPlaying((p) => !p);
    }
  };

  const handleStepChange = (index: number) => {
    setIsPlaying(false);
    setStepIndex(index);
  };

  const handleResetAll = () => {
    handleClearCustomGlb();
    setIsPlaying(false);
    setScenarioId(null);
    setStepIndex(0);
    setXrayEnabled(false);
  };

  const handleAskAboutPart = (part: PartInspectInfo) => {
    if (part.relatedScenarioId) {
      handleLaunchScenarioDirect(part.relatedScenarioId);
    }
  };

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-slate-950 text-slate-100">
      {/* Top Navigation: Brand + 6 Motorcycles + Tools */}
      <header className="flex flex-col border-b border-slate-800 bg-slate-900/95 z-20">
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-2">
          {/* Brand */}
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-sky-400 to-indigo-600 text-slate-950 shadow-md">
              <Wrench className="w-4 h-4" />
            </div>
            <div className="leading-tight">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-extrabold tracking-tight text-white">
                  MotoTwin 3D
                </span>
                <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-300 border border-cyan-500/30">
                  v0.2
                </span>
              </div>
              <div className="text-[11px] text-slate-400 hidden sm:block">
                6 Motor Indonesia · 7 Mekanisme Bongkar–Pasang 3D
              </div>
            </div>
          </div>

          {/* 6-Motorcycle Selector */}
          <div className="flex items-center gap-1 overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/90 p-1 max-w-full">
            <span className="hidden md:inline-flex items-center gap-1 px-2 text-[11px] text-slate-400 shrink-0">
              <Bike className="w-3.5 h-3.5" />
              Motor:
            </span>
            {MOTORCYCLES.map((m) => {
              const active = m.id === motorcycleId && !customGlbFile;
              const shortLabel = m.name
                .replace('Honda ', '')
                .replace('Yamaha ', '')
                .replace(' Streetfire', '');
              return (
                <button
                  key={m.id}
                  onClick={() => handleSelectMotorcycle(m.id)}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                    active
                      ? 'bg-slate-800 text-white shadow-sm ring-1 ring-cyan-400/50'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span>{shortLabel}</span>
                  {m.chassis === 'sport' && (
                    <span className="rounded bg-rose-500/20 px-1 py-0.2 text-[9px] font-bold text-rose-300">
                      SPORT
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Action Buttons: Online CAD, Import GLB, Architecture, Mobile Chat */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setShowOnlineCadModal(true)}
              title="Muat Model CAD Mekanis Open-Source dari Internet (Khronos Group)"
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/50 bg-sky-500/15 px-2.5 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 transition cursor-pointer"
            >
              <CloudDownload className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">CAD Online</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".glb,.gltf"
              onChange={handleGlbFilePicked}
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              title="Muat file 3D .glb / .gltf dari komputer Anda"
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/50 bg-emerald-500/15 px-2.5 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 transition cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Import .GLB</span>
            </button>

            <button
              onClick={() => setShowArchModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-400/50 hover:text-white transition cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5 text-cyan-400" />
              <span className="hidden md:inline">Arsitektur</span>
            </button>

            <button
              onClick={() => setMobileChatOpen((v) => !v)}
              className="lg:hidden inline-flex items-center gap-1.5 rounded-lg bg-cyan-400 px-2.5 py-1.5 text-xs font-semibold text-slate-950 cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Chat
            </button>
          </div>
        </div>

        {/* Secondary Bar: 7 Quick Repair Mechanisms */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-t border-slate-800/70 bg-slate-950/60 px-4 py-1.5">
          <span className="text-[11px] font-semibold text-slate-500 shrink-0 mr-1">
            Mekanisme Bongkar:
          </span>
          {REPAIR_SCENARIOS.map((sc) => {
            const active = sc.id === scenarioId && !customGlbFile;
            const isSportOnly =
              sc.compatibleChassis.length === 1 &&
              sc.compatibleChassis[0] === 'sport';
            return (
              <button
                key={sc.id}
                onClick={() => handleLaunchScenarioDirect(sc.id)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition cursor-pointer ${
                  active
                    ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-200'
                    : isSportOnly
                      ? 'border-rose-500/35 bg-rose-500/10 text-rose-200 hover:border-rose-400/60'
                      : 'border-slate-700/80 bg-slate-800/60 text-slate-300 hover:border-slate-500 hover:text-white'
                }`}
              >
                {sc.shortTitle}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Workspace: 3D Stage + Right Chatbot Panel */}
      <main className="relative flex flex-1 min-h-0 overflow-hidden">
        <Viewport3D
          motorcycle={activeMotorcycle}
          scenarioId={scenarioId}
          stepIndex={stepIndex}
          isPlaying={isPlaying}
          xrayEnabled={xrayEnabled}
          customGlbFile={customGlbFile}
          onTogglePlay={handleTogglePlay}
          onStepChange={handleStepChange}
          onToggleXray={() => setXrayEnabled((v) => !v)}
          onResetAll={handleResetAll}
          onAskAboutPart={handleAskAboutPart}
          onClearCustomGlb={handleClearCustomGlb}
          onCustomGlbLoaded={({ name, meshCount }) => {
            setMessages((prev) => [
              ...prev,
              {
                id: `glb-${Date.now()}`,
                role: 'assistant',
                timestamp: nowTime(),
                text:
                  `Model 3D CAD **${name}** berhasil dimuat dengan **${meshCount} sub-mesh**!\n\n` +
                  `Geser slider **Bongkar / Explode (0%–100%)** di bawah untuk memisahkan seluruh komponennya, atau klik bagian tertentu pada model 3D untuk melepas/menyembunyikannya.`,
              },
            ]);
          }}
          onCustomGlbError={(errMsg) => {
            handleClearCustomGlb();
            setMessages((prev) => [
              ...prev,
              {
                id: `glb-err-${Date.now()}`,
                role: 'assistant',
                timestamp: nowTime(),
                text: `Gagal memuat model .GLB tersebut (${errMsg}). Pastikan koneksi internet aktif (untuk preset online) atau file .glb lokal valid.`,
              },
            ]);
          }}
        />

        {/* Desktop Chatbot Panel */}
        <div className="hidden lg:flex h-full">
          <ChatbotPanel
            messages={messages}
            onSendMessage={handleSendMessage}
            showJsonInspector={showJsonInspector}
            onToggleJsonInspector={() => setShowJsonInspector((v) => !v)}
          />
        </div>

        {/* Mobile Slide-Over Chatbot */}
        {mobileChatOpen && (
          <div className="lg:hidden fixed inset-0 z-40 flex justify-end bg-slate-950/70 backdrop-blur-sm">
            <div className="relative flex h-full w-full max-w-md flex-col bg-slate-900 shadow-2xl">
              <button
                onClick={() => setMobileChatOpen(false)}
                className="absolute top-3 right-14 z-50 rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
              <ChatbotPanel
                messages={messages}
                onSendMessage={(txt) => {
                  handleSendMessage(txt);
                  setMobileChatOpen(false);
                }}
                showJsonInspector={showJsonInspector}
                onToggleJsonInspector={() => setShowJsonInspector((v) => !v)}
              />
            </div>
          </div>
        )}
      </main>

      {/* Online Open-Source CAD 3D Catalog Modal */}
      {showOnlineCadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <CloudDownload className="w-5 h-5 text-sky-400" />
                <div>
                  <h3 className="text-base font-bold text-white">
                    Katalog Model 3D CAD Online (Open-Source)
                  </h3>
                  <p className="text-xs text-slate-400">
                    Muat langsung model CAD mekanis .GLB dari GitHub ke studio 3D + Explode View
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowOnlineCadModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <div className="text-xs font-semibold uppercase tracking-wider text-sky-400">
                1-Klik Muat Langsung ke Studio 3D (Khronos Group GitHub)
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                {ONLINE_CAD_PRESETS.map((preset) => (
                  <div
                    key={preset.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-700/80 bg-slate-950/75 p-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded bg-sky-500/15 border border-sky-500/30 px-2 py-0.5 text-[10px] font-bold text-sky-300">
                          {preset.tag}
                        </span>
                        <span className="text-[11px] font-mono text-slate-400">
                          {preset.sizeLabel}
                        </span>
                      </div>
                      <h4 className="mt-2 text-sm font-bold text-white">
                        {preset.name}
                      </h4>
                      <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">
                        {preset.description}
                      </p>
                      <p className="mt-2 text-[10px] text-slate-500">
                        Sumber: {preset.source} ({preset.licenseNote})
                      </p>
                    </div>
                    <button
                      onClick={() => handleLoadOnlineCad(preset)}
                      className="mt-3 w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-400 hover:bg-sky-300 px-3 py-2 text-xs font-bold text-slate-950 transition cursor-pointer"
                    >
                      <CloudDownload className="w-3.5 h-3.5" />
                      Muat & Bongkar Model Ini
                    </button>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-slate-800">
                <div className="text-xs font-semibold uppercase tracking-wider text-emerald-400 mb-2">
                  Sumber Model Motor Indonesia Komunitas (Unduh → Import .GLB)
                </div>
                <div className="space-y-2">
                  {COMMUNITY_3D_SOURCES.map((src) => (
                    <a
                      key={src.url}
                      href={src.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2.5 hover:border-emerald-500/50 transition"
                    >
                      <div>
                        <div className="text-xs font-semibold text-white">
                          {src.label}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {src.note}
                        </div>
                      </div>
                      <ExternalLink className="w-4 h-4 text-slate-400 shrink-0" />
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* System Architecture Overview Modal */}
      {showArchModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <Cpu className="w-5 h-5 text-cyan-400" />
                <div>
                  <h3 className="text-base font-bold text-white">
                    Arsitektur Sistem & Tech Stack MotoTwin 3D v0.2
                  </h3>
                  <p className="text-xs text-slate-400">
                    Dokumentasi lengkap tersimpan di file ARCHITECTURE.md
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowArchModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs text-slate-300 leading-relaxed">
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
                <div className="font-semibold text-cyan-300 mb-1.5">
                  Arsitektur Dual-Chassis (Skutik CVT + Naked Sport Rantai) & CAD Loader
                </div>
                <p>
                  Mesin 3D kini mendukung pergantian rangka <strong>Skutik Matic (CVT & Airbox)</strong> dan{' '}
                  <strong>Naked Sport (Tangki Depan, Trellis, Rantai & Gir)</strong> secara real-time, serta memuat
                  model CAD eksternal <code>.GLB/.GLTF</code> (termasuk preset Khronos <code>2CylinderEngine.glb</code> dan{' '}
                  <code>GearboxAssy.glb</code>) dengan *auto-explode* radial per sub-mesh.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
                  <div className="font-semibold text-white mb-1">
                    Tech Stack Aktif (v0.2)
                  </div>
                  <ul className="list-disc pl-4 space-y-1 text-slate-400">
                    <li>React 19 + TypeScript + Vite + Tailwind CSS v4</li>
                    <li>Three.js PBR + OrbitControls + GLTFLoader + DRACOLoader</li>
                    <li>6 motor Indonesia + 7 mekanisme bongkar-pasang 3D</li>
                    <li>Katalog CAD 3D Online (Khronos Group GitHub)</li>
                  </ul>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
                  <div className="font-semibold text-emerald-300 mb-1">
                    Upgrade ke Skala Produksi
                  </div>
                  <ul className="list-disc pl-4 space-y-1 text-slate-400">
                    <li>Aset Blender `.glb` terkompresi Draco per sub-rakitan</li>
                    <li>Gemini / OpenAI API + Function Calling + RAG BPR</li>
                    <li>Backend API + PostgreSQL katalog torsi baut & harga part</li>
                    <li>Kontribusi terbuka lewat Pull Request GitHub</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
