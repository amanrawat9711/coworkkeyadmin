"use client";

import React, { useEffect, useRef } from "react";
import { cn } from "../lib/utils";
export function BorderBeam({
  className,
  duration = 8,
  lightColor = "#FAFAFA",
  lightWidth = 300,
}) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    let frameId;

    const animate = () => {
      const time = performance.now() / 1000;
      const offset = (time * lightWidth) % (lightWidth * 4);

      el.style.setProperty("--beam-offset", `${offset}px`);

      frameId = requestAnimationFrame(animate);
    };

    animate();
    return () => cancelAnimationFrame(frameId);
  }, [lightWidth]);

  return (
    <div
      ref={ref}
      className={cn(
        "pointer-events-none absolute inset-0 rounded-2xl overflow-hidden",
        className
      )}
      style={{
        "--beam-color": lightColor,
        "--beam-width": `${lightWidth}px`,
        "--beam-duration": `${duration}s`,
      }}
    >
      <div className="absolute inset-0 border-beam-animation rounded-2xl"></div>
    </div>
  );
}
