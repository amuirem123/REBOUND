import React from 'react';
import { HudSnapshot } from '../game/types';
import { PixelCrystalIcon } from './PixelIcons';

interface HudOverlayProps {
  hud: HudSnapshot;
  onStartRushFromTutorial?: () => void;
  onExitTutorial?: () => void;
}

const TUTORIAL_STEPS = [
  { label: '이동', keycap: 'WASD', instruction: 'WASD로 전장을 이동하세요' },
  { label: '공격', keycap: '좌클릭', instruction: '좌클릭으로 수련 포탑을 3회 명중시키세요' },
  { label: '회피', keycap: 'SHIFT', instruction: '가시 탄환(반사 불가)을 Shift 대시로 통과해 회피하세요' },
  { label: '반사', keycap: 'SPACE', instruction: '날아오는 탄환을 Space 반사로 포탑에 2회 되돌리세요' },
  { label: '궁극기', keycap: 'Q', instruction: '마력이 가득 찼습니다! Q로 궁극기를 발동하세요' },
];

export function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const tenths = Math.floor((seconds * 10) % 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  hud,
  onStartRushFromTutorial,
  onExitTutorial,
}) => {
  const hpPct = Math.max(0, Math.min(100, (hud.bossHp / hud.bossMaxHp) * 100));
  const posturePct = Math.max(0, Math.min(100, (hud.bossPosture / hud.bossMaxPosture) * 100));
  const displayEnergy = Math.floor(hud.energy);
  const energyPct = Math.max(0, Math.min(100, (displayEnergy / hud.maxEnergy) * 100));
  const ultReady = displayEnergy >= hud.maxEnergy;

  const introAlpha = hud.introActive
    ? hud.introProgress < 0.18
      ? hud.introProgress / 0.18
      : hud.introProgress > 0.78
      ? Math.max(0, (1 - hud.introProgress) / 0.22)
      : 1
    : 0;
  const introOffsetY = hud.introActive
    ? Math.round(Math.max(0, 1 - hud.introProgress / 0.2) * 8)
    : 0;

  const hpCritical = hud.playerHp === 1;
  const activeStep = TUTORIAL_STEPS[Math.min(hud.tutorialStep, TUTORIAL_STEPS.length - 1)];

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-start p-2 sm:px-3.5 sm:pt-2.5">
      {/* Top Bar: Left (HP & Mana 2-row) · Center (Boss Bar or Tutorial Guide) · Right (Timer & Combo) */}
      <div className="flex items-start justify-between gap-2.5 sm:gap-4">
        {/* Top-Left: Player HP (top row) & Mana (bottom row) */}
        <div
          className={`w-40 sm:w-48 shrink-0 bg-[#06080f]/82 border-2 px-2 py-1.5 flex flex-col gap-1.5 shadow-[0_2px_0_#030407] transition-colors ${
            hpCritical ? 'border-[#dc2626]' : 'border-[#232838]'
          }`}
        >
          {/* Row 1: HP */}
          <div className="flex items-center justify-between gap-1.5">
            <span
              className={`text-[10px] sm:text-[11px] font-medium shrink-0 px-text-shadow ${
                hpCritical ? 'text-[#fca5a5] font-bold animate-pulse' : 'text-[#cfc9bc]'
              }`}
            >
              체력
            </span>
            <div className="flex items-center gap-0.5 sm:gap-1">
              {Array.from({ length: hud.playerMaxHp }).map((_, i) => (
                <PixelCrystalIcon
                  key={i}
                  filled={i < hud.playerHp}
                  critical={hpCritical}
                  className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${
                    hpCritical && i === 0 ? 'animate-pulse' : ''
                  }`}
                />
              ))}
            </div>
            <span
              className={`text-[10px] font-mono-tabular shrink-0 ${
                hpCritical ? 'text-[#fca5a5] font-bold animate-pulse' : 'text-[#f2ede2]'
              }`}
            >
              {hud.playerHp}/{hud.playerMaxHp}
            </span>
          </div>

          {/* Row 2: Mana */}
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] sm:text-[11px] font-medium text-[#cfc9bc] shrink-0 px-text-shadow">
              마력
            </span>
            <div className="flex-1 h-2 sm:h-2.5 px-bar-frame overflow-hidden">
              <div
                className={`h-full transition-[width] duration-75 ${
                  ultReady ? 'bg-[#5eead4]' : 'bg-[#0d9488]'
                }`}
                style={{ width: `${energyPct}%` }}
              >
                <div className="h-[2px] w-full bg-[#ccfbf1]/50" />
              </div>
            </div>
            <span
              className={`text-[10px] font-mono-tabular whitespace-nowrap shrink-0 ${
                ultReady ? 'text-[#99f6e4] font-bold' : 'text-[#cfc9bc]'
              }`}
            >
              {ultReady ? 'Q 궁극기' : `${displayEnergy}/${hud.maxEnergy}`}
            </span>
          </div>
        </div>

        {/* Top-Center: Tutorial 5-Step Guide OR Boss HP/Posture Bar */}
        {hud.isTutorial ? (
          <div className="flex-1 min-w-0 max-w-2xl mx-auto bg-[#06080f]/86 border-2 border-[#2a3347] px-2.5 py-1.5 shadow-[0_2px_0_#030407]">
            {/* Step Progress Pills */}
            <div className="flex items-center justify-between gap-1.5 mb-1">
              <div className="flex items-center gap-1 flex-wrap">
                {TUTORIAL_STEPS.map((st, idx) => {
                  const done = hud.tutorialStep > idx;
                  const current = hud.tutorialStep === idx;
                  return (
                    <span
                      key={st.label}
                      className={`px-1.5 py-0.5 text-[9px] sm:text-[10px] font-mono-tabular whitespace-nowrap border ${
                        done
                          ? 'bg-[#0d9488]/30 border-[#5eead4] text-[#99f6e4]'
                          : current
                          ? 'bg-[#1a2234] border-[#5eead4] text-[#f4efe4] font-bold'
                          : 'bg-[#090c14] border-[#1f2636] text-[#6d7488]'
                      }`}
                    >
                      {done ? '✓' : `${idx + 1}.`} {st.label}
                    </span>
                  );
                })}
              </div>
              <span className="text-[10px] font-mono-tabular font-bold text-[#5eead4] whitespace-nowrap shrink-0">
                {hud.tutorialStepProgress}
              </span>
            </div>

            {hud.tutorialStep < 5 ? (
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="px-1.5 py-0.5 text-[9px] sm:text-[10px] font-mono-tabular font-bold bg-[#141a29] border border-[#5eead4]/70 text-[#5eead4] whitespace-nowrap shrink-0">
                    {activeStep.keycap}
                  </span>
                  <span className="text-[11px] sm:text-xs text-[#f2ede2] leading-snug break-keep px-text-shadow">
                    {activeStep.instruction}
                  </span>
                </div>
                <span className="hidden md:inline text-[10px] font-mono-tabular text-[#80879b] whitespace-nowrap shrink-0">
                  ESC 일시정지
                </span>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[11px] sm:text-xs font-medium text-[#99f6e4] leading-snug break-keep px-text-shadow">
                  수련 완료! 자유롭게 연습하거나 실전에 도전하세요.
                </span>
                <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
                  {onStartRushFromTutorial && (
                    <button
                      type="button"
                      onClick={onStartRushFromTutorial}
                      className="px-btn-primary px-2.5 py-0.5 text-[10px] sm:text-[11px] font-bold whitespace-nowrap cursor-pointer"
                    >
                      보스 러시 시작
                    </button>
                  )}
                  {onExitTutorial && (
                    <button
                      type="button"
                      onClick={onExitTutorial}
                      className="px-btn px-2.5 py-0.5 text-[10px] sm:text-[11px] font-medium whitespace-nowrap cursor-pointer"
                    >
                      타이틀로
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="flex-1 max-w-xl mx-auto">
            <div className="flex items-baseline justify-between gap-2 mb-1 px-text-shadow">
              <div className="flex items-baseline gap-2 min-w-0">
                <span className="font-display text-xs sm:text-sm font-bold tracking-wide text-[#f2ede2] truncate">
                  {hud.bossName}
                </span>
                <span className="text-[11px] font-mono-tabular text-[#9298aa] whitespace-nowrap">
                  P{hud.bossPhase}/{hud.bossMaxPhases}
                </span>
              </div>
              <div className="flex items-center gap-2 text-[10px] sm:text-[11px] font-mono-tabular whitespace-nowrap">
                {hud.bossGroggy && (
                  <span className="text-[#e5b869] font-bold">
                    자세 붕괴 {hud.bossGroggyTimer.toFixed(1)}s
                  </span>
                )}
                {hud.bossShroudActive && (
                  <span className="text-purple-300 font-bold">
                    흡수 장막 {hud.bossShroudTimer.toFixed(1)}s
                  </span>
                )}
                {hud.bossMirrorStance && (
                  <span className="text-[#5eead4] font-bold">
                    거울 태세 {hud.bossMirrorTimer.toFixed(1)}s
                  </span>
                )}
                {hud.bossSlowed && (
                  <span className="text-sky-300 font-bold">
                    빙결 {hud.bossSlowTimer.toFixed(1)}s
                  </span>
                )}
                <span className="text-[#cfc9bc]">
                  {Math.ceil(hud.bossHp)}/{hud.bossMaxHp}
                </span>
              </div>
            </div>

            {/* Pixel Boss HP Bar with Phase Threshold Notches */}
            <div className="px-bar-frame relative h-2.5 sm:h-3 w-full overflow-hidden">
              <div
                className="relative h-full bg-[#b91c1c] transition-[width] duration-75"
                style={{ width: `${hpPct}%` }}
              >
                <div className="h-[2px] w-full bg-[#f87171]/60" />
              </div>
              {hud.bossMaxPhases === 2 && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 bottom-0 w-[2px] bg-[#04050a]/85"
                  style={{ left: '55%' }}
                />
              )}
              {hud.bossMaxPhases === 3 && (
                <>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute top-0 bottom-0 w-[2px] bg-[#04050a]/85"
                    style={{ left: '33%' }}
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute top-0 bottom-0 w-[2px] bg-[#04050a]/85"
                    style={{ left: '66%' }}
                  />
                </>
              )}
            </div>

            {/* Pixel Boss Posture Bar */}
            <div className="mt-1 h-1.5 sm:h-2 w-full bg-[#06070c] border-2 border-[#232838] overflow-hidden">
              <div
                className={`h-full transition-[width] duration-75 ${
                  hud.bossGroggy ? 'bg-[#f3d18a]' : 'bg-[#c89643]'
                }`}
                style={{ width: `${posturePct}%` }}
              >
                <div className="h-[1px] w-full bg-[#fef3c7]/50" />
              </div>
            </div>
          </div>
        )}

        {/* Top-Right: Elapsed Time */}
        <div
          className={`${
            hud.isTutorial ? 'w-20 sm:w-24 shrink-0' : 'w-24 sm:w-48 shrink-0'
          } flex flex-col items-end pt-0.5 px-text-shadow`}
        >
          <span className="text-xs sm:text-sm font-mono-tabular font-bold text-[#f2ede2] whitespace-nowrap">
            {formatTime(hud.elapsedTime)}
          </span>
        </div>
      </div>

      {/* Boss Entrance Cut-In Title Card */}
      {hud.introActive && (
        <div
          className="pointer-events-none absolute inset-x-0 top-[58%] -translate-y-1/2 flex flex-col items-center justify-center py-4 sm:py-5 bg-[#06080f]/92"
          style={{
            opacity: introAlpha,
            transform: `translateY(calc(-50% + ${introOffsetY}px))`,
            borderTop: `2px solid ${hud.bossAccentColor}`,
            borderBottom: `2px solid ${hud.bossAccentColor}`,
            boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.06), inset 0 -2px 0 rgba(0,0,0,0.6)',
          }}
        >
          <div
            className="text-[10px] sm:text-xs font-mono-tabular uppercase tracking-[0.26em] mb-1 px-text-shadow"
            style={{ color: hud.bossAccentColor }}
          >
            STAGE 0{hud.bossId + 1} · {hud.bossTitleEn}
          </div>
          <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-[0.12em] text-[#f4efe4] px-title-shadow text-center px-4">
            {hud.bossName}
          </h2>
          <div className="flex items-center gap-1.5 my-2">
            <span className="w-8 h-[2px]" style={{ backgroundColor: hud.bossAccentColor }} />
            <span className="w-2 h-2 border border-[#030407]" style={{ backgroundColor: hud.bossAccentColor }} />
            <span className="w-8 h-[2px]" style={{ backgroundColor: hud.bossAccentColor }} />
          </div>
          <p className="text-xs sm:text-sm tracking-[0.16em] text-[#c4bfb5] px-text-shadow text-center px-4">
            {hud.bossSubtitle}
          </p>
        </div>
      )}

      {/* Subtle Pixel Event Banner */}
      {hud.bannerText && !hud.introActive && (
        <div className="mx-auto mt-1.5 px-4 py-1 px-panel-hud text-xs sm:text-sm text-[#f0eae0] px-text-shadow tracking-wide text-center">
          {hud.bannerText}
        </div>
      )}
    </div>
  );
};
