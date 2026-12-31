import { useRef, useEffect, useCallback } from 'react';
import { useScroll, useSpring } from 'framer-motion';
import './KeyboardScroll.css';

const TOTAL = 37;
const framePath = (index) =>
    `/frames-jpg/upscaled-video_${String(index).padStart(3, '0')}.jpg`;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function KeyboardScroll() {
    const boxRef = useRef(null);
    const canvasRef = useRef(null);
    const contextRef = useRef(null);
    const framesRef = useRef(new Array(TOTAL));
    const lastDrawRef = useRef({ progress: -1, w: 0, h: 0 });
    const rafRef = useRef(null);
    const pendingProgressRef = useRef(0);
    const sizeRef = useRef({ w: 0, h: 0, dpr: 1 });

    const { scrollYProgress } = useScroll({
        target: boxRef,
        offset: ['start start', 'end end'],
    });

    const smoothScroll = useSpring(scrollYProgress, {
        damping: 42,
        stiffness: 260,
        mass: 0.16,
        restDelta: 0.00001,
    });

    const getContext = useCallback(() => {
        const canvas = canvasRef.current;
        if (!canvas) return null;

        if (!contextRef.current) {
            contextRef.current = canvas.getContext('2d', {
                alpha: false,
                desynchronized: true,
            });
            if (contextRef.current) {
                contextRef.current.imageSmoothingEnabled = true;
                contextRef.current.imageSmoothingQuality = 'high';
            }
        }

        return contextRef.current;
    }, []);

    const getNearestFrame = useCallback((index) => {
        const frames = framesRef.current;
        if (frames[index]) return frames[index];

        for (let distance = 1; distance < TOTAL; distance += 1) {
            const lower = frames[index - distance];
            if (lower) return lower;

            const higher = frames[index + distance];
            if (higher) return higher;
        }

        return null;
    }, []);

    const resizeCanvasIfNeeded = useCallback((ctx) => {
        const canvas = canvasRef.current;
        if (!canvas) return null;

        const width = Math.max(1, Math.round(canvas.clientWidth));
        const height = Math.max(1, Math.round(canvas.clientHeight));
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        const current = sizeRef.current;

        if (current.w !== width || current.h !== height || current.dpr !== dpr) {
            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            sizeRef.current = { w: width, h: height, dpr };
            lastDrawRef.current = { progress: -1, w: width, h: height };
        }

        return { width, height };
    }, []);

    const drawCover = useCallback((ctx, source, width, height, alpha = 1) => {
        const imageWidth = source.width || source.naturalWidth;
        const imageHeight = source.height || source.naturalHeight;
        if (!imageWidth || !imageHeight) return;

        const scale = Math.max(width / imageWidth, height / imageHeight);
        const renderWidth = imageWidth * scale;
        const renderHeight = imageHeight * scale;

        ctx.globalAlpha = alpha;
        ctx.drawImage(
            source,
            (width - renderWidth) / 2,
            (height - renderHeight) / 2,
            renderWidth,
            renderHeight
        );
        ctx.globalAlpha = 1;
    }, []);

    const draw = useCallback((progress) => {
        const ctx = getContext();
        if (!ctx) return;

        const size = resizeCanvasIfNeeded(ctx);
        if (!size) return;

        const normalized = clamp(progress, 0, TOTAL - 1);
        const roundedProgress = Math.round(normalized * 1000) / 1000;
        const previous = lastDrawRef.current;

        if (
            previous.progress === roundedProgress &&
            previous.w === size.width &&
            previous.h === size.height
        ) {
            return;
        }

        const lowerIndex = Math.floor(normalized);
        const upperIndex = Math.min(TOTAL - 1, lowerIndex + 1);
        const mix = normalized - lowerIndex;
        const lower = getNearestFrame(lowerIndex);
        const upper = framesRef.current[upperIndex];

        if (!lower) return;

        ctx.fillStyle = '#e8e4ed';
        ctx.fillRect(0, 0, size.width, size.height);
        drawCover(ctx, lower, size.width, size.height, 1);

        if (upper && upper !== lower && mix > 0.01) {
            drawCover(ctx, upper, size.width, size.height, mix);
        }

        lastDrawRef.current = {
            progress: roundedProgress,
            w: size.width,
            h: size.height,
        };
    }, [drawCover, getContext, getNearestFrame, resizeCanvasIfNeeded]);

    const scheduleDraw = useCallback((progress) => {
        pendingProgressRef.current = progress;
        if (rafRef.current) return;

        rafRef.current = requestAnimationFrame(() => {
            rafRef.current = null;
            draw(pendingProgressRef.current);
        });
    }, [draw]);

    useEffect(() => {
        let disposed = false;
        const queue = [0, 1, 2];
        for (let index = 3; index < TOTAL; index += 3) queue.push(index);
        for (let index = 0; index < TOTAL; index += 1) {
            if (!queue.includes(index)) queue.push(index);
        }

        const loadFrame = async (index) => {
            const response = await fetch(framePath(index), { cache: 'force-cache' });
            const blob = await response.blob();

            if (typeof createImageBitmap === 'function') {
                return createImageBitmap(blob);
            }

            const image = new Image();
            image.decoding = 'async';
            image.src = URL.createObjectURL(blob);
            await image.decode();
            URL.revokeObjectURL(image.src);
            return image;
        };

        const worker = async () => {
            while (!disposed && queue.length) {
                const index = queue.shift();
                try {
                    const frame = await loadFrame(index);
                    if (disposed) {
                        if (frame.close) frame.close();
                        return;
                    }

                    framesRef.current[index] = frame;
                    if (index <= 2) scheduleDraw(pendingProgressRef.current);
                } catch {
                    // Keep scrolling smooth even if a single frame fails to load.
                }
            }
        };

        const workers = Array.from({ length: 6 }, worker);

        return () => {
            disposed = true;
            workers.forEach((promise) => promise.catch(() => {}));
            framesRef.current.forEach((frame) => {
                if (frame && frame.close) frame.close();
            });
        };
    }, [scheduleDraw]);

    useEffect(() => {
        const unsubscribe = smoothScroll.on('change', (value) => {
            scheduleDraw(value * (TOTAL - 1));
        });

        scheduleDraw(smoothScroll.get() * (TOTAL - 1));

        return () => {
            unsubscribe();
            if (rafRef.current) cancelAnimationFrame(rafRef.current);
        };
    }, [scheduleDraw, smoothScroll]);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas || typeof ResizeObserver === 'undefined') return undefined;

        const observer = new ResizeObserver(() => {
            sizeRef.current = { w: 0, h: 0, dpr: 1 };
            scheduleDraw(pendingProgressRef.current);
        });

        observer.observe(canvas);
        return () => observer.disconnect();
    }, [scheduleDraw]);

    const skip = useCallback(() => {
        const section = boxRef.current;
        if (section) {
            window.scrollTo({
                top: section.offsetTop + section.offsetHeight,
                behavior: 'smooth',
            });
        }
    }, []);

    return (
        <section className="ks" ref={boxRef} id="scrollytelling">
            <div className="ks__pin">
                <canvas ref={canvasRef} className="ks__cv" />
                <button className="ks__skip" onClick={skip}>
                    Skip down
                </button>
            </div>
        </section>
    );
}

export default KeyboardScroll;
