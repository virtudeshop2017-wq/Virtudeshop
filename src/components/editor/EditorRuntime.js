import { useEffect, useMemo, useRef, useState } from 'react';
import {
    clearAuth,
    clearEditorStorage,
    clearMediaBlobs,
    deleteMediaBlob,
    getEditorMode,
    getMediaBlob,
    getStyleEdits,
    getTextEdits,
    isAuthValid,
    saveMediaBlob,
    setEditorMode,
    setStyleEdits,
    setTextEdits
} from '../../utils/editor-storage';

const TEXT_TAGS = new Set(['P', 'SPAN', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'LI', 'A', 'BUTTON', 'LABEL', 'BLOCKQUOTE', 'FIGCAPTION']);
const DRAG_THRESHOLD = 3;

function isEditableTextElement(element) {
    if (!element || !TEXT_TAGS.has(element.tagName)) return false;
    if (element.children.length > 0) return false;
    if (!element.textContent || !element.textContent.trim()) return false;
    return true;
}

function getEditorKey(element) {
    if (!element) return null;
    const fieldEl = element.closest('[data-sb-field-path]');
    const fieldPath = fieldEl?.getAttribute('data-sb-field-path');
    const objectId = element.closest('[data-sb-object-id]')?.getAttribute('data-sb-object-id');
    const explicitId = element.getAttribute('id');
    const fallback = element.getAttribute('data-editor-auto-id');
    return [window.location.pathname, objectId, fieldPath, explicitId, fallback].filter(Boolean).join('::');
}

function buildAutoIds(elements) {
    elements.forEach((element, index) => {
        if (!element.getAttribute('data-editor-auto-id')) {
            element.setAttribute('data-editor-auto-id', `auto-${index + 1}`);
        }
    });
}

function applyTextEdits() {
    const edits = getTextEdits();
    const candidates = Array.from(document.querySelectorAll('[data-sb-field-path]'));
    buildAutoIds(candidates);

    candidates
        .filter(isEditableTextElement)
        .forEach((element) => {
            const key = getEditorKey(element);
            if (!key) return;
            element.dataset.editorKey = key;
            element.classList.add('editor-text');
            if (edits[key] !== undefined) {
                element.textContent = edits[key];
            }
        });
}

function applyStyleEdits() {
    const styles = getStyleEdits();
    Object.entries(styles).forEach(([key, style]) => {
        const element = document.querySelector(`[data-editor-key="${CSS.escape(key)}"]`);
        if (!element) return;
        if (style.fontSize) {
            element.style.fontSize = style.fontSize;
        }
        if (style.width) {
            element.style.width = style.width;
        }
        if (style.height) {
            element.style.height = style.height;
        }
        if (style.transform) {
            element.style.transform = style.transform;
        }
        if (style.borderRadius) {
            element.style.borderRadius = style.borderRadius;
        }
        if (style.frame) {
            element.classList.add('editor-frame');
        }
    });
}

async function applyMediaEdits() {
    const mediaElements = Array.from(document.querySelectorAll('img, video'));
    buildAutoIds(mediaElements);

    for (const element of mediaElements) {
        const key = getEditorKey(element.closest('[data-sb-field-path]') || element);
        if (!key) continue;
        element.dataset.editorKey = key;
        element.classList.add('editor-media');
        try {
            const blob = await getMediaBlob(key);
            if (!blob) continue;
            const objectUrl = URL.createObjectURL(blob);
            if (element.tagName === 'IMG') {
                element.src = objectUrl;
                element.classList.add('editor-no-crop');
            } else if (element.tagName === 'VIDEO') {
                const source = element.querySelector('source');
                if (source) {
                    source.src = objectUrl;
                    element.load();
                } else {
                    element.src = objectUrl;
                }
            }
        } catch (error) {
            // Ignore failed media loads.
        }
    }
}

function persistTextEdit(element) {
    const key = element.dataset.editorKey;
    if (!key) return;
    const edits = getTextEdits();
    edits[key] = element.textContent || '';
    setTextEdits(edits);
}

function persistStyleEdit(element, update) {
    const key = element.dataset.editorKey;
    if (!key) return;
    const styles = getStyleEdits();
    styles[key] = {
        ...(styles[key] || {}),
        ...update
    };
    setStyleEdits(styles);
}

