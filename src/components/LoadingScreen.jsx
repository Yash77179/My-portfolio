import React, { useEffect, useState, useCallback, useRef } from "react";
import { m } from "framer-motion";
import NumberFlow from "@number-flow/react";
import { CrowdCanvas } from "./ui/skiper39";

const EASE_OUT = [0.16, 1, 0.3, 1];
const EASE_REVEAL = [0.83, 0, 0.17, 1];

const NF_SPIN = { duration: 320, easing: "cubic-bezier(0.33, 1, 0.68, 1)" };
const NF_OPACITY = { duration: 170, easing: "ease-out" };

// Progress ENVELOPE — the premium shape only, not the cadence. [elapsed ms, value].
// A reluctant wake, a long stall around two-thirds, then a decisive surge to 100.
// The actual number updates are scheduled with jittered, slope-aware delays
// (see the effect) so the count never ticks on a metronome.
const CURVE = [
  [0, 0],
  [650, 4],
  [1450, 19],
  [2200, 36],
  [2850, 51],
  [3250, 56],
  [4650, 62], // ~1.4s of near-stall
  [4900, 65],
  [5450, 100], // the surge
];
const HOLD_MS = 750; // sit on 100 before the reveal

const envAt = (t) => {
  const end = CURVE[CURVE.length - 1];
  if (t <= 0) return 0;
  if (t >= end[0]) return end[1];
  for (let i = 1; i < CURVE.length; i += 1) {
    const [t1, v1] = CURVE[i];
    if (t <= t1) {
      const [t0, v0] = CURVE[i - 1];
      const f = (t - t0) / (t1 - t0);
      return v0 + (v1 - v0) * (f * f * (3 - 2 * f)); // smoothstep softens the joins
    }
  }
  return end[1];
};

// Curved clip reveal — a large ellipse anchored below the viewport. It draws
// a breath (a tiny bulge) and then collapses toward its anchor over a long,
// sharply-eased sweep, so the site wipes in top-down behind an arced edge.
const CLIP_OPEN = "ellipse(150% 150% at 50% 132%)";
const CLIP_BULGE = "ellipse(155% 153% at 50% 134%)";
const CLIP_SHUT = "ellipse(0% 0% at 50% 132%)";

const screen = {
  initial: { clipPath: CLIP_OPEN },
  animate: { clipPath: CLIP_OPEN },
  exit: {
    clipPath: [CLIP_OPEN, CLIP_BULGE, CLIP_SHUT],
    scale: [1, 1, 1.09],
    transition: {
      duration: 1.7,
      delay: 0.35,
      times: [0, 0.14, 1],
      ease: EASE_REVEAL,
    },
  },
};

const numeral = {
  initial: { opacity: 0, y: 24, scale: 0.94, filter: "blur(12px)" },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    filter: "blur(0px)",
    transition: { duration: 0.85, ease: EASE_OUT, delay: 0.15 },
  },
  exit: {
    opacity: 0,
    y: 28,
    scale: 0.78,
    filter: "blur(13px)",
    transition: { duration: 0.55, ease: [0.5, 0, 0.75, 0] },
  },
};

const LoadingScreen = ({ onComplete }) => {
  const [progress, setProgress] = useState(0);
  const completedRef = useRef(false);

  const triggerComplete = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    if (onComplete) onComplete();
  }, [onComplete]);

  // Follow the envelope, but schedule each update with a jittered, slope-aware
  // delay: flat stretches crawl (with the odd longer hitch), the surge rattles.
  useEffect(() => {
    const start = performance.now();
    const end = CURVE[CURVE.length - 1][0];
    let timer;

    const tick = () => {
      const t = performance.now() - start;
      setProgress(Math.round(envAt(t)));

      if (t >= end) {
        setProgress(100);
        timer = setTimeout(triggerComplete, HOLD_MS);
        return;
      }

      const slope = envAt(t + 220) - envAt(t); // points gained over the next ~220ms
      let delay = Math.max(70, Math.min(560, 540 - slope * 42));
      delay *= 0.6 + Math.random() * 0.8; // ±40% jitter — kills the metronome
      if (slope < 3.5 && Math.random() < 0.22) delay *= 1.9; // occasional hitch

      timer = setTimeout(tick, delay);
    };

    timer = setTimeout(tick, 60);
    return () => clearTimeout(timer);
  }, [triggerComplete]);

  // Space / Enter / Esc to skip
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape" || e.key === " " || e.key === "Enter") {
        triggerComplete();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [triggerComplete]);

  return (
    <m.div
      key="crowd-loader-screen"
      variants={screen}
      initial="initial"
      animate="animate"
      exit="exit"
      className="fixed inset-0 z-[9999] bg-white text-black flex items-center justify-center overflow-hidden select-none"
    >
      {/* Walking crowd — untouched */}
      <div className="absolute inset-0 z-10 w-full h-full pointer-events-none overflow-hidden">
        <CrowdCanvas
          src="/images/peeps/all-peeps.png"
          rows={15}
          cols={7}
          className="absolute bottom-0 w-full h-[80vh] md:h-[85vh]"
        />
      </div>

      {/* Just the number — big, pinned to the top-centre */}
      <div className="absolute top-[4vh] md:top-[6vh] left-0 right-0 z-30 flex justify-center pointer-events-none">
        <m.div
          variants={numeral}
          initial="initial"
          animate="animate"
          exit="exit"
          role="progressbar"
          aria-label="Loading"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
          className="font-sans font-light tabular-nums tracking-tight leading-none text-black"
        >
          <NumberFlow
            value={progress}
            format={{ minimumIntegerDigits: 2 }}
            trend={1}
            spinTiming={NF_SPIN}
            transformTiming={NF_SPIN}
            opacityTiming={NF_OPACITY}
            willChange
            className="text-[8rem] md:text-[18rem]"
          />
        </m.div>
      </div>
    </m.div>
  );
};

export default LoadingScreen;
