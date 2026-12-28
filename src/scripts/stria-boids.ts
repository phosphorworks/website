// SPDX-FileCopyrightText: 2026 Phosphor Works Team
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Browser driver for the Stria SoA boids WebAssembly demo on /stria/.
// It loads boids.wasm, manages linear-memory state, and blits RGBA8888 frames to a canvas.
// Playback pauses when the demo leaves view, the tab hides, or reduced motion turns on.

const WIDTH = 800;
const HEIGHT = 600;
const EXPECTED_FB_BYTES = WIDTH * HEIGHT * 4;
const FIXED_DT = 0.016;
const DEFAULT_SEED = 42;
const DEFAULT_COUNT = 1200;
const WASM_PAGE_BYTES = 65536;
const HUD_INTERVAL_MS = 250;

interface StriaBoidsExports {
    memory: WebAssembly.Memory;
    state_size: () => number;
    __stria_alloc: (size: number, align: number) => number;
    __stria_free: (ptr: number) => void;
    init: (statePtr: number, count: number, width: number, height: number, seed: number) => void;
    reinit: (statePtr: number, count: number, width: number, height: number, seed: number) => void;
    step: (statePtr: number, dt: number) => void;
    render: (statePtr: number) => void;
    fb_ptr: (statePtr: number) => bigint | number;
    fb_len: (statePtr: number) => number;
    boid_count: (statePtr: number) => number;
    checksum: (statePtr: number) => bigint | number;
    destroy: (statePtr: number) => void;
}

const REQUIRED_EXPORTS: ReadonlyArray<keyof StriaBoidsExports> = [
    "memory",
    "state_size",
    "__stria_alloc",
    "__stria_free",
    "init",
    "reinit",
    "step",
    "render",
    "fb_ptr",
    "fb_len",
    "boid_count",
    "checksum",
    "destroy",
];

function validateExports(raw: WebAssembly.Exports): StriaBoidsExports {
    for (const key of REQUIRED_EXPORTS) {
        if (key === "memory") {
            if (!(raw.memory instanceof WebAssembly.Memory)) {
                throw new Error("Wasm module does not export linear memory.");
            }
        } else if (typeof raw[key] !== "function") {
            throw new Error(`Wasm module is missing export ${key}.`);
        }
    }
    return raw as unknown as StriaBoidsExports;
}

function toUnsignedPtr(value: bigint | number): number {
    if (typeof value === "bigint") {
        return Number(BigInt.asUintN(64, value));
    }
    return value >>> 0;
}

function errorMessage(err: unknown): string {
    if (err instanceof Error && err.message) {
        return err.message;
    }
    return String(err);
}

async function instantiateBoidsWasm(
    wasmUrl: string,
    signal: AbortSignal,
): Promise<WebAssembly.WebAssemblyInstantiatedSource> {
    if (typeof WebAssembly !== "object" || typeof WebAssembly.instantiate !== "function") {
        throw new Error("This browser does not support WebAssembly.");
    }

    const resp = await fetch(wasmUrl, { signal });
    if (!resp.ok) {
        throw new Error(`HTTP ${resp.status} while loading ${wasmUrl}.`);
    }

    const contentType = (resp.headers.get("content-type") ?? "").toLowerCase();
    if (
        typeof WebAssembly.instantiateStreaming === "function" &&
        contentType.includes("application/wasm")
    ) {
        const fallbackResp = resp.clone();
        try {
            const source = await WebAssembly.instantiateStreaming(resp, {});
            void fallbackResp.body?.cancel().catch(() => {});
            return source;
        } catch (err) {
            if (signal.aborted) {
                void fallbackResp.body?.cancel().catch(() => {});
                throw err;
            }
            const bytes = await fallbackResp.arrayBuffer();
            return await WebAssembly.instantiate(bytes, {});
        }
    }

    const bytes = await resp.arrayBuffer();
    return await WebAssembly.instantiate(bytes, {});
}

let activeRoot: HTMLElement | null = null;
let activeDispose: (() => void) | null = null;

