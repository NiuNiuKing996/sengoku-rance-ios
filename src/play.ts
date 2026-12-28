// Copyright (c) 2024 Kichikuou <KichikuouChrome@gmail.com>
// Licensed under the MIT License. See the LICENSE file for details.

import { Shell } from './shell.js';
import { dictionary } from './strings.js';
import * as sysmenu from './sysmenu.js';
import { $, addToast, registerErrorHandlers } from './utils.js';

registerErrorHandlers();

async function ensureCrossOriginIsolated(): Promise<boolean> {
    if (window.crossOriginIsolated) {
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.register('service-worker.js').then((r) => r.update()).catch(() => {});
        }
        return true;
    }
    if (!('serviceWorker' in navigator)) {
        return false;
    }
    try {
        const reg = await navigator.serviceWorker.register('service-worker.js');
        reg.update().catch(() => {});
        if (reg.installing || reg.waiting) {
            await new Promise<void>((resolve) => {
                const sw = reg.installing || reg.waiting;
                if (!sw) { resolve(); return; }
                sw.addEventListener('statechange', () => {
                    if (sw.state === 'activated') resolve();
                });
                setTimeout(resolve, 3000);
            });
        }
        await navigator.serviceWorker.ready;
        if (!window.crossOriginIsolated && sessionStorage.getItem('coi_reloaded') !== '1') {
            sessionStorage.setItem('coi_reloaded', '1');
            location.reload();
            return false;
        }
    } catch (err) {
        console.warn('Service Worker registration failed:', err);
    }
    return window.crossOriginIsolated;
}

function initTouchToolbar() {
    const toolbar = $('#touch-toolbar');
    const toggleBtn = $('#toolbar-toggle');
    const mouseBtn = $('#btn-mouse');
    const rclickBtn = $('#btn-rclick');
    const ctrlBtn = $('#btn-ctrl');
    const menuBtn = $('#btn-menu');
    const touchpad = $('#touchpad-overlay');
    const cursorEl = $('#virtual-cursor');
    if (!toolbar || !toggleBtn || !mouseBtn || !rclickBtn || !ctrlBtn || !menuBtn || !touchpad || !cursorEl) return;

    toolbar.hidden = false;

    // Prevent touch/pointer events on the toolbar from leaking to the SDL canvas.
    for (const evtName of ['touchstart', 'touchmove', 'touchend', 'mousedown', 'mouseup', 'pointerdown', 'pointerup']) {
        toolbar.addEventListener(evtName, (e) => e.stopPropagation());
    }

    const canvas = $('#canvas') as HTMLCanvasElement;
    let mouseMode = localStorage.getItem('xsystem4_mouse_mode') === '1';
    let cursorX = window.innerWidth / 2;
    let cursorY = window.innerHeight / 2;

    const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
    const updateCursorEl = () => {
        cursorEl.style.left = `${Math.round(cursorX)}px`;
        cursorEl.style.top = `${Math.round(cursorY)}px`;
    };
    const dispatchMouse = (type: string, button: number, buttons: number, x: number, y: number) => {
        canvas.dispatchEvent(new MouseEvent(type, {
            button,
            buttons,
            clientX: Math.round(x),
            clientY: Math.round(y),
            bubbles: true,
            cancelable: true,
        }));
    };
    const triggerClick = (button: number, x: number, y: number, holdMs = 120) => {
        const mask = button === 2 ? 2 : 1;
        dispatchMouse('mousemove', 0, 0, x, y);
        dispatchMouse('mousedown', button, mask, x, y);
        setTimeout(() => {
            dispatchMouse('mouseup', button, 0, x, y);
        }, holdMs);
    };

    const setMouseMode = (enabled: boolean) => {
        mouseMode = enabled;
        localStorage.setItem('xsystem4_mouse_mode', enabled ? '1' : '0');
        mouseBtn.classList.toggle('active', enabled);
        touchpad.hidden = !enabled;
        cursorEl.hidden = !enabled;
        if (enabled) {
            const rect = canvas.getBoundingClientRect();
            cursorX = clamp(cursorX, rect.left, rect.right);
            cursorY = clamp(cursorY, rect.top, rect.bottom);
            updateCursorEl();
            dispatchMouse('mousemove', 0, 0, cursorX, cursorY);
        }
    };
    setMouseMode(mouseMode);

    // Virtual touchpad gesture recognizer
    let activeTouchId: number | null = null;
    let startX = 0, startY = 0, lastX = 0, lastY = 0;
    let totalMove = 0;
    let touchStartTime = 0;
    let maxFingers = 0;
    let lastTwoFingerY = 0;
    const SENSITIVITY = 1.35;

    touchpad.addEventListener('touchstart', (e: TouchEvent) => {
        e.preventDefault();
        e.stopPropagation();
        window.shell?.resumeAudioContext();
        maxFingers = Math.max(maxFingers, e.touches.length);
        if (e.touches.length === 1) {
            const t = e.touches[0];
            activeTouchId = t.identifier;
            startX = lastX = t.clientX;
            startY = lastY = t.clientY;
            totalMove = 0;
            touchStartTime = performance.now();
        } else if (e.touches.length === 2) {
            lastTwoFingerY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
        }
    }, { passive: false });

    touchpad.addEventListener('touchmove', (e: TouchEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.touches.length === 1 && activeTouchId !== null && maxFingers === 1) {
            const t = Array.from(e.touches).find(tt => tt.identifier === activeTouchId);
            if (!t) return;
            const dx = t.clientX - lastX;
            const dy = t.clientY - lastY;
            lastX = t.clientX;
            lastY = t.clientY;
            totalMove += Math.hypot(dx, dy);
            const rect = canvas.getBoundingClientRect();
            cursorX = clamp(cursorX + dx * SENSITIVITY, rect.left, rect.right);
            cursorY = clamp(cursorY + dy * SENSITIVITY, rect.top, rect.bottom);
            updateCursorEl();
            dispatchMouse('mousemove', 0, 0, cursorX, cursorY);
        } else if (e.touches.length === 2) {
            const midY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
            const dy = midY - lastTwoFingerY;
            if (Math.abs(dy) > 18) {
                canvas.dispatchEvent(new WheelEvent('wheel', {
                    deltaY: dy < 0 ? 100 : -100,
                    clientX: Math.round(cursorX),
                    clientY: Math.round(cursorY),
                    bubbles: true,
                    cancelable: true,
                }));
                lastTwoFingerY = midY;
                totalMove += Math.abs(dy);
            }
        }
    }, { passive: false });

    touchpad.addEventListener('touchend', (e: TouchEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.touches.length === 0) {
            const dt = performance.now() - touchStartTime;
            if (maxFingers === 1 && totalMove < 12 && dt < 280) {
                triggerClick(0, cursorX, cursorY, 100);
            } else if (maxFingers >= 2 && totalMove < 20 && dt < 350) {
                triggerClick(2, cursorX, cursorY, 120);
            }
            activeTouchId = null;
            maxFingers = 0;
        }
    }, { passive: false });

    let ctrlLocked = false;
    const setCtrlState = (pressed: boolean) => {
        if (ctrlLocked === pressed) return;
        ctrlLocked = pressed;
        ctrlBtn.classList.toggle('active', pressed);
        const evtType = pressed ? 'keydown' : 'keyup';
        const evt = new KeyboardEvent(evtType, {
            key: 'Control',
            code: 'ControlLeft',
            keyCode: 17,
            which: 17,
            ctrlKey: pressed,
            bubbles: true,
            cancelable: true,
        });
        window.dispatchEvent(evt);
    };

    toggleBtn.addEventListener('click', () => {
        toolbar.classList.toggle('collapsed');
    });

    mouseBtn.addEventListener('click', () => {
        window.shell?.resumeAudioContext();
        setMouseMode(!mouseMode);
    });

    rclickBtn.addEventListener('click', () => {
        window.shell?.resumeAudioContext();
        const rect = canvas.getBoundingClientRect();
        const x = mouseMode ? cursorX : rect.left + rect.width / 2;
        const y = mouseMode ? cursorY : rect.top + rect.height / 2;
        triggerClick(2, x, y, 120);
    });

    ctrlBtn.addEventListener('click', () => {
        window.shell?.resumeAudioContext();
        setCtrlState(!ctrlLocked);
    });

    menuBtn.addEventListener('click', () => {
        setCtrlState(false);
        sysmenu.open();
    });

    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            setCtrlState(false);
        }
    });
}

