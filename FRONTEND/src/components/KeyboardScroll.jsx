import { useRef, useEffect, useCallback } from 'react';
import { useScroll, useSpring } from 'framer-motion';
import './KeyboardScroll.css';

const TOTAL = 37;
const framePath = (index) =>
    `/frames/upscaled-video_${String(index).padStart(3, '0')}.png`;

function KeyboardScroll() {
    const boxRef = useRef(null);
    const canvasRef = useRef(null);
    const contextRef = useRef(null);
    const bitmapsRef = useRef([]);
    const imagesRef = useRef([]);
    const lastFrameRef = useRef(-1);
    const rafRef = useRef(null);
    const sizeRef = useRef({ w: 0, h: 0 });

    const { scrollYProgress } = useScroll({
        target: boxRef,
        offset: ['start start', 'end end'],
    });

    const smoothScroll = useSpring(scrollYProgress, {
        damping: 60,
        stiffness: 400,
        mass: 0.1,
        restDelta: 0.0001,
    });

    const draw = useCallback((index) => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        if (!contextRef.current) {
            contextRef.current = canvas.getContext('2d', {
                alpha: false,
                desynchronized: true,
            });
        }

        const ctx = contextRef.current;
        if (!ctx) return;

        const frameIndex = Math.max(0, Math.min(TOTAL - 1, Math.round(index)));
        if (frameIndex === lastFrameRef.current) return;
        lastFrameRef.current = frameIndex;

        let source = bitmapsRef.current[frameIndex] || imagesRef.current[frameIndex];
        if (!source || (source instanceof HTMLImageElement && (!source.complete || !source.naturalWidth))) {
            for (let distance = 1; distance < TOTAL; distance += 1) {
                const lower = bitmapsRef.current[frameIndex - distance] || imagesRef.current[frameIndex - distance];
                if (lower && (lower instanceof ImageBitmap || (lower.complete && lower.naturalWidth))) {
                    source = lower;
                    break;
                }

                const higher = bitmapsRef.current[frameIndex + distance] || imagesRef.current[frameIndex + distance];
                if (higher && (higher instanceof ImageBitmap || (higher.complete && higher.naturalWidth))) {
                    source = higher;
                    break;
                }
            }

            if (!source) return;
        }

        const width = canvas.clientWidth;
        const height = canvas.clientHeight;

        if (sizeRef.current.w !== width || sizeRef.current.h !== height) {
            const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
            canvas.width = width * dpr;
            canvas.height = height * dpr;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            sizeRef.current = { w: width, h: height };
        }

        ctx.fillStyle = '#e8e4ed';
        ctx.fillRect(0, 0, width, height);

        const imageWidth = source.width || source.naturalWidth;
        const imageHeight = source.height || source.naturalHeight;
        const scale = Math.max(width / imageWidth, height / imageHeight);
        const renderWidth = imageWidth * scale;
        const renderHeight = imageHeight * scale;

        ctx.drawImage(
            source,
            (width - renderWidth) / 2,
            (height - renderHeight) / 2,
            renderWidth,
            renderHeight
        );
    }, []);

    useEffect(() => {
        let disposed = false;
        const images = new Array(TOTAL);
        const bitmaps = new Array(TOTAL);

        const priorityQueue = [0];
        for (let index = 3; index < TOTAL; index += 3) priorityQueue.push(index);
        for (let index = 0; index < TOTAL; index += 1) {
            if (!priorityQueue.includes(index)) priorityQueue.push(index);
        }

        const loadNext = (queue) => {
            if (disposed || queue.length === 0) return;

            const index = queue.shift();
            const image = new Image();
            image.decoding = 'async';
            image.src = framePath(index);

            image.onload = () => {
                if (disposed) return;

                images[index] = image;
                if (index === 0) requestAnimationFrame(() => draw(0));

                if (typeof createImageBitmap === 'function') {
                    createImageBitmap(image)
                        .then((bitmap) => {
                            if (!disposed) bitmaps[index] = bitmap;
                        })
                        .catch(() => {});
                }

                loadNext(queue);
            };

            image.onerror = () => loadNext(queue);
        };

        const queueCopy = [...priorityQueue];
        const worker1 = queueCopy.splice(0, Math.ceil(priorityQueue.length / 3));
        const worker2 = queueCopy.splice(0, Math.ceil(priorityQueue.length / 2));
        const worker3 = queueCopy;

        loadNext(worker1);
        loadNext(worker2);
        loadNext(worker3);

        imagesRef.current = images;
        bitmapsRef.current = bitmaps;

        return () => {
            disposed = true;
        };
    }, [draw]);

    useEffect(() => {
        const unsubscribe = smoothScroll.on('change', (value) => {
            const frameIndex = value * (TOTAL - 1);
            if (rafRef.current) cancelAnimationFrame(rafRef.current);
            rafRef.current = requestAnimationFrame(() => draw(frameIndex));
        });

        return () => {
            unsubscribe();
            if (rafRef.current) cancelAnimationFrame(rafRef.current);
        };
    }, [smoothScroll, draw]);

    useEffect(() => {
        let resizeTimer;

        const handleResize = () => {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(() => {
                sizeRef.current = { w: 0, h: 0 };
                lastFrameRef.current = -1;
                draw(smoothScroll.get() * (TOTAL - 1));
            }, 50);
        };

        window.addEventListener('resize', handleResize, { passive: true });
        return () => {
            clearTimeout(resizeTimer);
            window.removeEventListener('resize', handleResize);
        };
    }, [draw, smoothScroll]);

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
                    Skip ↓
                </button>
            </div>
        </section>
    );
}

export default KeyboardScroll;
