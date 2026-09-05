import React from 'react';
import { m, useScroll, useSpring, useReducedMotion } from 'framer-motion';

/**
 * A single line that draws itself as `targetRef` scrolls through its pinned range.
 * Meant to sit BEHIND a section's content (give it a low z-index in the parent).
 * Light: one MotionValue -> SVG `pathLength`, no rAF loop of its own.
 *
 * Drop it into any section:
 *   <div className="relative">
 *     <ScrollStroke targetRef={sectionRef} className="z-0" />
 *     <content className="relative z-10" />
 *   </div>
 */
const ScrollStroke = ({
  targetRef,
  className = '',
  color = '#eaddce',
  width = 3,
  opacity = 0.32,
  viewBox = '0 0 1000 1400',
  // Kept fully inside the viewBox (60px margin on every edge) — with
  // preserveAspectRatio="none" below, anything outside the viewBox is
  // clipped and silently never renders, which is what made the last third
  // of the old path (it ran down to y=1800 in a 1400-tall box) invisible.
  d = 'M500 60 C 200 260 800 380 500 560 S 150 820 560 1020 S 900 1220 500 1340',
}) => {
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: targetRef,
    offset: ['start start', 'end end'],
  });
  const pathLength = useSpring(scrollYProgress, {
    stiffness: 110,
    damping: 30,
    mass: 0.3,
  });

  return (
    <m.svg
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
      viewBox={viewBox}
      fill="none"
      preserveAspectRatio="none"
    >
      <m.path
        d={d}
        stroke={color}
        strokeWidth={width}
        strokeLinecap="round"
        style={{ pathLength: reduce ? 1 : pathLength, opacity }}
      />
    </m.svg>
  );
};

export default ScrollStroke;