function setStatus(msg: string) {
    const el = document.getElementById('loading-status');
    if (el) el.textContent = msg;
}

if (localStorage.getItem('installed') !== 'true') {
    const url = new URL(location.href);
    if (url.searchParams.get('pwa')) {
        // The user has just added the PWA to the home screen.
        // Continue the installation process.
        location.href = './install.html' + url.hash;
    } else {
        addToast(dictionary.no_game_installed, 'error');
        gtag('event', 'GameNotInstalled');
    }
    $('#loading-overlay')?.remove();
    $('#spinner')?.remove();
} else {
    setStatus('1/4 正在初始化运行环境 (COOP/COEP)…');
    const ready = await ensureCrossOriginIsolated();
    if (ready) {
        sessionStorage.removeItem('coi_reloaded');
        window.shell = await Shell.create();
        initTouchToolbar();
        persistStorage();
    } else if (sessionStorage.getItem('coi_reloaded') === '1') {
        sessionStorage.removeItem('coi_reloaded');
        $('#loading-overlay')?.remove();
        $('#spinner')?.remove();
        addToast('浏览器未启用跨源隔离 (crossOriginIsolated=false)，请上滑彻底关闭后重新打开图标。', 'error');
    }
}

async function persistStorage() {
    if (navigator.storage && navigator.storage.persisted) {
        const persistent = await navigator.storage.persisted();
        if (!persistent && navigator.storage.persist) {
            const result = (await navigator.storage.persist()) ? 'granted' : 'denied';
            console.log(`Storage persist: ${result}`);
            gtag('event', 'StoragePersist', { Result: result });
        }
    }
}
