import { MOTORCYCLE_MAP } from '../data/motorcycles';
import { REPAIR_SCENARIOS, SCENARIO_MAP } from '../data/repairScenarios';
import type {
  MotorcycleId,
  RepairActionCommand,
  ScenarioId,
} from '../types/repair';

export interface DiagnosticResponse {
  replyText: string;
  actionCommand: RepairActionCommand;
  scenarioId?: ScenarioId;
  quickReplies?: string[];
  tools?: string[];
  estimatedCost?: string;
}

interface DiagnosticContext {
  currentMotorcycleId: MotorcycleId;
  currentScenarioId: ScenarioId | null;
  currentStepIndex: number;
  xrayEnabled: boolean;
}

function detectMotorcycleInText(text: string): MotorcycleId | null {
  const lower = text.toLowerCase();
  if (lower.includes('pcx')) return 'pcx-160';
  if (lower.includes('aerox')) return 'aerox-155';
  if (
    lower.includes('cb150') ||
    lower.includes('cb 150') ||
    lower.includes('streetfire') ||
    lower.includes('motor sport') ||
    lower.includes('kopling manual')
  ) {
    return 'cb150r';
  }
  if (lower.includes('nmax') || lower.includes('n-max')) return 'nmax-155';
  if (lower.includes('beat') || lower.includes('be@t') || lower.includes('110')) {
    return 'beat-110';
  }
  if (lower.includes('vario') || lower.includes('160')) return 'vario-160';
  return null;
}