export default function EditorRuntime() {
    const [enabled, setEnabled] = useState(false);
    const [selected, setSelected] = useState(null);
    const [moveMode, setMoveMode] = useState(false);
    const [savedAt, setSavedAt] = useState('');
    const dragState = useRef({ dragging: false, startX: 0, startY: 0, originX: 0, originY: 0 });

    useEffect(() => {
        if (typeof window === 'undefined') return;
        const search = new URLSearchParams(window.location.search);
        const editParam = search.get('edit') === '1';
        const active = (editParam || getEditorMode()) && isAuthValid();
        if (active) {
            setEditorMode(true);
        }
        setEnabled(active);
    }, []);

    useEffect(() => {
        if (!enabled) return;
        document.body.classList.add('editor-enabled');
        applyTextEdits();
        applyMediaEdits().then(() => applyStyleEdits());
        const handleClick = (event) => {
            const target = event.target;
            if (!(target instanceof Element)) return;
            const editable = target.closest('.editor-text');
            const media = target.closest('.editor-media');
            if (editable) {
                event.preventDefault();
                editable.setAttribute('contenteditable', 'true');
                editable.classList.add('editor-editing');
                editable.focus();
                setSelected(editable);
                return;
            }
            if (media) {
                event.preventDefault();
                setSelected(media);
            }
        };

        const handleBlur = (event) => {
            const target = event.target;
            if (!(target instanceof Element)) return;
            if (target.classList.contains('editor-text')) {
                target.removeAttribute('contenteditable');
                target.classList.remove('editor-editing');
                persistTextEdit(target);
            }
        };

        const handleInput = (event) => {
            const target = event.target;
            if (!(target instanceof Element)) return;
            if (target.classList.contains('editor-text')) {
                persistTextEdit(target);
            }
        };

        const handleKeydown = (event) => {
            if (event.key === 'Escape' && selected) {
                event.preventDefault();
                if (selected.classList.contains('editor-text')) {
                    selected.removeAttribute('contenteditable');
                    selected.classList.remove('editor-editing');
                }
                setSelected(null);
            }
        };

        document.addEventListener('click', handleClick, true);
        document.addEventListener('blur', handleBlur, true);
        document.addEventListener('input', handleInput, true);
        document.addEventListener('keydown', handleKeydown, true);

        return () => {
            document.body.classList.remove('editor-enabled');
            document.removeEventListener('click', handleClick, true);
            document.removeEventListener('blur', handleBlur, true);
            document.removeEventListener('input', handleInput, true);
            document.removeEventListener('keydown', handleKeydown, true);
        };
    }, [enabled, selected]);

    useEffect(() => {
        if (!enabled || !selected) return;
        const element = selected;
        if (!moveMode) return;

        const onPointerDown = (event) => {
            if (event.button !== 0) return;
            if (event.target !== element && !element.contains(event.target)) return;
            dragState.current.dragging = true;
            dragState.current.startX = event.clientX;
            dragState.current.startY = event.clientY;
            const transform = element.style.transform || '';
            const match = /translate\(([-0-9.]+)px,\s*([-0-9.]+)px\)/.exec(transform);
            dragState.current.originX = match ? parseFloat(match[1]) : 0;
            dragState.current.originY = match ? parseFloat(match[2]) : 0;
        };

        const onPointerMove = (event) => {
            if (!dragState.current.dragging) return;
            const dx = event.clientX - dragState.current.startX;
            const dy = event.clientY - dragState.current.startY;
            if (Math.abs(dx) < DRAG_THRESHOLD && Math.abs(dy) < DRAG_THRESHOLD) return;
            const nextX = dragState.current.originX + dx;
            const nextY = dragState.current.originY + dy;
            const transform = `translate(${nextX}px, ${nextY}px)`;
            element.style.transform = transform;
            persistStyleEdit(element, { transform });
        };

        const onPointerUp = () => {
            dragState.current.dragging = false;
        };

        element.addEventListener('pointerdown', onPointerDown);
        window.addEventListener('pointermove', onPointerMove);
        window.addEventListener('pointerup', onPointerUp);

        return () => {
            element.removeEventListener('pointerdown', onPointerDown);
            window.removeEventListener('pointermove', onPointerMove);
            window.removeEventListener('pointerup', onPointerUp);
        };
    }, [enabled, selected, moveMode]);

    const selectionInfo = useMemo(() => {
        if (!selected) return null;
        const isText = selected.classList.contains('editor-text');
        const isMedia = selected.classList.contains('editor-media');
        return {
            isText,
            isMedia,
            fontSize: isText ? window.getComputedStyle(selected).fontSize : '',
            width: isMedia ? selected.style.width || window.getComputedStyle(selected).width : '',
            height: isMedia ? selected.style.height || window.getComputedStyle(selected).height : '',
            borderRadius: selected.style.borderRadius || window.getComputedStyle(selected).borderRadius
        };
    }, [selected]);

    const updateTextSize = (event) => {
        if (!selected) return;
        const value = event.target.value;
        selected.style.fontSize = value;
        persistStyleEdit(selected, { fontSize: value });
    };

    const updateMediaSize = (dimension, value) => {
        if (!selected) return;
        selected.style[dimension] = value;
        persistStyleEdit(selected, { [dimension]: value });
    };

    const updateRadius = (event) => {
        if (!selected) return;
        const value = event.target.value;
        selected.style.borderRadius = value;
        persistStyleEdit(selected, { borderRadius: value });
    };

    const toggleFrame = () => {
        if (!selected) return;
        const hasFrame = selected.classList.contains('editor-frame');
        if (hasFrame) {
            selected.classList.remove('editor-frame');
        } else {
            selected.classList.add('editor-frame');
        }
        persistStyleEdit(selected, { frame: !hasFrame });
    };

    const handleMediaUpload = async (event) => {
        const file = event.target.files && event.target.files[0];
        if (!file || !selected) return;
        const key = selected.dataset.editorKey;
        if (!key) return;
        try {
            await saveMediaBlob(key, file);
            if (selected.tagName === 'IMG') {
                selected.src = URL.createObjectURL(file);
                selected.classList.add('editor-no-crop');
            } else if (selected.tagName === 'VIDEO') {
                const source = selected.querySelector('source');
                const objectUrl = URL.createObjectURL(file);
                if (source) {
                    source.src = objectUrl;
                    selected.load();
                } else {
                    selected.src = objectUrl;
                }
            }
        } catch (error) {
            // Ignore failed uploads.
        }
    };

    const handleClearMedia = async () => {
        if (!selected) return;
        const key = selected.dataset.editorKey;
        if (!key) return;
        await deleteMediaBlob(key);
        window.location.reload();
    };

    const handleSave = () => {
        const timestamp = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
        setSavedAt(timestamp);
    };

    const handleReset = () => {
        clearEditorStorage();
        clearMediaBlobs().finally(() => window.location.reload());
    };

    const handleLogout = () => {
        clearAuth();
        setEditorMode(false);
        window.location.href = '/login';
    };

    if (!enabled) return null;

    return (
        <div className="editor-panel" aria-live="polite">
            <div className="editor-panel__row">
                <span className="editor-panel__title">Modo edição</span>
                <button type="button" className="editor-btn" onClick={handleSave}>Salvar</button>
                <button type="button" className="editor-btn" onClick={handleReset}>Limpar</button>
                <button type="button" className="editor-btn" onClick={handleLogout}>Sair</button>
            </div>
            <div className="editor-panel__row">
                <button type="button" className={moveMode ? 'editor-btn editor-btn--active' : 'editor-btn'} onClick={() => setMoveMode((prev) => !prev)}>
                    Mover
                </button>
                {savedAt && <span className="editor-panel__status">Salvo às {savedAt}</span>}
            </div>
            {selectionInfo && (
                <div className="editor-panel__section">
                    <span className="editor-panel__subtitle">Elemento selecionado</span>
                    {selectionInfo.isText && (
                        <label className="editor-panel__control">
                            Tamanho do texto
                            <input type="text" defaultValue={selectionInfo.fontSize} onBlur={updateTextSize} />
                        </label>
                    )}
                    {selectionInfo.isMedia && (
                        <>
                            <label className="editor-panel__control">
                                Largura
                                <input type="text" defaultValue={selectionInfo.width} onBlur={(event) => updateMediaSize('width', event.target.value)} />
                            </label>
                            <label className="editor-panel__control">
                                Altura
                                <input type="text" defaultValue={selectionInfo.height} onBlur={(event) => updateMediaSize('height', event.target.value)} />
                            </label>
                        </>
                    )}
                    <label className="editor-panel__control">
                        Arredondamento
                        <input type="text" defaultValue={selectionInfo.borderRadius} onBlur={updateRadius} />
                    </label>
                    {selectionInfo.isMedia && (
                        <div className="editor-panel__row">
                            <label className="editor-btn editor-btn--ghost">
                                Trocar mídia
                                <input type="file" accept="image/*,video/*" onChange={handleMediaUpload} />
                            </label>
                            <button type="button" className="editor-btn" onClick={toggleFrame}>Moldura</button>
                            <button type="button" className="editor-btn" onClick={handleClearMedia}>Remover mídia</button>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
