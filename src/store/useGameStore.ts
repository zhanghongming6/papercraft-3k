import { create } from 'zustand';
import type { ArmyScale, BattlePhase, BattleReportData, DeployPresetId } from '../core/battle/BattleWorld';
import type { GeneralCutInInfo } from '../core/battle/GeneralSystem';
import type {
  CampaignDifficulty,
  CampaignEnding,
  CampaignLegion,
  CampaignSaveData,
  MapNodeState,
  NodeAttackerOption,
  ReachableTargetSummary,
} from '../core/campaign/CampaignState';
import type { CampaignEventModalData } from '../core/campaign/EventSystem';
import type { NodeBuildingId, StratagemId } from '../core/data/guanduMap';
import { isScenarioId, type ScenarioId } from '../core/data/scenarios';
import type { FormationType, UnitType } from '../core/data/units';
import type { BattleThemeId, PerformanceMode, ShadowQuality } from '../render/SceneManager';

export type SceneMode = 'campaign' | 'battle';
export type BattleOrigin = 'campaign' | 'sandbox';

export interface PlayerSquadHUD {
  id: number;
  unitType: UnitType;
  name: string;
  generalShort?: string;
  formation: FormationType;
  aliveCount: number;
  maxCount: number;
  morale: number;
  fatigue: number;
  isRouting: boolean;
  flankState: 0 | 1 | 2;
  kills: number;
}

export interface SelectedGeneralHUD {
  squadId: number;
  name: string;
  skillName: string;
  skillDesc: string;
  cooldown: number;
  maxCooldown: number;
  canDuel: boolean;
}

export interface DuelBannerHUD {
  active: boolean;
  blueName: string;
  blueHpPct: number;
  redName: string;
  redHpPct: number;
}

export interface GameSettings {
  armyScale: ArmyScale;
  shadowQuality: ShadowQuality;
  perfMode: PerformanceMode;
  difficulty: CampaignDifficulty;
  tiltShift: boolean;
  volume: number;
  muted: boolean;
}

export interface TutorialProgress {
  dismissed: boolean;
  step1: boolean;
  step2: boolean;
  step3: boolean;
  completedBanner: boolean;
}

export interface PlayerLegionSummary {
  id: string;
  name: string;
  nodeId: number;
  nodeName: string;
  troops: number;
  squadCount: number;
  movesLeft: number;
  inSupply: boolean;
  generals: string[];
}

export interface BattleClashBanner {
  title: string;
  playerName: string;
  enemyName: string;
  isPlayerAttacker: boolean;
}

export interface CampaignSnapshot {
  scenarioId: ScenarioId;
  difficulty: CampaignDifficulty;
  turn: number;
  gold: number;
  grain: number;
  netGold: number;
  netGrain: number;
  selectedNode: MapNodeState | null;
  selectedLegion: CampaignLegion | null;
  nodeEnemyLegion: CampaignLegion | null;
  playerLegions: PlayerLegionSummary[];
  reachableTargets: ReachableTargetSummary[];
  attackersForSelectedNode: NodeAttackerOption[];
  forcedMarchArmed: boolean;
  stratagemUsedThisTurn: boolean;
  wuchaoBurned: boolean;
  guanduFortified: boolean;
  yuanYanliangDebuffTurns: number;
  activeEvent: CampaignEventModalData | null;
  clashBanner: BattleClashBanner | null;
  ending: CampaignEnding;
  lastLog: string;
  fireOverlayActive: boolean;
}

export interface CampaignActions {
  switchScenario: (id: ScenarioId) => void;
  selectLegion: (legionId: string) => void;
  orderMoveOrAttack: (legionId: string, targetNodeId: number, useForcedMarch?: boolean) => void;
  toggleForcedMarch: () => void;
  recruitUnit: (unitType: 0 | 1 | 2 | 3) => void;
  buildStructure: (nodeId: number, buildingId: NodeBuildingId) => void;
  useStratagem: (stratagemId: StratagemId, targetNodeId: number) => void;
  endTurn: () => void;
  resolveEventChoice: (eventId: string, choiceId: string) => void;
  skipClash: () => void;
  enterSandbox: () => void;
  returnToCampaign: () => void;
  restartCampaign: () => void;
}

