"use client";

import { useEffect, useRef } from "react";

export type VisualMode = "Orbit" | "Waves" | "Globe";

type Props = {
  mode: VisualMode;
  analyser: AnalyserNode | null;
  playing: boolean;
};

// Project a family of 3D curves, brightening the parts closest to the listener.
export function Spectrum({ mode, analyser, playing }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const phase = useRef(0);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const bins = new Uint8Array(analyser?.frequencyBinCount ?? 0);
    let frame = 0;
    let last = 0;
    let visible = true;
    let size = 0;
    const tau = Math.PI * 2;

    function render(now: number) {
      if (!ctx || !canvas || !size) return;
      const animate = playing && !motion.matches && !document.hidden && visible;
      if (animate) {
        frame = requestAnimationFrame(render);
        if (now - last < 32) return;
        phase.current += Math.min(now - last, 60) / 1550;
        last = now;
      }
      if (analyser && animate) analyser.getByteFrequencyData(bins);
      else bins.fill(0);
      const bass = (bins[3] || 0) / 255;
      const time = phase.current;
      const width = canvas.width;
      const height = canvas.height;
      ctx.clearRect(0, 0, width, height);
      ctx.save();
      ctx.translate(width / 2, height * (mode === "Orbit" ? 0.44 : 0.5));
      ctx.scale(size, size);
      ctx.globalCompositeOperation = "lighter";
      const color = ctx.createLinearGradient(-0.78, 0.48, 0.68, -0.5);
      color.addColorStop(0, "#ff601e");
      color.addColorStop(0.22, "#ffaf65");
      color.addColorStop(0.42, "#ff4a37");
      color.addColorStop(0.62, "#c9519a");
      color.addColorStop(0.82, "#8755ee");
      color.addColorStop(1, "#839aff");
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      const lines = width > 850 ? 88 : 68;
      for (let i = 0; i < lines; i++) {
        const s = i / lines;
        const v = s * tau + time * 0.25;
        const energy = (bins[Math.floor(s * 70)] || 0) / 255;
        const fine = i % 6 !== 0;
        ctx.globalAlpha = fine ? 0.43 : 0.85;
        ctx.lineWidth = (fine ? 0.00165 : 0.0024) * (1 + energy * 0.38);
        ctx.beginPath();
        for (let j = 0; j <= 240; j++) {
          const u = (j / 240) * tau;
          let x, y, z;
          if (mode === "Orbit") {
            const twist = v + u * 3 + 0.4 * Math.sin(time + u * 2);
            const tube = 0.17 + 0.072 * Math.cos(3 * u + time) + energy * 0.055;
            const radius =
              0.76 + tube * Math.cos(twist) + 0.055 * Math.cos(4 * u - time) + bass * 0.042;
            x = radius * Math.cos(u);
            y = radius * Math.sin(u);
            z =
              tube * Math.sin(twist) +
              0.135 * Math.cos(2 * u + time) +
              0.045 * Math.sin(5 * u - time);
            const tilt = 0.83 + 0.09 * Math.sin(time);
            const py = y * Math.cos(tilt) - z * Math.sin(tilt);
            z = y * Math.sin(tilt) + z * Math.cos(tilt);
            y = py;
          } else if (mode === "Waves") {
            x = (u / Math.PI - 1) * 1.06;
            z = (s - 0.5) * 1.3;
            y =
              (Math.sin(u * 1.6 + time + v * 0.5) * 0.31 + Math.cos(u * 3.2 - time + s) * 0.13) *
                (1 + energy * 0.45) +
              z * 0.4;
          } else {
            const r = 0.78 + 0.085 * energy + 0.04 * Math.sin(6 * u + time + v);
            x = r * Math.cos(u) * Math.cos(v);
            z = r * Math.cos(u) * Math.sin(v);
            y = r * Math.sin(u);
          }
          const perspective = 3.4 / (3.4 - z);
          const angle = mode === "Waves" ? -0.1 : -0.46;
          const px = (x * Math.cos(angle) - y * Math.sin(angle)) * perspective;
          const py = (x * Math.sin(angle) + y * Math.cos(angle)) * perspective;
          if (j === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
          if ((i * 7 + j * 17) % 31 === 0) {
            const dot = (0.0045 + energy * 0.004) * perspective;
            ctx.fillRect(px, py, dot, dot);
          }
        }
        ctx.stroke();
      }
      // Deterministic dust in the outer halo, stable while paused.
      for (let i = 0; i < 1100; i++) {
        const a = i * 2.39996 + time * 0.06;
        const r = 0.64 + (Math.sin(i * 99) + 1) * 0.31;
        ctx.globalAlpha = 0.2 + (0.55 * (i % 9)) / 9;
        const d = i % 7 ? 0.003 : 0.006;
        ctx.fillRect(Math.cos(a) * r, Math.sin(a) * r * 0.74, d, d);
      }
      ctx.restore();
    }
    const draw = () => {
      cancelAnimationFrame(frame);
      last = 0;
      render(performance.now());
    };
    const resize = new ResizeObserver(() => {
      const ratio = Math.min(devicePixelRatio, 2);
      canvas.width = Math.round(canvas.clientWidth * ratio);
      canvas.height = Math.round(canvas.clientHeight * ratio);
      size = Math.min(canvas.width / 2.38, canvas.height / 2.05);
      draw();
    });
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      draw();
    });
    resize.observe(canvas);
    observer.observe(canvas);
    motion.addEventListener("change", draw);
    document.addEventListener("visibilitychange", draw);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      observer.disconnect();
      motion.removeEventListener("change", draw);
      document.removeEventListener("visibilitychange", draw);
    };
  }, [mode, analyser, playing]);
  return <canvas ref={ref} aria-hidden="true" className="absolute inset-0 h-full w-full" />;
}
