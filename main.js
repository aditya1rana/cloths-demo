/**
 * APEX — Premium Fashion Brand
 * main.js — ES6+ Modular Architecture
 *
 * modules:
 *  - TigerExperience  → dual-canvas procedural cheetah animation with GSAP scrub
 *  - LenisController  → buttery smooth scroll
 *  - Carousel         → featured pieces horizontal scroll
 *  - RevealObserver   → scroll-triggered section reveals
 *  - Navbar           → hide/show + style on scroll
 */

'use strict';

// ══════════════════════════════════════════════════════════
//  UTILITIES
// ══════════════════════════════════════════════════════════

function debounce(fn, delay = 150) {
    let timer;
    return (...args) => {
        clearTimeout(timer);
        timer = setTimeout(() => fn(...args), delay);
    };
}

function lerp(a, b, t) {
    return a + (b - a) * t;
}

function clamp(val, min, max) {
    return Math.min(Math.max(val, min), max);
}

// ══════════════════════════════════════════════════════════
//  CHEETAH FRAME RENDERER  (procedural 242-frame animation)
//
//  If you drop real frames into assets/frames/ezgif-frame-NNN.jpg
//  flip USE_REAL_FRAMES to true and it will load them instead.
// ══════════════════════════════════════════════════════════

const TOTAL_FRAMES = 242;
const USE_REAL_FRAMES = (() => {
    // Auto-detect: if the folder exists we'll find out at load time
    return false; // set to true when you have the actual frames
})();

/**
 * TigerExperience
 *
 * Responsibilities:
 *  1. Generate / preload cheetah frames
 *  2. Manage dual-canvas rendering (foreground contain, ambient blurred cover)
 *  3. Bind GSAP ScrollTrigger to scrub frames on scroll
 *  4. RAF render loop
 *  5. Debounced resize handling
 */
class TigerExperience {
    constructor() {
        this.fgCanvas = document.getElementById('tiger-canvas');
        this.bgCanvas = document.getElementById('ambient-canvas');
        this.fgCtx = this.fgCanvas.getContext('2d');
        this.bgCtx = this.bgCanvas.getContext('2d');

        this.frames = [];      // OffscreenCanvas or HTMLImageElement
        this.currentFrame = 0;      // float — interpolated
        this.targetFrame = 0;      // integer from scroll
        this.isReady = false;
        this.animId = null;
        this.scrollProgress = 0;

        this._buildProceduralFrames();
    }

    // ─── 1. FRAME GENERATION ───────────────────────────────

    /**
     * Build 242 cheetah silhouette frames using OffscreenCanvas path drawing.
     * Each frame shows a slightly different running pose interpolated between
     * 8 keyframe shapes. This gives a convincing scrub-based running cycle.
     */
    _buildProceduralFrames() {
        const W = 1200, H = 675;
        this.frameW = W;
        this.frameH = H;

        // Keyframe body poses: each is [x, y, scaleX, scaleY, legPhase]
        const KEYFRAMES = 8;

        for (let i = 0; i < TOTAL_FRAMES; i++) {
            const oc = new OffscreenCanvas(W, H);
            const ctx = oc.getContext('2d');

            // Normalized position in the run cycle (0–1 loops 4× across 242 frames)
            const cycle = (i / TOTAL_FRAMES) * 4;
            const t = cycle % 1; // 0..1 within one stride

            this._drawCheetahFrame(ctx, W, H, t, i / TOTAL_FRAMES);
            this.frames.push(oc);
        }

        this.isReady = true;
        this._init();
    }

    /**
     * Draw one cheetah running frame.
     * @param {OffscreenCanvasRenderingContext2D} ctx
     * @param {number} W canvas width
     * @param {number} H canvas height
     * @param {number} t  0–1, position within one run stride
     * @param {number} p  0–1, global progress across 242 frames
     */
    _drawCheetahFrame(ctx, W, H, t, p) {
        ctx.clearRect(0, 0, W, H);

        // Rich background — shifts from deep night to warm amber as scroll advances
        const bgHue = lerp(220, 30, p);
        const bgLit = lerp(5, 18, p);
        const grad = ctx.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, `hsl(${bgHue},40%,${bgLit}%)`);
        grad.addColorStop(1, `hsl(${bgHue + 20},50%,${bgLit * 0.5}%)`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);

        // Atmospheric dust particles
        this._drawDust(ctx, W, H, t, p);

        // Ground — horizon line
        this._drawGround(ctx, W, H, t, p);

        // Cheetah body
        this._drawCheetah(ctx, W, H, t, p);