export interface BattleActions {
  startBattle: () => void;
  togglePause: () => void;
  setTimeScale: (scale: 1 | 2) => void;
  setFormation: (formation: FormationType) => void;
  selectSquad: (id: number, additive: boolean) => void;
  selectAllSquads: () => void;
  selectUnitType: (unitType: UnitType, additive: boolean) => void;
  holdPosition: () => void;
  applyDeployPreset: (preset: DeployPresetId) => void;
  rotateSelected: (deltaRad: number) => void;
  switchBattleTheme: (theme: BattleThemeId) => void;
  orderAllAttack: () => void;
  focusSquad: (id: number) => void;
  castGeneralSkill: () => void;
  requestDuel: () => void;
  retreatBattle: () => void;
  restartBattle: () => void;
  applySettings: (partial: Partial<GameSettings>) => void;
}

export interface BattleSnapshot {
  phase: BattlePhase;
  paused: boolean;
  timeScale: 1 | 2;
  fps: number;
  drawCalls: number;
  blueAlive: number;
  redAlive: number;
  blueTotal: number;
  redTotal: number;
  battleTime: number;
  selectedSquadIds: number[];
  playerSquads: PlayerSquadHUD[];
  selectedGeneral: SelectedGeneralHUD | null;
  duelBanner: DuelBannerHUD | null;
  generalCutIn: GeneralCutInInfo | null;
  report: BattleReportData | null;
}

const SETTINGS_KEY = 'papercraft3k_settings_v2';
const TUTORIAL_KEY = 'papercraft3k_tutorial_v1';
const LEGACY_CAMPAIGN_SAVE_KEY = 'papercraft3k_campaign_v1';
const CAMPAIGN_SAVE_PREFIX = 'papercraft3k_campaign_v1_';
const LAST_SCENARIO_KEY = 'papercraft3k_last_scenario_v1';

export function loadLastScenarioId(): ScenarioId {
  try {
    const raw = localStorage.getItem(LAST_SCENARIO_KEY);
    return isScenarioId(raw) ? raw : 'guandu';
  } catch {
    return 'guandu';
  }
}

export function saveLastScenarioId(id: ScenarioId): void {
  try {
    localStorage.setItem(LAST_SCENARIO_KEY, id);
  } catch {
    // Ignore storage errors
  }
}

