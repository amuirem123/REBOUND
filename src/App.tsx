import { useCallback, useEffect, useRef, useState } from 'react';
import { GameEngine } from './game/game';
import { soundEngine } from './game/audio';
import {
  loadOptions,
  loadRecords,
  resetRecords,
  saveOptions,
  saveRecords,
} from './game/storage';
import {
  FightResult,
  GAME_HEIGHT,
  GAME_WIDTH,
  GameOptions,
  GameRecords,
  HudSnapshot,
  ScreenState,
} from './game/types';
import { BOSS_STAGES } from './game/stages';
import { TitleScreen } from './components/TitleScreen';
import { HudOverlay } from './components/HudOverlay';
import { BossSelectModal, OptionsModal, RecordsModal } from './components/Modals';
import { EndingScreen, PauseOverlay, ResultOverlay } from './components/ResultAndEnding';
import { MirrorTransition } from './components/MirrorTransition';

const INITIAL_HUD: HudSnapshot = {
  playerHp: 5,
  playerMaxHp: 5,
  energy: 0,
  maxEnergy: 100,
  reflectCooldown: 0,
  reflectMaxCooldown: 4.0,
  reflectActive: false,
  dashCooldown: 0,
  dashMaxCooldown: 1.05,
  bossId: 0,
  bossName: BOSS_STAGES[0].name,
  bossTitleEn: BOSS_STAGES[0].titleEn,
  bossSubtitle: BOSS_STAGES[0].subtitle,
  bossAccentColor: BOSS_STAGES[0].accentColor,
  bossHp: BOSS_STAGES[0].maxHp,
  bossMaxHp: BOSS_STAGES[0].maxHp,
  bossPosture: 0,
  bossMaxPosture: BOSS_STAGES[0].maxPosture,
  bossPhase: 1,
  bossMaxPhases: 2,
  bossGroggy: false,
  bossGroggyTimer: 0,
  bossShroudActive: false,
  bossShroudTimer: 0,
  bossMirrorStance: false,
  bossMirrorTimer: 0,
  bossSlowed: false,
  bossSlowTimer: 0,
  introActive: false,
  introProgress: 1,
  elapsedTime: 0,
  combo: 0,
  maxCombo: 0,
  reflections: 0,
  justReflections: 0,
  reflectedDamage: 0,
  hitsTaken: 0,
  bannerText: null,
  isTutorial: false,
  tutorialStep: 0,
  tutorialStepProgress: '0%',
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [screen, setScreen] = useState<ScreenState>('TITLE');
  const hudRef = useRef<HudSnapshot>(INITIAL_HUD);
  const hudListenerRef = useRef<((snapshot: HudSnapshot) => void) | null>(null);
  const [result, setResult] = useState<FightResult | null>(null);

  const [records, setRecords] = useState<GameRecords>(() => loadRecords());
  const [options, setOptions] = useState<GameOptions>(() => loadOptions());

  const [showBossSelect, setShowBossSelect] = useState(false);
  const [showRecords, setShowRecords] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [mirrorTransition, setMirrorTransition] = useState<{
    id: number;
    color: string;
  } | null>(null);

  // Track active Boss Rush run stats
  const rushStatsRef = useRef({
    active: true,
    bossId: 0,
    totalTime: 0,
    totalHits: 0,
    totalReflections: 0,
    totalReflectedDamage: 0,
    maxCombo: 0,
  });

  const handleFightEnd = useCallback((fightRes: FightResult) => {
    setRecords((prev) => {
      const next: GameRecords = {
        ...prev,
        bosses: { ...prev.bosses },
      };

      next.totalReflections += fightRes.reflections;
      next.totalReflectedDamage += fightRes.reflectedDamage;
      next.bestComboStreak = Math.max(next.bestComboStreak, fightRes.maxCombo);

      let isNewBest = false;
      if (fightRes.victory) {
        const currentRec = next.bosses[fightRes.bossId] ?? {
          cleared: false,
          bestTimeSeconds: null,
          bestHitsTaken: null,
          clears: 0,
        };
        const betterTime =
          currentRec.bestTimeSeconds === null ||
          fightRes.timeSeconds < currentRec.bestTimeSeconds;
        if (betterTime) isNewBest = true;

        next.bosses[fightRes.bossId] = {
          cleared: true,
          bestTimeSeconds: betterTime
            ? fightRes.timeSeconds
            : currentRec.bestTimeSeconds,
          bestHitsTaken:
            currentRec.bestHitsTaken === null
              ? fightRes.hitsTaken
              : Math.min(currentRec.bestHitsTaken, fightRes.hitsTaken),
          clears: currentRec.clears + 1,
        };

        if (fightRes.bossId < BOSS_STAGES.length - 1) {
          next.unlockedBossIndex = Math.max(
            next.unlockedBossIndex,
            fightRes.bossId + 1
          );
        }

        if (fightRes.isBossRush) {
          rushStatsRef.current.totalTime += fightRes.timeSeconds;
          rushStatsRef.current.totalHits += fightRes.hitsTaken;
          rushStatsRef.current.totalReflections += fightRes.reflections;
          rushStatsRef.current.totalReflectedDamage += fightRes.reflectedDamage;
          rushStatsRef.current.maxCombo = Math.max(
            rushStatsRef.current.maxCombo,
            fightRes.maxCombo
          );

          if (fightRes.bossId === BOSS_STAGES.length - 1) {
            next.fullRushClears += 1;
            if (
              next.fastestFullRushSeconds === null ||
              rushStatsRef.current.totalTime < next.fastestFullRushSeconds
            ) {
              next.fastestFullRushSeconds = rushStatsRef.current.totalTime;
            }
          }
        }
      }

      saveRecords(next);
      setResult({ ...fightRes, isNewBestTime: isNewBest });
      return next;
    });

    setScreen('RESULT');
  }, []);

  // Initialize GameEngine once canvas mounts
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new GameEngine(canvas, {
      onHudUpdate: (snapshot) => {
        hudRef.current = snapshot;
        hudListenerRef.current?.(snapshot);
      },
      onFightEnd: handleFightEnd,
    });
    engine.setOptions(options);
    engineRef.current = engine;

    return () => {
      engine.stop();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handleFightEnd]);

  useEffect(() => {
    engineRef.current?.setOptions(options);
    saveOptions(options);
  }, [options]);

  // Global keyboard & window blur handling
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (screen === 'PLAYING') {
          e.preventDefault();
          engineRef.current?.setPaused(true);
          engineRef.current?.clearInputs();
          setScreen('PAUSED');
          return;
        } else if (screen === 'PAUSED' && !showOptions) {
          e.preventDefault();
          engineRef.current?.setPaused(false);
          setScreen('PLAYING');
          return;
        }
      }

      if (screen === 'PLAYING') {
        if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
          e.preventDefault();
        }
        engineRef.current?.handleKeyDown(e.code);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      engineRef.current?.handleKeyUp(e.code);
    };

    const onBlur = () => {
      engineRef.current?.clearInputs();
    };

    const onWindowMouseUp = (e: MouseEvent) => {
      engineRef.current?.handleMouseUp(e.button);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    window.addEventListener('mouseup', onWindowMouseUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('mouseup', onWindowMouseUp);
    };
  }, [screen, showOptions]);

  const startBossFight = (bossId: number, isBossRush: boolean, resetRushTotals: boolean) => {
    soundEngine.unlock();
    soundEngine.playUiClick();
    soundEngine.playMirrorTransition();
    if (resetRushTotals) {
      rushStatsRef.current = {
        active: isBossRush,
        bossId,
        totalTime: 0,
        totalHits: 0,
        totalReflections: 0,
        totalReflectedDamage: 0,
        maxCombo: 0,
      };
    } else {
      rushStatsRef.current.bossId = bossId;
      rushStatsRef.current.active = isBossRush;
    }

    setShowBossSelect(false);
    setShowRecords(false);
    setShowOptions(false);
    setResult(null);
    setMirrorTransition((prev) => ({
      id: (prev?.id ?? 0) + 1,
      color: BOSS_STAGES[bossId]?.accentColor ?? '#67e8f9',
    }));
    setScreen('PLAYING');
    engineRef.current?.startFight(bossId, isBossRush);
  };

  const startTutorial = () => {
    soundEngine.unlock();
    soundEngine.playUiClick();
    soundEngine.playMirrorTransition();
    rushStatsRef.current.active = false;
    setShowBossSelect(false);
    setShowRecords(false);
    setShowOptions(false);
    setResult(null);
    setMirrorTransition((prev) => ({
      id: (prev?.id ?? 0) + 1,
      color: '#5eead4',
    }));
    setScreen('PLAYING');
    engineRef.current?.startTutorial();
  };

  const handleResume = () => {
    soundEngine.playUiClick();
    engineRef.current?.setPaused(false);
    setScreen('PLAYING');
  };

  const handleRestartCurrent = () => {
    if (hudRef.current.isTutorial) {
      startTutorial();
      return;
    }
    const activeId = result?.bossId ?? rushStatsRef.current.bossId;
    const isRush = result?.isBossRush ?? rushStatsRef.current.active;
    startBossFight(activeId, isRush, false);
  };

  const handleNextBoss = () => {
    if (!result) return;
    const nextId = Math.min(BOSS_STAGES.length - 1, result.bossId + 1);
    startBossFight(nextId, true, false);
  };

  const handleQuitToTitle = () => {
    soundEngine.playUiClick();
    engineRef.current?.stop();
    engineRef.current?.clearInputs();
    setMirrorTransition(null);
    setResult(null);
    setScreen('TITLE');
  };

  const handleFinishRush = () => {
    soundEngine.playUiClick();
    setScreen('ENDING');
  };

  const showCombatHud = screen === 'PLAYING' || screen === 'PAUSED';

  return (
    <main className="w-screen h-screen bg-[#040508] flex items-center justify-center p-2 sm:p-3 overflow-hidden">
      {/* 16:9 Responsive Aspect Ratio Frame */}
      <div
        className="relative flex flex-col bg-[#06080f] border-2 border-[#2a3246] shadow-[0_0_0_2px_#030407,8px_8px_0_#020306] overflow-hidden"
        style={{
          width: 'min(1280px, calc(100vw - 1.5rem), calc((100vh - 1.5rem) * 16 / 9))',
        }}
      >
        {/* 16:9 Stage Wrapper */}
        <div className="relative w-full aspect-video overflow-hidden">
          {/* Native 480x270 Pixel Art Game Canvas */}
          <canvas
            ref={canvasRef}
            width={GAME_WIDTH}
            height={GAME_HEIGHT}
            onMouseMove={(e) => engineRef.current?.handleMouseMove(e.clientX, e.clientY)}
            onMouseDown={(e) => {
              soundEngine.unlock();
              engineRef.current?.handleMouseDown(e.button);
            }}
            onMouseUp={(e) => engineRef.current?.handleMouseUp(e.button)}
            onContextMenu={(e) => e.preventDefault()}
            className={`w-full h-full block pixel-canvas ${
              screen === 'PLAYING' ? 'cursor-none' : 'cursor-default'
            }`}
          />

          {/* Title Screen */}
          {screen === 'TITLE' && (
            <div className="absolute inset-0 z-20">
              <TitleScreen
                onStartRush={() => startBossFight(0, true, true)}
                onOpenBossSelect={() => {
                  soundEngine.unlock();
                  soundEngine.playUiClick();
                  setShowBossSelect(true);
                }}
                onStartTutorial={startTutorial}
                onOpenRecords={() => {
                  soundEngine.unlock();
                  soundEngine.playUiClick();
                  setShowRecords(true);
                }}
                onOpenOptions={() => {
                  soundEngine.unlock();
                  soundEngine.playUiClick();
                  setShowOptions(true);
                }}
              />
            </div>
          )}

          {/* Active Gameplay Top HUD & Cut-In (isolated state: zero App re-renders) */}
          {showCombatHud && (
            <LiveHudContainer
              initialHud={hudRef.current}
              listenerRef={hudListenerRef}
              onStartRushFromTutorial={() => startBossFight(0, true, true)}
              onExitTutorial={handleQuitToTitle}
            />
          )}

          {/* Ending Screen */}
          {screen === 'ENDING' && (
            <div className="absolute inset-0 z-20">
              <EndingScreen
                rushTimeSeconds={rushStatsRef.current.totalTime}
                rushHits={rushStatsRef.current.totalHits}
                rushReflections={rushStatsRef.current.totalReflections}
                rushReflectedDamage={rushStatsRef.current.totalReflectedDamage}
                rushMaxCombo={rushStatsRef.current.maxCombo}
                onPlayAgain={() => startBossFight(0, true, true)}
                onQuitToTitle={handleQuitToTitle}
              />
            </div>
          )}

          {/* Mirror-Split Screen Transition on Combat Entry */}
          {mirrorTransition && (
            <MirrorTransition
              key={mirrorTransition.id}
              accentColor={mirrorTransition.color}
              onComplete={() => setMirrorTransition(null)}
            />
          )}
        </div>

        {/* Pause Overlay */}
        {screen === 'PAUSED' && (
          <PauseOverlay
            bossName={hudRef.current.bossName}
            isTutorial={hudRef.current.isTutorial}
            onResume={handleResume}
            onRestart={handleRestartCurrent}
            onOpenOptions={() => {
              soundEngine.playUiClick();
              setShowOptions(true);
            }}
            onQuitToTitle={handleQuitToTitle}
          />
        )}

        {/* Battle Result Overlay */}
        {screen === 'RESULT' && result && (
          <ResultOverlay
            result={result}
            onRetry={handleRestartCurrent}
            onNextBoss={handleNextBoss}
            onFinishRush={handleFinishRush}
            onQuitToTitle={handleQuitToTitle}
          />
        )}

        {/* Modals */}
        {showBossSelect && (
          <BossSelectModal
            records={records}
            onSelectBoss={(bossId) => startBossFight(bossId, false, true)}
            onClose={() => setShowBossSelect(false)}
          />
        )}

        {showRecords && (
          <RecordsModal
            records={records}
            onReset={() => {
              soundEngine.playUiClick();
              setRecords(resetRecords());
            }}
            onClose={() => setShowRecords(false)}
          />
        )}

        {showOptions && (
          <OptionsModal
            options={options}
            onChange={(next) => setOptions(next)}
            onClose={() => setShowOptions(false)}
          />
        )}
      </div>
    </main>
  );
}

function LiveHudContainer({
  initialHud,
  listenerRef,
  onStartRushFromTutorial,
  onExitTutorial,
}: {
  initialHud: HudSnapshot;
  listenerRef: { current: ((snapshot: HudSnapshot) => void) | null };
  onStartRushFromTutorial: () => void;
  onExitTutorial: () => void;
}) {
  const [liveHud, setLiveHud] = useState<HudSnapshot>(initialHud);

  useEffect(() => {
    setLiveHud(initialHud);
    listenerRef.current = setLiveHud;
    return () => {
      if (listenerRef.current === setLiveHud) {
        listenerRef.current = null;
      }
    };
  }, [initialHud, listenerRef]);

  return (
    <HudOverlay
      hud={liveHud}
      onStartRushFromTutorial={onStartRushFromTutorial}
      onExitTutorial={onExitTutorial}
    />
  );
}
