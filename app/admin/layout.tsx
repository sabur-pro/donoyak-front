'use client';

import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { useAuthStore } from '@/lib/store/auth';
import { FiMapPin, FiUsers, FiMap, FiLogOut, FiMenu, FiX, FiNavigation } from 'react-icons/fi';
import { useState } from 'react';

const adminLinks = [
    { href: '/admin/trade-points', label: 'Торговые точки', icon: FiMapPin },
    { href: '/admin/couriers', label: 'Курьеры', icon: FiUsers },
    { href: '/admin/history', label: 'История', icon: FiNavigation },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
    const router = useRouter();
    const pathname = usePathname();
    const { user, logout, hydrate, isLoading } = useAuthStore();
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    useEffect(() => {
        hydrate();
    }, [hydrate]);

    useEffect(() => {
        if (!isLoading) {
            if (!user) {
                router.replace('/login');
            } else if (user.role !== 'ADMIN') {
                router.replace('/courier/routes');
            }
        }
    }, [user, isLoading, router]);

    const handleLogout = () => {
        logout();
        router.replace('/login');
    };

    if (isLoading || !user) return null;

    return (
        <div style={{ display: 'flex', minHeight: '100vh' }}>
            {/* Desktop Sidebar */}
            <aside className="hide-mobile" style={{
                width: 'var(--sidebar-width)',
                background: 'var(--bg-secondary)',
                borderRight: '1px solid var(--border)',
                padding: '24px 16px',
                display: 'flex',
                flexDirection: 'column',
                position: 'fixed',
                top: 0,
                left: 0,
                bottom: 0,
                zIndex: 50,
            }}>
                {/* Logo */}
                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    marginBottom: 32,
                    paddingLeft: 8,
                }}>
                    <div style={{
                        width: 36,
                        height: 36,
                        borderRadius: 10,
                        background: 'linear-gradient(135deg, var(--accent), #8b5cf6)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                    }}>
                        <FiMap size={18} color="white" />
                    </div>
                    <div>
                        <div style={{ fontWeight: 700, fontSize: 16 }}>Donoyak Maps</div>
                        <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Админ-панель</div>
                    </div>
                </div>

                {/* Navigation */}
                <nav style={{ flex: 1 }}>
                    {adminLinks.map((link) => {
                        const isActive = pathname === link.href;
                        const Icon = link.icon;
                        return (
                            <Link
                                key={link.href}
                                href={link.href}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 12,
                                    padding: '10px 14px',
                                    borderRadius: 10,
                                    marginBottom: 4,
                                    textDecoration: 'none',
                                    fontSize: 14,
                                    fontWeight: isActive ? 600 : 400,
                                    color: isActive ? 'var(--accent-hover)' : 'var(--text-secondary)',
                                    background: isActive ? 'rgba(99, 102, 241, 0.1)' : 'transparent',
                                    transition: 'all 0.2s ease',
                                }}
                            >
                                <Icon size={18} />
                                {link.label}
                            </Link>
                        );
                    })}
                </nav>

                {/* User info */}
                <div style={{
                    padding: '12px',
                    borderRadius: 10,
                    background: 'var(--bg-glass)',
                    border: '1px solid var(--border)',
                }}>
                    <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>{user.login}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 8 }}>
                        <span className="badge badge-admin">Админ</span>
                    </div>
                    <button onClick={handleLogout} className="btn btn-outline btn-sm" style={{ width: '100%' }}>
                        <FiLogOut size={14} />
                        Выйти
                    </button>
                </div>
            </aside>

            {/* Mobile Header */}
            <header className="show-mobile" style={{
                position: 'fixed',
                top: 0,
                left: 0,
                right: 0,
                height: 56,
                background: 'var(--bg-secondary)',
                borderBottom: '1px solid var(--border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0 16px',
                zIndex: 100,
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{
                        width: 32,
                        height: 32,
                        borderRadius: 8,
                        background: 'linear-gradient(135deg, var(--accent), #8b5cf6)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                    }}>
                        <FiMap size={16} color="white" />
                    </div>
                    <span style={{ fontWeight: 700, fontSize: 16 }}>Donoyak</span>
                </div>
                <button
                    className="btn-icon"
                    onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                >
                    {mobileMenuOpen ? <FiX size={20} /> : <FiMenu size={20} />}
                </button>
            </header>

            {/* Mobile Menu Overlay */}
            {mobileMenuOpen && (
                <div className="show-mobile" style={{
                    position: 'fixed',
                    inset: 0,
                    top: 56,
                    background: 'var(--bg-secondary)',
                    zIndex: 99,
                    padding: 16,
                    display: 'flex',
                    flexDirection: 'column',
                }}>
                    <nav style={{ flex: 1 }}>
                        {adminLinks.map((link) => {
                            const isActive = pathname === link.href;
                            const Icon = link.icon;
                            return (
                                <Link
                                    key={link.href}
                                    href={link.href}
                                    onClick={() => setMobileMenuOpen(false)}
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 12,
                                        padding: '14px',
                                        borderRadius: 10,
                                        marginBottom: 4,
                                        textDecoration: 'none',
                                        fontSize: 16,
                                        fontWeight: isActive ? 600 : 400,
                                        color: isActive ? 'var(--accent-hover)' : 'var(--text-secondary)',
                                        background: isActive ? 'rgba(99, 102, 241, 0.1)' : 'transparent',
                                    }}
                                >
                                    <Icon size={20} />
                                    {link.label}
                                </Link>
                            );
                        })}
                    </nav>
                    <button onClick={handleLogout} className="btn btn-outline" style={{ width: '100%' }}>
                        <FiLogOut size={16} />
                        Выйти
                    </button>
                </div>
            )}

            {/* Main Content */}
            <main style={{
                flex: 1,
                marginLeft: 'var(--sidebar-width)',
                padding: 24,
                minHeight: '100vh',
            }}>
                <div className="hide-mobile" style={{ height: 0 }} />
                <div className="show-mobile" style={{ height: 56 }} />
                {children}
            </main>

            <style>{`
        @media (max-width: 768px) {
          main {
            margin-left: 0 !important;
            padding: 16px !important;
          }
        }
      `}</style>
        </div>
    );
}
