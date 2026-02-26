'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuthStore } from '@/lib/store/auth';
import { FiLogOut, FiMenu, FiX, FiUser } from 'react-icons/fi';

export default function CourierLayout({ children }: { children: React.ReactNode }) {
    const router = useRouter();
    const pathname = usePathname();
    const { user, logout, hydrate, isLoading } = useAuthStore();
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    useEffect(() => { hydrate(); }, [hydrate]);

    useEffect(() => {
        if (!isLoading) {
            if (!user) router.replace('/login');
            else if (user.role !== 'COURIER') router.replace('/admin/trade-points');
        }
    }, [user, isLoading, router]);

    const handleLogout = () => {
        logout();
        router.replace('/login');
    };

    if (isLoading || !user) return null;

    const courierName = user.courier?.name || user.login;
    const initials = courierName.split(' ').map((w: string) => w[0]).join('').toUpperCase().slice(0, 2);

    return (
        <div style={{ minHeight: '100vh', position: 'relative' }}>
            {/* Floating burger button */}
            <div style={{
                position: 'fixed', top: 12, left: 12, zIndex: 1000,
            }}>
                <button
                    onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                    style={{
                        width: 48, height: 48, borderRadius: 14,
                        background: mobileMenuOpen ? 'rgba(239,68,68,0.85)' : 'rgba(30, 30, 70, 0.9)',
                        backdropFilter: 'blur(12px)',
                        border: '1px solid rgba(255,255,255,0.15)',
                        color: 'white', cursor: 'pointer',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        boxShadow: '0 4px 24px rgba(0,0,0,0.5)',
                        transition: 'all 0.3s ease',
                    }}
                >
                    {mobileMenuOpen ? <FiX size={22} /> : <FiMenu size={22} />}
                </button>
            </div>

            {/* Menu dropdown */}
            {mobileMenuOpen && (
                <>
                    {/* Click-away overlay */}
                    <div onClick={() => setMobileMenuOpen(false)} style={{
                        position: 'fixed', inset: 0, zIndex: 998, background: 'rgba(0,0,0,0.3)',
                    }} />

                    <div style={{
                        position: 'fixed', top: 68, left: 12, zIndex: 999,
                        background: 'rgba(20, 20, 50, 0.97)',
                        backdropFilter: 'blur(24px)',
                        border: '1px solid rgba(255,255,255,0.12)',
                        borderRadius: 20, padding: 0,
                        minWidth: 260, maxWidth: 300,
                        boxShadow: '0 12px 48px rgba(0,0,0,0.6)',
                        animation: 'fadeIn 0.25s ease-out',
                        overflow: 'hidden',
                    }}>
                        {/* Profile header */}
                        <div style={{
                            padding: '20px 20px 16px',
                            background: 'linear-gradient(135deg, rgba(99,102,241,0.15), rgba(139,92,246,0.1))',
                            borderBottom: '1px solid rgba(255,255,255,0.08)',
                        }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                                <div style={{
                                    width: 48, height: 48, borderRadius: 14,
                                    background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    fontSize: 18, fontWeight: 700, color: 'white',
                                    boxShadow: '0 4px 16px rgba(99,102,241,0.4)',
                                }}>
                                    {initials}
                                </div>
                                <div style={{ flex: 1, minWidth: 0 }}>
                                    <div style={{
                                        fontSize: 16, fontWeight: 700, color: 'white',
                                        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                                    }}>
                                        {courierName}
                                    </div>
                                    <div style={{
                                        display: 'inline-flex', alignItems: 'center', gap: 4,
                                        marginTop: 4, padding: '3px 10px', borderRadius: 8,
                                        background: 'rgba(34,197,94,0.15)', color: '#22c55e',
                                        fontSize: 11, fontWeight: 600,
                                    }}>
                                        <FiUser size={10} />
                                        Курьер
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Logout */}
                        <div style={{ padding: 8 }}>
                            <button
                                onClick={() => { setMobileMenuOpen(false); handleLogout(); }}
                                style={{
                                    display: 'flex', alignItems: 'center', gap: 12,
                                    padding: '12px 16px', borderRadius: 12,
                                    background: 'transparent', border: 'none',
                                    color: '#ef4444', fontSize: 14, fontWeight: 500,
                                    cursor: 'pointer', width: '100%',
                                    transition: 'background 0.2s ease',
                                }}
                                onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(239,68,68,0.1)')}
                                onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                            >
                                <FiLogOut size={18} />
                                Выйти из аккаунта
                            </button>
                        </div>
                    </div>
                </>
            )}

            {/* Main Content */}
            <main style={{ minHeight: '100vh' }}>
                {children}
            </main>
        </div>
    );
}
