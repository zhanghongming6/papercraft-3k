import { useEffect, useRef, useState } from 'react';
import { BattleWorld } from './core/battle/BattleWorld';
import { CampaignState, type BattleLaunchConfig } from './core/campaign/CampaignState';
import { GENERAL_CONFIGS, type GeneralId } from './core/data/generals';
import { FACTION_CAO, UNIT_GENERAL, getUnitConfig, type UnitType } from './core/data/units';
import { AudioManager } from './render/AudioManager';
import { BattleFX } from './render/BattleFX';
import { BattleRenderer } from './render/BattleRenderer';
import { CampaignRenderer } from './render/CampaignRenderer';
import { InputController, type MarqueeRect } from './render/InputController';
import { SceneManager, getBattleThemeForNode, type CameraInputState } from './render/SceneManager';
import {
  clearCampaignSave,
  loadCampaignSave,
  loadLastScenarioId,
  saveCampaignSave,
  saveLastScenarioId,
  useGameStore,
  type BattleClashBanner,
  type CampaignSnapshot,
  type DuelBannerHUD,
  type GameSettings,
  type PlayerSquadHUD,
  type SelectedGeneralHUD,
} from './store/useGameStore';
import { BattleHUD } from './ui/BattleHUD';
import { BattleReportModal } from './ui/BattleReportModal';
import { CampaignHUD } from './ui/CampaignHUD';
import { Minimap } from './ui/Minimap';
import { SettingsModal } from './ui/SettingsModal';
import { TutorialOverlay } from './ui/TutorialOverlay';

function buildCampaignSnapshot(
  campaign: CampaignState,
  fireOverlayActive: boolean,
  clashBanner: BattleClashBanner | null = null
): CampaignSnapshot {
  const net = campaign.getNetIncome(0);
  const selectedNode = campaign.selectedNodeId !== null ? campaign.getNode(campaign.selectedNodeId) ?? null : null;
  const selectedLegion = campaign.getLegion(campaign.selectedLegionId) ?? null;
  const nodeEnemyLegion =
    selectedNode !== null ? campaign.getLegionAtNode(selectedNode.id, 1) ?? null : null;
  const playerLegions = campaign.legions
    .filter((l) => l.faction === 0 && l.units.length > 0)
    .map((l) => ({
      id: l.id,
      name: l.name,
      nodeId: l.nodeId,
      nodeName: campaign.getNode(l.nodeId)?.name ?? '',
      troops: l.units.reduce((acc, u) => acc + u.count, 0),
      squadCount: l.units.length,
      movesLeft: l.movesLeft,
      inSupply: l.inSupply,
      generals: [...l.generals],
    }));

  return {
    scenarioId: campaign.scenarioId,
    difficulty: campaign.difficulty,
    turn: campaign.turn,
    gold: campaign.resources[0].gold,
    grain: campaign.resources[0].grain,
    netGold: net.gold,
    netGrain: net.grain,
    selectedNode: selectedNode ? { ...selectedNode } : null,
    selectedLegion: selectedLegion ? { ...selectedLegion, units: [...selectedLegion.units] } : null,
    nodeEnemyLegion: nodeEnemyLegion ? { ...nodeEnemyLegion, units: [...nodeEnemyLegion.units] } : null,
    playerLegions,
    reachableTargets: campaign.getTargetSummariesForSelected(),
    attackersForSelectedNode: selectedNode ? campaign.getAttackableLegionsForNode(selectedNode.id) : [],
    forcedMarchArmed: campaign.forcedMarchArmed,
    stratagemUsedThisTurn: campaign.stratagemUsedThisTurn,
    wuchaoBurned: campaign.wuchaoBurned,
    guanduFortified: campaign.guanduFortified,
    yuanYanliangDebuffTurns: campaign.yuanYanliangDebuffTurns,
    activeEvent: campaign.activeEvent,
    clashBanner,
    ending: campaign.ending,
    lastLog: campaign.lastLog,
    fireOverlayActive,
  };
}

