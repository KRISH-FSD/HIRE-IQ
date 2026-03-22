import { useEffect, useRef } from "react";

/**
 * AudioWaveVisualizer
 *
 * Props:
 *  analyserNode  — Web Audio API AnalyserNode (live mic data)
 *  isActive      — boolean, false = idle breathing animation
 *  isLightMode   — boolean, adapts colors to theme
 *  width         — canvas width  (default 100% via CSS)
 *  height        — canvas height (default 80)
 */
const AudioWaveVisualizer = ({
    analyserNode,
    isActive = false,
    isLightMode = false,
    height = 80,
}) => {
    const canvasRef = useRef(null);
    const rafRef    = useRef(null);
    const timeRef   = useRef(0);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d");

        // Resize observer so canvas always matches its CSS size
        const ro = new ResizeObserver((entries) => {
            for (const entry of entries) {
                canvas.width  = entry.contentRect.width  * window.devicePixelRatio;
                canvas.height = entry.contentRect.height * window.devicePixelRatio;
                ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
            }
        });
        ro.observe(canvas);

        // Frequency buffer
        const bufSize = analyserNode ? analyserNode.frequencyBinCount : 128;
        const dataArr = new Uint8Array(bufSize);

        // Wave definitions: { color1, color2, freqMult, ampMult, phaseOffset, lineWidth, opacity }
        const waveDefs = isLightMode
            ? [
                { c1: "#7c3aed", c2: "#c026d3", freqMult: 1.0, ampMult: 1.00, phase: 0.0,  lw: 2.0, alpha: 0.85 },
                { c1: "#0ea5e9", c2: "#7c3aed", freqMult: 1.3, ampMult: 0.75, phase: 0.8,  lw: 1.5, alpha: 0.70 },
                { c1: "#ec4899", c2: "#0ea5e9", freqMult: 0.7, ampMult: 0.55, phase: 1.6,  lw: 1.2, alpha: 0.55 },
                { c1: "#a855f7", c2: "#38bdf8", freqMult: 1.8, ampMult: 0.40, phase: 2.5,  lw: 1.0, alpha: 0.40 },
            ]
            : [
                { c1: "#38bdf8", c2: "#ec4899", freqMult: 1.0, ampMult: 1.00, phase: 0.0,  lw: 2.2, alpha: 0.90 },
                { c1: "#818cf8", c2: "#38bdf8", freqMult: 1.3, ampMult: 0.72, phase: 0.8,  lw: 1.6, alpha: 0.72 },
                { c1: "#c084fc", c2: "#f472b6", freqMult: 0.7, ampMult: 0.55, phase: 1.6,  lw: 1.3, alpha: 0.55 },
                { c1: "#34d399", c2: "#818cf8", freqMult: 1.8, ampMult: 0.38, phase: 2.5,  lw: 1.0, alpha: 0.40 },
            ];

        const draw = () => {
            const W = canvas.width  / window.devicePixelRatio;
            const H = canvas.height / window.devicePixelRatio;
            ctx.clearRect(0, 0, W, H);

            // Get real audio energy if analyser is live
            let energy = 0;
            if (analyserNode && isActive) {
                analyserNode.getByteFrequencyData(dataArr);
                const sum = dataArr.reduce((a, b) => a + b, 0);
                energy = Math.min(1, (sum / dataArr.length) / 100);
            }

            // Idle "breathing" when not recording
            const breathe = isActive
                ? energy
                : 0.08 + 0.07 * Math.sin(timeRef.current * 0.6);

            timeRef.current += 0.018;

            const midY    = H / 2;
            const maxAmp  = midY * 0.88;
            const POINTS  = 200;

            for (const wd of waveDefs) {
                const amp = maxAmp * wd.ampMult * Math.max(0.12, breathe);

                ctx.beginPath();
                ctx.lineWidth = wd.lw;

                // Horizontal gradient across the wave
                const grad = ctx.createLinearGradient(0, 0, W, 0);
                grad.addColorStop(0,    wd.c1 + "00");
                grad.addColorStop(0.15, wd.c1);
                grad.addColorStop(0.5,  wd.c2);
                grad.addColorStop(0.85, wd.c1);
                grad.addColorStop(1,    wd.c1 + "00");
                ctx.strokeStyle = grad;
                ctx.globalAlpha = wd.alpha * Math.max(0.25, 0.5 + breathe);

                for (let i = 0; i <= POINTS; i++) {
                    const x = (i / POINTS) * W;
                    const t = (i / POINTS) * Math.PI * 2 * wd.freqMult;

                    // Build a compound wave that echoes the reference image's "spine + side lobes"
                    const y = midY
                        + amp * Math.sin(t + timeRef.current * 1.4 + wd.phase)
                        * Math.pow(Math.sin((i / POINTS) * Math.PI), 1.1); // envelope: zero at edges

                    if (i === 0) ctx.moveTo(x, y);
                    else         ctx.lineTo(x, y);
                }

                ctx.shadowColor = wd.c2;
                ctx.shadowBlur  = isActive ? 14 : 6;
                ctx.stroke();
                ctx.shadowBlur  = 0;
                ctx.globalAlpha = 1;
            }

            rafRef.current = requestAnimationFrame(draw);
        };

        draw();

        return () => {
            cancelAnimationFrame(rafRef.current);
            ro.disconnect();
        };
    }, [analyserNode, isActive, isLightMode]);

    return (
        <canvas
            ref={canvasRef}
            style={{
                width: "100%",
                height: `${height}px`,
                display: "block",
            }}
            aria-label="Audio waveform visualizer"
        />
    );
};

export default AudioWaveVisualizer;
