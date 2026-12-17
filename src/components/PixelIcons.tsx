import React from 'react';

export const PixelPauseIcon: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg viewBox="0 0 12 12" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <rect x="2" y="2" width="3" height="8" fill="currentColor" />
    <rect x="7" y="2" width="3" height="8" fill="currentColor" />
  </svg>
);

export const PixelCloseIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 12 12" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <rect x="2" y="2" width="2" height="2" fill="currentColor" />
    <rect x="8" y="2" width="2" height="2" fill="currentColor" />
    <rect x="4" y="4" width="4" height="4" fill="currentColor" />
    <rect x="2" y="8" width="2" height="2" fill="currentColor" />
    <rect x="8" y="8" width="2" height="2" fill="currentColor" />
  </svg>
);

export const PixelLockIcon: React.FC<{ className?: string }> = ({ className = 'w-3 h-3' }) => (
  <svg viewBox="0 0 12 12" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <rect x="4" y="1" width="4" height="1" fill="currentColor" />
    <rect x="3" y="2" width="1" height="3" fill="currentColor" />
    <rect x="8" y="2" width="1" height="3" fill="currentColor" />
    <rect x="2" y="5" width="8" height="6" fill="currentColor" />
    <rect x="5" y="7" width="2" height="2" fill="#090b12" />
  </svg>
);

export const PixelCrystalIcon: React.FC<{
  filled: boolean;
  critical?: boolean;
  className?: string;
}> = ({
  filled,
  critical = false,
  className = 'w-3.5 h-3.5',
}) => {
  const bodyColor = !filled ? '#181e2c' : critical ? '#ef4444' : '#2dd4bf';
  return (
    <svg viewBox="0 0 10 10" shapeRendering="crispEdges" className={className} aria-hidden="true">
      {/* Outer dark pixel frame */}
      <rect x="4" y="0" width="2" height="1" fill="#030407" />
      <rect x="3" y="1" width="1" height="1" fill="#030407" />
      <rect x="6" y="1" width="1" height="1" fill="#030407" />
      <rect x="2" y="2" width="1" height="2" fill="#030407" />
      <rect x="7" y="2" width="1" height="2" fill="#030407" />
      <rect x="1" y="4" width="1" height="2" fill="#030407" />
      <rect x="8" y="4" width="1" height="2" fill="#030407" />
      <rect x="2" y="6" width="1" height="2" fill="#030407" />
      <rect x="7" y="6" width="1" height="2" fill="#030407" />
      <rect x="3" y="8" width="1" height="1" fill="#030407" />
      <rect x="6" y="8" width="1" height="1" fill="#030407" />
      <rect x="4" y="9" width="2" height="1" fill="#030407" />
      {/* Crystal body */}
      <rect x="4" y="1" width="2" height="8" fill={bodyColor} />
      <rect x="3" y="2" width="4" height="6" fill={bodyColor} />
      <rect x="2" y="4" width="6" height="2" fill={bodyColor} />
      {/* Inner facet */}
      {filled ? (
        <>
          <rect x="4" y="2" width="1" height="2" fill={critical ? '#fee2e2' : '#ccfbf1'} />
          <rect x="3" y="4" width="1" height="1" fill={critical ? '#fca5a5' : '#99f6e4'} />
          <rect x="5" y="5" width="2" height="2" fill={critical ? '#991b1b' : '#0f766e'} />
        </>
      ) : (
        <rect x="4" y="3" width="2" height="4" fill="#0b0e16" />
      )}
    </svg>
  );
};

export const PixelCursorIcon: React.FC<{ className?: string }> = ({
  className = 'w-2.5 h-2.5',
}) => (
  <svg viewBox="0 0 8 8" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <rect x="1" y="1" width="2" height="6" fill="currentColor" />
    <rect x="3" y="2" width="2" height="4" fill="currentColor" />
    <rect x="5" y="3" width="2" height="2" fill="currentColor" />
  </svg>
);