function scoreScenario(text: string): {
  scenarioId: ScenarioId | null;
  score: number;
} {
  const lower = text.toLowerCase();
  let bestId: ScenarioId | null = null;
  let bestScore = 0;

  for (const scenario of REPAIR_SCENARIOS) {
    let score = 0;
    for (const kw of scenario.keywords) {
      if (lower.includes(kw)) {
        score += kw.includes(' ') ? 3 : 2;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestId = scenario.id;
    }
  }

  return { scenarioId: bestId, score: bestScore };
}

export function diagnoseUserMessage(
  rawText: string,
  ctx: DiagnosticContext
): DiagnosticResponse {
  const text = rawText.trim();
  const lower = text.toLowerCase();

  const mentionedMoto = detectMotorcycleInText(lower);
  let targetMotoId = mentionedMoto ?? ctx.currentMotorcycleId;
  let moto = MOTORCYCLE_MAP[targetMotoId];

  // 1. Direct playback / viewer control intents from chat
  if (
    (lower.includes('auto') ||
      lower.includes('putar otomatis') ||
      lower.includes('jalankan animasi') ||
      lower.includes('simulasikan')) &&
    ctx.currentScenarioId
  ) {
    const scenario = SCENARIO_MAP[ctx.currentScenarioId];
    const startStep =
      ctx.currentStepIndex >= scenario.steps.length - 1
        ? 0
        : ctx.currentStepIndex;
    const step = scenario.steps[startStep];
    return {
      replyText: `Siap! Memutar animasi otomatis **${scenario.title}** untuk **${moto.name}** dari langkah bongkar → ganti part baru → pasang kembali hingga motor utuh.`,
      scenarioId: scenario.id,
      actionCommand: {
        action: 'START_REPAIR_SCENARIO',
        motorcycleId: targetMotoId,
        scenarioId: scenario.id,
        stepIndex: startStep,
        cameraFocus: step.cameraFocus,
        highlightPartIds: step.highlightedParts,
        autoPlay: true,
        confidence: 0.99,
      },
      quickReplies: ['Reset ke motor utuh', 'Aktifkan X-Ray'],
    };
  }

  if (
    (lower === 'lanjut' ||
      lower.includes('langkah berikutnya') ||
      lower.includes('next') ||
      lower.includes('bongkar lagi')) &&
    ctx.currentScenarioId
  ) {
    const scenario = SCENARIO_MAP[ctx.currentScenarioId];
    const nextIdx = Math.min(ctx.currentStepIndex + 1, scenario.steps.length - 1);
    const step = scenario.steps[nextIdx];
    return {
      replyText: `**Langkah ${nextIdx}/${scenario.steps.length - 1} — ${step.title}**\n\n${step.description}\n\n💡 *Tips mekanik:* ${step.mechanicTip}`,
      scenarioId: scenario.id,
      actionCommand: {
        action: 'SET_STEP',
        motorcycleId: targetMotoId,
        scenarioId: scenario.id,
        stepIndex: nextIdx,
        cameraFocus: step.cameraFocus,
        highlightPartIds: step.highlightedParts,
        autoPlay: false,
        confidence: 0.98,
      },
      quickReplies:
        nextIdx < scenario.steps.length - 1
          ? ['Langkah berikutnya', 'Putar otomatis sampai utuh']
          : ['Reset ke motor utuh', 'Ganti oli mesin'],
    };
  }

  if (
    lower.includes('x-ray') ||
    lower.includes('xray') ||
    lower.includes('transparan')
  ) {
    const nextXray = !ctx.xrayEnabled;
    return {
      replyText: nextXray
        ? `Mode **X-Ray Transparan** diaktifkan pada **${moto.name}**. Bodi luar kini tembus pandang agar rangka, blok mesin, dan kompartemen dalam terlihat jelas.`
        : `Mode **X-Ray** dimatikan. Bodi luar **${moto.name}** kembali solid.`,
      actionCommand: {
        action: 'TOGGLE_XRAY',
        motorcycleId: targetMotoId,
        scenarioId: ctx.currentScenarioId,
        stepIndex: ctx.currentStepIndex,
        cameraFocus: 'overview',
        highlightPartIds: [],
        xray: nextXray,
        confidence: 0.99,
      },
      quickReplies: nextXray
        ? ['Matikan X-Ray', 'Ganti oli mesin']
        : ['Aktifkan X-Ray', 'CB150R rantai berisik kendor'],
    };
  }

  if (
    lower.includes('reset') ||
    lower.includes('utuh') ||
    lower.includes('kembali normal') ||
    lower.includes('pasang kembali semua')
  ) {
    return {
      replyText: `Model 3D **${moto.name}** telah dikembalikan ke posisi utuh dan kamera ke tampilan penuh. Silakan sampaikan keluhan motor lainnya jika ingin simulasi perbaikan baru.`,
      actionCommand: {
        action: 'RESET_VIEW',
        motorcycleId: targetMotoId,
        scenarioId: null,
        stepIndex: 0,
        cameraFocus: 'overview',
        highlightPartIds: [],
        autoPlay: false,
        xray: false,
        confidence: 0.99,
      },
      quickReplies: [
        'PCX 160 tarikan berat & boros bensin',
        'CB150R rantai berisik dan kendor',
        'Aerox 155 mesin kasar mau ganti oli',
        'Vario 160 CVT gredek tarikan awal',
      ],
    };
  }

  // 2. Symptom Matching -> Launch 3D Disassembly / Repair Scenario
  const { scenarioId, score } = scoreScenario(lower);
  if (scenarioId && score >= 2) {
    const scenario = SCENARIO_MAP[scenarioId];
    let chassisNote = '';

    // Ensure compatible chassis (e.g. Rantai -> CB150R sport, CVT/Airbox -> scooter)
    if (!scenario.compatibleChassis.includes(moto.chassis)) {
      const fallbackId =
        scenario.defaultMotorcycleId ??
        (scenario.compatibleChassis.includes('sport') ? 'cb150r' : 'vario-160');
      const fallbackMoto = MOTORCYCLE_MAP[fallbackId];
      chassisNote =
        `Karena **${moto.name}** menggunakan sistem ${moto.chassis === 'sport' ? 'rantai & gir' : 'CVT matic'}, ` +
        `model 3D dialihkan ke **${fallbackMoto.name}** agar mekanisme **${scenario.shortTitle}** sesuai.\n\n`;
      targetMotoId = fallbackId;
      moto = fallbackMoto;
    } else if (mentionedMoto && mentionedMoto !== ctx.currentMotorcycleId) {
      chassisNote = `Model 3D otomatis diganti ke **${moto.name}** (${moto.engineSpec}).\n\n`;
    }

    const startStep = scenario.steps[1];
    return {
      replyText:
        `${chassisNote}Berdasarkan keluhan pada **${moto.name}**, diagnosa paling mungkin mengarah pada **${scenario.faultyComponent}**.\n\n` +
        `Saya sudah mengarahkan kamera 3D ke area terkait dan menjalankan animasi lengkap **bongkar → ganti ${scenario.replacementPart} → pasang kembali hingga motor utuh**.`,
      scenarioId: scenario.id,
      tools: scenario.toolsRequired,
      estimatedCost: `${scenario.estimatedCostIdr} · Estimasi ${scenario.estimatedTime}`,
      actionCommand: {
        action: 'START_REPAIR_SCENARIO',
        motorcycleId: targetMotoId,
        scenarioId: scenario.id,
        stepIndex: 1,
        cameraFocus: startStep.cameraFocus,
        highlightPartIds: startStep.highlightedParts,
        autoPlay: true,
        confidence: Math.min(0.97, 0.78 + score * 0.05),
      },
      quickReplies: ['Langkah berikutnya', 'Aktifkan X-Ray', 'Reset ke motor utuh'],
    };
  }

  // 3. Only motorcycle model mentioned without symptom
  if (mentionedMoto) {
    const quickByChassis =
      moto.chassis === 'sport'
        ? [
            'Rantai berisik dan kendor',
            'Mesin panas mau ganti oli',
            'Rem depan berdecit',
            'Mesin brebet susah hidup',
          ]
        : [
            'Tarikan awal gredek (CVT)',
            'Tarikan berat & boros (filter udara)',
            'Mesin kasar mau ganti oli',
            'Rem depan berdecit',
          ];

    return {
      replyText: `Model 3D sudah disetel ke **${moto.name}** (${moto.engineSpec}).\n\nApa keluhan yang sedang Anda alami pada motor ini? Ketik keluhannya atau pilih gejala cepat di bawah.`,
      actionCommand: {
        action: 'SWITCH_MOTORCYCLE',
        motorcycleId: targetMotoId,
        scenarioId: null,
        stepIndex: 0,
        cameraFocus: 'overview',
        highlightPartIds: [],
        confidence: 0.95,
      },
      quickReplies: quickByChassis,
    };
  }

  // 4. Ambiguous / General complaint -> Ask clarifying diagnostic question
  if (
    lower.includes('mati') ||
    lower.includes('rusak') ||
    lower.includes('bunyi') ||
    lower.includes('masalah')
  ) {
    return {
      replyText:
        `Untuk mempersempit diagnosa pada **${moto.name}**, bisa jelaskan gejala tambahannya?\n\n` +
        `- **Mesin kasar / cepat panas** → cek & **Ganti Oli Mesin**.\n` +
        `- **Tarikan berat / BBM boros** → cek **Filter Udara**.\n` +
        `- **Getar hebat di tarikan awal (matic)** → cek **Kampas Ganda CVT**.\n` +
        `- **Bunyi kemrosak di roda belakang (sport)** → cek **Rantai & Gir**.\n` +
        `- **Bunyi decit saat mengerem** → cek **Kampas Rem Depan**.\n` +
        `- **Starter mati / brebet** → cek **Aki 12V** atau **Busi**.`,
      actionCommand: {
        action: 'CLARIFY_SYMPTOM',
        motorcycleId: targetMotoId,
        scenarioId: ctx.currentScenarioId,
        stepIndex: ctx.currentStepIndex,
        cameraFocus: 'overview',
        highlightPartIds: [],
        confidence: 0.62,
      },
      quickReplies: [
        'Mesin kasar & panas (ganti oli)',
        'Tarikan berat (filter udara)',
        'CB150R rantai berisik',
        'CVT gredek tarikan awal',
      ],
    };
  }

  // 5. Fallback help message
  return {
    replyText:
      `Saya mendukung **6 motor Indonesia** (*Vario 160, NMAX 155, BeAT 110, PCX 160, Aerox 155, CB150R*) dan **7 mekanisme perbaikan 3D** (*CVT, Rem Depan, Oli Mesin, Filter Udara, Rantai & Gir, Busi, Aki*).\n\nCoba ketik contoh keluhan atau pilih tombol cepat di bawah:`,
    actionCommand: {
      action: 'CLARIFY_SYMPTOM',
      motorcycleId: targetMotoId,
      scenarioId: ctx.currentScenarioId,
      stepIndex: ctx.currentStepIndex,
      cameraFocus: 'overview',
      highlightPartIds: [],
      confidence: 0.5,
    },
    quickReplies: [
      'CB150R rantai berisik dan kendor',
      'PCX 160 ganti oli mesin',
      'Aerox 155 tarikan berat filter udara',
      'Vario 160 CVT gredek tarikan awal',
    ],
  };
}
