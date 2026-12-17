import React, { useEffect, useRef } from 'react';
import { getSpriteBank } from '../game/sprites';
import { GAME_HEIGHT, GAME_WIDTH } from '../game/types';
import { drawPixelCircle, drawPixelEllipse } from '../game/pixelDraw';
import { PixelCursorIcon } from './PixelIcons';

interface TitleScreenProps {
  onStartRush: () => void;
  onOpenBossSelect: () => void;
  onStartTutorial: () => void;
  onOpenRecords: () => void;
  onOpenOptions: () => void;
}

const BRAZIER_POSITIONS = [
  { x: 14, y: 37 },
  { x: 462, y: 37 },
  { x: 14, y: 237 },
  { x: 462, y: 237 },
  { x: 164, y: 19 },
  { x: 316, y: 19 },
];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  onStartRush,
  onOpenBossSelect,
  onStartTutorial,
  onOpenRecords,
  onOpenOptions,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const sprites = getSpriteBank();
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const motes = Array.from({ length: 28 }, (_, i) => ({
      x: 160 + ((i * 53) % 300),
      y: 35 + ((i * 37) % 210),
      vy: -8 - (i % 5) * 3,
      color: i % 4 === 0 ? '#5eead4' : i % 4 === 1 ? '#fb923c' : i % 4 === 2 ? '#c084fc' : '#d4c8b0',
      size: i % 5 === 0 ? 2 : 1,
      phase: i * 0.6,
    }));

    let rafId = 0;
    const start = performance.now();

    const drawFrame = (now: number) => {
      const t = reduceMotion ? 0 : Math.max(0, (now - start) / 1000);
      ctx.imageSmoothingEnabled = false;

      ctx.drawImage(sprites.arenas[3], 0, 0);
      ctx.fillStyle = 'rgba(4, 5, 10, 0.34)';
      ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

      const sx = 342;
      ctx.fillStyle = 'rgba(94, 234, 212, 0.05)';
      ctx.fillRect(sx - 22, 30, 44, 220);
      ctx.fillStyle = 'rgba(94, 234, 212, 0.08)';
      ctx.fillRect(sx - 9, 30, 18, 220);

      ctx.save();
      ctx.fillStyle = 'rgba(94, 234, 212, 0.22)';
      drawPixelEllipse(ctx, sx, 198, 42, 16);
      ctx.fillStyle = 'rgba(212, 163, 89, 0.16)';
      drawPixelEllipse(ctx, sx, 198, 56, 22);
      ctx.restore();

      for (let i = 0; i < BRAZIER_POSITIONS.length; i++) {
        const b = BRAZIER_POSITIONS[i];
        const flick = Math.sin(t * 7.5 + i * 1.4);
        const h = flick > 0.2 ? 3 : 2;
        ctx.fillStyle = 'rgba(94, 234, 212, 0.16)';
        ctx.fillRect(b.x - 4, b.y - 4, 8, 8);
        ctx.fillStyle = '#5eead4';
        ctx.fillRect(b.x - 1, b.y - h, 2, h);
      }

      const kingIdle = sprites.bosses[3].idle;
      const kingFrame = Math.abs(Math.floor(t * 4.5)) % kingIdle.length;
      const kingSprite = kingIdle[kingFrame];
      const kingHover = Math.round(Math.sin(t * 1.6) * 2);
      if (kingSprite) {
        ctx.save();
        ctx.globalAlpha = 0.78;
        ctx.drawImage(kingSprite, sx - 21, 74 + kingHover, 42, 42);
        ctx.restore();
      }

      const playerFrame = Math.abs(Math.floor(t * 4.5)) % sprites.player.length;
      const playerSprite = sprites.player[playerFrame];
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.fillRect(sx - 10, 196, 20, 4);
      if (playerSprite) {
        ctx.drawImage(playerSprite, sx - 12, 174, 24, 24);
      }

      const ringAlpha = 0.22 + Math.sin(t * 2.5) * 0.08;
      ctx.fillStyle = `rgba(94, 234, 212, ${ringAlpha.toFixed(3)})`;
      drawPixelCircle(ctx, sx, 186, Math.round(18 + Math.sin(t * 2.0) * 1.5), 1);

      for (const m of motes) {
        const my = ((m.y + t * m.vy - 30) % 220 + 220) % 220 + 30;
        const mx = Math.round(m.x + Math.sin(t * 1.2 + m.phase) * 4);
        ctx.save();
        ctx.globalAlpha = 0.35 + Math.sin(t * 2 + m.phase) * 0.2;
        ctx.fillStyle = m.color;
        ctx.fillRect(mx, Math.round(my), m.size, m.size);
        ctx.restore();
      }

      if (!reduceMotion) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    drawFrame(start);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div className="relative w-full h-full bg-[#05060a] text-[#ede8de] overflow-hidden">
      {/* Live Pixel Art Sanctuary Backdrop */}
      <canvas
        ref={canvasRef}
        width={GAME_WIDTH}
        height={GAME_HEIGHT}
        className="absolute inset-0 w-full h-full object-cover pixel-canvas"
      />

      {/* Directional Obsidian Scrim */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(90deg, rgba(5,6,10,0.96) 0%, rgba(5,6,10,0.88) 40%, rgba(5,6,10,0.46) 72%, rgba(5,6,10,0.30) 100%)',
        }}
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(5,6,10,0.65) 0%, transparent 20%, transparent 80%, rgba(5,6,10,0.82) 100%)',
        }}
      />

      {/* Foreground Interface */}
      <div className="relative z-10 h-full flex flex-col justify-center px-7 sm:px-12 py-6">
        {/* Left-Aligned Pixel Title Crest & Stepped Menu */}
        <div className="max-w-md">
          <p className="font-mono-tabular text-[10px] sm:text-xs tracking-[0.22em] text-[#c8a66a] px-text-shadow">
            THE LAST REFLECTION
          </p>
          <h1 className="font-display text-5xl sm:text-7xl font-bold tracking-[0.08em] text-[#f4efe4] mt-1 px-title-shadow">
            REBOUND
          </h1>

          {/* Pixel Ornament Rule */}
          <div className="mt-2.5 mb-5 flex items-center gap-1.5">
            <span className="w-2 h-2 bg-[#5eead4] border border-[#030407]" />
            <span className="w-24 h-[2px] bg-[#36415c]" />
            <span className="w-1.5 h-1.5 bg-[#c8a66a]" />
            <span className="w-12 h-[2px] bg-[#22283a]" />
          </div>

          <nav aria-label="메인 메뉴" className="flex flex-col w-56 sm:w-64 gap-2">
            <button
              type="button"
              onClick={onStartRush}
              className="group px-btn-primary flex items-center justify-between px-4 py-2.5 text-sm font-bold tracking-wide whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5eead4]"
            >
              <span>보스 러시 시작</span>
              <PixelCursorIcon className="w-3 h-3 text-[#5eead4] group-hover:translate-x-0.5 transition-transform duration-100" />
            </button>

            <button
              type="button"
              onClick={onOpenBossSelect}
              className="group px-btn flex items-center justify-between px-4 py-2 text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5eead4]"
            >
              <span>보스 선택</span>
              <PixelCursorIcon className="w-2.5 h-2.5 text-[#5b647d] group-hover:text-[#5eead4] transition-colors duration-100" />
            </button>

            <button
              type="button"
              onClick={onStartTutorial}
              className="group px-btn flex items-center justify-between px-4 py-2 text-sm font-medium text-[#99f6e4] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5eead4]"
            >
              <span>튜토리얼</span>
              <PixelCursorIcon className="w-2.5 h-2.5 text-[#5eead4]/70 group-hover:text-[#5eead4] transition-colors duration-100" />
            </button>

            <button
              type="button"
              onClick={onOpenRecords}
              className="group px-btn flex items-center justify-between px-4 py-2 text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5eead4]"
            >
              <span>전투 기록</span>
              <PixelCursorIcon className="w-2.5 h-2.5 text-[#5b647d] group-hover:text-[#5eead4] transition-colors duration-100" />
            </button>

            <button
              type="button"
              onClick={onOpenOptions}
              className="group px-btn flex items-center justify-between px-4 py-2 text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5eead4]"
            >
              <span>설정</span>
              <PixelCursorIcon className="w-2.5 h-2.5 text-[#5b647d] group-hover:text-[#5eead4] transition-colors duration-100" />
            </button>
          </nav>
        </div>
      </div>
    </div>
  );
};
