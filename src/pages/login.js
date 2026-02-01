import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { isAuthValid, setAuth } from '../utils/editor-storage';

const ALLOWED_EMAIL = 'virtudeshop2017@gmail.com';
const ALLOWED_PASSWORD = 'bralgapA1';

export default function LoginPage() {
    const router = useRouter();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');

    useEffect(() => {
        if (typeof window === 'undefined') return;
        if (isAuthValid()) {
            router.replace('/editor');
        }
    }, [router]);

    const handleSubmit = (event) => {
        event.preventDefault();
        setError('');
        const normalizedEmail = email.trim().toLowerCase();
        if (normalizedEmail === ALLOWED_EMAIL && password === ALLOWED_PASSWORD) {
            setAuth({
                email: normalizedEmail,
                expiresAt: Date.now() + 1000 * 60 * 60 * 12
            });
            router.push('/editor');
        } else {
            setError('Dados inválidos.');
        }
    };

    return (
        <div className="login-screen">
            <div className="login-card">
                <h1 className="login-title">Acesso ao editor</h1>
                <p className="login-subtitle">Entre para editar o conteúdo.</p>
                <form onSubmit={handleSubmit} className="login-form">
                    <label className="login-field">
                        E-mail
                        <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
                    </label>
                    <label className="login-field">
                        Senha
                        <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required />
                    </label>
                    {error && <span className="login-error">{error}</span>}
                    <button type="submit" className="login-submit">Entrar</button>
                </form>
            </div>
        </div>
    );
}
