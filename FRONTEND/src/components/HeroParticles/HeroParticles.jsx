import { useEffect, useRef } from "react";

const HeroParticles = () => {
    const canvasRef = useRef(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d");

        let width, height;
        let mouseX = -1000;
        let mouseY = -1000;
        let targetMouseX = -1000;
        let targetMouseY = -1000;
        let animId;

        const resize = () => {
            const parent = canvas.parentElement;
            width = canvas.width = parent?.offsetWidth || window.innerWidth;
            height = canvas.height = parent?.offsetHeight || window.innerHeight;
        };
        resize();

        // ─── Particle System ───
        const PARTICLE_COUNT = 60;
        const CONNECTION_DIST = 140;

        const particles = Array.from({ length: PARTICLE_COUNT }, () => {
            const angle = Math.random() * Math.PI * 2;
            const speed = Math.random() * 0.3 + 0.1;
            return {
                x: Math.random() * width,
                y: Math.random() * height,
                baseX: 0, baseY: 0,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                radius: Math.random() * 2.2 + 0.8,
                opacity: Math.random() * 0.5 + 0.2,
                hue: 258 + Math.random() * 35,
                sat: 55 + Math.random() * 35,
                light: 55 + Math.random() * 30,
                pulseOffset: Math.random() * Math.PI * 2,
            };
        });

        particles.forEach((p) => { p.baseX = p.x; p.baseY = p.y; });

        // ─── Floating Orbs (large ambient blobs) ───
        const orbs = [
            { x: width * 0.15, y: height * 0.3, r: 180, hue: 270, speed: 0.0004, phase: 0 },
            { x: width * 0.8, y: height * 0.6, r: 220, hue: 260, speed: 0.0003, phase: 2 },
            { x: width * 0.5, y: height * 0.2, r: 140, hue: 280, speed: 0.0005, phase: 4 },
        ];

        // ─── Event Listeners ───
        const handleMouseMove = (e) => {
            const rect = canvas.getBoundingClientRect();
            targetMouseX = e.clientX - rect.left;
            targetMouseY = e.clientY - rect.top;
        };
        const handleMouseLeave = () => {
            targetMouseX = -1000;
            targetMouseY = -1000;
        };

        canvas.parentElement?.addEventListener("mousemove", handleMouseMove);
        canvas.parentElement?.addEventListener("mouseleave", handleMouseLeave);
        window.addEventListener("resize", resize);

        let time = 0;

        // ─── Render Loop ───
        const animate = () => {
            ctx.clearRect(0, 0, width, height);
            time += 0.016;

            // Smooth mouse
            mouseX += (targetMouseX - mouseX) * 0.06;
            mouseY += (targetMouseY - mouseY) * 0.06;

            // Draw ambient orbs
            orbs.forEach((orb) => {
                const ox = orb.x + Math.sin(time * orb.speed * 1000 + orb.phase) * 40;
                const oy = orb.y + Math.cos(time * orb.speed * 800 + orb.phase) * 30;
                const grad = ctx.createRadialGradient(ox, oy, 0, ox, oy, orb.r);
                grad.addColorStop(0, `hsla(${orb.hue}, 80%, 65%, 0.08)`);
                grad.addColorStop(0.5, `hsla(${orb.hue}, 70%, 55%, 0.03)`);
                grad.addColorStop(1, `hsla(${orb.hue}, 60%, 50%, 0)`);
                ctx.fillStyle = grad;
                ctx.fillRect(ox - orb.r, oy - orb.r, orb.r * 2, orb.r * 2);
            });

            // Update & draw particles
            for (let i = 0; i < particles.length; i++) {
                const p = particles[i];

                p.baseX += p.vx;
                p.baseY += p.vy;
                if (p.baseX < -20) p.baseX = width + 20;
                if (p.baseX > width + 20) p.baseX = -20;
                if (p.baseY < -20) p.baseY = height + 20;
                if (p.baseY > height + 20) p.baseY = -20;

                // Mouse pull
                const dx = mouseX - p.baseX;
                const dy = mouseY - p.baseY;
                const dist = Math.sqrt(dx * dx + dy * dy);
                const maxRange = 250;
                const influence = Math.max(0, 1 - dist / maxRange);
                const pull = influence * influence * 45;

                p.x = p.baseX + (dx / (dist || 1)) * pull;
                p.y = p.baseY + (dy / (dist || 1)) * pull;

                // Pulse
                const pulse = Math.sin(time * 2 + p.pulseOffset) * 0.3 + 1;
                const r = (p.radius + influence * 2.5) * pulse;
                const alpha = Math.min(1, (p.opacity + influence * 0.4) * pulse);

                // Draw dot
                ctx.beginPath();
                ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
                ctx.fillStyle = `hsla(${p.hue}, ${p.sat}%, ${p.light}%, ${alpha})`;
                ctx.fill();

                // Glow for engaged particles
                if (influence > 0.15) {
                    const glowR = r * 4;
                    const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, glowR);
                    glow.addColorStop(0, `hsla(${p.hue}, 80%, 70%, ${influence * 0.2})`);
                    glow.addColorStop(1, `hsla(${p.hue}, 80%, 70%, 0)`);
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, glowR, 0, Math.PI * 2);
                    ctx.fillStyle = glow;
                    ctx.fill();
                }

                // Connection lines
                for (let j = i + 1; j < particles.length; j++) {
                    const p2 = particles[j];
                    const cx = p.x - p2.x;
                    const cy = p.y - p2.y;
                    const cd = Math.sqrt(cx * cx + cy * cy);
                    if (cd < CONNECTION_DIST) {
                        const lineAlpha = (1 - cd / CONNECTION_DIST) * 0.2;
                        ctx.beginPath();
                        ctx.moveTo(p.x, p.y);
                        ctx.lineTo(p2.x, p2.y);
                        ctx.strokeStyle = `hsla(270, 70%, 68%, ${lineAlpha})`;
                        ctx.lineWidth = 0.7;
                        ctx.stroke();
                    }
                }
            }

            // Mouse cursor glow
            if (mouseX > 0 && mouseY > 0) {
                const cursorGlow = ctx.createRadialGradient(mouseX, mouseY, 0, mouseX, mouseY, 120);
                cursorGlow.addColorStop(0, "hsla(270, 80%, 70%, 0.06)");
                cursorGlow.addColorStop(0.5, "hsla(270, 70%, 60%, 0.02)");
                cursorGlow.addColorStop(1, "hsla(270, 60%, 50%, 0)");
                ctx.beginPath();
                ctx.arc(mouseX, mouseY, 120, 0, Math.PI * 2);
                ctx.fillStyle = cursorGlow;
                ctx.fill();
            }

            animId = requestAnimationFrame(animate);
        };

        animate();

        return () => {
            cancelAnimationFrame(animId);
            canvas.parentElement?.removeEventListener("mousemove", handleMouseMove);
            canvas.parentElement?.removeEventListener("mouseleave", handleMouseLeave);
            window.removeEventListener("resize", resize);
        };
    }, []);

    return (
        <canvas
            ref={canvasRef}
            className="hero-particles-canvas"
        />
    );
};

export default HeroParticles;