function buildHudSnapshot(world: BattleWorld, fps: number, drawCalls: number) {
  let blueAlive = 0;
  let redAlive = 0;
  let blueTotal = 0;
  let redTotal = 0;
  const playerSquads: PlayerSquadHUD[] = [];
  let selectedGeneral: SelectedGeneralHUD | null = null;

  for (let i = 0; i < world.squads.length; i++) {
    const sq = world.squads[i];
    if (sq.faction === FACTION_CAO) {
      blueAlive += sq.aliveCount;
      blueTotal += sq.maxCount;
      const gCfg = sq.generalId ? GENERAL_CONFIGS[sq.generalId as GeneralId] : undefined;
      playerSquads.push({
        id: sq.id,
        unitType: sq.unitType,
        name: gCfg ? gCfg.name : getUnitConfig(sq.unitType).name,
        generalShort: gCfg?.shortName,
        formation: sq.formation,
        aliveCount: sq.aliveCount,
        maxCount: sq.maxCount,
        morale: sq.morale,
        fatigue: sq.fatigue,
        isRouting: sq.isRouting,
        flankState: sq.flankState,
        kills: sq.kills,
      });

      if (
        !selectedGeneral &&
        sq.unitType === UNIT_GENERAL &&
        world.selectedSquadIds.has(sq.id) &&
        sq.aliveCount > 0
      ) {
        const rt = world.generalSystem.getRuntimeBySquad(sq.id);
        if (rt && !rt.defeated) {
          selectedGeneral = {
            squadId: sq.id,
            name: rt.config.name,
            skillName: rt.config.skillName,
            skillDesc: rt.config.skillDesc,
            cooldown: rt.cooldown,
            maxCooldown: rt.config.cooldown,
            canDuel: world.generalSystem.canStartDuel(sq.id, world.squads),
          };
        }
      }
    } else {
      redAlive += sq.aliveCount;
      redTotal += sq.maxCount;
    }
  }

  let duelBanner: DuelBannerHUD | null = null;
  const duel = world.generalSystem.duel;
  if (duel.active && duel.blueGenIdx >= 0 && duel.redGenIdx >= 0) {
    const bGen = world.generalSystem.generals[duel.blueGenIdx];
    const rGen = world.generalSystem.generals[duel.redGenIdx];
    duelBanner = {
      active: true,
      blueName: bGen.config.name,
      blueHpPct: (world.store.hp[bGen.soldierIdx] / bGen.config.hp) * 100,
      redName: rGen.config.name,
      redHpPct: (world.store.hp[rGen.soldierIdx] / rGen.config.hp) * 100,
    };
  }

  return {
    phase: world.phase,
    paused: world.paused,
    timeScale: world.timeScale,
    fps,
    drawCalls,
    blueAlive,
    redAlive,
    blueTotal,
    redTotal,
    battleTime: world.battleTime,
    selectedSquadIds: Array.from(world.selectedSquadIds),
    playerSquads,
    selectedGeneral,
    duelBanner,
    generalCutIn:
      world.generalSystem.lastCutIn.seq > 0 ? { ...world.generalSystem.lastCutIn } : null,
    report: world.report,
  };
}

