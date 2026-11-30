/* 3CIA — Script unificato: Menu Panino iOS, Accessibilità, Tema, Zoom, Deep Link & PWA */
(() => {
    'use strict';

    const root = document.documentElement;
    const announcer = document.getElementById('announcer');
    const annuncia = (msg) => {
        if (!announcer) return;
        announcer.textContent = '';
        requestAnimationFrame(() => { announcer.textContent = msg; });
    };

    const getStorage = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
    const setStorage = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

    /* ---------- 1. MENU PANINO VETRO iOS & ACCESSIBILITÀ TASTIERA ---------- */
    const menuBtn = document.getElementById('menuToggle');
    const menu = document.getElementById('iosMenu');
    const backdrop = document.getElementById('menuBackdrop');
    let menuAperto = false;
    let closeTimer = null;

    function apriMenu() {
        if (menuAperto || !menu || !menuBtn) return;
        clearTimeout(closeTimer);
        menuAperto = true;
        menu.hidden = false;
        if (backdrop) backdrop.hidden = false;
        menuBtn.setAttribute('aria-expanded', 'true');
        menuBtn.setAttribute('aria-label', 'Chiudi menu di navigazione');
        root.classList.add('is-locked');

        requestAnimationFrame(() => {
            menu.classList.add('is-open');
            backdrop?.classList.add('is-open');
            const primo = menu.querySelector('a, button');
            primo?.focus();
        });
    }

    function chiudiMenu(riportaFocus = true) {
        if (!menuAperto || !menu || !menuBtn) return;
        menuAperto = false;
        menu.classList.remove('is-open');
        backdrop?.classList.remove('is-open');
        menuBtn.setAttribute('aria-expanded', 'false');
        menuBtn.setAttribute('aria-label', 'Apri menu di navigazione');
        root.classList.remove('is-locked');

        const ridotto = root.dataset.motion === 'reduce' || matchMedia('(prefers-reduced-motion: reduce)').matches;
        closeTimer = setTimeout(() => {
            if (!menuAperto) {
                menu.hidden = true;
                if (backdrop) backdrop.hidden = true;
            }
        }, ridotto ? 0 : 320);

        if (riportaFocus) menuBtn.focus();
    }

    menuBtn?.addEventListener('click', () => (menuAperto ? chiudiMenu() : apriMenu()));
    backdrop?.addEventListener('click', () => chiudiMenu(false));

    // Navigazione accessibile da tastiera (Esc, Tab trap, Frecce su/giù)
    document.addEventListener('keydown', (e) => {
        if (!menuAperto) return;

        if (e.key === 'Escape') {
            e.preventDefault();
            chiudiMenu(true);
            return;
        }

        const focusabili = [...menu.querySelectorAll('a[href], button:not([disabled])')];
        if (!focusabili.length) return;

        const idx = focusabili.indexOf(document.activeElement);

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            focusabili[(idx + 1) % focusabili.length].focus();
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            focusabili[(idx - 1 + focusabili.length) % focusabili.length].focus();
        } else if (e.key === 'Tab') {
            const primo = focusabili[0];
            const ultimo = focusabili[focusabili.length - 1];
            if (e.shiftKey && document.activeElement === primo) {
                e.preventDefault();
                menuBtn.focus();
            } else if (!e.shiftKey && document.activeElement === ultimo) {
                e.preventDefault();
                menuBtn.focus();
            }
        }
    });

    /* ---------- 2. TEMA CHIARO / SCURO ---------- */
    const THEME_KEY = '3cia-theme';
    const COLORI = { chiaro: '#eceef1', scuro: '#111317' };
    const isScuro = () => root.dataset.theme === 'dark';

    function sincronizzaTema() {
        const scuro = isScuro();
        const btn = document.getElementById('themeToggle');
        const label = document.getElementById('themeLabel');
        if (btn) btn.setAttribute('aria-pressed', String(scuro));
        if (label) label.textContent = scuro ? 'Tema chiaro' : 'Tema scuro';

        document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.remove());
        const meta = document.createElement('meta');
        meta.name = 'theme-color';
        meta.content = scuro ? COLORI.scuro : COLORI.chiaro;
        document.head.append(meta);
    }

    function impostaTema(scuro, silenzioso = false) {
        if (scuro) root.dataset.theme = 'dark';
        else delete root.dataset.theme;
        sincronizzaTema();
        if (!silenzioso) annuncia(scuro ? 'Tema scuro attivato' : 'Tema chiaro attivato');
    }

    document.getElementById('themeToggle')?.addEventListener('click', () => {
        const scuro = !isScuro();
        setStorage(THEME_KEY, scuro ? 'dark' : 'light');
        impostaTema(scuro);
    });

    matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', (e) => {
        if (!getStorage(THEME_KEY)) impostaTema(e.matches, true);
    });

    sincronizzaTema();

    /* ---------- 3. ACCESSIBILITÀ: RIDUZIONE ANIMAZIONI ---------- */
    const MOTION_KEY = '3cia-motion';
    const motionBtn = document.getElementById('motionToggle');
    const motionLabel = document.getElementById('motionLabel');

    function sincronizzaMotion() {
        const ridotto = root.dataset.motion === 'reduce';
        if (motionBtn) motionBtn.setAttribute('aria-pressed', String(ridotto));
        if (motionLabel) motionLabel.textContent = ridotto ? 'Animazioni attive' : 'Riduci animazioni';
    }

    motionBtn?.addEventListener('click', () => {
        const ridotto = root.dataset.motion !== 'reduce';
        if (ridotto) {
            root.dataset.motion = 'reduce';
            setStorage(MOTION_KEY, 'reduce');
            annuncia('Animazioni ridotte');
        } else {
            delete root.dataset.motion;
            setStorage(MOTION_KEY, 'normal');
            annuncia('Animazioni riattivate');
        }
        sincronizzaMotion();
    });

    sincronizzaMotion();

    /* ---------- 4. IMMAGINI INGRANDIBILI (SICUREZZA URL & DOM) ---------- */
    let dialogo;

    function isUrlSicuro(urlStr) {
        try {
            const url = new URL(urlStr, location.origin);
            return url.origin === location.origin && /\.(jpg|jpeg|png|webp|gif)$/i.test(url.pathname);
        } catch {
            return false;
        }
    }

    function creaDialogo() {
        dialogo = document.createElement('dialog');
        dialogo.className = 'zoom-dialog';
        dialogo.setAttribute('aria-label', 'Immagine ingrandita');

        const closeBtn = document.createElement('button');
        closeBtn.className = 'zoom-close';
        closeBtn.type = 'button';
        closeBtn.setAttribute('aria-label', 'Chiudi immagine ingrandita');
        closeBtn.textContent = '×';

        const img = document.createElement('img');
        img.alt = '';

        dialogo.append(closeBtn, img);
        dialogo.addEventListener('click', () => dialogo.close());
        dialogo.addEventListener('close', () => root.classList.remove('is-locked'));
        document.body.append(dialogo);
    }

    function apriZoom(src, alt) {
        if (typeof HTMLDialogElement === 'undefined' || !isUrlSicuro(src)) return false;
        if (!dialogo) creaDialogo();
        const grande = dialogo.querySelector('img');
        grande.src = src;
        grande.alt = alt || 'Immagine ingrandita';
        root.classList.add('is-locked');
        dialogo.showModal();
        return true;
    }

    document.addEventListener('click', (e) => {
        const link = e.target.closest('a[data-zoom]');
        if (!link || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
        const miniatura = link.querySelector('img');
        if (apriZoom(link.href, miniatura ? miniatura.alt : '')) e.preventDefault();
    });

    /* ---------- 5. EASTER EGG ---------- */
    const SORPRESA = { clic: 20, pausaMax: 2500, immagine: 'img_3cia/catboy.jpg' };

    document.addEventListener('click', (e) => {
        const home = e.target.closest('.brand');
        if (!home || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;

        let n = 0, ultimo = 0;
        try {
            n = Number(sessionStorage.getItem('3cia-egg-n')) || 0;
            ultimo = Number(sessionStorage.getItem('3cia-egg-t')) || 0;
        } catch {}

        const adesso = Date.now();
        n = adesso - ultimo <= SORPRESA.pausaMax ? n + 1 : 1;

        if (n >= SORPRESA.clic) {
            n = 0;
            e.preventDefault();
            apriZoom(SORPRESA.immagine, 'Sorpresa della classe 3CIA');
        } else if (/(^|\/)(index\.html)?$/.test(location.pathname)) {
            e.preventDefault();
        }

        try {
            sessionStorage.setItem('3cia-egg-n', String(n));
            sessionStorage.setItem('3cia-egg-t', String(adesso));
        } catch {}
    });

    /* ---------- 6. APERTURA APP NATIVE CON FALLBACK WEB (MOBILE) ---------- */
    document.addEventListener('click', (e) => {
        const link = e.target.closest('a[data-app-scheme]');
        if (!link || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;

        const ua = navigator.userAgent || '';
        const isAndroid = /Android/i.test(ua);
        const isIOS = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

        // Su desktop lascia il comportamento standard (apre la pagina web)
        if (!isAndroid && !isIOS) return;

        const webUrl = link.href;
        const appScheme = link.dataset.appScheme;
        const androidPkg = link.dataset.androidPkg;

        if (isAndroid && androidPkg) {
            e.preventDefault();
            const schemeName = appScheme.split(':')[0];
            const pathPart = appScheme.replace(/^[a-zA-Z0-9+.-]+:\/\//, '');
            const intentUrl = `intent://${pathPart}#Intent;scheme=${schemeName};package=${androidPkg};S.browser_fallback_url=${encodeURIComponent(webUrl)};end`;
            window.location.href = intentUrl;
        } else if (isIOS && appScheme) {
            e.preventDefault();
            const start = Date.now();
            window.location.href = appScheme;

            // Se dopo 1.2s l'app non ha preso il focus, apri il sito web
            setTimeout(() => {
                if (!document.hidden && Date.now() - start < 2000) {
                    window.location.href = webUrl;
                }
            }, 1200);
        }
    });

    /* ---------- 7. SERVICE WORKER ---------- */
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('./service-worker.js').catch(() => {});
        });
    }
})();