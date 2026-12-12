"use client";

import React, { useEffect, useState } from "react";
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "framer-motion";
import { Pause, Play } from "lucide-react";
import { cn } from "@/lib/utils";

const PARTICLES = [
  { id: 1, left: "16%", top: "20%", size: 5, delay: 0 },
  { id: 2, left: "82%", top: "18%", size: 7, delay: 0.9 },
  { id: 3, left: "68%", top: "76%", size: 4, delay: 1.4 },
  { id: 4, left: "22%", top: "72%", size: 6, delay: 0.4 },
  { id: 5, left: "88%", top: "52%", size: 4, delay: 1.8 },
  { id: 6, left: "46%", top: "12%", size: 5, delay: 0.7 },
  { id: 7, left: "12%", top: "48%", size: 3.5, delay: 1.1 },
  { id: 8, left: "74%", top: "36%", size: 4.5, delay: 2.1 },
];

export function AnimatedButterflyHero({ compact = false }: { compact?: boolean }) {
  const prefersReducedMotion = useReducedMotion();
  const [isMobile, setIsMobile] = useState(false);
  const [paused, setPaused] = useState(false);

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const smoothX = useSpring(mouseX, { stiffness: 70, damping: 18 });
  const smoothY = useSpring(mouseY, { stiffness: 70, damping: 18 });

  const parallaxX = useTransform(smoothX, [-1, 1], [-14, 14]);
  const parallaxY = useTransform(smoothY, [-1, 1], [-10, 10]);
  const rotateYParallax = useTransform(smoothX, [-1, 1], [-8, 8]);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion || isMobile || paused) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    mouseX.set(nx);
    mouseY.set(ny);
  };

  const resetParallax = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  const shouldAnimate = !prefersReducedMotion && !paused;

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={resetParallax}
      className={cn(
        "relative flex w-full items-center justify-center overflow-hidden rounded-3xl bg-[#050507]",
        compact ? "h-[200px] sm:h-[220px]" : "h-[320px] sm:h-[400px] lg:h-[440px]"
      )}
    >
      {/* Subtle Soft-Pink Luminous Horizon Curve */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -right-16 h-64 w-[125%] -rotate-12 rounded-[100%] bg-gradient-to-t from-[#F9A8D4]/25 via-[#F472B6]/10 to-transparent blur-2xl"
      />

      {/* Ambient Breathing Soft-Pink Halo */}
      <motion.div
        aria-hidden="true"
        animate={
          shouldAnimate
            ? { scale: [1, 1.12, 1], opacity: [0.65, 0.95, 0.65] }
            : { opacity: 0.75 }
        }
        transition={{ duration: 4.2, repeat: Infinity, ease: "easeInOut" }}
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
      >
        <div
          className={cn(
            "rounded-full bg-[#F9A8D4]/22 blur-[90px]",
            compact ? "h-40 w-40" : "h-64 w-64 sm:h-80 sm:w-80"
          )}
        />
        <div
          className={cn(
            "absolute translate-x-6 -translate-y-4 rounded-full bg-[#FBCFE8]/18 blur-[65px]",
            compact ? "h-28 w-28" : "h-44 w-44"
          )}
        />
      </motion.div>

      {/* Floating Soft-Pink Sparkles */}
      {(isMobile || compact ? PARTICLES.slice(0, 4) : PARTICLES).map((p) => (
        <motion.span
          key={p.id}
          aria-hidden="true"
          style={{ left: p.left, top: p.top, width: p.size, height: p.size }}
          animate={
            shouldAnimate
              ? {
                  y: [0, -14, 0],
                  opacity: [0.25, 0.95, 0.25],
                  scale: [0.85, 1.3, 0.85],
                }
              : { opacity: 0.45 }
          }
          transition={{
            duration: 4.2 + p.delay,
            repeat: Infinity,
            ease: "easeInOut",
            delay: p.delay,
          }}
          className="pointer-events-none absolute rounded-full bg-pink-200 shadow-[0_0_14px_rgba(249,168,212,0.95)]"
        />
      ))}

      {/* 3D Perspective Glowing Soft-Pink Butterfly */}
      <motion.div
        aria-hidden="true"
        style={
          prefersReducedMotion || isMobile
            ? undefined
            : { x: parallaxX, y: parallaxY, rotateY: rotateYParallax }
        }
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
        className="relative flex items-center justify-center [perspective:1000px]"
      >
        <motion.div
          animate={
            shouldAnimate
              ? {
                  y: [0, -10, 0],
                  rotateZ: [-8, -4.5, -8],
                }
              : { rotateZ: -6 }
          }
          transition={{
            duration: 5.0,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          className="relative flex items-center justify-center drop-shadow-[0_0_34px_rgba(249,168,212,0.6)]"
        >
          <svg
            viewBox="0 0 420 340"
            className={cn(
              compact
                ? "h-[185px] w-[225px] sm:h-[205px] sm:w-[250px]"
                : "h-[260px] w-[310px] sm:h-[330px] sm:w-[400px]"
            )}
            fill="none"
          >
            <defs>
              <radialGradient id="softPinkWingGlow" cx="48%" cy="42%" r="62%">
                <stop offset="0%" stopColor="#FFF5F7" stopOpacity="0.9" />
                <stop offset="45%" stopColor="#FBCFE8" stopOpacity="0.52" />
                <stop offset="82%" stopColor="#F472B6" stopOpacity="0.3" />
                <stop offset="100%" stopColor="#EC4899" stopOpacity="0.1" />
              </radialGradient>
              <linearGradient id="softPinkRim" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.98" />
                <stop offset="55%" stopColor="#FBCFE8" stopOpacity="0.88" />
                <stop offset="100%" stopColor="#F472B6" stopOpacity="0.5" />
              </linearGradient>
              <linearGradient id="softPinkVein" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FFF5F7" stopOpacity="0.78" />
                <stop offset="100%" stopColor="#F9A8D4" stopOpacity="0.2" />
              </linearGradient>
              <linearGradient id="pinkBodyGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#FFF5F7" />
                <stop offset="55%" stopColor="#F9A8D4" />
                <stop offset="100%" stopColor="#F472B6" />
              </linearGradient>
              <filter id="pinkGlassGlow" x="-25%" y="-25%" width="150%" height="150%">
                <feGaussianBlur stdDeviation="3.8" result="blur" />
                <feComposite in="SourceGraphic" in2="blur" operator="over" />
              </filter>
            </defs>

            {/* Left Wing Pair (hinged at thorax x=210) */}
            <motion.g
              style={{ transformOrigin: "210px 168px", transformStyle: "preserve-3d" }}
              animate={
                shouldAnimate
                  ? {
                      rotateY: [0, 56, 0],
                      scaleX: [1, 0.72, 1],
                      skewY: [0, 3.5, 0],
                    }
                  : undefined
              }
              transition={{
                duration: isMobile ? 3.2 : 2.6,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            >
              <path
                d="M206 158 C172 82, 82 34, 38 72 C10 98, 28 164, 94 184 C140 198, 184 184, 206 172 Z"
                fill="url(#softPinkWingGlow)"
                stroke="url(#softPinkRim)"
                strokeWidth="2.3"
                filter="url(#pinkGlassGlow)"
              />
              <path
                d="M196 160 C166 104, 100 66, 64 90 C46 102, 62 150, 108 166 C144 178, 176 172, 196 164 Z"
                fill="#FFF1F2"
                fillOpacity="0.18"
                stroke="url(#softPinkVein)"
                strokeWidth="1.1"
              />
              <path
                d="M202 165 C154 134, 102 104, 54 82 M198 168 C148 156, 104 146, 54 134 M196 172 C156 174, 120 176, 86 172"
                stroke="#FFF5F7"
                strokeOpacity="0.6"
                strokeWidth="1.1"
                strokeLinecap="round"
              />
              {/* Wingtip shimmer dot */}
              <circle cx="52" cy="80" r="2.2" fill="#FFF5F7" opacity="0.85" />

              <path
                d="M206 174 C174 182, 102 186, 76 226 C56 258, 92 296, 144 274 C180 258, 198 214, 208 184 Z"
                fill="url(#softPinkWingGlow)"
                stroke="url(#softPinkRim)"
                strokeWidth="2"
              />
              <path
                d="M196 184 C166 196, 118 208, 102 232 C92 248, 112 268, 142 254 C168 242, 186 212, 196 190 Z"
                fill="#FCE7F3"
                fillOpacity="0.2"
                stroke="url(#softPinkVein)"
                strokeWidth="1"
              />
            </motion.g>

            {/* Right Wing Pair (hinged at thorax x=210) */}
            <motion.g
              style={{ transformOrigin: "210px 168px", transformStyle: "preserve-3d" }}
              animate={
                shouldAnimate
                  ? {
                      rotateY: [0, -56, 0],
                      scaleX: [1, 0.72, 1],
                      skewY: [0, -3.5, 0],
                    }
                  : undefined
              }
              transition={{
                duration: isMobile ? 3.2 : 2.6,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            >
              <path
                d="M214 158 C248 82, 338 34, 382 72 C410 98, 392 164, 326 184 C280 198, 236 184, 214 172 Z"
                fill="url(#softPinkWingGlow)"
                stroke="url(#softPinkRim)"
                strokeWidth="2.3"
                filter="url(#pinkGlassGlow)"
              />
              <path
                d="M224 160 C254 104, 320 66, 356 90 C374 102, 358 150, 312 166 C276 178, 244 172, 224 164 Z"
                fill="#FFF1F2"
                fillOpacity="0.18"
                stroke="url(#softPinkVein)"
                strokeWidth="1.1"
              />
              <path
                d="M218 165 C266 134, 318 104, 366 82 M222 168 C272 156, 316 146, 366 134 M224 172 C264 174, 300 176, 334 172"
                stroke="#FFF5F7"
                strokeOpacity="0.6"
                strokeWidth="1.1"
                strokeLinecap="round"
              />
              <circle cx="368" cy="80" r="2.2" fill="#FFF5F7" opacity="0.85" />

              <path
                d="M214 174 C246 182, 318 186, 344 226 C364 258, 328 296, 276 274 C240 258, 222 214, 212 184 Z"
                fill="url(#softPinkWingGlow)"
                stroke="url(#softPinkRim)"
                strokeWidth="2"
              />
              <path
                d="M224 184 C254 196, 302 208, 318 232 C328 248, 308 268, 278 254 C252 242, 234 212, 224 190 Z"
                fill="#FCE7F3"
                fillOpacity="0.2"
                stroke="url(#softPinkVein)"
                strokeWidth="1"
              />
            </motion.g>

            {/* Thorax, Abdomen & Glowing Antennae */}
            <g>
              <path
                d="M207 132 C200 106, 186 92, 174 84"
                stroke="#FBCFE8"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <circle cx="172" cy="83" r="3" fill="#FFF5F7" />
              <path
                d="M213 132 C220 106, 234 92, 246 84"
                stroke="#FBCFE8"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <circle cx="248" cy="83" r="3" fill="#FFF5F7" />
              <ellipse cx="210" cy="146" rx="6" ry="12" fill="url(#pinkBodyGrad)" />
              <path
                d="M204 156 C204 190, 206 226, 210 238 C214 226, 216 190, 216 156 Z"
                fill="url(#pinkBodyGrad)"
              />
              <circle cx="210" cy="133" r="4.8" fill="#FFF5F7" />
            </g>
          </svg>
        </motion.div>
      </motion.div>

      {/* Accessible Pause/Play control for persistent animation (WCAG 2.2.2) */}
      {!prefersReducedMotion && !compact ? (
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-label={paused ? "Play butterfly animation" : "Pause butterfly animation"}
          title={paused ? "Play animation" : "Pause animation"}
          className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full border border-pink-300/25 bg-black/60 px-2.5 py-1 text-[11px] font-medium text-pink-200 backdrop-blur transition hover:border-pink-300/50 hover:bg-black/80"
        >
          {paused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
          <span>{paused ? "Play" : "Pause"}</span>
        </button>
      ) : null}
    </div>
  );
}
