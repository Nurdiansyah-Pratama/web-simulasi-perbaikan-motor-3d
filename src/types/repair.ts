export type MotorcycleId =
  | 'vario-160'
  | 'nmax-155'
  | 'beat-110'
  | 'pcx-160'
  | 'aerox-155'
  | 'cb150r';

export type ChassisType = 'scooter' | 'sport';

export type ScenarioId =
  | 'cvt-gredek'
  | 'rem-depan'
  | 'busi-pengapian'
  | 'aki-tekor'
  | 'oli-mesin'
  | 'filter-udara'
  | 'rantai-gir';

export type CameraFocusId =
  | 'overview'
  | 'cvt-left'
  | 'cvt-closeup'
  | 'brake-front'
  | 'engine-seat'
  | 'battery-bay'
  | 'oil-drain'
  | 'air-filter'
  | 'chain-sprocket';

export type StepPhase =
  | 'idle'
  | 'diagnose'
  | 'disassemble'
  | 'replace'
  | 'reassemble'
  | 'complete';

export interface MotorcycleModel {
  id: MotorcycleId;
  name: string;
  brand: string;
  chassis: ChassisType;
  engineSpec: string;
  category: string;
  year: string;
  bodyColor: number;
  accentColor: number;
  wheelColor: number;
  caliperColor: number;
  shockColor: number;
  visorHeight: number;
  bodyScale: [number, number, number];
  badgeColor: string;
  tagline: string;
}

export interface RepairStep {
  index: number;
  title: string;
  phase: StepPhase;
  description: string;
  mechanicTip: string;
  cameraFocus: CameraFocusId;
  highlightedParts: string[];
  faultParts?: string[];
  newParts?: string[];
  durationMs: number;
}

export interface RepairScenario {
  id: ScenarioId;
  title: string;
  shortTitle: string;
  compatibleChassis: ChassisType[];
  defaultMotorcycleId?: MotorcycleId;
  symptomSummary: string;
  faultyComponent: string;
  replacementPart: string;
  difficulty: 'Mudah' | 'Sedang';
  estimatedTime: string;
  estimatedCostIdr: string;
  toolsRequired: string[];
  keywords: string[];
  steps: RepairStep[];
}

export interface RepairActionCommand {
  action:
    | 'START_REPAIR_SCENARIO'
    | 'SET_STEP'
    | 'SWITCH_MOTORCYCLE'
    | 'TOGGLE_XRAY'
    | 'RESET_VIEW'
    | 'CLARIFY_SYMPTOM';
  motorcycleId: MotorcycleId;
  scenarioId: ScenarioId | null;
  stepIndex: number;
  cameraFocus: CameraFocusId;
  highlightPartIds: string[];
  autoPlay?: boolean;
  xray?: boolean;
  confidence?: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  actionCommand?: RepairActionCommand;
  scenarioId?: ScenarioId;
  quickReplies?: string[];
  tools?: string[];
  estimatedCost?: string;
}

export interface PartInspectInfo {
  id: string;
  name: string;
  category: string;
  description: string;
  relatedScenarioId?: ScenarioId;
}

export interface OnlineCadPreset {
  id: string;
  name: string;
  source: string;
  licenseNote: string;
  description: string;
  sizeLabel: string;
  glbUrl: string;
  tag: string;
}
