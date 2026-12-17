import React, { useEffect, useRef } from 'react';
import { BOSS_STAGES } from '../game/stages';
import { getSpriteBank } from '../game/sprites';
import { GameOptions, GameRecords } from '../game/types';
import { formatTime } from './HudOverlay';
import { PixelCloseIcon, PixelLockIcon } from './PixelIcons';

interface ModalShellProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}

const ModalShell: React.FC<ModalShellProps> = ({ title, subtitle, onClose, children }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#040508]/88 p-4">
    <div className="w-full max-w-2xl px-panel overflow-hidden max-h-[90vh] flex flex-col">
      <div className="flex items-center justify-between gap-4 px-6 py-4 border-b-2 border-[#1c2130]">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-bold tracking-wide text-[#f2ede2] px-text-shadow">
            {title}
          </h2>
          {subtitle && <p className="text-xs text-[#8c92a4] mt-0.5">{subtitle}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="닫기"
          className="px-btn p-2 cursor-pointer shrink-0"
        >
          <PixelCloseIcon className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="p-6 overflow-y-auto">{children}</div>
    </div>
  </div>
);

const BossPortrait: React.FC<{
  bossId: number;
  unlocked: boolean;
  hovered: boolean;
}> = ({ bossId, unlocked, hovered }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bank = getSpriteBank();
    const bossSprites = bank.bosses[bossId];
    if (!bossSprites) return;

    const draw = (frame: number) => {
      const frames = unlocked && hovered ? bossSprites.attack : bossSprites.idle;
      const sprite = frames[frame % frames.length];
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingEnabled = false;
      ctx.save();
      if (!unlocked) {
        ctx.filter = 'brightness(0.18) contrast(1.4)';
        ctx.globalAlpha = 0.7;
      }
      ctx.drawImage(sprite, 2, 2, 44, 44);
      ctx.restore();
    };

    draw(0);
    if (!unlocked) return;

    let frame = 0;
    const interval = window.setInterval(() => {
      frame = (frame + 1) % 12;
      draw(frame);
    }, hovered ? 210 : 250);
    return () => window.clearInterval(interval);
  }, [bossId, unlocked, hovered]);

  return (
    <canvas
      ref={canvasRef}
      width={48}
      height={48}
      className="w-12 h-12 shrink-0 pixel-canvas bg-[#05060b] border-2 border-[#252c40]"
    />
  );
};

interface BossSelectModalProps {
  records: GameRecords;
  onSelectBoss: (bossId: number) => void;
  onClose: () => void;
}