export default function App() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<BattleWorld | null>(null);
  const sceneManagerRef = useRef<SceneManager | null>(null);
  const sceneMode = useGameStore((s) => s.sceneMode);

  const [marquee, setMarquee] = useState<MarqueeRect>({
    active: false,
    x: 0,
    y: 0,
    width: 0,
    height: 0,
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const initialSettings = useGameStore.getState().settings;
    const world = new BattleWorld(initialSettings.armyScale);
    const initialScenario = loadLastScenarioId();
    const campaign = new CampaignState(initialScenario);
    const savedCampaign = loadCampaignSave(initialScenario);
    if (savedCampaign) {
      campaign.hydrate(savedCampaign);
    }
    campaign.setDifficulty(initialSettings.difficulty);
    const persistCampaign = () => {
      saveCampaignSave(campaign.serialize());
    };
    const sceneManager = new SceneManager(container);
    sceneManager.setPerformanceMode(initialSettings.perfMode);
    sceneManager.setShadowQuality(initialSettings.shadowQuality);
    sceneManager.setTiltShift(initialSettings.tiltShift);

    const battleRenderer = new BattleRenderer(
      sceneManager.scene,
      sceneManager.paperMaps,
      world,
      sceneManager.popUpUniforms
    );
    const battleFX = new BattleFX(sceneManager.scene);
    const audioManager = new AudioManager();
    audioManager.setVolume(initialSettings.volume);
    audioManager.setMuted(initialSettings.muted);
    audioManager.setAmbientMode('campaign');

    worldRef.current = world;
    sceneManagerRef.current = sceneManager;

    let currentFps = 0;
    let currentDrawCalls = 0;
    let currentPerfMode = initialSettings.perfMode;
    let tabHidden = document.hidden;
    let activeMode: 'campaign' | 'battle' = 'campaign';
    let fireOverlayTimer = 0;
    let pendingClashCfg: BattleLaunchConfig | null = null;
    let pendingClashBanner: BattleClashBanner | null = null;
    let clashTimerId: number | null = null;

    const pushBattleSnapshot = () => {
      useGameStore.getState().syncSnapshot(buildHudSnapshot(world, currentFps, currentDrawCalls));
    };
    const pushCampaignSnapshot = () => {
      useGameStore
        .getState()
        .syncCampaign(buildCampaignSnapshot(campaign, fireOverlayTimer > 0, pendingClashBanner));
    };

    const clearPendingClash = () => {
      if (clashTimerId !== null) {
        window.clearTimeout(clashTimerId);
        clashTimerId = null;
      }
      pendingClashCfg = null;
      pendingClashBanner = null;
    };

    const commitCampaignBattle = (cfg: BattleLaunchConfig) => {
      clearPendingClash();
      const theme = getBattleThemeForNode(cfg.nodeId, campaign.scenarioId);
      sceneManager.setBattleTheme(theme);
      world.setTheme(theme);
      world.initFromCampaign(cfg);
      battleRenderer.bindWorld(world);
      battleRenderer.triggerPopUpTransition();
      battleFX.reset();
      sceneManager.jumpTo(0, 14);
      activeMode = 'battle';
      campaignRenderer.setEnabled(false);
      inputController.setEnabled(true);
      audioManager.setAmbientMode('battle');
      audioManager.setAmbientPaused(false);
      useGameStore.getState().setSceneMode('battle', 'campaign', cfg.title, theme);
      pushBattleSnapshot();
    };

    const launchCampaignBattle = (cfg: BattleLaunchConfig) => {
      clearPendingClash();
      audioManager.unlock();
      audioManager.playWarDrum();
      audioManager.playPaperFold();
      const node = campaign.getNode(cfg.nodeId);
      if (node) campaignRenderer.focusOn(node.x, node.z);
      const sc = campaign.scenario;
      pendingClashCfg = cfg;
      pendingClashBanner = {
        title: cfg.title,
        playerName: `${sc.playerFactionName}军`,
        enemyName: sc.enemyArmyShort,
        isPlayerAttacker: cfg.playerIsAttacker,
      };
      pushCampaignSnapshot();
      clashTimerId = window.setTimeout(() => {
        if (pendingClashCfg) commitCampaignBattle(pendingClashCfg);
      }, 720);
    };

    const triggerFireBurstIfNeeded = () => {
      if (campaign.fireBurstRequested) {
        campaign.fireBurstRequested = false;
        fireOverlayTimer = 2.6;
        audioManager.playHorn();
        audioManager.playArrowVolley();
      }
    };

    const campaignRenderer = new CampaignRenderer(
      sceneManager.renderer,
      sceneManager.paperMaps,
      (nodeId, button, clickedLegionId) => {
        audioManager.unlock();
        if (button === 'right') {
          if (campaign.getMoveTargetsForSelected().has(nodeId)) {
            audioManager.playPaperFold();
            const battleCfg = campaign.moveSelectedLegion(nodeId);
            triggerFireBurstIfNeeded();
            persistCampaign();
            if (battleCfg) {
              launchCampaignBattle(battleCfg);
            } else {
              pushCampaignSnapshot();
            }
          }
          return;
        }

        if (clickedLegionId) {
          const clickedLeg = campaign.getLegion(clickedLegionId);
          if (clickedLeg && clickedLeg.faction === 0 && clickedLegionId !== campaign.selectedLegionId) {
            campaign.selectLegion(clickedLegionId);
            audioManager.playPaperFold();
            persistCampaign();
            pushCampaignSnapshot();
            return;
          }
        }

        const curLeg = campaign.getLegion(campaign.selectedLegionId);
        if (campaign.getLegionAtNode(nodeId, 0) && curLeg?.nodeId !== nodeId) {
          campaign.selectNode(nodeId);
          audioManager.playPaperFold();
          persistCampaign();
          pushCampaignSnapshot();
          return;
        }

        const reachable = campaign.getMoveTargetsForSelected();
        if (reachable.has(nodeId)) {
          audioManager.playPaperFold();
          const battleCfg = campaign.moveSelectedLegion(nodeId);
          triggerFireBurstIfNeeded();
          persistCampaign();
          if (battleCfg) {
            launchCampaignBattle(battleCfg);
          } else {
            pushCampaignSnapshot();
          }
        } else {
          campaign.selectNode(nodeId);
          audioManager.playPaperFold();
          persistCampaign();
          pushCampaignSnapshot();
        }
      }
    );
    campaignRenderer.setEnabled(true);

    const inputController = new InputController(sceneManager, battleRenderer, world, {
      onMarqueeChange: (rect) => {
        if (activeMode === 'battle') setMarquee(rect);
      },
      onSelectionChange: () => {
        if (activeMode === 'battle') pushBattleSnapshot();
      },
      onTogglePause: () => {
        if (activeMode === 'battle') {
          world.togglePause();
          audioManager.setAmbientPaused(world.paused || world.phase === 'ended');
          pushBattleSnapshot();
        }
      },
      onSelectAll: () => {
        if (activeMode === 'battle') {
          audioManager.unlock();
          world.selectAllPlayerSquads();
          audioManager.playPaperFold();
          pushBattleSnapshot();
        }
      },
      onSelectUnitType: (unitType: UnitType, additive: boolean) => {
        if (activeMode === 'battle') {
          audioManager.unlock();
          if (world.selectSquadsByUnitType(unitType, additive) > 0) {
            if (unitType === 0 || unitType === 1) {
              useGameStore.getState().completeTutorialStep(1);
            }
            audioManager.playPaperFold();
          }
          pushBattleSnapshot();
        }
      },
      onHoldPosition: () => {
        if (activeMode === 'battle') {
          audioManager.unlock();
          if (world.holdSelectedSquads()) {
            audioManager.playPaperFold();
            pushBattleSnapshot();
          }
        }
      },
      onRotateSelected: (deltaRad: number) => {
        if (activeMode === 'battle') {
          audioManager.unlock();
          if (world.rotateSelectedSquads(deltaRad)) {
            battleRenderer.markDirty();
            audioManager.playPaperFold();
            pushBattleSnapshot();
          }
        }
      },
      onOrderCharge: () => {
        if (activeMode === 'battle') {
          audioManager.unlock();
          if (world.orderAllAttack()) {
            audioManager.playWarDrum();
            audioManager.playHorn();
            pushBattleSnapshot();
          }
        }
      },
      onUserGesture: () => audioManager.unlock(),
      onOrderIssued: () => {
        if (activeMode === 'battle') audioManager.playWarDrum();
      },
      onTutorialAction: (action) => {
        if (activeMode !== 'battle') return;
        const store = useGameStore.getState();
        if (action === 'select_infantry') store.completeTutorialStep(1);
        else if (action === 'drag_formation') store.completeTutorialStep(2);
        else if (action === 'paused_cavalry_flank') store.completeTutorialStep(3);
      },
    });
    inputController.setEnabled(false);

    useGameStore.getState().setActions({
      startBattle: () => {
        audioManager.unlock();
        world.startBattle();
        pushBattleSnapshot();
      },
      togglePause: () => {
        world.togglePause();
        audioManager.setAmbientPaused(world.paused || world.phase === 'ended');
        pushBattleSnapshot();
      },
      setTimeScale: (scale) => {
        world.setTimeScale(scale);
        pushBattleSnapshot();
      },
      setFormation: (formation) => {
        world.setSelectedFormation(formation);
        battleRenderer.markDirty();
        audioManager.playPaperFold();
        pushBattleSnapshot();
      },
      selectSquad: (id, additive) => {
        audioManager.unlock();
        world.selectSquads([id], additive);
        const sq = world.squads[id];
        if (sq && (sq.unitType === 0 || sq.unitType === 1)) {
          useGameStore.getState().completeTutorialStep(1);
        }
        pushBattleSnapshot();
      },
      selectAllSquads: () => {
        audioManager.unlock();
        world.selectAllPlayerSquads();
        audioManager.playPaperFold();
        pushBattleSnapshot();
      },
      selectUnitType: (unitType, additive) => {
        audioManager.unlock();
        if (world.selectSquadsByUnitType(unitType, additive) > 0) {
          if (unitType === 0 || unitType === 1) {
            useGameStore.getState().completeTutorialStep(1);
          }
          audioManager.playPaperFold();
        }
        pushBattleSnapshot();
      },
      holdPosition: () => {
        audioManager.unlock();
        if (world.holdSelectedSquads()) {
          audioManager.playPaperFold();
          pushBattleSnapshot();
        }
      },
      applyDeployPreset: (preset) => {
        audioManager.unlock();
        if (world.applyDeployPreset(preset)) {
          battleRenderer.markDirty();
          audioManager.playPaperFold();
          pushBattleSnapshot();
        }
      },
      rotateSelected: (deltaRad) => {
        audioManager.unlock();
        if (world.rotateSelectedSquads(deltaRad)) {
          battleRenderer.markDirty();
          audioManager.playPaperFold();
          pushBattleSnapshot();
        }
      },
      switchBattleTheme: (theme) => {
        audioManager.unlock();
        world.setTheme(theme);
        sceneManager.setBattleTheme(theme);
        battleFX.reset();
        audioManager.playPaperFold();
        useGameStore.getState().setSceneMode('battle', 'sandbox', '沙盒演武', theme);
        pushBattleSnapshot();
      },
      orderAllAttack: () => {
        audioManager.unlock();
        if (world.orderAllAttack()) {
          audioManager.playWarDrum();
          audioManager.playHorn();
          pushBattleSnapshot();
        }
      },
      focusSquad: (id) => {
        const sq = world.squads[id];
        if (sq) sceneManager.jumpTo(sq.centerX, sq.centerZ);
      },
      castGeneralSkill: () => {
        audioManager.unlock();
        world.castSelectedGeneralSkill();
        pushBattleSnapshot();
      },
      requestDuel: () => {
        audioManager.unlock();
        world.requestSelectedGeneralDuel();
        pushBattleSnapshot();
      },
      retreatBattle: () => {
        world.retreatBattle();
        audioManager.setAmbientPaused(true);
        pushBattleSnapshot();
      },
      restartBattle: () => {
        const latestSettings = useGameStore.getState().settings;
        world.setArmyScale(latestSettings.armyScale);
        world.restartBattle();
        battleRenderer.bindWorld(world);
        battleRenderer.triggerPopUpTransition();
        battleFX.reset();
        sceneManager.jumpTo(0, 14);
        audioManager.setAmbientPaused(false);
        pushBattleSnapshot();
      },
      applySettings: (partial: Partial<GameSettings>) => {
        const next: GameSettings = { ...useGameStore.getState().settings, ...partial };
        useGameStore.getState().setSettingsState(next);
        if (partial.perfMode !== undefined) {
          currentPerfMode = next.perfMode;
          sceneManager.setPerformanceMode(next.perfMode);
          campaignRenderer.setPerformanceMode(next.perfMode);
        }
        if (partial.shadowQuality !== undefined) {
          sceneManager.setShadowQuality(next.shadowQuality);
          campaignRenderer.setShadowQuality(next.shadowQuality);
        }
        if (partial.tiltShift !== undefined) {
          sceneManager.setTiltShift(next.tiltShift);
          campaignRenderer.setTiltShift(next.tiltShift);
        }
        if (partial.volume !== undefined) audioManager.setVolume(next.volume);
        if (partial.muted !== undefined) audioManager.setMuted(next.muted);
        if (partial.armyScale !== undefined) world.setArmyScale(next.armyScale);
        if (partial.difficulty !== undefined) {
          campaign.setDifficulty(next.difficulty);
          pushCampaignSnapshot();
        }
      },
    });

    useGameStore.getState().setCampaignActions({
      switchScenario: (id) => {
        if (id === campaign.scenarioId) return;
        clearPendingClash();
        audioManager.unlock();
        audioManager.playPaperFold();
        persistCampaign();
        const savedTarget = loadCampaignSave(id);
        if (!(savedTarget && campaign.hydrate(savedTarget) && campaign.scenarioId === id)) {
          campaign.switchScenario(id);
        }
        campaign.setDifficulty(useGameStore.getState().settings.difficulty);
        saveLastScenarioId(id);
        fireOverlayTimer = 0;
        persistCampaign();
        pushCampaignSnapshot();
      },
      skipClash: () => {
        if (pendingClashCfg) commitCampaignBattle(pendingClashCfg);
      },
      selectLegion: (legionId) => {
        campaign.selectLegion(legionId);
        const leg = campaign.getLegion(legionId);
        const targetNode = leg ? campaign.getNode(leg.nodeId) : undefined;
        if (targetNode) campaignRenderer.focusOn(targetNode.x, targetNode.z);
        audioManager.playPaperFold();
        persistCampaign();
        pushCampaignSnapshot();
      },
      orderMoveOrAttack: (legionId, targetNodeId, useForcedMarch) => {
        audioManager.unlock();
        audioManager.playPaperFold();
        const battleCfg = campaign.attackOrMoveLegion(
          legionId,
          targetNodeId,
          Boolean(useForcedMarch)
        );
        triggerFireBurstIfNeeded();
        persistCampaign();
        if (battleCfg) {
          launchCampaignBattle(battleCfg);
        } else {
          pushCampaignSnapshot();
        }
      },
      toggleForcedMarch: () => {
        campaign.toggleForcedMarch();
        pushCampaignSnapshot();
      },
      recruitUnit: (unitType) => {
        if (campaign.selectedLegionId && campaign.recruitUnit(campaign.selectedLegionId, unitType)) {
          audioManager.playWarDrum();
          persistCampaign();
        }
        pushCampaignSnapshot();
      },
      buildStructure: (nodeId, buildingId) => {
        audioManager.unlock();
        if (campaign.buildStructure(nodeId, buildingId)) {
          audioManager.playPaperFold();
          persistCampaign();
        }
        pushCampaignSnapshot();
      },
      useStratagem: (stratagemId, targetNodeId) => {
        audioManager.unlock();
        if (campaign.useStratagem(stratagemId, targetNodeId)) {
          audioManager.playWarDrum();
          triggerFireBurstIfNeeded();
          persistCampaign();
        }
        pushCampaignSnapshot();
      },
      endTurn: () => {
        audioManager.unlock();
        audioManager.playPaperFold();
        const aiBattle = campaign.endTurn();
        persistCampaign();
        if (aiBattle) {
          launchCampaignBattle(aiBattle);
        } else {
          pushCampaignSnapshot();
        }
      },
      resolveEventChoice: (eventId, choiceId) => {
        audioManager.unlock();
        const battleCfg = campaign.handleEventChoice(eventId, choiceId);
        persistCampaign();
        if (battleCfg) {
          launchCampaignBattle(battleCfg);
        } else {
          audioManager.playPaperFold();
          pushCampaignSnapshot();
        }
      },
      enterSandbox: () => {
        audioManager.unlock();
        audioManager.playPaperFold();
        const latestSettings = useGameStore.getState().settings;
        sceneManager.setBattleTheme('plains');
        world.setTheme('plains');
        world.setArmyScale(latestSettings.armyScale);
        world.restartBattle();
        battleRenderer.bindWorld(world);
        battleRenderer.triggerPopUpTransition();
        battleFX.reset();
        sceneManager.jumpTo(0, 14);
        activeMode = 'battle';
        campaignRenderer.setEnabled(false);
        inputController.setEnabled(true);
        audioManager.setAmbientMode('battle');
        audioManager.setAmbientPaused(false);
        useGameStore.getState().setSceneMode('battle', 'sandbox', '沙盒演武', 'plains');
        pushBattleSnapshot();
      },
      returnToCampaign: () => {
        if (useGameStore.getState().battleOrigin === 'campaign') {
          campaign.applyBattleOutcome(world.getCampaignOutcome());
          triggerFireBurstIfNeeded();
          persistCampaign();
        }
        activeMode = 'campaign';
        campaignRenderer.setEnabled(true);
        inputController.setEnabled(false);
        audioManager.setAmbientMode('campaign');
        audioManager.setAmbientPaused(false);
        useGameStore.getState().setSceneMode('campaign');
        pushCampaignSnapshot();
      },
      restartCampaign: () => {
        clearPendingClash();
        clearCampaignSave(campaign.scenarioId);
        campaign.reset(campaign.scenarioId);
        campaign.setDifficulty(useGameStore.getState().settings.difficulty);
        fireOverlayTimer = 0;
        persistCampaign();
        pushCampaignSnapshot();
      },
    });

    campaignRenderer.setPerformanceMode(initialSettings.perfMode);
    campaignRenderer.setShadowQuality(initialSettings.shadowQuality);
    campaignRenderer.setTiltShift(initialSettings.tiltShift);

    pushBattleSnapshot();
    pushCampaignSnapshot();

    const camInput: CameraInputState = { forward: 0, right: 0, rotate: 0 };
    let rafId = 0;
    let lastTime = performance.now();
    let totalElapsed = 0;
    let fpsAccumTime = 0;
    let fpsFrames = 0;
    let hudSyncTimer = 0;
    let disposed = false;

    const onVisibilityChange = () => {
      tabHidden = document.hidden;
      if (tabHidden) {
        audioManager.setAmbientPaused(true);
      } else {
        lastTime = performance.now();
        audioManager.setAmbientPaused(activeMode === 'battle' && (world.paused || world.phase === 'ended'));
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const animate = (now: number) => {
      if (disposed) return;
      rafId = requestAnimationFrame(animate);
      if (tabHidden) return;

      // Smart FPS cap prevents 120/144 Hz laptops from spinning fans on static views.
      const targetFps =
        activeMode === 'campaign'
          ? currentPerfMode === 'high'
            ? 60
            : 30
          : currentPerfMode === 'eco'
            ? 30
            : 60;
      const minFrameMs = 1000 / targetFps;
      if (now - lastTime < minFrameMs * 0.92) return;

      const dt = Math.min(0.1, (now - lastTime) * 0.001);
      lastTime = now;
      totalElapsed += dt;

      if (fireOverlayTimer > 0) {
        fireOverlayTimer = Math.max(0, fireOverlayTimer - dt);
        if (fireOverlayTimer === 0) pushCampaignSnapshot();
      }

      if (activeMode === 'campaign') {
        campaignRenderer.syncAndRender(campaign, dt);
        return;
      }

      inputController.sampleCameraInput(camInput);
      world.stepFrame(dt);
      world.drainEvents((ev) => {
        audioManager.handleBattleEvent(ev);
        battleFX.handleEvent(ev);
      });
      battleFX.update(world, dt);
      if (world.phase === 'ended') {
        audioManager.setAmbientPaused(true);
      }
      sceneManager.setCameraShake(battleFX.getShakeX(), battleFX.getShakeY());
      sceneManager.updateCamera(dt, camInput);
      battleRenderer.update(world, dt);
      sceneManager.render(totalElapsed);

      fpsAccumTime += dt;
      fpsFrames += 1;
      if (fpsAccumTime >= 0.5) {
        currentFps = Math.round(fpsFrames / fpsAccumTime);
        currentDrawCalls = sceneManager.getSceneDrawCalls();
        fpsAccumTime = 0;
        fpsFrames = 0;
      }

      hudSyncTimer += dt;
      if (hudSyncTimer >= 0.1) {
        hudSyncTimer = 0;
        pushBattleSnapshot();
      }
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      clearPendingClash();
      cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      inputController.dispose();
      campaignRenderer.dispose();
      battleRenderer.dispose();
      battleFX.dispose();
      sceneManager.dispose();
      audioManager.dispose();
      worldRef.current = null;
      sceneManagerRef.current = null;
    };
  }, []);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#f2e8d5]">
      <div ref={containerRef} className="h-full w-full" />

      {sceneMode === 'campaign' ? (
        <CampaignHUD />
      ) : (
        <>
          <BattleHUD />
          <TutorialOverlay />
          <Minimap worldRef={worldRef} sceneManagerRef={sceneManagerRef} />
          <BattleReportModal />
          {marquee.active && (
            <div
              className="pointer-events-none fixed border border-[#d4af37] bg-[#d4af37]/15"
              style={{
                left: marquee.x,
                top: marquee.y,
                width: marquee.width,
                height: marquee.height,
              }}
            />
          )}
        </>
      )}

      <SettingsModal />
    </div>
  );
}
