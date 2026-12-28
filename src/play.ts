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
    const rclickBtn = $('#btn-rclick');
    const ctrlBtn = $('#btn-ctrl');
    const menuBtn = $('#btn-menu');
    if (!toolbar || !toggleBtn || !rclickBtn || !ctrlBtn || !menuBtn) return;

    toolbar.hidden = false;

    // Prevent touch/pointer events on the toolbar from leaking to the SDL canvas.
    for (const evtName of ['touchstart', 'touchmove', 'touchend', 'mousedown', 'mouseup', 'pointerdown', 'pointerup']) {
        toolbar.addEventListener(evtName, (e) => e.stopPropagation());
    }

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

    rclickBtn.addEventListener('click', () => {
        window.shell?.resumeAudioContext();
        const canvas = $('#canvas') as HTMLCanvasElement;
        const rect = canvas.getBoundingClientRect();
        const clientX = Math.round(rect.left + rect.width / 2);
        const clientY = Math.round(rect.top + rect.height / 2);
        canvas.dispatchEvent(new MouseEvent('mousedown', {
            button: 2,
            buttons: 2,
            clientX,
            clientY,
            bubbles: true,
            cancelable: true,
        }));
        setTimeout(() => {
            canvas.dispatchEvent(new MouseEvent('mouseup', {
                button: 2,
                buttons: 0,
                clientX,
                clientY,
                bubbles: true,
                cancelable: true,
            }));
        }, 60);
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
