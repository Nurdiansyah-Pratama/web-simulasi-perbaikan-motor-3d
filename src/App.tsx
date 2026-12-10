import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bike,
  Cpu,
  Layers,
  MessageSquare,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import { ChatbotPanel } from './components/ChatbotPanel';
import { Viewport3D } from './components/Viewport3D';
import { MOTORCYCLE_MAP, MOTORCYCLES } from './data/motorcycles';
import { REPAIR_SCENARIOS, SCENARIO_MAP } from './data/repairScenarios';
import { diagnoseUserMessage } from './engine/diagnosticChatbot';
import type {
  ChatMessage,
  MotorcycleId,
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
      'Halo! Saya **Asisten Mekanik MotoTwin 3D**.\n\n' +
      'Pilih tipe motor di bagian atas (atau langsung sebutkan di chat), lalu ceritakan keluhan motor Anda. ' +
      'Saya akan menampilkan area bermasalah pada model 3D, menjalankan **animasi bongkar → ganti suku cadang baru → pasang kembali hingga utuh**.',
    quickReplies: [
      'Vario 160 tarikan awal gredek (CVT)',
      'NMAX 155 rem depan berdecit',
      'BeAT 110 brebet susah hidup',
      'Aki tekor starter mati total',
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
  const [mobileChatOpen, setMobileChatOpen] = useState<boolean>(false);
  const [customGlbFile, setCustomGlbFile] = useState<{
    name: string;
    url: string;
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
      if (prev) URL.revokeObjectURL(prev.url);
      return null;
    });
  }, []);

  const handleGlbFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setIsPlaying(false);
    setCustomGlbFile((prev) => {
      if (prev) URL.revokeObjectURL(prev.url);
      return { name: file.name, url };
    });
    e.target.value = '';
  };

  const handleSelectMotorcycle = (id: MotorcycleId) => {
    handleClearCustomGlb();
    setMotorcycleId(id);
    const moto = MOTORCYCLE_MAP[id];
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
          scenarioId,
          stepIndex,
          cameraFocus: 'overview',
          highlightPartIds: [],
        },
      },
    ]);
  };

  const handleLaunchScenarioDirect = (id: ScenarioId) => {
    const scenario = SCENARIO_MAP[id];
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
          `Menjalankan simulasi **${scenario.title}** pada **${activeMotorcycle.name}**.\n\n` +
          `Animasi berjalan otomatis dari tahap **bongkar → ganti ${scenario.replacementPart} → pasang kembali hingga utuh**. Anda dapat menjeda atau memilih langkah manual di bar bawah.`,
        scenarioId: id,
        tools: scenario.toolsRequired,
        estimatedCost: `${scenario.estimatedCostIdr} · ${scenario.estimatedTime}`,
        actionCommand: {
          action: 'START_REPAIR_SCENARIO',
          motorcycleId,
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
    [motorcycleId, scenarioId, stepIndex, xrayEnabled]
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
      {/* Top Navigation & Model / Scenario Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/95 px-4 py-2.5 z-20">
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
                PROTOTYPE
              </span>
            </div>
            <div className="text-[11px] text-slate-400 hidden sm:block">
              Simulasi Bongkar–Pasang Motor 3D + Chatbot Diagnostik
            </div>
          </div>
        </div>

        {/* Motorcycle Selector */}
        <div className="flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-950/90 p-1">
          <span className="hidden md:inline-flex items-center gap-1 px-2 text-[11px] text-slate-400">
            <Bike className="w-3.5 h-3.5" />
            Motor:
          </span>
          {MOTORCYCLES.map((m) => {
            const active = m.id === motorcycleId;
            return (
              <button
                key={m.id}
                onClick={() => handleSelectMotorcycle(m.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition cursor-pointer ${
                  active
                    ? 'bg-slate-800 text-white shadow-sm ring-1 ring-cyan-400/50'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {m.name.replace('Honda ', '').replace('Yamaha ', '')}
              </button>
            );
          })}
        </div>

        {/* Quick Scenario Triggers + Architecture Modal Button */}
        <div className="flex items-center gap-2">
          <div className="hidden xl:flex items-center gap-1.5">
            {REPAIR_SCENARIOS.map((sc) => {
              const active = sc.id === scenarioId;
              return (
                <button
                  key={sc.id}
                  onClick={() => handleLaunchScenarioDirect(sc.id)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
                    active
                      ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-200'
                      : 'border-slate-700/80 bg-slate-800/60 text-slate-300 hover:border-slate-500 hover:text-white'
                  }`}
                >
                  {sc.shortTitle}
                </button>
              );
            })}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".glb,.gltf"
            onChange={handleGlbFilePicked}
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            title="Muat file 3D .glb / .gltf dari Sketchfab atau Blender"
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
            <span className="hidden sm:inline">Arsitektur</span>
          </button>

          {/* Mobile Chatbot Drawer Toggle */}
          <button
            onClick={() => setMobileChatOpen((v) => !v)}
            className="lg:hidden inline-flex items-center gap-1.5 rounded-lg bg-cyan-400 px-2.5 py-1.5 text-xs font-semibold text-slate-950 cursor-pointer"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            Chat
          </button>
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
          onResetAll={() => {
            handleClearCustomGlb();
            handleResetAll();
          }}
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
                  `Model 3D eksternal **${name}** berhasil dimuat dengan **${meshCount} sub-mesh**!\n\n` +
                  `Anda bisa menggeser slider **Bongkar / Explode** di bawah untuk melihat pemisahan part-nya, atau klik langsung bagian bodi/komponen untuk menyembunyikannya.`,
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
                text: `Gagal memuat file .GLB tersebut (${errMsg}). Pastikan formatnya **.glb** (binary glTF 2.0) yang valid dari Blender atau Sketchfab.`,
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

      {/* System Architecture Overview Modal */}
      {showArchModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <Cpu className="w-5 h-5 text-cyan-400" />
                <div>
                  <h3 className="text-base font-bold text-white">
                    Arsitektur Sistem & Tech Stack MotoTwin 3D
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
                  Alur Chatbot → 3D Repair Engine (Tool Calling Pattern)
                </div>
                <p>
                  Saat pengguna mengetik keluhan (misal <em>&ldquo;Vario 160 gredek tarikan awal&rdquo;</em>),
                  orchestrator diagnostik memetakan keluhan ke skenario servis lalu mengeluarkan
                  <strong> JSON Action Command</strong> berisi <code>motorcycleId</code>,{' '}
                  <code>scenarioId</code>, <code>cameraFocus</code>, <code>highlightPartIds</code>, dan{' '}
                  <code>stepIndex</code>. Klik tombol <strong>JSON</strong> di panel chatbot untuk
                  melihat payload aslinya secara live!
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
                  <div className="font-semibold text-white mb-1">
                    Tech Stack Prototipe (Aktif Sekarang)
                  </div>
                  <ul className="list-disc pl-4 space-y-1 text-slate-400">
                    <li>React 19 + TypeScript + Vite + Tailwind CSS v4</li>
                    <li>Three.js PBR + OrbitControls + Raycaster</li>
                    <li>Model 3D prosedural multi-sub-rakitan (CVT, Rem, Busi, Aki)</li>
                    <li>Diagnostic Intent Engine lokal (Bahasa Indonesia)</li>
                  </ul>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
                  <div className="font-semibold text-emerald-300 mb-1">
                    Upgrade ke Skala Produksi
                  </div>
                  <ul className="list-disc pl-4 space-y-1 text-slate-400">
                    <li>Blender → ekspor <code>.glb</code> terkompresi Draco per sub-rakitan</li>
                    <li>Load aset nyata via <code>GLTFLoader</code> + <code>DRACOLoader</code></li>
                    <li>Gemini / OpenAI API + Function Calling + RAG buku servis (BPR)</li>
                    <li>Backend API + PostgreSQL katalog motor, torsi baut & harga part</li>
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
