import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { isAuthValid, setEditorMode } from '../utils/editor-storage';

const PREVIEW_OPTIONS = [
    { id: 'desktop', label: 'Desktop', width: '100%' },
    { id: 'tablet', label: 'Tablet', width: '820px' },
    { id: 'mobile', label: 'Mobile', width: '390px' }
];

export default function EditorPage() {
    const router = useRouter();
    const [ready, setReady] = useState(false);
    const [previewWidth, setPreviewWidth] = useState(PREVIEW_OPTIONS[0].width);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        if (!isAuthValid()) {
            router.replace('/login');
            return;
        }
        setEditorMode(true);
        setReady(true);
    }, [router]);

    if (!ready) {
        return <div className="editor-loading">Carregando editor...</div>;
    }

    return (
        <div className="editor-layout">
            <aside className="editor-sidebar">
                <h1 className="editor-sidebar__title">Editor Virtude</h1>
                <p className="editor-sidebar__subtitle">
                    Clique em qualquer texto ou imagem no preview para editar.
                </p>
                <div className="editor-sidebar__section">
                    <span className="editor-sidebar__label">Preview responsivo</span>
                    <div className="editor-sidebar__actions">
                        {PREVIEW_OPTIONS.map((option) => (
                            <button
                                type="button"
                                key={option.id}
                                className={previewWidth === option.width ? 'editor-btn editor-btn--active' : 'editor-btn'}
                                onClick={() => setPreviewWidth(option.width)}
                            >
                                {option.label}
                            </button>
                        ))}
                    </div>
                </div>
                <div className="editor-sidebar__section">
                    <span className="editor-sidebar__label">Dicas rápidas</span>
                    <ul className="editor-sidebar__tips">
                        <li>Passar o mouse mostra itens editáveis.</li>
                        <li>Clique para editar textos.</li>
                        <li>Selecione mídia para trocar ou aplicar moldura.</li>
                        <li>Ative "Mover" no painel flutuante para reposicionar.</li>
                    </ul>
                </div>
            </aside>
            <main className="editor-preview">
                <div className="editor-preview__frame" style={{ maxWidth: previewWidth }}>
                    <iframe title="Preview do site" src="/?edit=1" />
                </div>
            </main>
        </div>
    );
}