export function loadCampaignSave(scenarioId: ScenarioId): unknown | null {
  try {
    const slotKey = `${CAMPAIGN_SAVE_PREFIX}${scenarioId}`;
    const raw =
      localStorage.getItem(slotKey) ??
      (scenarioId === 'guandu' ? localStorage.getItem(LEGACY_CAMPAIGN_SAVE_KEY) : null);
    if (!raw) return null;
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

export function saveCampaignSave(data: CampaignSaveData): void {
  try {
    const sid: ScenarioId = isScenarioId(data.scenarioId) ? data.scenarioId : 'guandu';
    localStorage.setItem(`${CAMPAIGN_SAVE_PREFIX}${sid}`, JSON.stringify(data));
    localStorage.setItem(LAST_SCENARIO_KEY, sid);
  } catch {
    // Ignore storage errors
  }
}

export function clearCampaignSave(scenarioId: ScenarioId): void {
  try {
    localStorage.removeItem(`${CAMPAIGN_SAVE_PREFIX}${scenarioId}`);
    if (scenarioId === 'guandu') {
      localStorage.removeItem(LEGACY_CAMPAIGN_SAVE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

const DEFAULT_SETTINGS: GameSettings = {
  armyScale: 1,
  shadowQuality: 'high',
  perfMode: 'balanced',
  difficulty: 'normal',
  tiltShift: true,
  volume: 0.7,
  muted: false,
};

const DEFAULT_TUTORIAL: TutorialProgress = {
  dismissed: false,
  step1: false,
  step2: false,
  step3: false,
  completedBanner: false,
};

function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

function loadTutorial(): TutorialProgress {
  try {
    const raw = localStorage.getItem(TUTORIAL_KEY);
    if (!raw) return DEFAULT_TUTORIAL;
    return { ...DEFAULT_TUTORIAL, ...JSON.parse(raw), completedBanner: false };
  } catch {
    return DEFAULT_TUTORIAL;
  }
}

function saveTutorial(tut: TutorialProgress): void {
  try {
    localStorage.setItem(
      TUTORIAL_KEY,
      JSON.stringify({
        dismissed: tut.dismissed,
        step1: tut.step1,
        step2: tut.step2,
        step3: tut.step3,
      })
    );
  } catch {
    // Ignore storage errors
  }
}

const noop = () => {};

interface GameStoreState extends BattleSnapshot {
  sceneMode: SceneMode;
  battleOrigin: BattleOrigin;
  battleTitle: string;
  battleTheme: BattleThemeId;
  campaign: CampaignSnapshot;
  settings: GameSettings;
  settingsOpen: boolean;
  tutorial: TutorialProgress;
  actions: BattleActions;
  campaignActions: CampaignActions;
  setActions: (actions: BattleActions) => void;
  setCampaignActions: (actions: CampaignActions) => void;
  setSceneMode: (mode: SceneMode, origin?: BattleOrigin, title?: string, theme?: BattleThemeId) => void;
  syncSnapshot: (snap: BattleSnapshot) => void;
  syncCampaign: (snap: CampaignSnapshot) => void;
  setSettingsOpen: (open: boolean) => void;
  setSettingsState: (settings: GameSettings) => void;
  completeTutorialStep: (step: 1 | 2 | 3) => void;
  dismissTutorial: () => void;
  resetTutorial: () => void;
}

export const useGameStore = create<GameStoreState>((set) => ({
  sceneMode: 'campaign',
  battleOrigin: 'campaign',
  battleTitle: '官渡之战',
  battleTheme: 'plains',
  phase: 'deploy',
  paused: false,
  timeScale: 1,
  fps: 0,
  drawCalls: 0,
  blueAlive: 1004,
  redAlive: 1004,
  blueTotal: 1004,
  redTotal: 1004,
  battleTime: 0,
  selectedSquadIds: [],
  playerSquads: [],
  selectedGeneral: null,
  duelBanner: null,
  generalCutIn: null,
  report: null,
  campaign: {
    scenarioId: 'guandu',
    difficulty: 'normal',
    turn: 1,
    gold: 600,
    grain: 400,
    netGold: 0,
    netGrain: 0,
    selectedNode: null,
    selectedLegion: null,
    nodeEnemyLegion: null,
    playerLegions: [],
    reachableTargets: [],
    attackersForSelectedNode: [],
    forcedMarchArmed: false,
    stratagemUsedThisTurn: false,
    wuchaoBurned: false,
    guanduFortified: false,
    yuanYanliangDebuffTurns: 0,
    activeEvent: null,
    clashBanner: null,
    ending: null,
    lastLog: '',
    fireOverlayActive: false,
  },
  settings: loadSettings(),
  settingsOpen: false,
  tutorial: loadTutorial(),
  actions: {
    startBattle: noop,
    togglePause: noop,
    setTimeScale: noop,
    setFormation: noop,
    selectSquad: noop,
    selectAllSquads: noop,
    selectUnitType: noop,
    holdPosition: noop,
    applyDeployPreset: noop,
    rotateSelected: noop,
    switchBattleTheme: noop,
    orderAllAttack: noop,
    focusSquad: noop,
    castGeneralSkill: noop,
    requestDuel: noop,
    retreatBattle: noop,
    restartBattle: noop,
    applySettings: noop,
  },
  campaignActions: {
    switchScenario: noop,
    selectLegion: noop,
    orderMoveOrAttack: noop,
    toggleForcedMarch: noop,
    recruitUnit: noop,
    buildStructure: noop,
    useStratagem: noop,
    endTurn: noop,
    resolveEventChoice: noop,
    skipClash: noop,
    enterSandbox: noop,
    returnToCampaign: noop,
    restartCampaign: noop,
  },
  setActions: (actions) => set({ actions }),
  setCampaignActions: (campaignActions) => set({ campaignActions }),
  setSceneMode: (sceneMode, origin, title, theme) =>
    set((s) => ({
      sceneMode,
      battleOrigin: origin ?? s.battleOrigin,
      battleTitle: title ?? s.battleTitle,
      battleTheme: theme ?? s.battleTheme,
    })),
  syncSnapshot: (snap) => set(snap),
  syncCampaign: (campaign) => set({ campaign }),
  setSettingsOpen: (open) => set({ settingsOpen: open }),
  setSettingsState: (settings) => {
    saveSettings(settings);
    set({ settings });
  },
  completeTutorialStep: (step) =>
    set((state) => {
      if (state.tutorial.dismissed) return state;
      const next: TutorialProgress = { ...state.tutorial };
      if (step === 1) next.step1 = true;
      else if (step === 2) next.step2 = true;
      else if (step === 3) next.step3 = true;
      if (next.step1 && next.step2 && next.step3 && !state.tutorial.completedBanner) {
        next.completedBanner = true;
      }
      saveTutorial(next);
      return { tutorial: next };
    }),
  dismissTutorial: () =>
    set((state) => {
      const next = { ...state.tutorial, dismissed: true, completedBanner: false };
      saveTutorial(next);
      return { tutorial: next };
    }),
  resetTutorial: () => {
    saveTutorial(DEFAULT_TUTORIAL);
    set({ tutorial: { ...DEFAULT_TUTORIAL } });
  },
}));