        // Motion streak
        this._drawMotionTrail(ctx, W, H, t, p);
    }

    _drawDust(ctx, W, H, t, p) {
        const alpha = 0.06 + p * 0.12;
        ctx.save();
        for (let i = 0; i < 40; i++) {
            const px = ((i * 137.5 + p * 800 + t * 200) % W);
            const py = H * 0.6 + Math.sin(i * 23.7 + t * 8) * 30;
            const r = 2 + (i % 5) * 3;
            const dustAlpha = alpha * (0.3 + 0.7 * ((i % 3) / 2));
            ctx.beginPath();
            ctx.arc(px, py, r, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(200,160,100,${dustAlpha})`;
            ctx.fill();
        }
        ctx.restore();
    }

    _drawGround(ctx, W, H, t, p) {
        const horizY = H * 0.62;
        const groundGrad = ctx.createLinearGradient(0, horizY, 0, H);
        groundGrad.addColorStop(0, `rgba(80,55,30,${0.3 + p * 0.4})`);
        groundGrad.addColorStop(1, `rgba(30,20,10,${0.8 + p * 0.2})`);
        ctx.fillStyle = groundGrad;
        ctx.fillRect(0, horizY, W, H - horizY);

        // Ground speed lines
        ctx.save();
        ctx.globalAlpha = 0.12 + t * 0.08;
        ctx.strokeStyle = `hsl(35,60%,${40 + p * 20}%)`;
        ctx.lineWidth = 1;
        for (let i = 0; i < 12; i++) {
            const lx = ((i / 12) * W + t * 300 + p * 500) % W;
            const ly = horizY + 10 + i * 8;
            ctx.beginPath();
            ctx.moveTo(lx - 80, ly);
            ctx.lineTo(lx, ly);
            ctx.stroke();
        }
        ctx.restore();
    }

    _drawCheetah(ctx, W, H, t, p) {
        // Cheetah centre position — runs from right to left slightly, then loops
        const baseX = W * 0.52;
        const baseY = H * 0.56;

        // Body bob during run
        const bob = Math.sin(t * Math.PI * 2) * 12;

        ctx.save();
        ctx.translate(baseX, baseY + bob);

        // Warm/cold tone based on progress
        const bodyHue = lerp(30, 45, p);
        const spotAlpha = 0.55 + p * 0.2;
        const bodyColor = `hsl(${bodyHue},70%,55%)`;
        const shadowColor = `hsl(${bodyHue},50%,25%)`;

        // ── BODY ──────────────────────────────────────────────
        // Main body ellipse
        ctx.beginPath();
        ctx.ellipse(0, 0, 140, 55, -0.15 + Math.sin(t * Math.PI * 2) * 0.05, 0, Math.PI * 2);
        ctx.fillStyle = bodyColor;
        ctx.fill();

        // Body shadow underside
        ctx.beginPath();
        ctx.ellipse(0, 15, 130, 40, -0.15, 0, Math.PI * 2);
        ctx.fillStyle = shadowColor;
        ctx.fill();

        // ── HEAD ──────────────────────────────────────────────
        const headX = 120;
        const headY = -30 + Math.sin(t * Math.PI * 2) * 6;
        ctx.beginPath();
        ctx.ellipse(headX, headY, 38, 30, 0.3, 0, Math.PI * 2);
        ctx.fillStyle = bodyColor;
        ctx.fill();

        // Snout
        ctx.beginPath();
        ctx.ellipse(headX + 28, headY + 5, 18, 14, 0.2, 0, Math.PI * 2);
        ctx.fillStyle = `hsl(${bodyHue},45%,65%)`;
        ctx.fill();

        // Eye
        ctx.beginPath();
        ctx.ellipse(headX + 10, headY - 8, 5, 4, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#111';
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(headX + 11, headY - 9, 2, 2, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,200,50,0.8)';
        ctx.fill();

        // Ear
        ctx.beginPath();
        ctx.moveTo(headX + 5, headY - 25);
        ctx.lineTo(headX + 22, headY - 12);
        ctx.lineTo(headX - 5, headY - 12);
        ctx.closePath();
        ctx.fillStyle = shadowColor;
        ctx.fill();

        // ── TAIL ──────────────────────────────────────────────
        const tailSwing = Math.sin(t * Math.PI * 2 + 1) * 40;
        ctx.save();
        ctx.translate(-140, -20);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(-50, tailSwing, -90, tailSwing - 10);
        ctx.lineWidth = 10;
        ctx.strokeStyle = shadowColor;
        ctx.lineCap = 'round';
        ctx.stroke();
        // Tail tip
        ctx.beginPath();
        ctx.arc(-90, tailSwing - 10, 8, 0, Math.PI * 2);
        ctx.fillStyle = '#111';
        ctx.fill();
        ctx.restore();

        // ── SPOTS ─────────────────────────────────────────────
        const spots = [
            [-20, -20, 8], [10, -30, 6], [40, -25, 9], [-50, -15, 7],
            [-80, -10, 6], [70, -20, 8], [-30, 10, 7], [20, 5, 6],
            [60, 5, 5], [-60, 5, 8], [100, -10, 7], [-100, 0, 6],
        ];
        ctx.fillStyle = `rgba(60,30,10,${spotAlpha})`;
        spots.forEach(([sx, sy, sr]) => {
            ctx.beginPath();
            ctx.arc(sx, sy, sr, 0, Math.PI * 2);
            ctx.fill();
        });

        // ── LEGS ──────────────────────────────────────────────
        this._drawLegs(ctx, t, bodyColor, shadowColor);

        ctx.restore();
    }

    _drawLegs(ctx, t, bodyColor, shadowColor) {
        // 4 legs with running cycle phase offsets
        const phases = [0, 0.5, 0.25, 0.75]; // FL, BL, FR, BR
        const legDefs = [
            { ox: 80, oy: 30, stretch: 1 }, // Front Left
            { ox: -80, oy: 30, stretch: -1 }, // Back Left
            { ox: 60, oy: 35, stretch: 1 }, // Front Right
            { ox: -60, oy: 35, stretch: -1 }, // Back Right
        ];

        legDefs.forEach((leg, i) => {
            const phase = (t + phases[i]) % 1;
            const swing = Math.sin(phase * Math.PI * 2) * 35 * leg.stretch;
            const lift = Math.max(0, -Math.cos(phase * Math.PI * 2)) * 25;

            // Upper leg
            const ux1 = leg.ox;
            const uy1 = leg.oy;
            const ux2 = leg.ox + swing * 0.6;
            const uy2 = leg.oy + 30;

            // Lower leg
            const lx2 = leg.ox + swing;
            const ly2 = leg.oy + 60 - lift;

            ctx.beginPath();
            ctx.moveTo(ux1, uy1);
            ctx.lineTo(ux2, uy2);
            ctx.lineTo(lx2, ly2);
            ctx.lineWidth = 12;
            ctx.strokeStyle = i % 2 === 0 ? bodyColor : shadowColor;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.stroke();

            // Paw
            ctx.beginPath();
            ctx.ellipse(lx2, ly2, 10, 6, swing * 0.02, 0, Math.PI * 2);
            ctx.fillStyle = shadowColor;
            ctx.fill();
        });
    }

    _drawMotionTrail(ctx, W, H, t, p) {
        const baseX = W * 0.52;
        const baseY = H * 0.56;
        const speed = 0.2 + p * 0.6;

        ctx.save();
        for (let i = 1; i <= 6; i++) {
            const trailAlpha = (0.05 + p * 0.08) * (1 - i / 7);
            const offsetX = i * (22 + speed * 15);
            ctx.globalAlpha = trailAlpha;
            ctx.filter = `blur(${i * 3}px)`;

            // Simplified body streak
            ctx.beginPath();
            ctx.ellipse(baseX - offsetX, baseY, 120 + i * 5, 40, -0.15, 0, Math.PI * 2);
            ctx.fillStyle = `hsl(35,65%,50%)`;
            ctx.fill();
        }
        ctx.restore();
    }

    // ─── 2. CANVAS SIZING ──────────────────────────────────

    _resize() {
        const W = window.innerWidth;
        const H = window.innerHeight;

        this.fgCanvas.width = W;
        this.fgCanvas.height = H;
        this.bgCanvas.width = Math.round(W * 1.1);
        this.bgCanvas.height = Math.round(H * 1.1);

        this.canvasW = W;
        this.canvasH = H;

        if (this.isReady) this._renderFrame(Math.round(this.currentFrame));
    }

    // ─── 3. RENDER ─────────────────────────────────────────

    /**
     * Draw the given frame index to both canvases using object-fit logic.
     */
    _renderFrame(idx) {
        idx = clamp(Math.round(idx), 0, TOTAL_FRAMES - 1);
        const src = this.frames[idx];
        if (!src) return;

        const srcW = this.frameW;
        const srcH = this.frameH;

        // ── Foreground (contain) ─────────────────────────────
        const { dx: fgDx, dy: fgDy, dw: fgDw, dh: fgDh } =
            this._objectFit('contain', srcW, srcH, this.canvasW, this.canvasH);

        this.fgCtx.clearRect(0, 0, this.canvasW, this.canvasH);
        this.fgCtx.drawImage(src, 0, 0, srcW, srcH, fgDx, fgDy, fgDw, fgDh);

        // ── Ambient (cover, slightly larger canvas) ──────────
        const bgW = Math.round(this.canvasW * 1.1);
        const bgH = Math.round(this.canvasH * 1.1);
        const { dx: bgDx, dy: bgDy, dw: bgDw, dh: bgDh } =
            this._objectFit('cover', srcW, srcH, bgW, bgH);

        this.bgCtx.clearRect(0, 0, bgW, bgH);
        this.bgCtx.drawImage(src, 0, 0, srcW, srcH, bgDx, bgDy, bgDw, bgDh);
    }

    _objectFit(mode, srcW, srcH, dstW, dstH) {
        const srcRatio = srcW / srcH;
        const dstRatio = dstW / dstH;
        let dw, dh;

        if (mode === 'contain') {
            if (srcRatio > dstRatio) { dw = dstW; dh = dstW / srcRatio; }
            else { dh = dstH; dw = dstH * srcRatio; }
        } else { // cover
            if (srcRatio > dstRatio) { dh = dstH; dw = dstH * srcRatio; }
            else { dw = dstW; dh = dstW / srcRatio; }
        }

        return { dx: (dstW - dw) / 2, dy: (dstH - dh) / 2, dw, dh };
    }

    // ─── 4. RAF LOOP ───────────────────────────────────────

    _startLoop() {
        const loop = () => {
            this.animId = requestAnimationFrame(loop);
            // Smooth interpolation toward target
            this.currentFrame = lerp(this.currentFrame, this.targetFrame, 0.12);
            this._renderFrame(this.currentFrame);

            // Update progress bar
            const pct = (this.currentFrame / (TOTAL_FRAMES - 1)) * 100;
            const bar = document.getElementById('hero-progress-bar');
            if (bar) bar.style.width = pct + '%';
        };
        loop();
    }

    // ─── 5. SCROLL BINDING ─────────────────────────────────

    _bindScroll() {
        // Wait for GSAP + ScrollTrigger to be loaded
        if (typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined') {
            console.warn('GSAP not ready yet, retrying…');
            setTimeout(() => this._bindScroll(), 100);
            return;
        }

        gsap.registerPlugin(ScrollTrigger);

        const proxy = { frame: 0 };

        gsap.to(proxy, {
            frame: TOTAL_FRAMES - 1,
            ease: 'none',
            scrollTrigger: {
                trigger: '#hero-wrapper',
                start: 'top top',
                end: 'bottom bottom',
                scrub: 1.5,
                onUpdate: (self) => {
                    this.targetFrame = Math.round(proxy.frame);
                    this.scrollProgress = self.progress;

                    // Fade out scroll hint after some progress
                    const hint = document.getElementById('hero-scroll-hint');
                    if (hint) hint.style.opacity = Math.max(0, 1 - self.progress * 5);
                },
            },
        });
    }

    // ─── 6. INIT ───────────────────────────────────────────

    _init() {
        this._resize();
        this._startLoop();
        this._bindScroll();

        window.addEventListener('resize', debounce(() => {
            this._resize();
            ScrollTrigger?.refresh();
        }, 200));
    }
}

// ══════════════════════════════════════════════════════════
//  LENIS SMOOTH SCROLL
// ══════════════════════════════════════════════════════════

class LenisController {
    constructor() {
        if (typeof Lenis === 'undefined') {
            setTimeout(() => new LenisController(), 100);
            return;
        }

        this.lenis = new Lenis({
            duration: 1.4,
            easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
            smooth: true,
            mouseMultiplier: 1,
            smoothTouch: false,
        });

        this._bindGSAP();
        this._tick();
    }

    _bindGSAP() {
        if (typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined') {
            setTimeout(() => this._bindGSAP(), 100);
            return;
        }
        gsap.ticker.add((time) => {
            this.lenis.raf(time * 1000);
        });
        gsap.ticker.lagSmoothing(0);
        this.lenis.on('scroll', ScrollTrigger.update);
    }

    _tick() {
        // Fallback RAF for when GSAP ticker isn't ready
    }
}

// ══════════════════════════════════════════════════════════
//  PRODUCT CAROUSEL
// ══════════════════════════════════════════════════════════

class Carousel {
    constructor() {
        this.track = document.getElementById('carousel-track');
        this.prevBtn = document.getElementById('carousel-prev');
        this.nextBtn = document.getElementById('carousel-next');
        this.countEl = document.getElementById('carousel-count');

        if (!this.track) return;

        this.cards = Array.from(this.track.querySelectorAll('.product-card'));
        this.total = this.cards.length;
        this.current = 0;

        this._bind();
        this._enableDrag();
    }

    _bind() {
        this.prevBtn?.addEventListener('click', () => this._go(-1));
        this.nextBtn?.addEventListener('click', () => this._go(1));
    }

    _go(dir) {
        this.current = clamp(this.current + dir, 0, this.total - 1);
        this._scroll();
        this._updateCount();
    }

    _scroll() {
        const card = this.cards[this.current];
        if (!card) return;
        const trackRect = this.track.getBoundingClientRect();
        const cardRect = card.getBoundingClientRect();
        const offset = cardRect.left - trackRect.left + this.track.scrollLeft;
        this.track.scrollTo({ left: offset, behavior: 'smooth' });
    }

    _updateCount() {
        if (this.countEl) {
            const cur = String(this.current + 1).padStart(2, '0');
            const tot = String(this.total).padStart(2, '0');
            this.countEl.textContent = `${cur} / ${tot}`;
        }
        if (this.prevBtn) this.prevBtn.style.opacity = this.current === 0 ? '0.35' : '1';
        if (this.nextBtn) this.nextBtn.style.opacity = this.current === this.total - 1 ? '0.35' : '1';
    }

    _enableDrag() {
        let isDown = false, startX = 0, scrollLeft = 0;

        this.track.addEventListener('mousedown', (e) => {
            isDown = true;
            startX = e.pageX - this.track.offsetLeft;
            scrollLeft = this.track.scrollLeft;
            this.track.style.userSelect = 'none';
        });

        this.track.addEventListener('mouseleave', () => { isDown = false; });
        this.track.addEventListener('mouseup', () => {
            isDown = false;
            this.track.style.userSelect = '';
        });

        this.track.addEventListener('mousemove', (e) => {
            if (!isDown) return;
            e.preventDefault();
            const x = e.pageX - this.track.offsetLeft;
            const walk = (x - startX) * 2;
            this.track.scrollLeft = scrollLeft - walk;
        });

        // Snap on scroll end
        let snapTimer;
        this.track.addEventListener('scroll', () => {
            clearTimeout(snapTimer);
            snapTimer = setTimeout(() => {
                // Find nearest card
                const midX = this.track.scrollLeft + this.track.clientWidth / 2;
                let closest = 0;
                let closestDist = Infinity;
                this.cards.forEach((card, i) => {
                    const cardMid = card.offsetLeft + card.offsetWidth / 2;
                    const dist = Math.abs(cardMid - midX);
                    if (dist < closestDist) { closestDist = dist; closest = i; }
                });
                this.current = closest;
                this._updateCount();
            }, 150);
        });
    }
}

// ══════════════════════════════════════════════════════════
//  SCROLL REVEAL (IntersectionObserver)
// ══════════════════════════════════════════════════════════

class RevealObserver {
    constructor() {
        this.els = document.querySelectorAll('.reveal-block');
        if (!this.els.length) return;

        this.observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('is-visible');
                    this.observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.15, rootMargin: '0px 0px -60px 0px' });

        this.els.forEach(el => this.observer.observe(el));
    }
}

// ══════════════════════════════════════════════════════════
//  NAVBAR CONTROLLER
// ══════════════════════════════════════════════════════════

class Navbar {
    constructor() {
        this.nav = document.getElementById('navbar');
        if (!this.nav) return;

        this.lastScroll = 0;
        this.heroWrapper = document.getElementById('hero-wrapper');
        this.heroHeight = 0;

        window.addEventListener('scroll', () => this._onScroll(), { passive: true });
        window.addEventListener('resize', debounce(() => this._measure(), 200));
        this._measure();
        this._setHeroMode(true);
    }

    _measure() {
        this.heroHeight = this.heroWrapper?.offsetHeight ?? 0;
    }

    _onScroll() {
        const sy = window.scrollY;
        const isScrolled = sy > 60;
        const delta = sy - this.lastScroll;
        const onHero = sy < this.heroHeight - window.innerHeight * 0.5;

        this.nav.classList.toggle('scrolled', isScrolled);
        this.nav.classList.toggle('hidden', delta > 6 && sy > 300 && !onHero);
        this.nav.classList.toggle('on-hero', onHero);

        this.lastScroll = sy;
    }

    _setHeroMode(on) {
        this.nav.classList.toggle('on-hero', on);
    }
}

// ══════════════════════════════════════════════════════════
//  EDITORIAL PARALLAX
// ══════════════════════════════════════════════════════════

class EditorialParallax {
    constructor() {
        this.img = document.querySelector('.editorial-img-wrap img');
        if (!this.img) return;

        window.addEventListener('scroll', () => this._onScroll(), { passive: true });
    }

    _onScroll() {
        const section = document.getElementById('editorial');
        if (!section) return;
        const rect = section.getBoundingClientRect();
        const H = window.innerHeight;
        if (rect.bottom < 0 || rect.top > H) return;

        const progress = clamp(1 - rect.bottom / (H + rect.height), 0, 1);
        const translateY = (progress - 0.5) * 80;
        this.img.style.transform = `scale(1.08) translateY(${translateY}px)`;
    }
}

// ══════════════════════════════════════════════════════════
//  TOAST
// ══════════════════════════════════════════════════════════

class Toast {
    constructor() {
        this.el = document.getElementById('toast');
        this.timer = null;
    }

    show(msg, duration = 2800) {
        if (!this.el) return;
        clearTimeout(this.timer);
        this.el.textContent = msg;
        this.el.setAttribute('aria-hidden', 'false');
        this.el.classList.add('show');
        this.timer = setTimeout(() => this.hide(), duration);
    }

    hide() {
        if (!this.el) return;
        this.el.classList.remove('show');
        this.el.setAttribute('aria-hidden', 'true');
    }
}

// ══════════════════════════════════════════════════════════
//  CART MANAGER
// ══════════════════════════════════════════════════════════

class CartManager {
    constructor(toast) {
        this.toast = toast;
        this.items = JSON.parse(localStorage.getItem('apex_cart') || '[]');

        this.sidebar = document.getElementById('cart-sidebar');
        this.overlay = document.getElementById('cart-overlay');
        this.badge = document.getElementById('cart-badge');
        this.itemsEl = document.getElementById('cart-items');
        this.emptyEl = document.getElementById('cart-empty');
        this.totalEl = document.getElementById('cart-total-price');
        this.cartBtn = document.getElementById('nav-cart-btn');
        this.closeBtn = document.getElementById('cart-close');

        this._bindEvents();
        this._render();
    }

    // ─── PUBLIC API ────────────────────────────────────────

    addItem(name, price, img) {
        const existing = this.items.find(i => i.name === name);
        if (existing) {
            existing.qty++;
        } else {
            this.items.push({ name, price, img, qty: 1 });
        }
        this._save();
        this._render();
        this._bumpBadge();
        this.toast.show(`✓ ${name} added to cart`);
    }

    // ─── OPEN / CLOSE ──────────────────────────────────────

    open() {
        this.sidebar?.classList.add('is-open');
        this.overlay?.classList.add('is-open');
        this.sidebar?.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
    }

    close() {
        this.sidebar?.classList.remove('is-open');
        this.overlay?.classList.remove('is-open');
        this.sidebar?.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
    }

    // ─── RENDER ────────────────────────────────────────────

    _render() {
        const count = this.items.reduce((sum, i) => sum + i.qty, 0);
        const total = this.items.reduce((sum, i) => {
            const num = parseFloat(i.price.replace('$', ''));
            return sum + (isNaN(num) ? 0 : num * i.qty);
        }, 0);

        // Badge
        if (this.badge) {
            this.badge.textContent = count;
            this.badge.setAttribute('aria-label', `${count} items in cart`);
        }

        // Total
        if (this.totalEl) this.totalEl.textContent = `$${total.toFixed(0)}`;

        // Empty state
        if (this.emptyEl) this.emptyEl.style.display = count === 0 ? 'flex' : 'none';

        // Items list
        if (!this.itemsEl) return;
        this.itemsEl.innerHTML = '';
        this.items.forEach((item, idx) => {
            const li = document.createElement('li');
            li.className = 'cart-item';
            li.setAttribute('role', 'listitem');
            li.innerHTML = `
        <img class="cart-item-img" src="${item.img}" alt="${item.name}" />
        <div class="cart-item-info">
          <div class="cart-item-name">${item.name}</div>
          <div class="cart-item-price">${item.price}</div>
          <div class="cart-item-qty">
            <button class="qty-btn" data-action="dec" data-idx="${idx}" aria-label="Decrease quantity">−</button>
            <span class="qty-value" aria-label="${item.qty} items">${item.qty}</span>
            <button class="qty-btn" data-action="inc" data-idx="${idx}" aria-label="Increase quantity">+</button>
          </div>
        </div>
        <button class="cart-item-remove" data-idx="${idx}" aria-label="Remove ${item.name} from cart" title="Remove">×</button>
      `;
            this.itemsEl.appendChild(li);
        });
    }

    // ─── EVENTS ────────────────────────────────────────────

    _bindEvents() {
        // Open cart
        this.cartBtn?.addEventListener('click', () => this.open());

        // Close cart  
        this.closeBtn?.addEventListener('click', () => this.close());
        this.overlay?.addEventListener('click', () => this.close());

        // Delegated qty + remove
        this.itemsEl?.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-action]');
            const rem = e.target.closest('.cart-item-remove');
            if (btn) {
                const idx = +btn.dataset.idx;
                if (btn.dataset.action === 'inc') this.items[idx].qty++;
                if (btn.dataset.action === 'dec') {
                    this.items[idx].qty--;
                    if (this.items[idx].qty <= 0) this.items.splice(idx, 1);
                }
                this._save();
                this._render();
            }
            if (rem) {
                const idx = +rem.dataset.idx;
                const name = this.items[idx].name;
                this.items.splice(idx, 1);
                this._save();
                this._render();
                this.toast.show(`${name} removed`);
            }
        });

        // Checkout button
        document.getElementById('btn-checkout')?.addEventListener('click', () => {
            this.toast.show('Redirecting to checkout…');
            setTimeout(() => this.close(), 1200);
        });
    }

    _save() {
        localStorage.setItem('apex_cart', JSON.stringify(this.items));
    }

    _bumpBadge() {
        if (!this.badge) return;
        this.badge.classList.remove('bump');
        void this.badge.offsetWidth; // reflow
        this.badge.classList.add('bump');
    }
}

// ══════════════════════════════════════════════════════════
//  LOGIN MODAL
// ══════════════════════════════════════════════════════════

class LoginModal {
    constructor(toast, cart) {
        this.toast = toast;
        this.cart = cart;

        this.modal = document.getElementById('login-modal');
        this.form = document.getElementById('login-form');
        this.closeBtn = document.getElementById('modal-close');
        this.submitBtn = document.getElementById('btn-modal-submit');
        this.registerBtn = document.getElementById('btn-modal-register');
        this.togglePw = document.getElementById('toggle-pw');
        this.pwInput = document.getElementById('login-password');
        this.emailInput = document.getElementById('login-email');

        // The pending action to execute after successful login
        this._pendingAction = null;

        // Check existing session
        this.isLoggedIn = !!localStorage.getItem('apex_user');
        this.userEmail = localStorage.getItem('apex_user') || null;

        this._bindEvents();
    }

    // ─── PUBLIC API ────────────────────────────────────────

    /**
     * Open the login modal. Optionally supply a callback that runs after login.
     */
    requireLogin(afterLogin) {
        if (this.isLoggedIn) {
            afterLogin?.();
            return;
        }
        this._pendingAction = afterLogin;
        this._open();
    }

    // ─── OPEN / CLOSE ──────────────────────────────────────

    _open() {
        this.modal?.classList.add('is-open');
        this.modal?.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
        setTimeout(() => this.emailInput?.focus(), 200);
    }

    _close() {
        this.modal?.classList.remove('is-open');
        this.modal?.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
        this._clearErrors();
        this.form?.reset();
    }

    // ─── VALIDATION ────────────────────────────────────────

    _validate() {
        let valid = true;
        const email = this.emailInput?.value.trim() ?? '';
        const pw = this.pwInput?.value ?? '';

        // Email
        const emailField = document.getElementById('field-email');
        const emailErr = document.getElementById('email-error');
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            emailField?.classList.add('has-error');
            if (emailErr) emailErr.textContent = 'Please enter a valid email address.';
            valid = false;
        } else {
            emailField?.classList.remove('has-error');
            if (emailErr) emailErr.textContent = '';
        }

        // Password
        const pwField = document.getElementById('field-password');
        const pwErr = document.getElementById('pw-error');
        if (!pw || pw.length < 6) {
            pwField?.classList.add('has-error');
            if (pwErr) pwErr.textContent = 'Password must be at least 6 characters.';
            valid = false;
        } else {
            pwField?.classList.remove('has-error');
            if (pwErr) pwErr.textContent = '';
        }

        return valid;
    }

    _clearErrors() {
        document.getElementById('field-email')?.classList.remove('has-error');
        document.getElementById('field-password')?.classList.remove('has-error');
        const emailErr = document.getElementById('email-error');
        const pwErr = document.getElementById('pw-error');
        if (emailErr) emailErr.textContent = '';
        if (pwErr) pwErr.textContent = '';
    }

    // ─── SUBMIT ────────────────────────────────────────────

    _handleSubmit(e) {
        e.preventDefault();
        if (!this._validate()) return;

        // Simulate login — in production this would be a fetch() to your API
        this.submitBtn?.classList.add('loading');
        const email = this.emailInput?.value.trim();

        setTimeout(() => {
            this.submitBtn?.classList.remove('loading');
            this.isLoggedIn = true;
            this.userEmail = email;
            localStorage.setItem('apex_user', email);

            this._close();
            this.toast.show(`Welcome back! Signed in as ${email}`);

            // Execute the pending action (e.g. open cart, proceed to buy)
            if (this._pendingAction) {
                setTimeout(() => {
                    this._pendingAction?.();
                    this._pendingAction = null;
                }, 600);
            }
        }, 900);
    }

    // ─── EVENTS ────────────────────────────────────────────

    _bindEvents() {
        this.closeBtn?.addEventListener('click', () => this._close());

        // Close on backdrop click
        this.modal?.addEventListener('click', (e) => {
            if (e.target === this.modal) this._close();
        });

        // Close on Escape key
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.modal?.classList.contains('is-open')) {
                this._close();
            }
        });

        // Submit
        this.form?.addEventListener('submit', (e) => this._handleSubmit(e));

        // Password toggle visibility
        this.togglePw?.addEventListener('click', () => {
            if (!this.pwInput) return;
            const isText = this.pwInput.type === 'text';
            this.pwInput.type = isText ? 'password' : 'text';
            this.togglePw.setAttribute('aria-label', isText ? 'Show password' : 'Hide password');
        });

        // Register button — simulate registration (same flow)
        this.registerBtn?.addEventListener('click', () => {
            if (this.submitBtn) this.submitBtn.textContent = 'Create Account';
            this.form?.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
        });
    }
}

// ══════════════════════════════════════════════════════════
//  BOOTSTRAP — wait for all scripts to load
// ══════════════════════════════════════════════════════════

function bootstrap() {
    // Lenis first (must wrap before GSAP ticks)
    const lenisCtrl = new LenisController();

    // Tiger canvas experience
    const tiger = new TigerExperience();

    // Carousel
    const carousel = new Carousel();

    // Reveals
    const reveals = new RevealObserver();

    // Navbar
    const navbar = new Navbar();

    // Editorial parallax
    const parallax = new EditorialParallax();

    // ── NEW ──────────────────────────────────────────────────
    // Toast
    const toast = new Toast();

    // Cart
    const cart = new CartManager(toast);

    // Login modal
    const loginModal = new LoginModal(toast, cart);

    // Wire up Buy Now buttons → require login → open cart
    document.querySelectorAll('.btn-buy-now').forEach(btn => {
        btn.addEventListener('click', () => {
            const name = btn.dataset.name;
            const price = btn.dataset.price;
            const img = btn.closest('.product-card')?.querySelector('img')?.src
                ?? btn.dataset.img ?? '';

            loginModal.requireLogin(() => {
                cart.addItem(name, price, img);
                cart.open();
            });
        });
    });

    // Wire up Add to Cart buttons → goes straight to cart (no login required)
    document.querySelectorAll('.btn-add-cart').forEach(btn => {
        btn.addEventListener('click', () => {
            const name = btn.dataset.name;
            const price = btn.dataset.price;
            const img = btn.closest('.product-card')?.querySelector('img')?.src
                ?? btn.dataset.img ?? '';

            cart.addItem(name, price, img);

            // Visual feedback on button
            btn.classList.add('added');
            btn.textContent = 'Added ✓';
            setTimeout(() => {
                btn.classList.remove('added');
                btn.textContent = 'Add to Cart';
            }, 1800);
        });
    });
    // ────────────────────────────────────────────────────────

    // Category card hover micro-animation
    document.querySelectorAll('.category-card').forEach(card => {
        card.addEventListener('mouseenter', () => {
            card.style.transform = 'translateY(-4px)';
            card.style.transition = 'transform 0.4s cubic-bezier(0.19,1,0.22,1)';
        });
        card.addEventListener('mouseleave', () => {
            card.style.transform = '';
        });
    });

    // Preload any non-hero images
    document.querySelectorAll('img[loading="lazy"]').forEach(img => {
        if (img.dataset.src) {
            img.src = img.dataset.src;
        }
    });
}

// Defer until DOM + deferred scripts are ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
} else {
    bootstrap();
}