export const BossSelectModal: React.FC<BossSelectModalProps> = ({
  records,
  onSelectBoss,
  onClose,
}) => {
  const [hoveredBossId, setHoveredBossId] = React.useState<number | null>(null);

  return (
    <ModalShell
      title="보스 선택"
      subtitle="해금된 지배자를 선택해 단독으로 재도전할 수 있습니다."
      onClose={onClose}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 border-t-2 border-l-2 border-[#1c2130]">
        {BOSS_STAGES.map((boss) => {
          const unlocked =
            boss.id <= records.unlockedBossIndex || Boolean(records.bosses[boss.id]?.cleared);
          const rec = records.bosses[boss.id];
          const statusLabel = rec?.cleared
            ? '토벌 완료'
            : unlocked
            ? '도전 가능'
            : '미해금';
          const isHovered = hoveredBossId === boss.id;

          return (
            <div
              key={boss.id}
              onMouseEnter={() => setHoveredBossId(boss.id)}
              onMouseLeave={() => setHoveredBossId(null)}
              className={`flex flex-col justify-between p-4 border-r-2 border-b-2 border-[#1c2130] transition-colors ${
                unlocked
                  ? isHovered
                    ? 'bg-[#0e131f]'
                    : 'bg-[#0a0d15]'
                  : 'bg-[#07090e] opacity-65'
              }`}
            >
              <div>
                <div className="flex items-start gap-3">
                  <BossPortrait
                    bossId={boss.id}
                    unlocked={unlocked}
                    hovered={isHovered}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-[10px] font-mono-tabular text-[#858b9e]">
                      <span>STAGE 0{boss.id + 1}</span>
                      <span aria-hidden="true">·</span>
                      <span style={{ color: unlocked ? boss.accentColor : '#666c7e' }}>
                        {statusLabel}
                      </span>
                    </div>
                    <h3 className="font-display text-base sm:text-lg font-bold text-[#f2ede2] mt-0.5 truncate px-text-shadow">
                      {boss.name}
                    </h3>
                    <p className="text-xs text-[#9196a8] truncate">{boss.subtitle}</p>
                  </div>
                </div>
                <p className="text-xs text-[#b7b2a8] mt-3 leading-relaxed">
                  {unlocked
                    ? boss.description
                    : '어둠의 봉인 너머에 잠든 지배자. 앞선 관문을 넘어야 모습을 드러낸다.'}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t-2 border-[#171b28] flex items-center justify-between gap-2">
                <span className="text-[11px] text-[#878d9f] font-mono-tabular">
                  {rec?.bestTimeSeconds !== null && rec?.bestTimeSeconds !== undefined
                    ? `BEST ${formatTime(rec.bestTimeSeconds)}`
                    : '기록 없음'}
                </span>

                <button
                  type="button"
                  disabled={!unlocked}
                  onClick={() => onSelectBoss(boss.id)}
                  className={`inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
                    unlocked
                      ? 'px-btn-primary cursor-pointer'
                      : 'bg-[#0b0d14] border-2 border-[#1f2433] text-[#5e6475] cursor-not-allowed'
                  }`}
                >
                  {!unlocked && <PixelLockIcon className="w-3 h-3" />}
                  <span>{unlocked ? '도전' : '잠김'}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </ModalShell>
  );
};

interface RecordsModalProps {
  records: GameRecords;
  onReset: () => void;
  onClose: () => void;
}

export const RecordsModal: React.FC<RecordsModalProps> = ({ records, onReset, onClose }) => {
  return (
    <ModalShell
      title="전투 기록"
      subtitle="누적 반격 성과 및 지배자별 토벌 전적입니다."
      onClose={onClose}
    >
      <div className="grid grid-cols-2 sm:grid-cols-4 divide-y-2 sm:divide-y-0 sm:divide-x-2 divide-[#1b2030] pb-5 border-b-2 border-[#1c2130]">
        <div className="py-2 sm:py-0 sm:pr-4">
          <div className="text-xs text-[#8b91a3]">총 반격 성공</div>
          <div className="text-lg font-mono-tabular font-bold text-[#5eead4] mt-1 px-text-shadow">
            {records.totalReflections}
          </div>
        </div>
        <div className="py-2 sm:py-0 sm:px-4">
          <div className="text-xs text-[#8b91a3]">누적 반사 피해</div>
          <div className="text-lg font-mono-tabular font-bold text-[#f2ede2] mt-1 px-text-shadow">
            {records.totalReflectedDamage}
          </div>
        </div>
        <div className="py-2 sm:py-0 sm:px-4">
          <div className="text-xs text-[#8b91a3]">최고 연속 반격</div>
          <div className="text-lg font-mono-tabular font-bold text-[#e5b869] mt-1 px-text-shadow">
            {records.bestComboStreak}x
          </div>
        </div>
        <div className="py-2 sm:py-0 sm:pl-4">
          <div className="text-xs text-[#8b91a3]">전체 러시 최단</div>
          <div className="text-lg font-mono-tabular font-bold text-[#f2ede2] mt-1 px-text-shadow">
            {records.fastestFullRushSeconds !== null
              ? formatTime(records.fastestFullRushSeconds)
              : '--:--.-'}
          </div>
        </div>
      </div>

      <div className="mt-2 divide-y-2 divide-[#171b28]">
        {BOSS_STAGES.map((boss) => {
          const rec = records.bosses[boss.id];
          return (
            <div
              key={boss.id}
              className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
            >
              <div className="flex items-baseline gap-2">
                <span className="text-[10px] font-mono-tabular text-[#6d7386]">
                  0{boss.id + 1}
                </span>
                <span className="font-display font-bold text-[#f2ede2]">{boss.name}</span>
                <span className="text-xs text-[#858b9e]">{boss.subtitle}</span>
              </div>
              <div className="flex items-center gap-4 text-[11px] font-mono-tabular text-[#c8c3b8]">
                <span>{rec?.clears ?? 0} CLEAR</span>
                <span>
                  {rec?.bestTimeSeconds !== null && rec?.bestTimeSeconds !== undefined
                    ? formatTime(rec.bestTimeSeconds)
                    : '--:--.-'}
                </span>
                <span>
                  HIT{' '}
                  {rec?.bestHitsTaken !== null && rec?.bestHitsTaken !== undefined
                    ? `${rec.bestHitsTaken}`
                    : '-'}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-6 pt-4 border-t-2 border-[#171b28] flex justify-end">
        <button
          type="button"
          onClick={onReset}
          className="px-btn-danger px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          기록 초기화
        </button>
      </div>
    </ModalShell>
  );
};

interface OptionsModalProps {
  options: GameOptions;
  onChange: (next: GameOptions) => void;
  onClose: () => void;
}

export const OptionsModal: React.FC<OptionsModalProps> = ({ options, onChange, onClose }) => {
  return (
    <ModalShell
      title="설정"
      subtitle="음향 출력 및 화면 연출을 조정합니다."
      onClose={onClose}
    >
      <div className="space-y-5">
        <div>
          <div className="flex items-center justify-between text-sm mb-2">
            <label htmlFor="master-vol" className="text-[#e6e0d4] font-medium">
              마스터 볼륨
            </label>
            <span className="font-mono-tabular text-xs text-[#5eead4]">
              {Math.round(options.masterVolume * 100)}%
            </span>
          </div>
          <input
            id="master-vol"
            type="range"
            min={0}
            max={100}
            value={Math.round(options.masterVolume * 100)}
            onChange={(e) =>
              onChange({ ...options, masterVolume: Number(e.target.value) / 100 })
            }
            className="w-full obsidian-slider cursor-pointer"
          />
        </div>

        <div>
          <div className="flex items-center justify-between text-sm mb-2">
            <label htmlFor="sfx-vol" className="text-[#e6e0d4] font-medium">
              효과음 볼륨
            </label>
            <span className="font-mono-tabular text-xs text-[#5eead4]">
              {Math.round(options.sfxVolume * 100)}%
            </span>
          </div>
          <input
            id="sfx-vol"
            type="range"
            min={0}
            max={100}
            value={Math.round(options.sfxVolume * 100)}
            onChange={(e) =>
              onChange({ ...options, sfxVolume: Number(e.target.value) / 100 })
            }
            className="w-full obsidian-slider cursor-pointer"
          />
        </div>

        <div>
          <div className="flex items-center justify-between text-sm mb-2">
            <label htmlFor="bgm-vol" className="text-[#e6e0d4] font-medium">
              배경음악 볼륨
            </label>
            <span className="font-mono-tabular text-xs text-[#5eead4]">
              {Math.round(options.bgmVolume * 100)}%
            </span>
          </div>
          <input
            id="bgm-vol"
            type="range"
            min={0}
            max={100}
            value={Math.round(options.bgmVolume * 100)}
            onChange={(e) =>
              onChange({ ...options, bgmVolume: Number(e.target.value) / 100 })
            }
            className="w-full obsidian-slider cursor-pointer"
          />
        </div>

        <div className="flex items-center justify-between pt-4 border-t-2 border-[#1c2130]">
          <div>
            <div className="text-sm font-medium text-[#e6e0d4]">화면 흔들림</div>
            <div className="text-xs text-[#8b91a3]">
              반격 성공 및 피격 시 카메라 진동 효과를 사용합니다.
            </div>
          </div>
          <button
            type="button"
            onClick={() => onChange({ ...options, screenShake: !options.screenShake })}
            className={`px-4 py-1.5 text-xs font-mono-tabular font-bold cursor-pointer whitespace-nowrap shrink-0 ${
              options.screenShake ? 'px-btn-primary' : 'px-btn'
            }`}
          >
            {options.screenShake ? 'ON' : 'OFF'}
          </button>
        </div>

        <div className="pt-4 border-t-2 border-[#1c2130]">
          <h3 className="text-xs font-semibold text-[#c9c3b8] mb-2.5">반사 탄환 속성</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs text-[#a5a096]">
            <div className="py-1.5 border-b-2 border-[#161a26]">
              <span className="text-orange-400 font-semibold">화염</span> · 반사 명중 시 추가 폭발 피해
            </div>
            <div className="py-1.5 border-b-2 border-[#161a26]">
              <span className="text-sky-400 font-semibold">얼음</span> · 반사 명중 시 보스 이동 감속
            </div>
            <div className="py-1.5 border-b-2 border-[#161a26]">
              <span className="text-[#e5b869] font-semibold">번개</span> · 반사 명중 시 자세 게이지 큰 피해
            </div>
            <div className="py-1.5 border-b-2 border-[#161a26]">
              <span className="text-purple-400 font-semibold">공허</span> · 반사 시 주변 적탄을 끌어당겨 흡수
            </div>
          </div>
        </div>
      </div>
    </ModalShell>
  );
};
