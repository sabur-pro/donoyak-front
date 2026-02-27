'use client';

import { useState, useEffect, useCallback } from 'react';
import { tradePointsApi } from '@/lib/api';
import type { TradePoint, CreateTradePointDto } from '@/lib/types';
import MapView from '@/components/map';
import { FiPlus, FiEdit2, FiTrash2, FiMapPin, FiX, FiSearch } from 'react-icons/fi';

export default function TradePointsPage() {
    const [points, setPoints] = useState<TradePoint[]>([]);
    const [search, setSearch] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingPoint, setEditingPoint] = useState<TradePoint | null>(null);
    const [form, setForm] = useState<CreateTradePointDto>({ name: '', address: '', lat: 0, lng: 0 });
    const [loading, setLoading] = useState(true);

    const loadPoints = useCallback(async () => {
        try {
            const res = await tradePointsApi.getAll();
            setPoints(res.data);
        } catch (err) {
            console.error('Failed to load trade points', err);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { loadPoints(); }, [loadPoints]);

    const handleMapClick = (lat: number, lng: number) => {
        setForm((prev) => ({ ...prev, lat: Math.round(lat * 1000000) / 1000000, lng: Math.round(lng * 1000000) / 1000000 }));
        if (!isModalOpen) {
            setEditingPoint(null);
            setIsModalOpen(true);
        }
    };

    const handleEdit = (point: TradePoint) => {
        setEditingPoint(point);
        setForm({ name: point.name, address: point.address, lat: point.lat, lng: point.lng });
        setIsModalOpen(true);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            if (editingPoint) {
                await tradePointsApi.update(editingPoint.id, form);
            } else {
                await tradePointsApi.create(form);
            }
            setIsModalOpen(false);
            setEditingPoint(null);
            setForm({ name: '', address: '', lat: 0, lng: 0 });
            loadPoints();
        } catch (err) {
            console.error('Failed to save trade point', err);
        }
    };

    const handleDelete = async (id: number) => {
        if (!confirm('Удалить торговую точку?')) return;
        try {
            await tradePointsApi.delete(id);
            loadPoints();
        } catch (err) {
            console.error('Failed to delete trade point', err);
        }
    };

    const openCreateModal = () => {
        setEditingPoint(null);
        setForm({ name: '', address: '', lat: 0, lng: 0 });
        setIsModalOpen(true);
    };

    // Filter points by search
    const filteredPoints = points.filter((p) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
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
                    <h1 style={{ fontSize: 24, fontWeight: 700 }}>Торговые точки</h1>
                    <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginTop: 4 }}>
                        {points.length} точек • Кликните по карте, чтобы добавить
                    </p>
                </div>
                <button onClick={openCreateModal} className="btn btn-primary">
                    <FiPlus size={16} /> Добавить
                </button>
            </div>

            {/* Search bar */}
            <div style={{ position: 'relative', marginBottom: 16 }}>
                <FiSearch style={{
                    position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)',
                    color: 'var(--text-secondary)', pointerEvents: 'none',
                }} size={16} />
                <input className="input" placeholder="Поиск по названию или адресу..."
                    value={search} onChange={(e) => setSearch(e.target.value)}
                    style={{ paddingLeft: 40, fontSize: 14 }} />
            </div>

            {/* Map — only show filtered points */}
            <div style={{ marginBottom: 24 }}>
                <MapView
                    markers={filteredPoints.map((p) => ({
                        id: p.id,
                        lat: p.lat,
                        lng: p.lng,
                        name: p.name,
                        address: p.address,
                    }))}
                    onClick={handleMapClick}
                    height="350px"
                    showControls
                    enableClustering
                />
            </div>

            {search && (
                <div style={{ marginBottom: 12, fontSize: 13, color: 'var(--text-secondary)' }}>
                    Найдено: {filteredPoints.length} из {points.length}
                </div>
            )}

            {/* Table */}
            <div className="glass-card" style={{ padding: 0, overflow: 'hidden' }}>
                <div className="table-wrapper">
                    <table className="table">
                        <thead>
                            <tr>
                                <th>Название</th>
                                <th className="hide-mobile">Адрес</th>
                                <th className="hide-mobile">Координаты</th>
                                <th style={{ width: 100 }}>Действия</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan={4} style={{ textAlign: 'center', padding: 40, color: 'var(--text-secondary)' }}>
                                        Загрузка...
                                    </td>
                                </tr>
                            ) : filteredPoints.length === 0 ? (
                                <tr>
                                    <td colSpan={4} style={{ textAlign: 'center', padding: 40, color: 'var(--text-secondary)' }}>
                                        <FiMapPin size={32} style={{ marginBottom: 8, opacity: 0.5 }} />
                                        <div>{search ? 'Ничего не найдено' : 'Нет торговых точек'}</div>
                                        {!search && <div style={{ fontSize: 12, marginTop: 4 }}>Кликните по карте, чтобы добавить первую</div>}
                                    </td>
                                </tr>
                            ) : filteredPoints.map((point) => (
                                <tr key={point.id}>
                                    <td>
                                        <div style={{ fontWeight: 500 }}>{point.name}</div>
                                        <div className="show-mobile" style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                                            {point.address}
                                        </div>
                                    </td>
                                    <td className="hide-mobile" style={{ color: 'var(--text-secondary)' }}>{point.address}</td>
                                    <td className="hide-mobile" style={{ color: 'var(--text-secondary)', fontSize: 12, fontFamily: 'monospace' }}>
                                        {point.lat.toFixed(4)}, {point.lng.toFixed(4)}
                                    </td>
                                    <td>
                                        <div style={{ display: 'flex', gap: 6 }}>
                                            <button onClick={() => handleEdit(point)} className="btn-icon" title="Редактировать">
                                                <FiEdit2 size={14} />
                                            </button>
                                            <button onClick={() => handleDelete(point.id)} className="btn-icon" title="Удалить" style={{ color: 'var(--danger)' }}>
                                                <FiTrash2 size={14} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Modal */}
            {isModalOpen && (
                <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
                    <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
                            <h2 style={{ fontSize: 18, fontWeight: 600 }}>
                                {editingPoint ? 'Редактировать точку' : 'Новая торговая точка'}
                            </h2>
                            <button onClick={() => setIsModalOpen(false)} className="btn-icon"><FiX size={18} /></button>
                        </div>
                        <form onSubmit={handleSubmit}>
                            <div style={{ marginBottom: 14 }}>
                                <label className="label">Название</label>
                                <input className="input" placeholder="Например: Магазин №1" value={form.name}
                                    onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                            </div>
                            <div style={{ marginBottom: 14 }}>
                                <label className="label">Адрес</label>
                                <input className="input" placeholder="ул. Рудаки 1" value={form.address}
                                    onChange={(e) => setForm({ ...form, address: e.target.value })} required />
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 20 }}>
                                <div>
                                    <label className="label">Широта (lat)</label>
                                    <input className="input" type="number" step="any" value={form.lat || ''}
                                        onChange={(e) => setForm({ ...form, lat: Number(e.target.value) })} required />
                                </div>
                                <div>
                                    <label className="label">Долгота (lng)</label>
                                    <input className="input" type="number" step="any" value={form.lng || ''}
                                        onChange={(e) => setForm({ ...form, lng: Number(e.target.value) })} required />
                                </div>
                            </div>
                            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 16 }}>
                                💡 Кликните по карте, чтобы автоматически заполнить координаты
                            </div>
                            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                                <button type="button" onClick={() => setIsModalOpen(false)} className="btn btn-outline">Отмена</button>
                                <button type="submit" className="btn btn-primary">{editingPoint ? 'Сохранить' : 'Создать'}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
