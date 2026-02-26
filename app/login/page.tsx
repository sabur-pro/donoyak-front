'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/lib/store/auth';
import { FiMapPin, FiUser, FiLock, FiLogIn } from 'react-icons/fi';

export default function LoginPage() {
    const router = useRouter();
    const { login } = useAuthStore();
    const [formLogin, setFormLogin] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setIsLoading(true);
        try {
            await login(formLogin, password);
            const userStr = localStorage.getItem('user');
            if (userStr) {
                const user = JSON.parse(userStr);
                if (user.role === 'ADMIN') {
                    router.push('/admin/trade-points');
                } else {
                    router.push('/courier/routes');
                }
            }
        } catch {
            setError('Неверный логин или пароль');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: '100vh',
            padding: 16,
            background: 'linear-gradient(135deg, #0f0f23 0%, #1a1a3e 50%, #0f0f23 100%)',
        }}>
            {/* Background decoration */}
            <div style={{
                position: 'fixed',
                top: -200,
                right: -200,
                width: 500,
                height: 500,
                borderRadius: '50%',
                background: 'radial-gradient(circle, rgba(99, 102, 241, 0.08) 0%, transparent 70%)',
                pointerEvents: 'none',
            }} />
            <div style={{
                position: 'fixed',
                bottom: -200,
                left: -200,
                width: 500,
                height: 500,
                borderRadius: '50%',
                background: 'radial-gradient(circle, rgba(139, 92, 246, 0.08) 0%, transparent 70%)',
                pointerEvents: 'none',
            }} />

            <div className="glass-card animate-fade-in" style={{
                padding: 40,
                width: '100%',
                maxWidth: 420,
            }}>
                {/* Logo */}
                <div style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    marginBottom: 32,
                }}>
                    <div style={{
                        width: 64,
                        height: 64,
                        borderRadius: 16,
                        background: 'linear-gradient(135deg, var(--accent), #8b5cf6)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginBottom: 16,
                        animation: 'pulse-glow 3s infinite',
                    }}>
                        <FiMapPin size={28} color="white" />
                    </div>
                    <h1 style={{ fontSize: 24, fontWeight: 700 }}>Donoyak Maps</h1>
                    <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginTop: 4 }}>
                        Система управления маршрутами
                    </p>
                </div>

                <form onSubmit={handleSubmit}>
                    <div style={{ marginBottom: 16 }}>
                        <label className="label">Логин</label>
                        <div style={{ position: 'relative' }}>
                            <FiUser style={{
                                position: 'absolute',
                                left: 12,
                                top: '50%',
                                transform: 'translateY(-50%)',
                                color: 'var(--text-secondary)',
                            }} />
                            <input
                                className="input"
                                style={{ paddingLeft: 38 }}
                                type="text"
                                placeholder="Введите логин"
                                value={formLogin}
                                onChange={(e) => setFormLogin(e.target.value)}
                                required
                            />
                        </div>
                    </div>

                    <div style={{ marginBottom: 24 }}>
                        <label className="label">Пароль</label>
                        <div style={{ position: 'relative' }}>
                            <FiLock style={{
                                position: 'absolute',
                                left: 12,
                                top: '50%',
                                transform: 'translateY(-50%)',
                                color: 'var(--text-secondary)',
                            }} />
                            <input
                                className="input"
                                style={{ paddingLeft: 38 }}
                                type="password"
                                placeholder="Введите пароль"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                required
                            />
                        </div>
                    </div>

                    {error && (
                        <div className="animate-fade-in" style={{
                            padding: '10px 14px',
                            borderRadius: 10,
                            background: 'rgba(239, 68, 68, 0.1)',
                            border: '1px solid rgba(239, 68, 68, 0.3)',
                            color: 'var(--danger)',
                            fontSize: 13,
                            marginBottom: 16,
                        }}>
                            {error}
                        </div>
                    )}

                    <button
                        type="submit"
                        className="btn btn-primary"
                        disabled={isLoading}
                        style={{ width: '100%', padding: '12px 20px', fontSize: 15 }}
                    >
                        {isLoading ? (
                            <div style={{
                                width: 18,
                                height: 18,
                                border: '2px solid rgba(255,255,255,0.3)',
                                borderTopColor: 'white',
                                borderRadius: '50%',
                                animation: 'spin 0.8s linear infinite',
                            }} />
                        ) : (
                            <>
                                <FiLogIn size={18} />
                                Войти
                            </>
                        )}
                    </button>
                </form>
            </div>
        </div>
    );
}
