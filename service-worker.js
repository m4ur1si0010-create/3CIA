/* 3CIA — Service Worker v6 (aggiornato con apertura app native) */
const VERSIONE = '3cia-v6';

const PRECACHE = [
    './',
    './index.html',
    './email.html',
    './orario.html',
    './link.html',
    './bacheca.html',
    './style.css',
    './app.js',
    './manifest.json',
    './img_3cia/3CIA.jpg',
    './img_3cia/logo.png',
    './img_3cia/icon-192.png',
    './img_3cia/icon-512.png',
    './img_3cia/icon-maskable-512.png'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(VERSIONE)
            .then((cache) => Promise.allSettled(PRECACHE.map((url) => cache.add(url))))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((nomi) => Promise.all(
                nomi.filter((n) => n.startsWith('3cia-') && n !== VERSIONE).map((n) => caches.delete(n))
            ))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    const richiesta = event.request;
    if (richiesta.method !== 'GET') return;

    const url = new URL(richiesta.url);
    const stessaOrigine = url.origin === self.location.origin;
    const caratteri = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
    if (!stessaOrigine && !caratteri) return;

    if (richiesta.mode === 'navigate') {
        event.respondWith(primaLaRete(richiesta));
    } else {
        event.respondWith(dallaCacheEAggiorna(event, richiesta));
    }
});

async function primaLaRete(richiesta) {
    const cache = await caches.open(VERSIONE);
    try {
        const controllo = new AbortController();
        const timer = setTimeout(() => controllo.abort(), 4000);
        const risposta = await fetch(richiesta, { signal: controllo.signal }).finally(() => clearTimeout(timer));
        if (risposta.ok) cache.put(richiesta, risposta.clone());
        return risposta;
    } catch {
        return (await cache.match(richiesta, { ignoreSearch: true }))
            || (await cache.match('./index.html'))
            || Response.error();
    }
}

async function dalla