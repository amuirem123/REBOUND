import React, { useEffect, useRef } from 'react';
import { GAME_HEIGHT, GAME_WIDTH } from '../game/types';

interface MirrorTransitionProps {
  accentColor: string;
  onComplete: () => void;
}

const SEAM_POINTS: Array<[number, number]> = [
  [284, 0],
  [254, 62],
  [266, 124],
  [226, 192],
  [196, 270],
];

function getSeamX(y: number): number {
  for (let i = 0; i < SEAM_POINTS.length - 1; i++) {
    const [x0, y0] = SEAM_POINTS[i];
    const [x1, y1] = SEAM_POINTS[i + 1];
    if (y >= y0 && y <= y1) {
      const t = (y - y0) / Math.max(1, y1 - y0);
      return Math.round(x0 + (x1 - x0) * t);
    }
  }
  return 240;
}

export const MirrorTransition: React.FC<MirrorTransitionProps> = ({
  accentColor,
  onComplete,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const totalDuration = reduceMotion ? 0.18 : 0.56;
    const crackDuration = 0.15;

    const shards = Array.from({ length: 16 }, (_, i) => {
      const y = 12 + ((i * 17) % (GAME_HEIGHT - 24));
      const side = i % 2 === 0 ? -1 : 1;
      return {
        x: getSeamX(y),
        y,
        vx: side * (55 + (i % 5) * 28),
        vy: ((i % 3) - 1) * 26,
        size: i % 3 === 0 ? 3 : 2,
      };
    });

    let rafId = 0;
    const start = performance.now();

    const frame = (now: number) => {
      const elapsed = Math.max(0, (now - start) / 1000);
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

      if (elapsed >= totalDuration) {
        onCompleteRef.current();
        return;
      }

      if (reduceMotion) {
        const alpha = Math.max(0, 1 - elapsed / totalDuration);
        ctx.fillStyle = `rgba(5, 7, 14, ${alpha.toFixed(2)})`;
        ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
        rafId = requestAnimationFrame(frame);
        return;
      }

      if (elapsed < crackDuration) {
        // Phase 1: Sealed dark mirror with luminous fracture zipping down the seam
        ctx.fillStyle = '#05070e';
        ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

        // Subtle mirror glass reflection streaks
        ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
        for (let y = 0; y < GAME_HEIGHT; y += 2) {
          const bandX = Math.round(110 - y * 0.35);
          ctx.fillRect(bandX, y, 22, 2);
          ctx.fillRect(bandX + 210, y, 14, 2);
        }

        const crackProgress = elapsed / crackDuration;
        const maxY = Math.round(GAME_HEIGHT * crackProgress);
        for (let y = 0; y <= maxY; y++) {
          const sx = getSeamX(y);
          ctx.fillStyle = accentColor;
          ctx.fillRect(sx - 2, y, 5, 1);
          ctx.fillStyle = '#e0f2fe';
          ctx.fillRect(sx - 1, y, 2, 1);
        }

        // Bright tip spark
        const tipX = getSeamX(maxY);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(tipX - 3, maxY - 1, 7, 3);
      } else {
        // Phase 2: Two fractured mirror slabs slide apart with sparkling shards
        const p = Math.min(1, (elapsed - crackDuration) / (totalDuration - crackDuration));
        const ease = 1 - Math.pow(1 - p, 3);
        const slideX = Math.round(ease * 276);
        const slideY = Math.round(ease * 12);

        for (let y = 0; y < GAME_HEIGHT; y++) {
          const sx = getSeamX(y);
          const leftEnd = sx - slideX;
          const rightStart = sx + slideX;

          // Left mirror half (slides left & slightly up)
          if (leftEnd > 0) {
            ctx.fillStyle = '#05070e';
            ctx.fillRect(0, y - slideY, leftEnd, 1);
            // Glass sheen band
            const bandL = Math.round(110 - y * 0.35) - slideX;
            if (bandL + 22 > 0 && bandL < leftEnd - 4) {
              ctx.fillStyle = 'rgba(56, 189, 248, 0.09)';
              const rx = Math.max(0, bandL);
              const rw = Math.min(leftEnd - 3, bandL + 22) - rx;
              if (rw > 0) ctx.fillRect(rx, y - slideY, rw, 1);
            }
            // Fractured cyan/silver bevel edge
            ctx.fillStyle = accentColor;
            ctx.fillRect(Math.max(0, leftEnd - 3), y - slideY, 2, 1);
            ctx.fillStyle = '#e0f2fe';
            ctx.fillRect(Math.max(0, leftEnd - 1), y - slideY, 1, 1);
          }

          // Right mirror half (slides right & slightly down)
          if (rightStart < GAME_WIDTH) {
            const ry = y + slideY;
            if (ry >= 0 && ry < GAME_HEIGHT) {
              ctx.fillStyle = '#05070e';
              ctx.fillRect(rightStart, ry, GAME_WIDTH - rightStart, 1);
              const bandR = Math.round(320 - y * 0.35) + slideX;
              if (bandR < GAME_WIDTH && bandR + 14 > rightStart + 4) {
                ctx.fillStyle = 'rgba(56, 189, 248, 0.09)';
                const rx = Math.max(rightStart + 3, bandR);
                const rw = Math.min(GAME_WIDTH, bandR + 14) - rx;
                if (rw > 0) ctx.fillRect(rx, ry, rw, 1);
              }
              ctx.fillStyle = accentColor;
              ctx.fillRect(rightStart + 1, ry, 2, 1);
              ctx.fillStyle = '#e0f2fe';
              ctx.fillRect(rightStart, ry, 1, 1);
            }
          }
        }

        // Flying pixel glass shards along the opening seam
        const shardAlpha = Math.max(0, 1 - p * 1.1);
        if (shardAlpha > 0.02) {
          ctx.save();
          ctx.globalAlpha = shardAlpha;
          for (let i = 0; i < shards.length; i++) {
            const sh = shards[i];
            const dt = elapsed - crackDuration;
            const px = Math.round(sh.x + sh.vx * dt);
            const py = Math.round(sh.y + sh.vy * dt);
            ctx.fillStyle = i % 2 === 0 ? '#e0f2fe' : accentColor;
            ctx.fillRect(px, py, sh.size, sh.size);
          }
          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [accentColor]);

  return (
    <canvas
      ref={canvasRef}
      width={GAME_WIDTH}
      height={GAME_HEIGHT}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-30 w-full h-full pixel-canvas"
    />
  );
};
