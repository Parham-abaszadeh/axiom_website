'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import './AxiomSplash.css';

const LOGO_SRC = '/axiom-logo.png';
const DEFAULT_STORAGE_KEY = 'axiom-splash-seen-v1';

// Letter windows are measured against the original 1280 x 720 artwork.
// The source image is reused as-is; no logo geometry or typography is redrawn.
const LETTERS = [
  { id: 'a', left: '21.0%', right: '33.5%', delay: '6.0s' },
  { id: 'x', left: '35.8%', right: '45.7%', delay: '6.55s' },
  { id: 'i', left: '49.3%', right: '50.8%', delay: '7.1s' },
  { id: 'o', left: '52.4%', right: '64.5%', delay: '7.65s' },
  { id: 'm', left: '68.5%', right: '78.5%', delay: '8.2s' },
];

/**
 * AXIOM website splash screen.
 *
 * Props:
 * - onComplete: called after the intro has faded out.
 * - duration: total animation time in milliseconds (default: 12000).
 * - showOncePerSession: play only once in the current browser tab session.
 * - storageKey: sessionStorage key used by showOncePerSession.
 * - skipLabel: accessible text for the skip button.
 */
export default function AxiomSplash({
  onComplete,
  duration = 12000,
  showOncePerSession = true,
  storageKey = DEFAULT_STORAGE_KEY,
  skipLabel = 'Skip intro',
}) {
  const [phase, setPhase] = useState('checking');
  const [closing, setClosing] = useState(false);
  const canvasRef = useRef(null);
  const fadeTimerRef = useRef(null);
  const endTimerRef = useRef(null);
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);

  onCompleteRef.current = onComplete;

  const finishSplash = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    window.clearTimeout(fadeTimerRef.current);
    setClosing(true);
    endTimerRef.current = window.setTimeout(() => {
      if (showOncePerSession) {
        try {
          window.sessionStorage.setItem(storageKey, '1');
        } catch {
          // The splash still works when storage is blocked.
        }
      }
      setPhase('done');
      onCompleteRef.current?.();
    }, 420);
  }, [showOncePerSession, storageKey]);

  useEffect(() => {
    completedRef.current = false;

    if (showOncePerSession) {
      try {
        if (window.sessionStorage.getItem(storageKey) === '1') {
          setPhase('done');
          onCompleteRef.current?.();
          return undefined;
        }
      } catch {
        // Continue normally if sessionStorage is unavailable.
      }
    }

    setClosing(false);
    setPhase('playing');

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    const effectiveDuration = reducedMotion ? Math.min(duration, 1800) : duration;
    fadeTimerRef.current = window.setTimeout(
      finishSplash,
      Math.max(0, effectiveDuration - 420),
    );

    return () => {
      window.clearTimeout(fadeTimerRef.current);
      window.clearTimeout(endTimerRef.current);
    };
  }, [duration, finishSplash, showOncePerSession, storageKey]);

  // Lightweight canvas particles and electric traces. This is decorative only;
  // the actual logo always comes from the supplied, unchanged PNG.
  useEffect(() => {
    if (phase !== 'playing' || !canvasRef.current) return undefined;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let width = 0;
    let height = 0;
    let frameId = 0;
    let startTime = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const random = (min, max) => min + Math.random() * (max - min);
    const particles = Array.from({ length: 76 }, () => ({
      x: random(0, width),
      y: random(0, height),
      radius: random(0.45, 1.35),
      speed: random(3, 13),
      drift: random(-4, 4),
      alpha: random(0.12, 0.52),
      phase: random(0, Math.PI * 2),
    }));

    const emblemPath = [
      [0.305, 0.555],
      [0.390, 0.435],
      [0.487, 0.330],
      [0.575, 0.415],
      [0.695, 0.555],
    ];
    const wordPath = [
      [0.220, 0.710],
      [0.315, 0.635],
      [0.445, 0.715],
      [0.500, 0.635],
      [0.635, 0.715],
      [0.785, 0.635],
    ];

    const pointOnPath = (points, progress) => {
      const scaled = Math.max(0, Math.min(0.9999, progress)) * (points.length - 1);
      const index = Math.floor(scaled);
      const mix = scaled - index;
      const a = points[index];
      const b = points[index + 1];
      return [
        (a[0] + (b[0] - a[0]) * mix) * width,
        (a[1] + (b[1] - a[1]) * mix) * height,
      ];
    };

    const drawSpark = (points, progress, time, intensity = 1) => {
      const [x, y] = pointOnPath(points, progress);
      const tailProgress = Math.max(0, progress - 0.105);
      const [tailX, tailY] = pointOnPath(points, tailProgress);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.shadowColor = '#35baff';
      ctx.shadowBlur = 20 * intensity;
      ctx.strokeStyle = `rgba(76, 190, 255, ${0.7 * intensity})`;
      ctx.lineWidth = 2.0 * intensity;
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      for (let i = 1; i <= 8; i += 1) {
        const t = i / 8;
        const px = tailX + (x - tailX) * t;
        const py = tailY + (y - tailY) * t;
        const jitter = Math.sin(time * 0.025 + i * 8.3) * 3.2 * intensity;
        ctx.lineTo(px + jitter, py - jitter * 0.45);
      }
      ctx.stroke();

      // Small branching electrical filaments around the moving bright point.
      for (let branch = 0; branch < 3; branch += 1) {
        const angle = time * 0.012 + branch * 2.1;
        const length = (8 + branch * 4) * intensity;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
        ctx.strokeStyle = `rgba(120, 218, 255, ${0.58 * intensity})`;
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }

      const glow = ctx.createRadialGradient(x, y, 0, x, y, 24 * intensity);
      glow.addColorStop(0, `rgba(235, 250, 255, ${0.95 * intensity})`);
      glow.addColorStop(0.18, `rgba(70, 190, 255, ${0.72 * intensity})`);
      glow.addColorStop(1, 'rgba(20, 120, 255, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, 24 * intensity, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const drawGoldPulse = (time, amount) => {
      const x = width * 0.4875;
      const y = height * 0.329;
      const radius = 13 + Math.sin(time * 0.008) * 5;
      const glow = ctx.createRadialGradient(x, y, 0, x, y, radius * 2.7);
      glow.addColorStop(0, `rgba(255, 226, 153, ${0.85 * amount})`);
      glow.addColorStop(0.25, `rgba(255, 181, 65, ${0.35 * amount})`);
      glow.addColorStop(1, 'rgba(255, 176, 60, 0)');
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, radius * 2.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const render = (timestamp) => {
      if (!startTime) startTime = timestamp;
      const elapsed = (timestamp - startTime) / 1000;
      ctx.clearRect(0, 0, width, height);

      // Sparse floating particles; intentionally restrained so the logo stays dominant.
      for (const particle of particles) {
        particle.y -= (particle.speed / 60);
        particle.x += Math.sin(elapsed * 0.5 + particle.phase) * (particle.drift / 180);
        if (particle.y < -4) {
          particle.y = height + 4;
          particle.x = random(0, width);
        }
        const twinkle = 0.72 + Math.sin(elapsed * 2 + particle.phase) * 0.28;
        ctx.fillStyle = `rgba(108, 186, 255, ${particle.alpha * twinkle})`;
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      if (elapsed >= 1.1 && elapsed <= 6.2) {
        const progress = (elapsed - 1.1) / 5.1;
        drawSpark(emblemPath, progress, timestamp, 1);
        if (progress > 0.32 && progress < 0.92) {
          drawSpark(emblemPath, Math.max(0, progress - 0.22), timestamp + 800, 0.42);
        }
      }

      if (elapsed >= 6.0 && elapsed <= 10.0) {
        const progress = (elapsed - 6.0) / 4.0;
        drawSpark(wordPath, progress, timestamp + 1300, 0.82);
      }

      if (elapsed >= 4.7 && elapsed <= 6.8) {
        const pulse = Math.min(1, (elapsed - 4.7) / 0.35, (6.8 - elapsed) / 0.55);
        drawGoldPulse(timestamp, Math.max(0, pulse));
      }

      frameId = window.requestAnimationFrame(render);
    };

    frameId = window.requestAnimationFrame(render);
    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener('resize', resize);
    };
  }, [phase]);

  if (phase !== 'playing') return null;

  const handleSkip = () => finishSplash();

  return (
    <div
      className={`axiom-splash${closing ? ' axiom-splash--closing' : ''}`}
      style={{ '--axiom-duration': `${duration}ms` }}
      role="status"
      aria-label="AXIOM intro animation"
    >
      <div className="axiom-splash__grid" aria-hidden="true" />
      <div className="axiom-splash__ambient" aria-hidden="true" />

      <div className="axiom-splash__artboard">
        <img
          className="axiom-splash__art axiom-splash__art--emblem"
          src={LOGO_SRC}
          alt=""
          draggable="false"
          fetchPriority="high"
        />

        {LETTERS.map((letter) => (
          <img
            key={letter.id}
            className="axiom-splash__art axiom-splash__letter"
            src={LOGO_SRC}
            alt=""
            aria-hidden="true"
            draggable="false"
            style={{
              '--letter-left': letter.left,
              '--letter-right': letter.right,
              '--letter-delay': letter.delay,
            }}
          />
        ))}

        <img
          className="axiom-splash__art axiom-splash__art--final"
          src={LOGO_SRC}
          alt="AXIOM"
          draggable="false"
        />
        <span className="axiom-splash__gold-flare" aria-hidden="true" />
        <canvas ref={canvasRef} className="axiom-splash__particles" aria-hidden="true" />
        <div className="axiom-splash__scan-line" aria-hidden="true" />
      </div>

      <button className="axiom-splash__skip" type="button" onClick={handleSkip}>
        {skipLabel}
      </button>
    </div>
  );
}
