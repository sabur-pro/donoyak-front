'use client';

import { useState, useEffect } from 'react';
import { couriersApi } from '@/lib/api';
import api from '@/lib/api/client';
import type { Courier, RouteSession } from '@/lib/types';
import MapView from '@/components/map';
import { formatDistance, formatDuration } from '@/lib/routing';
import { FiNavigation, FiClock, FiUser, FiMapPin, FiChevronDown, FiChevronUp } from 'react-icons/fi';

export default function HistoryPage() {
    const [couriers, setCouriers] = useState<Courier[]>([]);
    const [sessions, setSessions] = useState<any[]>([]);
    const [selectedSession, setSelectedSession] = useState<any | null>(null);
    const [loading, setLoading] = useState(true);
    const [filterCourier, setFilterCourier] = useState<number | 'all'>('all');

    useEffect(() => {
        const load = async () => {
            try {
                const [couriersRes, sessionsRes] = await Promise.all([
                    couriersApi.getAll(),
                    api.get<any[]>('/routes/sessions/all'),
                ]);
                setCouriers(couriersRes.data);
                setSessions(sessionsRes.data);
            } catch (err) {
                console.error('Failed to load history', err);
            } finally {
                setLoading(false);
            }
        };
        load();
    }, []);

    const filteredSessions = filterCourier === 'all'
        ? sessions
        : sessions.filter((s) => s.courierId === filterCourier);

    const formatDate = (dt: string) => {
        const d = new Date(dt);
        return d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' }) +
            ' ' + d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    };

    const getTrackCoords = (session: any): [number, number][] => {
        if (!session.trackPoints || !Array.isArray(session.trackPoints)) return [];
        return session.trackPoints.map((p: any) => [p.lat, p.lng] as [number, number]);
    };

    return (
        <div className="animate-fade-in">
            <div style={{ marginBottom: 24 }}>
                <h1 style={{ fontSize: 24, fontWeight: 700 }}>История передвижений</h1>
                <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginTop: 4 }}>
                    GPS записи маршрутов курьеров
                </p>
            </div>

            {/* Filter by courier */}
            <div style={{ display: 'flex', gap: 8, marginBottom: 20, flexWrap: 'wrap', alignItems: 'center' }}>
                <span style={{ fontSize: 14, fontWeight: 500, color: 'var(--text-secondary)' }}>Курьер:</span>
                <button onClick={() => setFilterCourier('all')}
                    className={filterCourier === 'all' ? 'btn btn-primary btn-sm' : 'btn btn-outline btn-sm'}>
                    Все
                </button>
                {couriers.map((c) => (
                    <button key={c.id} onClick={() => setFilterCourier(c.id)}
                        className={filterCourier === c.id ? 'btn btn-primary btn-sm' : 'btn btn-outline btn-sm'}>
                        {c.name}
                    </button>
                ))}
            </div>

            {/* Map — show selected session track */}
            {selectedSession && getTrackCoords(selectedSession).length > 0 && (
                <div style={{ marginBottom: 20 }}>
                    <div style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                        marginBottom: 8,
                    }}>
                        <div style={{ fontSize: 14, fontWeight: 600 }}>
                            Путь: {selectedSession.route?.name || `Маршрут #${selectedSession.routeId}`}
                            {' — '}
                            {selectedSession.courier?.name || ''}
                        </div>
                        <button onClick={() => setSelectedSession(null)} className="btn btn-outline btn-sm">
                            Скрыть карту
                        </button>
                    </div>
                    <MapView
                        routeCoords={getTrackCoords(selectedSession)}
                        markers={[]}
                        height="400px"
                        showControls
                    />
                    <div style={{ display: 'flex', gap: 16, marginTop: 8 }}>
                        <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                            <FiNavigation size={12} style={{ verticalAlign: 'middle' }} />{' '}
                            {formatDistance(selectedSession.totalDistance || 0)}
                        </span>
                        <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                            <FiClock size={12} style={{ verticalAlign: 'middle' }} />{' '}
                            {selectedSession.startedAt && selectedSession.finishedAt
                                ? formatDuration((new Date(selectedSession.finishedAt).getTime() - new Date(selectedSession.startedAt).getTime()) / 1000)
                                : 'Активен'}
                        </span>
                        <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                            <FiMapPin size={12} style={{ verticalAlign: 'middle' }} />{' '}
                            {(selectedSession.trackPoints || []).length} точек GPS
                        </span>
                    </div>
                </div>
            )}

            {/* Sessions list */}
            {loading ? (
                <div style={{ textAlign: 'center', padding: 60, color: 'var(--text-secondary)' }}>Загрузка...</div>
            ) : filteredSessions.length === 0 ? (
                <div style={{ textAlign: 'center', padding: 60, color: 'var(--text-secondary)' }}>
                    <FiNavigation size={32} style={{ marginBottom: 8, opacity: 0.5 }} />
                    <div>Нет записей</div>
                    <div style={{ fontSize: 13, marginTop: 4 }}>Когда курьеры начнут маршруты, их пути появятся здесь</div>
                </div>
            ) : (
                <div style={{ display: 'grid', gap: 10 }}>
                    {filteredSessions.map((session) => (
                        <div key={session.id}
                            onClick={() => setSelectedSession(selectedSession?.id === session.id ? null : session)}
                            className="glass-card"
                            style={{
                                padding: '16px 20px', cursor: 'pointer',
                                border: '1px solid',
                                borderColor: selectedSession?.id === session.id ? 'var(--accent)' : 'var(--border)',
                                transition: 'all 0.2s ease',
                            }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                                    <div style={{
                                        width: 36, height: 36, borderRadius: 10,
                                        background: session.isActive ? 'rgba(34,197,94,0.15)' : 'rgba(99,102,241,0.1)',
                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    }}>
                                        <FiNavigation size={16} style={{ color: session.isActive ? '#22c55e' : 'var(--accent)' }} />
                                    </div>
                                    <div>
                                        <div style={{ fontSize: 15, fontWeight: 600 }}>
                                            {session.route?.name || `Маршрут #${session.routeId}`}
                                        </div>
                                        <div style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 8, marginTop: 2 }}>
                                            <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                                                <FiUser size={10} /> {session.courier?.name || 'Курьер'}
                                            </span>
                                            <span>•</span>
                                            <span>{formatDate(session.startedAt)}</span>
                                        </div>
                                    </div>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                                    <div style={{ textAlign: 'right' }}>
                                        <div style={{ fontSize: 14, fontWeight: 600 }}>
                                            {formatDistance(session.totalDistance || 0)}
                                        </div>
                                        <div style={{ fontSize: 11, marginTop: 2 }}>
                                            {session.isActive ? (
                                                <span style={{
                                                    padding: '2px 8px', borderRadius: 6,
                                                    background: 'rgba(34,197,94,0.15)', color: '#22c55e',
                                                    fontSize: 10, fontWeight: 600,
                                                }}>● АКТИВЕН</span>
                                            ) : (
                                                <span style={{ color: 'var(--text-secondary)' }}>
                                                    {session.finishedAt ? formatDate(session.finishedAt) : 'Не завершён'}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                    {selectedSession?.id === session.id ? <FiChevronUp size={16} /> : <FiChevronDown size={16} />}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
