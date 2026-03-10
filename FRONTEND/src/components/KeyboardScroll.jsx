import { useRef, useEffect, useCallback } from 'react';
import { useScroll, useSpring } from 'framer-motion';
import './KeyboardScroll.css';

const TOTAL = 37;
const fp = (i) => `/frames/upscaled-video_${String(i).padStart(3, '0')}.png`;

function KeyboardScroll() {
    const boxRef = useRef(null);
    const cvRef = useRef(null);
    const ctxR = useRef(null);
    const bitmaps = useRef([]);
    const imgs = useRef([]);
    const last = useRef(-1);
    const raf = useRef(null);
    const sz = useRef({ w: 0, h: 0 });

    const { scrollYProgress } = useScroll({
        target: boxRef,
        offset: ['start start', 'end end'],
    });

    /* Gently smooth the scroll for an ultra-fluid feel */
    const smoothScroll = useSpring(scrollYProgress, {
        damping: 60,
        stiffness: 400,
        mass: 0.1,
        restDelta: 0.0001
    });

    /* ── Ultra-fast draw ── */
    const draw = useCallback((idx) => {
        const c = cvRef.current;
        if (!c) return;
        if (!ctxR.current) {
            ctxR.current = c.getContext('2d', { alpha: false, desynchronized: true });
        }
        const cx = ctxR.current;
        if (!cx) return;

        const fi = Math.max(0, Math.min(TOTAL - 1, Math.round(idx)));
        if (fi === last.current) return;
        last.current = fi;

        let src = bitmaps.current[fi] || imgs.current[fi];
        if (!src || (src instanceof HTMLImageElement && (!src.complete || !src.naturalWidth))) {
            for (let d = 1; d < TOTAL; d++) {
                const lo = bitmaps.current[fi - d] || imgs.current[fi - d];
                if (lo && (lo instanceof ImageBitmap || (lo.complete && lo.naturalWidth))) { src = lo; break; }
                const hi = bitmaps.current[fi + d] || imgs.current[fi + d];
                if (hi && (hi instanceof ImageBitmap || (hi.complete && hi.naturalWidth))) { src = hi; break; }
            }
            if (!src) return; // Wait until an image is ready
        }

        const w = c.clientWidth;
        const h = c.clientHeight;

        if (sz.current.w !== w || sz.current.h !== h) {
            const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
            c.width = w * dpr;
            c.height = h * dpr;
            cx.setTransform(dpr, 0, 0, dpr, 0, 0);
            sz.current = { w, h };
        }

        /* Fill light background first */
        cx.fillStyle = '#e8e4ed';
        cx.fillRect(0, 0, w, h);

        const iw = src.width || src.naturalWidth;
        const ih = src.height || src.naturalHeight;

        /* COVER fit to fill the side space completely */
        const scale = Math.max(w / iw, h / ih);
        const rw = iw * scale, rh = ih * scale;

        cx.drawImage(src, (w - rw) / 2, (h - rh) / 2, rw, rh);
    }, []);

    /* ── Background Preload (Zero Loading Time) ── */
    useEffect(() => {
        let dead = false;
        const images = new Array(TOTAL);
        const bmps = new Array(TOTAL);

        const q = [0];
        for (let i = 3; i < TOTAL; i += 3) q.push(i);
        for (let i = 0; i < TOTAL; i++) if (!q.includes(i)) q.push(i);

        const loadNext = (indexQueue) => {
            if (dead || indexQueue.length === 0) return;
            const i = indexQueue.shift();

            const im = new Image();
            im.decoding = 'async';
            im.src = fp(i);

            const onloadObj = () => {
                if (dead) return;
                images[i] = im;

                // Draw very first frame immediately so it shows instantly
                if (i === 0) requestAnimationFrame(() => draw(0));

                if (typeof createImageBitmap === 'function') {
                    createImageBitmap(im).then(bm => {
                        if (!dead) bmps[i] = bm;
                    }).catch(() => { });
                }
                loadNext(indexQueue);
            };

            im.onload = onloadObj;
            im.onerror = () => loadNext(indexQueue);
        };

        // 3 background workers
        const qCopy1 = [...q];
        const w1 = qCopy1.splice(0, Math.ceil(q.length / 3));
        const w2 = qCopy1.splice(0, Math.ceil(q.length / 2));
        const w3 = qCopy1;

        loadNext(w1);
        loadNext(w2);
        loadNext(w3);

        imgs.current = images;
        bitmaps.current = bmps;
        return () => { dead = true; };
    }, [draw]);

    /* ── Smooth Scroll map ── */
    useEffect(() => {
        const unsub = smoothScroll.on('change', (v) => {
            const fi = v * (TOTAL - 1);
            if (raf.current) cancelAnimationFrame(raf.current);
            raf.current = requestAnimationFrame(() => draw(fi));
        });
        return () => { unsub(); if (raf.current) cancelAnimationFrame(raf.current); };
    }, [smoothScroll, draw]);

    useEffect(() => {
        let t;
        const h = () => { clearTimeout(t); t = setTimeout(() => { sz.current = { w: 0, h: 0 }; last.current = -1; draw(smoothScroll.get() * (TOTAL - 1)); }, 50); };
        window.addEventListener('resize', h, { passive: true });
        return () => { clearTimeout(t); window.removeEventListener('resize', h); };
    }, [draw, smoothScroll]);

    const skip = useCallback(() => {
        const s = boxRef.current;
        if (s) window.scrollTo({ top: s.offsetTop + s.offsetHeight, behavior: 'smooth' });
    }, []);

    return (
        <section className="ks" ref={boxRef} id="scrollytelling">
            <div className="ks__pin">
                <canvas ref={cvRef} className="ks__cv" />
                <button className="ks__skip" onClick={skip}>Skip ↓</button>
            </div>
        </section>
    );
}

export default KeyboardScroll;