function mountStriaBoids(root: HTMLElement): () => void {
    const wasmUrl = root.dataset.wasmUrl ?? "/stria/boids.wasm";
    const canvas = root.querySelector<HTMLCanvasElement>("[data-boids-canvas]");
    const toggleBtn = root.querySelector<HTMLButtonElement>("[data-boids-toggle]");
    const stepBtn = root.querySelector<HTMLButtonElement>("[data-boids-step]");
    const resetBtn = root.querySelector<HTMLButtonElement>("[data-boids-reset]");
    const countSelect = root.querySelector<HTMLSelectElement>("[data-boids-count]");
    const fpsEl = root.querySelector<HTMLElement>("[data-boids-fps]");
    const msEl = root.querySelector<HTMLElement>("[data-boids-ms]");
    const pagesEl = root.querySelector<HTMLElement>("[data-boids-pages]");
    const statusEl = root.querySelector<HTMLElement>("[data-boids-status]");
    const fallbackEl = root.querySelector<HTMLElement>("[data-boids-fallback]");
    const fallbackMsgEl = root.querySelector<HTMLElement>("[data-boids-fallback-msg]");

    if (!canvas || !toggleBtn || !stepBtn || !resetBtn || !countSelect) {
        return () => {};
    }

    // Reset DOM presentation cleanly when remounting (for example after bfcache restore).
    if (fallbackEl) {
        fallbackEl.hidden = true;
    }
    if (fallbackMsgEl) {
        fallbackMsgEl.textContent = "";
    }
    if (statusEl) {
        statusEl.classList.remove("is-error");
        statusEl.setAttribute("aria-live", "polite");
        statusEl.textContent = "";
    }
    if (fpsEl) fpsEl.textContent = "--";
    if (msEl) msEl.textContent = "--";
    if (pagesEl) pagesEl.textContent = "--";

    const ctx = canvas.getContext("2d", { alpha: false });
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const abortController = new AbortController();

    let ex: StriaBoidsExports | null = null;
    let statePtr = 0;
    let disposed = false;
    let hasError = false;
    let userPaused = reducedMotion.matches;
    let inView = true;
    let tabVisible = document.visibilityState === "visible";
    let rafId = 0;
    let seedCounter = DEFAULT_SEED;
    let frameAccMs = 0;
    let frameAccCount = 0;
    let lastHudTs = performance.now();
    let lastRafTs = performance.now();

    let cachedBuf: ArrayBufferLike | null = null;
    let cachedPtr = 0;
    let cachedLen = 0;
    let cachedImageData: ImageData | null = null;

    let observer: IntersectionObserver | null = null;

    function setControlsEnabled(enabled: boolean): void {
        toggleBtn!.disabled = !enabled;
        stepBtn!.disabled = !enabled;
        resetBtn!.disabled = !enabled;
        countSelect!.disabled = !enabled;
    }

    function setStatus(msg: string, isError = false): void {
        if (!statusEl) return;
        statusEl.textContent = msg;
        statusEl.classList.toggle("is-error", isError);
    }

    function clearImageCache(): void {
        cachedBuf = null;
        cachedPtr = 0;
        cachedLen = 0;
        cachedImageData = null;
    }

    function cancelLoop(): void {
        if (rafId !== 0) {
            cancelAnimationFrame(rafId);
            rafId = 0;
        }
    }

    function destroyState(): void {
        clearImageCache();
        if (ex && statePtr !== 0) {
            const ptr = statePtr;
            statePtr = 0;
            try {
                ex.destroy(ptr);
                ex.__stria_free(ptr);
            } catch {
                // Avoid rethrowing during teardown.
            }
        }
    }

    function showFallback(msg: string): void {
        hasError = true;
        userPaused = true;
        cancelLoop();
        destroyState();
        ex = null;
        setControlsEnabled(false);
        // The fallback panel uses role="alert", so silence the footer live region
        // to avoid announcing the same error twice.
        if (statusEl) {
            statusEl.removeAttribute("aria-live");
        }
        setStatus(msg, true);
        if (fallbackMsgEl) {
            fallbackMsgEl.textContent = msg;
        }
        if (fallbackEl) {
            fallbackEl.hidden = false;
        }
    }

    function currentCount(): number {
        const parsed = Number.parseInt(countSelect!.value, 10);
        return Number.isFinite(parsed) && parsed > 0 ? parsed >>> 0 : DEFAULT_COUNT;
    }

    function updatePagesBadge(): void {
        if (!ex || !pagesEl) return;
        const pages = Math.floor(ex.memory.buffer.byteLength / WASM_PAGE_BYTES);
        pagesEl.textContent = `${pages} pg`;
    }

    function ensureImageData(): ImageData {
        if (!ex || statePtr === 0) {
            throw new Error("Simulation state is empty.");
        }
        const ptr = toUnsignedPtr(ex.fb_ptr(statePtr));
        const len = ex.fb_len(statePtr) >>> 0;
        const buf = ex.memory.buffer;
        if (
            buf !== cachedBuf ||
            ptr !== cachedPtr ||
            len !== cachedLen ||
            cachedImageData === null
        ) {
            if (
                ptr === 0 ||
                !Number.isSafeInteger(ptr) ||
                len !== EXPECTED_FB_BYTES ||
                ptr + len > buf.byteLength
            ) {
                throw new Error("Framebuffer bounds exceed linear memory.");
            }
            const pixels = new Uint8ClampedArray(buf, ptr, len);
            cachedImageData = new ImageData(pixels, WIDTH, HEIGHT);
            cachedBuf = buf;
            cachedPtr = ptr;
            cachedLen = len;
        }
        return cachedImageData;
    }

    function initFlock(count: number, seed: number): void {
        if (!ex || !ctx) return;
        frameAccMs = 0;
        frameAccCount = 0;
        lastHudTs = performance.now();
        clearImageCache();

        if (statePtr !== 0) {
            ex.reinit(statePtr, count >>> 0, WIDTH, HEIGHT, seed >>> 0);
        } else {
            const size = ex.state_size() >>> 0;
            if (size === 0) {
                throw new Error("Wasm module reported zero state size.");
            }
            const nextPtr = ex.__stria_alloc(size, 16) >>> 0;
            if (nextPtr === 0 || nextPtr + size > ex.memory.buffer.byteLength) {
                if (nextPtr !== 0) {
                    try {
                        ex.__stria_free(nextPtr);
                    } catch {
                        // Keep the allocation error visible.
                    }
                }
                throw new Error("Wasm heap allocation failed.");
            }
            try {
                new Uint8Array(ex.memory.buffer, nextPtr, size).fill(0);
                ex.init(nextPtr, count >>> 0, WIDTH, HEIGHT, seed >>> 0);
            } catch (err) {
                try {
                    ex.__stria_free(nextPtr);
                } catch {
                    // Keep the initialization error visible.
                }
                throw err;
            }
            statePtr = nextPtr;
        }

        const t0 = performance.now();
        ex.render(statePtr);
        ctx.putImageData(ensureImageData(), 0, 0);
        const renderMs = performance.now() - t0;

        if (msEl) {
            msEl.textContent = `${renderMs.toFixed(2)} ms`;
        }
        updatePagesBadge();
    }

    function stepOnce(dt: number): number {
        if (!ex || !ctx || statePtr === 0) return 0;
        const t0 = performance.now();
        ex.step(statePtr, dt);
        ex.render(statePtr);
        ctx.putImageData(ensureImageData(), 0, 0);
        return performance.now() - t0;
    }

    function shouldAnimate(): boolean {
        return !disposed && !hasError && ex !== null && statePtr !== 0 && !userPaused && inView && tabVisible;
    }

    function startLoop(): void {
        if (shouldAnimate() && rafId === 0) {
            lastRafTs = performance.now();
            lastHudTs = lastRafTs;
            frameAccMs = 0;
            frameAccCount = 0;
            rafId = requestAnimationFrame(tick);
        }
    }

    function syncRunningState(): void {
        if (disposed || hasError) return;

        toggleBtn!.textContent = userPaused ? "Play" : "Pause";

        if (shouldAnimate()) {
            setStatus("Running boids.wasm in linear memory.");
            startLoop();
            return;
        }

        cancelLoop();
        if (fpsEl) {
            fpsEl.textContent = "--";
        }

        if (!ex || statePtr === 0) {
            return;
        }
        if (userPaused && reducedMotion.matches) {
            setStatus("Paused for reduced motion. Select Play or Step to run.");
        } else if (userPaused) {
            setStatus("Simulation paused.");
        } else if (!tabVisible) {
            setStatus("Paused while tab is hidden.");
        } else if (!inView) {
            setStatus("Paused while off screen.");
        }
    }

    function handleRuntimeError(err: unknown): void {
        showFallback(`Simulation stopped: ${errorMessage(err)}`);
    }

    function tick(now: number): void {
        rafId = 0;
        if (!shouldAnimate()) {
            return;
        }
        try {
            const dt = Math.min(Math.max((now - lastRafTs) / 1000, 0.001), 0.05);
            lastRafTs = now;
            const dtMs = stepOnce(dt);
            frameAccMs += dtMs;
            frameAccCount += 1;

            const elapsed = now - lastHudTs;
            if (elapsed >= HUD_INTERVAL_MS && frameAccCount > 0) {
                const fps = (frameAccCount * 1000) / elapsed;
                const avgMs = frameAccMs / frameAccCount;
                if (fpsEl) {
                    fpsEl.textContent = fps.toFixed(1);
                }
                if (msEl) {
                    msEl.textContent = `${avgMs.toFixed(2)} ms`;
                }
                updatePagesBadge();
                frameAccMs = 0;
                frameAccCount = 0;
                lastHudTs = now;
            }
            if (shouldAnimate()) {
                rafId = requestAnimationFrame(tick);
            }
        } catch (err) {
            handleRuntimeError(err);
        }
    }

    const onToggle = (): void => {
        if (!ex || statePtr === 0 || hasError) return;
        userPaused = !userPaused;
        syncRunningState();
    };

    const onStep = (): void => {
        if (!ex || statePtr === 0 || hasError) return;
        try {
            userPaused = true;
            cancelLoop();
            const dtMs = stepOnce(FIXED_DT);
            if (msEl) {
                msEl.textContent = `${dtMs.toFixed(2)} ms`;
            }
            updatePagesBadge();
            syncRunningState();
        } catch (err) {
            handleRuntimeError(err);
        }
    };

    const onReset = (): void => {
        if (!ex || hasError) return;
        try {
            seedCounter = (seedCounter + 1) >>> 0;
            initFlock(currentCount(), seedCounter);
            syncRunningState();
        } catch (err) {
            handleRuntimeError(err);
        }
    };

    const onCountChange = (): void => {
        if (!ex || hasError) return;
        try {
            initFlock(currentCount(), DEFAULT_SEED);
            syncRunningState();
        } catch (err) {
            handleRuntimeError(err);
        }
    };

    const onVisibilityChange = (): void => {
        tabVisible = document.visibilityState === "visible";
        syncRunningState();
    };

    const onReducedMotionChange = (): void => {
        if (reducedMotion.matches) {
            userPaused = true;
        }
        syncRunningState();
    };

    const dispose = (): void => {
        if (disposed) return;
        disposed = true;
        abortController.abort();
        cancelLoop();
        observer?.disconnect();
        observer = null;
        toggleBtn.removeEventListener("click", onToggle);
        stepBtn.removeEventListener("click", onStep);
        resetBtn.removeEventListener("click", onReset);
        countSelect.removeEventListener("change", onCountChange);
        document.removeEventListener("visibilitychange", onVisibilityChange);
        reducedMotion.removeEventListener("change", onReducedMotionChange);
        destroyState();
        ex = null;
        delete root.dataset.boidsMounted;
        if (activeRoot === root) {
            activeRoot = null;
            activeDispose = null;
        }
    };

    toggleBtn.addEventListener("click", onToggle);
    stepBtn.addEventListener("click", onStep);
    resetBtn.addEventListener("click", onReset);
    countSelect.addEventListener("change", onCountChange);
    document.addEventListener("visibilitychange", onVisibilityChange);
    reducedMotion.addEventListener("change", onReducedMotionChange);

    if (typeof IntersectionObserver === "function") {
        inView = false;
        observer = new IntersectionObserver(
            (entries) => {
                for (const entry of entries) {
                    if (entry.target === root) {
                        inView = entry.isIntersecting;
                        syncRunningState();
                    }
                }
            },
            { threshold: 0.05 },
        );
        observer.observe(root);
    }

    setControlsEnabled(false);

    if (!ctx) {
        showFallback("This browser does not support Canvas 2D rendering.");
        return dispose;
    }

    void (async () => {
        try {
            setStatus("Loading boids.wasm...");
            const { instance } = await instantiateBoidsWasm(wasmUrl, abortController.signal);
            if (disposed) return;

            ex = validateExports(instance.exports);
            initFlock(currentCount(), DEFAULT_SEED);
            if (disposed) {
                destroyState();
                ex = null;
                return;
            }

            setControlsEnabled(true);
            syncRunningState();
        } catch (err) {
            if (disposed || abortController.signal.aborted) {
                return;
            }
            showFallback(`Unable to load boids.wasm: ${errorMessage(err)}`);
        }
    })();

    return dispose;
}

export function initStriaBoidsDemos(): void {
    const root = document.querySelector<HTMLElement>("[data-stria-boids]");
    if (root && root === activeRoot && root.isConnected) {
        return;
    }

    teardownStriaBoidsDemos();
    if (!root) {
        return;
    }

    activeRoot = root;
    root.dataset.boidsMounted = "true";
    activeDispose = mountStriaBoids(root);
}

export function teardownStriaBoidsDemos(): void {
    activeDispose?.();
    activeDispose = null;
    activeRoot = null;
}
