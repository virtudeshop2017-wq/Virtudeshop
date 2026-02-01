const TEXT_KEY = 'virtude-editor-text';
const STYLE_KEY = 'virtude-editor-styles';
const AUTH_KEY = 'virtude-editor-auth';
const MODE_KEY = 'virtude-editor-mode';
const DB_NAME = 'virtude-editor';
const DB_VERSION = 1;
const MEDIA_STORE = 'media';

function safeParse(json, fallback) {
    if (!json) return fallback;
    try {
        return JSON.parse(json);
    } catch (error) {
        return fallback;
    }
}

export function getTextEdits() {
    if (typeof window === 'undefined') return {};
    return safeParse(window.localStorage.getItem(TEXT_KEY), {});
}

export function setTextEdits(edits) {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(TEXT_KEY, JSON.stringify(edits));
}

export function getStyleEdits() {
    if (typeof window === 'undefined') return {};
    return safeParse(window.localStorage.getItem(STYLE_KEY), {});
}

export function setStyleEdits(edits) {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(STYLE_KEY, JSON.stringify(edits));
}

export function setEditorMode(enabled) {
    if (typeof window === 'undefined') return;
    if (enabled) {
        window.localStorage.setItem(MODE_KEY, '1');
    } else {
        window.localStorage.removeItem(MODE_KEY);
    }
}

export function getEditorMode() {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(MODE_KEY) === '1';
}

export function setAuth(session) {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(AUTH_KEY, JSON.stringify(session));
}

export function clearAuth() {
    if (typeof window === 'undefined') return;
    window.localStorage.removeItem(AUTH_KEY);
}

export function getAuth() {
    if (typeof window === 'undefined') return null;
    return safeParse(window.localStorage.getItem(AUTH_KEY), null);
}

export function isAuthValid() {
    if (typeof window === 'undefined') return false;
    const session = getAuth();
    if (!session || !session.expiresAt) return false;
    return Date.now() < session.expiresAt;
}

export function openEditorDb() {
    if (typeof window === 'undefined') return Promise.resolve(null);
    return new Promise((resolve, reject) => {
        const request = window.indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = (event) => {
            const db = event.target.result;
            if (!db.objectStoreNames.contains(MEDIA_STORE)) {
                db.createObjectStore(MEDIA_STORE);
            }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

export async function saveMediaBlob(key, blob) {
    const db = await openEditorDb();
    if (!db) return;
    return new Promise((resolve, reject) => {
        const tx = db.transaction(MEDIA_STORE, 'readwrite');
        tx.objectStore(MEDIA_STORE).put(blob, key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
    });
}

export async function getMediaBlob(key) {
    const db = await openEditorDb();
    if (!db) return null;
    return new Promise((resolve, reject) => {
        const tx = db.transaction(MEDIA_STORE, 'readonly');
        const req = tx.objectStore(MEDIA_STORE).get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
    });
}

export async function deleteMediaBlob(key) {
    const db = await openEditorDb();
    if (!db) return;
    return new Promise((resolve, reject) => {
        const tx = db.transaction(MEDIA_STORE, 'readwrite');
        tx.objectStore(MEDIA_STORE).delete(key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
    });
}

export async function clearMediaBlobs() {
    const db = await openEditorDb();
    if (!db) return;
    return new Promise((resolve, reject) => {
        const tx = db.transaction(MEDIA_STORE, 'readwrite');
        tx.objectStore(MEDIA_STORE).clear();
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
    });
}

export function clearEditorStorage() {
    if (typeof window === 'undefined') return;
    window.localStorage.removeItem(TEXT_KEY);
    window.localStorage.removeItem(STYLE_KEY);
}
