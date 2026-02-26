'use client';

import { useState, useEffect, useCallback } from 'react';
import { couriersApi, tradePointsApi } from '@/lib/api';
import type { Courier, TradePoint, CreateCourierDto } from '@/lib/types';
import { FiPlus, FiTrash2, FiUsers, FiX, FiMapPin, FiCheck, FiSearch } from 'react-icons/fi';

export default function CouriersPage() {
    const [couriers, setCouriers] = useState<Courier[]>([]);
    const [allPoints, setAllPoints] = useState<TradePoint[]>([]);
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [isAssignOpen, setIsAssignOpen] = useState(false);
    const [selectedCourier, setSelectedCourier] = useState<Courier | null>(null);
    const [assignedPointIds, setAssignedPointIds] = useState<number[]>([]);
    const [assignSearch, setAssignSearch] = useState('');
    const [form, setForm] = useState<CreateCourierDto>({ name: '', phone: '', login: '', password: '' });
    const [loading, setLoading] = useState(true);

    const loadData = useCallback(async () => {
        try {
            const [couriersRes, pointsRes] = await Promise.all([
                couriersApi.getAll(),
                tradePointsApi.getAll(),
            ]);
            setCouriers(couriersRes.data);
            setAllPoints(pointsRes.data);
        } catch (err) {
            console.error('Failed to load data', err);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { loadData(); }, [loadData]);

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            await couriersApi.create(form);
            setIsCreateOpen(false);
            setForm({ name: '', phone: '', login: '', password: '' });
            loadData();
        } catch (err: any) {
            alert(err.response?.data?.message || 'Ошибка при создании курьера');
        }
    };

    const handleDelete = async (id: number) => {
        if (!confirm('Удалить курьера?')) return;
        try {
            await couriersApi.delete(id);
            loadData();
        } catch (err) {
            console.error('Failed to delete courier', err);
        }
    };

    const openAssignModal = (courier: Courier) => {
        setSelectedCourier(courier);
        setAssignedPointIds(courier.tradePoints.map((tp) => tp.tradePoint.id));
        setAssignSearch('');
        setIsAssignOpen(true);
    };

    const togglePointAssignment = (pointId: number) => {
        setAssignedPointIds((prev) =>
            prev.includes(pointId)
                ? prev.filter((id) => id !== pointId)
                : [...prev, pointId]
        );
    };

    const handleAssign = async () => {
        if (!selectedCourier) return;
        try {
            await couriersApi.assignTradePoints(selectedCourier.id, { tradePointIds: assignedPointIds });
            setIsAssignOpen(false);
            loadData();
        } catch (err) {
            console.error('Failed to assign trade points', err);
        }
    };

    // Filter points by search
    const filteredPoints = allPoints.filter((p) => {
        if (!assignSearch.trim()) return true;
        const q = assignSearch.toLowerCase();
        return p.name.toLowerCase().includes(q) || p.address.toLowerCase().includes(q);
    });

    return (
        <div className="animate-fade-in">
            {/* Header */}
            <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                marginBottom: 24, flexWrap: 'wrap', gap: 12,
            }}>
                <div>
                    <h1 style={{ fontSize: 24, fontWeight: 700 }}>Курьеры</h1>
                    <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginTop: 4 }}>
                        {couriers.length} курьеров
                    </p>
                </div>
                <button onClick={() => setIsCreateOpen(true)} className="btn btn-primary">
                    <FiPlus size={16} /> Добавить
                </button>
            </div>

            {/* Couriers Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 16 }}>
                {loading ? (
                    <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 60, color: 'var(--text-secondary)' }}>Загрузка...</div>
                ) : couriers.length === 0 ? (
                    <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 60, color: 'var(--text-secondary)' }}>
                        <FiUsers size={32} style={{ marginBottom: 8, opacity: 0.5 }} />
                        <div>Нет курьеров</div>
                    </div>
                ) : couriers.map((courier) => (
                    <div key={courier.id} className="glass-card" style={{ padding: 20 }}>
                        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 12 }}>
                            <div>
                                <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 4 }}>{courier.name}</h3>
                                <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                                    {courier.phone || 'Нет телефона'}
                                </div>
                                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                                    Логин: <span style={{ fontFamily: 'monospace' }}>{courier.user.login}</span>
                                </div>
                            </div>
                            <button onClick={() => handleDelete(courier.id)} className="btn-icon" style={{ color: 'var(--danger)' }}>
                                <FiTrash2 size={14} />
                            </button>
                        </div>

                        {/* Assigned Trade Points */}
                        <div style={{
                            padding: '10px 12px', borderRadius: 10,
                            background: 'var(--bg-glass)', border: '1px solid var(--border)',
                            marginBottom: 12,
                        }}>
                            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>
                                <FiMapPin size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                                Торговые точки ({courier.tradePoints.length})
                            </div>
                            {courier.tradePoints.length > 0 ? (
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                                    {courier.tradePoints.map((tp) => (
                                        <span key={tp.tradePoint.id} style={{
                                            padding: '2px 8px', borderRadius: 6,
                                            background: 'rgba(99, 102, 241, 0.1)',
                                            fontSize: 11, color: 'var(--accent-hover)',
                                        }}>{tp.tradePoint.name}</span>
                                    ))}
                                </div>
                            ) : (
                                <div style={{ fontSize: 12, color: 'var(--text-secondary)', fontStyle: 'italic' }}>Не назначены</div>
                            )}
                        </div>

                        <button onClick={() => openAssignModal(courier)} className="btn btn-outline btn-sm" style={{ width: '100%' }}>
                            <FiMapPin size={14} /> Назначить точки
                        </button>
                    </div>
                ))}
            </div>

            {/* Create Courier Modal */}
            {isCreateOpen && (
                <div className="modal-overlay" onClick={() => setIsCreateOpen(false)}>
                    <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
                            <h2 style={{ fontSize: 18, fontWeight: 600 }}>Новый курьер</h2>
                            <button onClick={() => setIsCreateOpen(false)} className="btn-icon"><FiX size={18} /></button>
                        </div>
                        <form onSubmit={handleCreate}>
                            <div style={{ marginBottom: 14 }}>
                                <label className="label">Имя</label>
                                <input className="input" placeholder="Иван Иванов" value={form.name}
                                    onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                            </div>
                            <div style={{ marginBottom: 14 }}>
                                <label className="label">Телефон</label>
                                <input className="input" placeholder="+992 XXX XX XX" value={form.phone || ''}
                                    onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                            </div>
                            <div style={{ marginBottom: 14 }}>
                                <label className="label">Логин</label>
                                <input className="input" placeholder="courier1" value={form.login}
                                    onChange={(e) => setForm({ ...form, login: e.target.value })} required />
                            </div>
                            <div style={{ marginBottom: 20 }}>
                                <label className="label">Пароль</label>
                                <input className="input" type="password" placeholder="Минимум 4 символа" value={form.password}
                                    onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={4} />
                            </div>
                            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                                <button type="button" onClick={() => setIsCreateOpen(false)} className="btn btn-outline">Отмена</button>
                                <button type="submit" className="btn btn-primary">Создать</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Assign Trade Points Modal */}
            {isAssignOpen && selectedCourier && (
                <div className="modal-overlay" onClick={() => setIsAssignOpen(false)}>
                    <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                            <h2 style={{ fontSize: 18, fontWeight: 600 }}>Точки для {selectedCourier.name}</h2>
                            <button onClick={() => setIsAssignOpen(false)} className="btn-icon"><FiX size={18} /></button>
                        </div>

                        {/* Search */}
                        <div style={{ position: 'relative', marginBottom: 12 }}>
                            <FiSearch style={{
                                position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)',
                                color: 'var(--text-secondary)', pointerEvents: 'none',
                            }} size={16} />
                            <input className="input" placeholder="Поиск по названию или адресу..."
                                value={assignSearch} onChange={(e) => setAssignSearch(e.target.value)}
                                style={{ paddingLeft: 38 }} />
                        </div>

                        <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8 }}>
                            Выбрано: {assignedPointIds.length} из {allPoints.length}
                        </div>

                        {allPoints.length === 0 ? (
                            <div style={{ textAlign: 'center', padding: 30, color: 'var(--text-secondary)' }}>
                                Нет торговых точек. Сначала добавьте точки.
                            </div>
                        ) : (
                            <div style={{ maxHeight: 400, overflowY: 'auto' }}>
                                {filteredPoints.length === 0 ? (
                                    <div style={{ textAlign: 'center', padding: 20, color: 'var(--text-secondary)', fontSize: 13 }}>
                                        Ничего не найдено
                                    </div>
                                ) : filteredPoints.map((point) => {
                                    const isChecked = assignedPointIds.includes(point.id);
                                    return (
                                        <div key={point.id} onClick={() => togglePointAssignment(point.id)}
                                            style={{
                                                display: 'flex', alignItems: 'center', gap: 12,
                                                padding: '10px 12px', borderRadius: 10, marginBottom: 4,
                                                cursor: 'pointer',
                                                background: isChecked ? 'rgba(99, 102, 241, 0.1)' : 'transparent',
                                                border: '1px solid',
                                                borderColor: isChecked ? 'var(--accent)' : 'var(--border)',
                                                transition: 'all 0.2s ease',
                                            }}>
                                            <div style={{
                                                width: 20, height: 20, borderRadius: 6,
                                                border: '2px solid',
                                                borderColor: isChecked ? 'var(--accent)' : 'var(--border)',
                                                background: isChecked ? 'var(--accent)' : 'transparent',
                                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                flexShrink: 0,
                                            }}>
                                                {isChecked && <FiCheck size={12} color="white" />}
                                            </div>
                                            <div style={{ minWidth: 0, flex: 1 }}>
                                                <div style={{ fontSize: 14, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{point.name}</div>
                                                <div style={{ fontSize: 12, color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{point.address}</div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}

                        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 16 }}>
                            <button onClick={() => setIsAssignOpen(false)} className="btn btn-outline">Отмена</button>
                            <button onClick={handleAssign} className="btn btn-primary">
                                Сохранить ({assignedPointIds.length})
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
