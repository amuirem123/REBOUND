import React, { useEffect, useRef } from 'react';
import { getSpriteBank } from '../game/sprites';
import { BOSS_STAGES } from '../game/stages';
import { FightResult, GAME_HEIGHT, GAME_WIDTH } from '../game/types';
import { formatTime } from './HudOverlay';

interface PauseOverlayProps {
  bossName: string;
  isTutorial?: boolean;
  onResume: () => void;
  onRestart: () => void;
  onOpenOptions: () => void;
  onQuitToTitle: () => void;
}

export const PauseOverlay: React.FC<PauseOverlayProps> = ({
  bossName,
  isTutorial = false,
  onResume,
  onRestart,
  onOpenOptions,
  onQuitToTitle,
}) => (
  <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#040508]/84 p-4">
    <div className="w-full max-w-sm px-panel p-6 text-center">
      <p className="text-xs tracking-wide text-[#8c92a4]">
        {isTutorial ? '수련의 회랑 · 튜토리얼' : bossName}
      </p>
      <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-[0.1em] text-[#f2ede2] mt-1 px-text-shadow">
        일시정지
      </h2>
      <div className="flex items-center justify-center gap-1.5 my-4">
        <span className="w-6 h-[2px] bg-[#36415c]" />
        <span className="w-1.5 h-1.5 bg-[#5eead4]" />
        <span className="w-6 h-[2px] bg-[#36415c]" />
      </div>
      <div className="flex flex-col gap-2.5">
        <button
          type="button"
          onClick={onResume}
          className="px-btn-primary px-4 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          계속하기
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="px-btn px-4 py-2 text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer"
        >
          {isTutorial ? '튜토리얼 다시하기' : '현재 보스 재도전'}
        </button>
        <button
          type="button"
          onClick={onOpenOptions}
          className="px-btn px-4 py-2 text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer"
        >
          설정
        </button>
        <button
          type="button"
          onClick={onQuitToTitle}
          className="px-4 py-2 text-xs font-medium text-[#8b91a3] hover:text-[#e6e0d4] transition-colors whitespace-nowrap shrink-0 cursor-pointer mt-1"
        >
          타이틀로 돌아가기
        </button>
      </div>
    </div>
  </div>
);

interface ResultOverlayProps {
  result: FightResult;
  onRetry: () => void;
  onNextBoss: () => void;
  onFinishRush: () => void;
  onQuitToTitle: () => void;
}

export const ResultOverlay: React.FC<ResultOverlayProps> = ({
  result,
  onRetry,
  onNextBoss,
  onFinishRush,
  onQuitToTitle,
}) => {
  const hasNextBoss =
    result.victory && result.isBossRush && result.bossId < BOSS_STAGES.length - 1;
  const isFinalClear =
    result.victory && result.isBossRush && result.bossId === BOSS_STAGES.length - 1;

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#040508]/86 p-4">
      <div className="w-full max-w-md px-panel p-6">
        <div className="text-center border-b-2 border-[#1b2030] pb-4">
          <p className="text-xs tracking-wide text-[#8c92a4]">{result.bossName}</p>
          <h2
            className={`font-display text-3xl sm:text-4xl font-bold tracking-[0.08em] mt-1 px-title-shadow ${
              result.victory ? 'text-[#5eead4]' : 'text-rose-400'
            }`}
          >
            {result.victory ? '토벌 완료' : '전사'}
          </h2>
          {result.isNewBestTime && (
            <p className="font-mono-tabular text-[11px] font-bold text-[#e5b869] mt-1.5">
              NEW BEST RECORD
            </p>
          )}
        </div>

        <div className="mt-2 divide-y-2 divide-[#161a26] text-sm">
          <div className="flex items-center justify-between py-2.5">
            <span className="text-[#8d93a5]">전투 시간</span>
            <span className="font-mono-tabular font-bold text-[#f2ede2]">
              {formatTime(result.timeSeconds)}
            </span>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <span className="text-[#8d93a5]">피격 횟수</span>
            <span className="font-mono-tabular font-bold text-[#f2ede2]">
              {result.hitsTaken}
            </span>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <span className="text-[#8d93a5]">반격 성공 (저스트)</span>
            <span className="font-mono-tabular font-bold text-[#5eead4]">
              {result.reflections}{' '}
              <span className="text-[#e5b869]">({result.justReflections})</span>
            </span>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <span className="text-[#8d93a5]">반사 피해량</span>
            <span className="font-mono-tabular font-bold text-[#5eead4]">
              {result.reflectedDamage}
            </span>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <span className="text-[#8d93a5]">최고 연속 반격</span>
            <span className="font-mono-tabular font-bold text-[#e5b869]">
              {result.maxCombo}x
            </span>
          </div>
        </div>

        <div className="mt-5 flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={onRetry}
            className="flex-1 px-btn px-4 py-2.5 text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer"
          >
            재도전
          </button>

          {hasNextBoss && (
            <button
              type="button"
              onClick={onNextBoss}
              className="flex-1 px-btn-primary px-4 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              다음 보스
            </button>
          )}

          {isFinalClear && (
            <button
              type="button"
              onClick={onFinishRush}
              className="flex-1 px-btn-gold px-4 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              엔딩 보기
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onQuitToTitle}
          className="mt-3 w-full py-1.5 text-xs font-medium text-[#848a9c] hover:text-[#e6e0d4] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          타이틀로 돌아가기
        </button>
      </div>
    </div>
  );
};

interface EndingScreenProps {
  rushTimeSeconds: number;
  rushHits: number;
  rushReflections: number;
  rushReflectedDamage: number;
  rushMaxCombo: number;
  onPlayAgain: () => void;
  onQuitToTitle: () => void;
}

export const EndingScreen: React.FC<EndingScreenProps> = ({
  rushTimeSeconds,
  rushHits,
  rushReflections,
  rushReflectedDamage,
  rushMaxCombo,
  onPlayAgain,
  onQuitToTitle,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const sprites = getSpriteBank();
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const lights = Array.from({ length: 24 }, (_, i) => ({
      x: 30 + ((i * 61) % (GAME_WIDTH - 60)),
      y: 35 + ((i * 43) % (GAME_HEIGHT - 65)),
      vy: -6 - (i % 4) * 2.5,
      color: i % 3 === 0 ? '#5eead4' : i % 3 === 1 ? '#e5b869' : '#e2dfd7',
      phase: i * 0.7,
    }));

    let rafId = 0;
    const start = performance.now();

    const draw = (now: number) => {
      const t = reduceMotion ? 0 : Math.max(0, (now - start) / 1000);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(sprites.arenas[3], 0, 0);
      ctx.fillStyle = 'rgba(5, 6, 11, 0.76)';
      ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

      for (const l of lights) {
        const y = ((l.y + t * l.vy - 30) % 220 + 220) % 220 + 30;
        const x = Math.round(l.x + Math.sin(t * 1.1 + l.phase) * 3);
        ctx.save();
        ctx.globalAlpha = 0.28 + Math.sin(t * 2 + l.phase) * 0.16;
        ctx.fillStyle = l.color;
        ctx.fillRect(x, Math.round(y), 1, 2);
        ctx.restore();
      }

      if (!reduceMotion) {
        rafId = requestAnimationFrame(draw);
      }
    };

    draw(start);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div className="relative w-full h-full flex flex-col items-center justify-center bg-[#05060a] text-[#ede8de] p-6 sm:p-10 text-center overflow-hidden">
      <canvas
        ref={canvasRef}
        width={GAME_WIDTH}
        height={GAME_HEIGHT}
        className="pointer-events-none absolute inset-0 w-full h-full object-cover pixel-canvas"
      />

      <div className="relative z-10 max-w-md w-full px-panel p-6 sm:p-8">
        <p className="font-mono-tabular text-[10px] sm:text-xs tracking-[0.22em] text-[#c8a66a]">
          THE LAST REFLECTION
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#f4efe4] mt-1.5 px-title-shadow">
          거울의 성소에 빛이 돌아왔다
        </h1>
        <p className="mt-3 text-xs sm:text-sm text-[#a5a096] leading-relaxed">
          모든 어둠의 탄막을 되받아친 끝에, 침묵했던 거울의 왕좌가 무너지고 맑은 빛이 성소를 채웠습니다.
        </p>

        <div className="mt-5 border-t-2 border-b-2 border-[#1c2130] divide-y-2 divide-[#161a26] text-sm">
          <div className="flex justify-between py-2.5">
            <span className="text-[#8d93a5]">전체 클리어 시간</span>
            <span className="font-mono-tabular font-bold text-[#5eead4]">
              {formatTime(rushTimeSeconds)}
            </span>
          </div>
          <div className="flex justify-between py-2.5">
            <span className="text-[#8d93a5]">누적 반격 성공</span>
            <span className="font-mono-tabular font-bold text-[#f2ede2]">
              {rushReflections}
            </span>
          </div>
          <div className="flex justify-between py-2.5">
            <span className="text-[#8d93a5]">누적 반사 피해량</span>
            <span className="font-mono-tabular font-bold text-[#f2ede2]">
              {rushReflectedDamage}
            </span>
          </div>
          <div className="flex justify-between py-2.5">
            <span className="text-[#8d93a5]">최고 연속 반격</span>
            <span className="font-mono-tabular font-bold text-[#e5b869]">
              {rushMaxCombo}x
            </span>
          </div>
          <div className="flex justify-between py-2.5">
            <span className="text-[#8d93a5]">총 피격 횟수</span>
            <span className="font-mono-tabular font-bold text-[#f2ede2]">
              {rushHits}
            </span>
          </div>
        </div>

        <div className="mt-6 flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={onPlayAgain}
            className="flex-1 px-btn-primary px-5 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            처음부터 다시 도전
          </button>
          <button
            type="button"
            onClick={onQuitToTitle}
            className="flex-1 px-btn px-5 py-2.5 text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer"
          >
            타이틀로
          </button>
        </div>
      </div>
    </div>
  );
};
