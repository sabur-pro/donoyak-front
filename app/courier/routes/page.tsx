'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { couriersApi, routesApi } from '@/lib/api';
import type { TradePoint, Route, RouteSession } from '@/lib/types';
import MapView, { SEGMENT_COLORS } from '@/components/map';
import { fetchDrivingRoute, fetchOptimalRoute, formatDistance, formatDuration } from '@/lib/routing';
import {
    FiPlus, FiTrash2, FiNavigation, FiX, FiChevronUp, FiChevronDown,
    FiClock, FiMapPin, FiSearch, FiCrosshair, FiZap, FiList,
    FiPlay, FiSquare, FiCheck,
} from 'react-icons/fi';

interface RouteSegment {
    coords: [number, number][];
    color: string;
}

export default function CourierRoutesPage() {
    const [routes, setRoutes] = useState<Route[]>([]);
    const [allPoints, setAllPoints] = useState<TradePoint[]>([]);
    const [modalPoints, setModalPoints] = useState<TradePoint[]>([]);
    const [modalTotal, setModalTotal] = useState(0);
    const [modalPage, setModalPage] = useState(1);
    const [searchQuery, setSearchQuery] = useState('');
    const [loadingMore, setLoadingMore] = useState(false);

    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [routeName, setRouteName] = useState('');
    const [selectedPoints, setSelectedPoints] = useState<{ tradePointId: number; order: number }[]>([]);
    const [viewRoute, setViewRoute] = useState<Route | null>(null);
    const [routeSegments, setRouteSegments] = useState<RouteSegment[]>([]);
    const [routeInfo, setRouteInfo] = useState<{ distance: number; duration: number } | null>(null);
    const [loading, setLoading] = useState(true);
    const [buildingRoute, setBuildingRoute] = useState(false);
    const [panelOpen, setPanelOpen] = useState(true);
    const [useOptimal, setUseOptimal] = useState(true);

    // Active session tracking
    const [activeSession, setActiveSession] = useState<RouteSession | null>(null);
    const [userPos, setUserPos] = useState<{ lat: number; lng: number; accuracy: number } | null>(null);
    const [userTrack, setUserTrack] = useState<[number, number][]>([]);
    const [totalDistanceTraveled, setTotalDistanceTraveled] = useState(0);
    const [nearLastPoint, setNearLastPoint] = useState(false);

    const scrollRef = useRef<HTMLDivElement>(null);
    const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);
    const watchIdRef = useRef<number | null>(null);
    const trackUploadIntervalRef = useRef<NodeJS.Timeout | null>(null);
    const pendingTrackPointsRef = useRef<{ lat: number; lng: number; timestamp: number; accuracy?: number }[]>([]);

    // Auto-detect geolocation on load
    useEffect(() => {
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                (pos) => {
                    setUserPos({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy });
                },
                () => { /* geolocation denied or error */ },
                { enableHighAccuracy: true, timeout: 10000 }
            );
        }
    }, []);

    // Haversine distance
    function haversineDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
        const R = 6371000;
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLng = (lng2 - lng1) * Math.PI / 180;
        const a = Math.sin(dLat / 2) ** 2 +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLng / 2) ** 2;
        return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }

    // Load data
    const loadData = useCallback(async () => {
        try {
            const [routesRes, pointsRes] = await Promise.all([
                routesApi.getAll(),
                couriersApi.getAllMyTradePoints(),
            ]);
            setRoutes(routesRes.data);
            setAllPoints(pointsRes.data.data);
        } catch (err) {
            console.error('Failed to load data', err);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { loadData(); }, [loadData]);

    // Check for active session on load
    useEffect(() => {
        const checkActive = async () => {
            try {
                const res = await routesApi.getActiveSession();
                if (res.data) {
                    setActiveSession(res.data);
                    if (res.data.route) {
                        setViewRoute(res.data.route);
                        setPanelOpen(false);
                        // Build segments for active route
                        buildRouteSegments(res.data.route);
                    }
                    // Restore track
                    if (res.data.trackPoints && res.data.trackPoints.length > 0) {
                        setUserTrack(
                            (res.data.trackPoints as any[]).map(
                                (p: any) => [p.lat, p.lng] as [number, number],
                            ),
                        );
                        setTotalDistanceTraveled(res.data.totalDistance || 0);
                    }
                }
            } catch (err) {
                console.warn('No active session', err);
            }
        };
        checkActive();
    }, []);

    // GPS tracking
    useEffect(() => {
        if ('geolocation' in navigator) {
            watchIdRef.current = navigator.geolocation.watchPosition(
                (pos) => {
                    const newPos = {
                        lat: pos.coords.latitude,
                        lng: pos.coords.longitude,
                        accuracy: pos.coords.accuracy,
                    };

                    setUserPos((prev) => {
                        // Calculate distance traveled
                        if (prev && activeSession) {
                            const dist = haversineDistance(prev.lat, prev.lng, newPos.lat, newPos.lng);
                            if (dist > 5 && dist < 1000) { // ignore GPS jitter and teleports
                                setTotalDistanceTraveled((d) => d + dist);
                                setUserTrack((t) => [...t, [newPos.lat, newPos.lng]]);

                                pendingTrackPointsRef.current.push({
                                    lat: newPos.lat,
                                    lng: newPos.lng,
                                    timestamp: Date.now(),
                                    accuracy: newPos.accuracy,
                                });
                            }
                        }
                        return newPos;
                    });
                },
                (err) => console.warn('GPS error:', err),
                { enableHighAccuracy: true, maximumAge: 3000, timeout: 10000 },
            );
        }
        return () => {
            if (watchIdRef.current !== null) {
                navigator.geolocation.clearWatch(watchIdRef.current);
            }
        };
    }, [activeSession]);

    // Upload track points every 15 seconds
    useEffect(() => {
        if (activeSession) {
            trackUploadIntervalRef.current = setInterval(async () => {
                if (pendingTrackPointsRef.current.length === 0) return;
                try {
                    const points = [...pendingTrackPointsRef.current];
                    pendingTrackPointsRef.current = [];
                    await routesApi.updateTrack(activeSession.id, {
                        trackPoints: points,
                        totalDistance: totalDistanceTraveled,
                    });
                } catch (err) {
                    console.error('Failed to upload track', err);
                }
            }, 15000);
        }
        return () => {
            if (trackUploadIntervalRef.current) clearInterval(trackUploadIntervalRef.current);
        };
    }, [activeSession, totalDistanceTraveled]);

    // Check if near last point
    useEffect(() => {
        if (!activeSession || !userPos || !viewRoute) return;
        const sortedPts = [...viewRoute.points].sort((a, b) => a.order - b.order);
        const last = sortedPts[sortedPts.length - 1];
        if (last) {
            const dist = haversineDistance(userPos.lat, userPos.lng, last.tradePoint.lat, last.tradePoint.lng);
            setNearLastPoint(dist < 100); // within 100m
        }
    }, [userPos, activeSession, viewRoute]);

    // Build multi-color route segments between consecutive waypoints
    const buildRouteSegments = async (route: Route) => {
        setBuildingRoute(true);
        const sortedPts = [...route.points].sort((a, b) => a.order - b.order);
        const waypoints = sortedPts.map((p) => ({ lat: p.tradePoint.lat, lng: p.tradePoint.lng }));

        // Prepend user pos if available
        const allWaypoints = userPos ? [{ lat: userPos.lat, lng: userPos.lng }, ...waypoints] : waypoints;

        if (allWaypoints.length < 2) {
            setBuildingRoute(false);
            return;
        }

        try {
            // Build each segment individually for different colors
            const segments: RouteSegment[] = [];
            let totalDist = 0;
            let totalDur = 0;

            for (let i = 0; i < allWaypoints.length - 1; i++) {
                const result = await fetchDrivingRoute([allWaypoints[i], allWaypoints[i + 1]]);
                segments.push({
                    coords: result.coords,
                    color: SEGMENT_COLORS[i % SEGMENT_COLORS.length],
                });
                totalDist += result.distance;
                totalDur += result.duration;
            }

            setRouteSegments(segments);
            setRouteInfo({ distance: totalDist, duration: totalDur });
        } catch (err) {
            console.error('Failed to build segments', err);
            setRouteSegments([]);
            setRouteInfo(null);
        } finally {
            setBuildingRoute(false);
        }
    };

    // Modal points loading
    const loadModalPoints = useCallback(async (page: number, search: string, append = false) => {
        setLoadingMore(true);
        try {
            const res = await couriersApi.getMyTradePoints({ search: search || undefined, page, limit: 50 });
            if (append) setModalPoints((prev) => [...prev, ...res.data.data]);
            else setModalPoints(res.data.data);
            setModalTotal(res.data.total);
            setModalPage(page);
        } catch (err) {
            console.error('Failed to load points', err);
        } finally {
            setLoadingMore(false);
        }
    }, []);

    const openCreateModal = (preselectedIds?: number[]) => {
        setIsCreateOpen(true);
        setRouteName('');
        setSearchQuery('');
        setModalPage(1);
        if (preselectedIds?.length) {
            setSelectedPoints(preselectedIds.map((id, i) => ({ tradePointId: id, order: i + 1 })));
        } else {
            setSelectedPoints([]);
        }
        loadModalPoints(1, '');
    };

    const handleSearchChange = (value: string) => {
        setSearchQuery(value);
        if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
        searchTimeoutRef.current = setTimeout(() => loadModalPoints(1, value), 300);
    };

    const handleModalScroll = () => {
        if (!scrollRef.current || loadingMore) return;
        const { scrollTop, scrollHeight, clientHeight } = scrollRef.current;
        if (scrollTop + clientHeight >= scrollHeight - 100 && modalPoints.length < modalTotal) {
            loadModalPoints(modalPage + 1, searchQuery, true);
        }
    };

    const togglePoint = (pointId: number) => {
        setSelectedPoints((prev) => {
            const existing = prev.find((p) => p.tradePointId === pointId);
            if (existing) return prev.filter((p) => p.tradePointId !== pointId).map((p, i) => ({ ...p, order: i + 1 }));
            return [...prev, { tradePointId: pointId, order: prev.length + 1 }];
        });
    };

    const movePoint = (index: number, direction: 'up' | 'down') => {
        setSelectedPoints((prev) => {
            const arr = [...prev];
            const sw = direction === 'up' ? index - 1 : index + 1;
            if (sw < 0 || sw >= arr.length) return prev;
            [arr[index], arr[sw]] = [arr[sw], arr[index]];
            return arr.map((p, i) => ({ ...p, order: i + 1 }));
        });
    };

    const handleMarkerClick = (markerId: number) => {
        if (markerId < 0 || activeSession) return;
        togglePoint(markerId);
    };

    // Create route
    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (selectedPoints.length < 2) return alert('Выберите минимум 2 точки');
        setBuildingRoute(true);
        try {
            const newRoute = await routesApi.create({ name: routeName, points: selectedPoints });
            setIsCreateOpen(false);
            setRouteName('');
            setSelectedPoints([]);
            await loadData();
            await showRouteOnMap(newRoute.data);
        } catch (err) {
            console.error('Failed to create route', err);
            alert('Ошибка при создании маршрута');
        } finally {
            setBuildingRoute(false);
        }
    };

    // Show route on map
    const showRouteOnMap = async (route: Route) => {
        setViewRoute(route);
        setPanelOpen(false);
        await buildRouteSegments(route);
    };

    // Start active session
    const startSession = async (route: Route) => {
        try {
            const res = await routesApi.startSession(route.id);
            setActiveSession(res.data);
            setUserTrack([]);
            setTotalDistanceTraveled(0);
            pendingTrackPointsRef.current = [];
            await showRouteOnMap(route);
        } catch (err) {
            console.error('Failed to start session', err);
            alert('Ошибка при запуске маршрута');
        }
    };

    // Finish session
    const finishSession = async () => {
        if (!activeSession) return;
        // Upload remaining track points
        if (pendingTrackPointsRef.current.length > 0) {
            try {
                await routesApi.updateTrack(activeSession.id, {
                    trackPoints: [...pendingTrackPointsRef.current],
                    totalDistance: totalDistanceTraveled,
                });
                pendingTrackPointsRef.current = [];
            } catch (_) { }
        }
        try {
            await routesApi.finishSession(activeSession.id);
            setActiveSession(null);
            setUserTrack([]);
            setTotalDistanceTraveled(0);
            setNearLastPoint(false);
        } catch (err) {
            console.error('Failed to finish session', err);
        }
    };

    const handleDelete = async (id: number) => {
        if (!confirm('Удалить маршрут?')) return;
        try {
            await routesApi.delete(id);
            if (viewRoute?.id === id) closeRouteView();
            loadData();
        } catch (err) {
            console.error('Failed to delete route', err);
        }
    };

    const closeRouteView = () => {
        if (!activeSession) {
            setViewRoute(null);
            setRouteSegments([]);
            setRouteInfo(null);
        }
    };

    const getPointName = (id: number) =>
        allPoints.find((p) => p.id === id)?.name ||
        modalPoints.find((p) => p.id === id)?.name ||
        `Точка ${id}`;

    // Map markers
    const mapMarkers = [
        ...(viewRoute
            ? viewRoute.points.map((p, i) => ({
                id: p.tradePoint.id,
                lat: p.tradePoint.lat,
                lng: p.tradePoint.lng,
                name: `${p.order}. ${p.tradePoint.name}`,
                address: p.tradePoint.address,
                color: 'green' as const,
            }))
            : allPoints.map((p) => ({
                id: p.id,
                lat: p.lat,
                lng: p.lng,
                name: p.name,
                address: p.address,
                color: (selectedPoints.find((s) => s.tradePointId === p.id) ? 'green' : 'blue') as 'green' | 'blue',
            }))),
    ];

    // Active routes filter for display
    const displayRoutes = activeSession
        ? routes.filter((r) => r.id === activeSession.routeId)
        : routes;

    return (
        <div style={{ height: '100vh', position: 'relative', overflow: 'hidden' }}>
            {/* Fullscreen map */}
            <MapView
                markers={mapMarkers}
                routeSegments={routeSegments.length > 0 ? routeSegments : undefined}
                userPosition={userPos}
                userTrack={activeSession ? userTrack : undefined}
                fullscreen
                showControls
                enableClustering
                center={userPos ? [userPos.lat, userPos.lng] : allPoints.length > 0 ? [allPoints[0].lat, allPoints[0].lng] : undefined}
                selectedIds={selectedPoints.map((s) => s.tradePointId)}
                onMarkerClick={!viewRoute && !activeSession ? handleMarkerClick : undefined}
            />

            {/* Active session bottom bar */}
            {activeSession && (
                <div style={{
                    position: 'absolute', bottom: 12, left: 12, right: 12,
                    zIndex: 1000, display: 'flex', gap: 6, flexWrap: 'wrap',
                    justifyContent: 'center', animation: 'fadeIn 0.3s ease-out',
                }}>
                    {/* GPS indicator */}
                    <div style={{
                        background: 'rgba(30,30,70,0.9)', backdropFilter: 'blur(10px)',
                        border: '1px solid rgba(255,255,255,0.15)', borderRadius: 12,
                        padding: '8px 14px', display: 'flex', alignItems: 'center', gap: 6,
                    }}>
                        <div style={{
                            width: 8, height: 8, borderRadius: '50%',
                            background: userPos ? '#22c55e' : '#ef4444',
                            animation: userPos ? 'pulse 2s infinite' : 'none',
                        }} />
                        <FiCrosshair size={14} />
                        <span style={{ fontSize: 12, fontWeight: 500 }}>
                            {userPos ? `±${Math.round(userPos.accuracy)}м` : 'Нет GPS'}
                        </span>
                    </div>

                    {/* Distance traveled */}
                    <div style={{
                        background: 'rgba(30,30,70,0.9)', backdropFilter: 'blur(10px)',
                        border: '1px solid rgba(255,255,255,0.15)', borderRadius: 12,
                        padding: '8px 14px', display: 'flex', alignItems: 'center', gap: 6,
                    }}>
                        <FiNavigation size={14} style={{ color: 'var(--accent)' }} />
                        <span style={{ fontSize: 13, fontWeight: 600 }}>{formatDistance(totalDistanceTraveled)}</span>
                    </div>

                    {/* Route info */}
                    {routeInfo && (
                        <>
                            <div style={{
                                background: 'rgba(30,30,70,0.9)', backdropFilter: 'blur(10px)',
                                border: '1px solid rgba(255,255,255,0.15)', borderRadius: 12,
                                padding: '8px 14px', display: 'flex', alignItems: 'center', gap: 6,
                            }}>
                                <FiClock size={14} style={{ color: '#f59e0b' }} />
                                <span style={{ fontSize: 13, fontWeight: 600 }}>{formatDuration(routeInfo.duration)}</span>
                            </div>
                        </>
                    )}

                    {/* Finish button */}
                    <button onClick={finishSession} style={{
                        background: nearLastPoint ? 'rgba(34,197,94,0.9)' : 'rgba(239,68,68,0.85)',
                        backdropFilter: 'blur(10px)', border: 'none', borderRadius: 12,
                        padding: '8px 16px', color: 'white', cursor: 'pointer',
                        display: 'flex', alignItems: 'center', gap: 6,
                        fontSize: 13, fontWeight: 600,
                        animation: nearLastPoint ? 'pulse 1.5s infinite' : 'none',
                        boxShadow: nearLastPoint ? '0 0 20px rgba(34,197,94,0.5)' : '0 4px 20px rgba(0,0,0,0.4)',
                    }}>
                        {nearLastPoint ? <FiCheck size={14} /> : <FiSquare size={14} />}
                        {nearLastPoint ? 'Завершить (вы на месте!)' : 'Завершить'}
                    </button>
                </div>
            )}

            {/* Inactive route info bar */}
            {!activeSession && viewRoute && routeInfo && (
                <div style={{
                    position: 'absolute', top: 12, left: '50%', transform: 'translateX(-50%)',
                    zIndex: 1000, display: 'flex', gap: 6, flexWrap: 'wrap',
                    justifyContent: 'center', animation: 'fadeIn 0.3s ease-out',
                }}>
                    <div style={{
                        background: 'rgba(30,30,70,0.9)', backdropFilter: 'blur(10px)',
                        border: '1px solid rgba(255,255,255,0.15)', borderRadius: 12,
                        padding: '8px 14px', display: 'flex', alignItems: 'center', gap: 6,
                    }}>
                        <FiNavigation size={14} style={{ color: 'var(--accent)' }} />
                        <span style={{ fontSize: 13, fontWeight: 600 }}>{formatDistance(routeInfo.distance)}</span>
                    </div>
                    <div style={{
                        background: 'rgba(30,30,70,0.9)', backdropFilter: 'blur(10px)',
                        border: '1px solid rgba(255,255,255,0.15)', borderRadius: 12,
                        padding: '8px 14px', display: 'flex', alignItems: 'center', gap: 6,
                    }}>
                        <FiClock size={14} style={{ color: '#22c55e' }} />
                        <span style={{ fontSize: 13, fontWeight: 600 }}>{formatDuration(routeInfo.duration)}</span>
                    </div>
                    <button onClick={closeRouteView} style={{
                        background: 'rgba(239,68,68,0.85)', border: 'none', borderRadius: 12,
                        padding: '8px 14px', color: 'white', cursor: 'pointer',
                        display: 'flex', alignItems: 'center', gap: 4, fontSize: 13, fontWeight: 600,
                    }}>
                        <FiX size={14} /> Закрыть
                    </button>
                </div>
            )}

            {/* Map-selected points indicator */}
            {!isCreateOpen && !viewRoute && !activeSession && selectedPoints.length > 0 && (
                <div style={{
                    position: 'absolute', top: 12, left: '50%', transform: 'translateX(-50%)',
                    zIndex: 1000, display: 'flex', gap: 6, animation: 'fadeIn 0.2s ease-out',
                }}>
                    <div style={{
                        background: 'rgba(30,30,70,0.9)', backdropFilter: 'blur(10px)',
                        border: '1px solid rgba(255,255,255,0.15)', borderRadius: 12,
                        padding: '8px 14px', display: 'flex', alignItems: 'center', gap: 8,
                    }}>
                        <FiMapPin size={14} style={{ color: '#22c55e' }} />
                        <span style={{ fontSize: 13, fontWeight: 500 }}>Выбрано: {selectedPoints.length}</span>
                    </div>
                    <button onClick={() => openCreateModal(selectedPoints.map(s => s.tradePointId))} style={{
                        background: 'linear-gradient(135deg, var(--accent), #8b5cf6)',
                        border: 'none', borderRadius: 12, padding: '8px 16px',
                        color: 'white', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6,
                        fontSize: 13, fontWeight: 600, boxShadow: '0 4px 12px var(--accent-glow)',
                    }}>
                        <FiNavigation size={14} /> Создать маршрут
                    </button>
                    <button onClick={() => setSelectedPoints([])} style={{
                        background: 'rgba(239,68,68,0.85)', border: 'none', borderRadius: 12,
                        padding: '8px 12px', color: 'white', cursor: 'pointer',
                        display: 'flex', alignItems: 'center',
                    }}>
                        <FiX size={14} />
                    </button>
                </div>
            )}

            {/* Building route spinner */}
            {buildingRoute && (
                <div style={{
                    position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
                    zIndex: 1001, background: 'rgba(30,30,70,0.9)', backdropFilter: 'blur(10px)',
                    borderRadius: 16, padding: '20px 30px',
                    display: 'flex', alignItems: 'center', gap: 12,
                    boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
                }}>
                    <div style={{
                        width: 24, height: 24, border: '3px solid var(--border)',
                        borderTopColor: 'var(--accent)', borderRadius: '50%',
                        animation: 'spin 0.8s linear infinite',
                    }} />
                    <span style={{ fontSize: 14, fontWeight: 500 }}>Построение маршрута...</span>
                </div>
            )}

            {/* ====== Bottom panel / Button ====== */}
            {!activeSession && (
                <>
                    {/* When panel is closed: just a floating button */}
                    {!panelOpen && (
                        <div style={{
                            position: 'absolute', bottom: 24, right: 16, zIndex: 1000,
                            display: 'flex', gap: 8, animation: 'fadeIn 0.2s ease-out',
                        }}>
                            <button onClick={() => openCreateModal()}
                                style={{
                                    width: 48, height: 48, borderRadius: 14,
                                    background: 'linear-gradient(135deg, var(--accent), #8b5cf6)',
                                    border: 'none', color: 'white', cursor: 'pointer',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    boxShadow: '0 4px 20px var(--accent-glow)',
                                }}
                                title="Создать маршрут"
                            >
                                <FiPlus size={22} />
                            </button>
                            <button onClick={() => setPanelOpen(true)}
                                style={{
                                    height: 48, borderRadius: 14, padding: '0 20px',
                                    background: 'rgba(20,20,50,0.95)',
                                    backdropFilter: 'blur(12px)',
                                    border: '1px solid rgba(255,255,255,0.15)',
                                    color: 'white', cursor: 'pointer',
                                    display: 'flex', alignItems: 'center', gap: 10,
                                    boxShadow: '0 4px 20px rgba(0,0,0,0.5)',
                                    fontSize: 14, fontWeight: 600,
                                }}
                            >
                                <FiList size={18} />
                                Маршруты
                                <span style={{
                                    fontSize: 12, fontWeight: 700,
                                    background: 'rgba(99,102,241,0.25)', color: 'var(--accent)',
                                    padding: '2px 8px', borderRadius: 8,
                                }}>
                                    {routes.length}
                                </span>
                                <FiChevronUp size={16} />
                            </button>
                        </div>
                    )}

                    {/* When panel is open: full bottom sheet */}
                    {panelOpen && (
                        <div style={{
                            position: 'absolute', bottom: 0, left: 0, right: 0, zIndex: 1000,
                            height: '50vh',
                            animation: 'slideUp 0.3s ease-out',
                        }}>
                            <div style={{
                                background: 'rgba(20,20,50,0.95)', backdropFilter: 'blur(20px)',
                                borderTop: '1px solid rgba(255,255,255,0.1)',
                                borderRadius: '20px 20px 0 0',
                                height: '100%', display: 'flex', flexDirection: 'column',
                            }}>
                                {/* Header: [Collapse] ... Title + Count ... [Add] [Optimal] */}
                                <div style={{
                                    padding: '12px 16px', flexShrink: 0,
                                    borderBottom: '1px solid rgba(255,255,255,0.06)',
                                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                }}>
                                    {/* Left: collapse button */}
                                    <button onClick={() => setPanelOpen(false)}
                                        style={{
                                            width: 36, height: 36, borderRadius: 10,
                                            background: 'rgba(255,255,255,0.06)',
                                            border: '1px solid rgba(255,255,255,0.1)',
                                            color: 'var(--text-secondary)', cursor: 'pointer',
                                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        }}
                                        title="Свернуть"
                                    >
                                        <FiChevronDown size={18} />
                                    </button>

                                    {/* Center: title + count */}
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                        <FiNavigation size={16} style={{ color: 'var(--accent)' }} />
                                        <span style={{ fontSize: 16, fontWeight: 700 }}>Маршруты</span>
                                        <span style={{
                                            fontSize: 12, fontWeight: 600,
                                            background: 'rgba(99,102,241,0.2)', color: 'var(--accent)',
                                            padding: '2px 8px', borderRadius: 8,
                                        }}>
                                            {routes.length}
                                        </span>
                                    </div>

                                    {/* Right: add + optimal buttons */}
                                    <div style={{ display: 'flex', gap: 6 }}>
                                        <button onClick={(e) => { e.stopPropagation(); setUseOptimal(!useOptimal); }}
                                            title={useOptimal ? 'Оптимальный' : 'Ручной'}
                                            style={{
                                                width: 36, height: 36, borderRadius: 10,
                                                background: useOptimal ? 'rgba(34,197,94,0.2)' : 'rgba(255,255,255,0.05)',
                                                border: '1px solid',
                                                borderColor: useOptimal ? '#22c55e' : 'rgba(255,255,255,0.1)',
                                                color: useOptimal ? '#22c55e' : 'var(--text-secondary)',
                                                cursor: 'pointer',
                                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                            }}>
                                            <FiZap size={16} />
                                        </button>
                                        <button onClick={(e) => { e.stopPropagation(); openCreateModal(); }}
                                            style={{
                                                width: 36, height: 36, borderRadius: 10,
                                                background: 'linear-gradient(135deg, var(--accent), #8b5cf6)',
                                                border: 'none', color: 'white', cursor: 'pointer',
                                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                boxShadow: '0 2px 8px var(--accent-glow)',
                                            }}
                                            title="Новый маршрут"
                                        >
                                            <FiPlus size={18} />
                                        </button>
                                    </div>
                                </div>

                                {/* Scrollable route list */}
                                <div style={{
                                    flex: 1, overflowY: 'auto', padding: '4px 16px 16px',
                                    WebkitOverflowScrolling: 'touch',
                                }}>
                                    {loading ? (
                                        <div style={{ textAlign: 'center', padding: 30, color: 'var(--text-secondary)' }}>Загрузка...</div>
                                    ) : displayRoutes.length === 0 ? (
                                        <div style={{ textAlign: 'center', padding: 30, color: 'var(--text-secondary)' }}>
                                            <FiNavigation size={28} style={{ marginBottom: 8, opacity: 0.5 }} />
                                            <div style={{ fontSize: 14 }}>Нет маршрутов</div>
                                            <div style={{ fontSize: 12, marginTop: 4 }}>Нажмите + или кликните на точки</div>
                                        </div>
                                    ) : displayRoutes.map((route) => (
                                        <div key={route.id} style={{
                                            padding: 14, borderRadius: 14,
                                            background: viewRoute?.id === route.id ? 'rgba(99,102,241,0.15)' : 'rgba(255,255,255,0.04)',
                                            border: '1px solid',
                                            borderColor: viewRoute?.id === route.id ? 'rgba(99,102,241,0.4)' : 'rgba(255,255,255,0.06)',
                                            marginBottom: 8,
                                        }}>
                                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                                                <div>
                                                    <div style={{ fontSize: 15, fontWeight: 600 }}>{route.name}</div>
                                                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2, display: 'flex', alignItems: 'center', gap: 4 }}>
                                                        <FiMapPin size={10} /> {route.points.length} точек
                                                    </div>
                                                </div>
                                                <button onClick={(e) => { e.stopPropagation(); handleDelete(route.id); }}
                                                    style={{ background: 'transparent', border: 'none', color: 'var(--danger)', cursor: 'pointer', padding: 6 }}>
                                                    <FiTrash2 size={14} />
                                                </button>
                                            </div>

                                            {/* Colored point chain */}
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--text-secondary)', marginBottom: 8, flexWrap: 'wrap' }}>
                                                {[...route.points].sort((a, b) => a.order - b.order).map((p, i) => (
                                                    <span key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                                                        {i > 0 && <span style={{ color: SEGMENT_COLORS[i - 1 % SEGMENT_COLORS.length] }}>→</span>}
                                                        {p.tradePoint.name}
                                                    </span>
                                                ))}
                                            </div>

                                            <div style={{ display: 'flex', gap: 6 }}>
                                                <button onClick={(e) => { e.stopPropagation(); showRouteOnMap(route); }}
                                                    disabled={buildingRoute}
                                                    style={{
                                                        flex: 1, padding: '8px 12px', borderRadius: 10,
                                                        border: '1px solid rgba(255,255,255,0.1)',
                                                        background: 'rgba(255,255,255,0.05)',
                                                        color: 'var(--text-primary)', fontSize: 13, fontWeight: 500,
                                                        cursor: buildingRoute ? 'wait' : 'pointer',
                                                        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                                                    }}>
                                                    <FiNavigation size={14} /> Показать
                                                </button>
                                                <button onClick={(e) => { e.stopPropagation(); startSession(route); }}
                                                    disabled={buildingRoute}
                                                    style={{
                                                        flex: 1, padding: '8px 12px', borderRadius: 10, border: 'none',
                                                        background: 'linear-gradient(135deg, #22c55e, #16a34a)',
                                                        color: 'white', fontSize: 13, fontWeight: 600,
                                                        cursor: buildingRoute ? 'wait' : 'pointer',
                                                        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                                                        boxShadow: '0 4px 12px rgba(34,197,94,0.3)',
                                                    }}>
                                                    <FiPlay size={14} /> Старт
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}
                </>
            )}

            {/* ====== Create Route Modal (95%) ====== */}
            {isCreateOpen && (
                <div onClick={() => setIsCreateOpen(false)}
                    style={{
                        position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000,
                    }}>
                    <div onClick={(e) => e.stopPropagation()}
                        style={{
                            width: '95%', height: '95%', maxWidth: 600,
                            background: 'var(--bg-secondary)', border: '1px solid var(--border)',
                            borderRadius: 20, display: 'flex', flexDirection: 'column',
                            overflow: 'hidden', animation: 'fadeIn 0.3s ease-out',
                        }}>
                        <div style={{
                            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                            padding: '20px 24px 16px', borderBottom: '1px solid var(--border)',
                        }}>
                            <h2 style={{ fontSize: 20, fontWeight: 700 }}>Новый маршрут</h2>
                            <button onClick={() => setIsCreateOpen(false)}
                                style={{
                                    width: 36, height: 36, borderRadius: 10,
                                    background: 'var(--bg-glass)', border: '1px solid var(--border)',
                                    color: 'var(--text-secondary)', cursor: 'pointer',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                }}>
                                <FiX size={18} />
                            </button>
                        </div>
                        <form onSubmit={handleCreate} style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                            <div style={{ flex: 1, overflowY: 'auto', padding: '16px 24px' }}>
                                <div style={{ marginBottom: 16 }}>
                                    <label className="label">Название маршрута</label>
                                    <input className="input" placeholder="Утренний маршрут" value={routeName}
                                        onChange={(e) => setRouteName(e.target.value)} required
                                        style={{ fontSize: 16, padding: '12px 16px' }} />
                                </div>

                                <div style={{
                                    display: 'flex', gap: 6, marginBottom: 16,
                                    background: 'rgba(255,255,255,0.03)', borderRadius: 12, padding: 4,
                                    border: '1px solid var(--border)',
                                }}>
                                    <button type="button" onClick={() => setUseOptimal(true)}
                                        style={{
                                            flex: 1, padding: '10px', borderRadius: 10, border: 'none', cursor: 'pointer',
                                            fontSize: 13, fontWeight: 600,
                                            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                                            background: useOptimal ? 'rgba(34,197,94,0.2)' : 'transparent',
                                            color: useOptimal ? '#22c55e' : 'var(--text-secondary)',
                                        }}>
                                        <FiZap size={14} /> Оптимальный
                                    </button>
                                    <button type="button" onClick={() => setUseOptimal(false)}
                                        style={{
                                            flex: 1, padding: '10px', borderRadius: 10, border: 'none', cursor: 'pointer',
                                            fontSize: 13, fontWeight: 600,
                                            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                                            background: !useOptimal ? 'rgba(99,102,241,0.2)' : 'transparent',
                                            color: !useOptimal ? 'var(--accent-hover)' : 'var(--text-secondary)',
                                        }}>
                                        <FiList size={14} /> Ручной
                                    </button>
                                </div>

                                <div style={{ marginBottom: 12 }}>
                                    <label className="label">Выберите точки (мин. 2)</label>
                                    <div style={{ position: 'relative', marginTop: 8 }}>
                                        <FiSearch style={{
                                            position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)',
                                            color: 'var(--text-secondary)', pointerEvents: 'none',
                                        }} size={16} />
                                        <input className="input" placeholder="Поиск по названию или адресу..."
                                            value={searchQuery} onChange={(e) => handleSearchChange(e.target.value)}
                                            style={{ paddingLeft: 38, fontSize: 14, padding: '10px 14px 10px 38px' }} />
                                    </div>
                                </div>

                                <div ref={scrollRef} onScroll={handleModalScroll}
                                    style={{ maxHeight: 250, overflowY: 'auto', marginBottom: 16 }}>
                                    {modalPoints.length === 0 && !loadingMore ? (
                                        <div style={{ textAlign: 'center', padding: 30, color: 'var(--text-secondary)' }}>
                                            {searchQuery ? 'Ничего не найдено' : 'Нет точек'}
                                        </div>
                                    ) : modalPoints.map((point) => {
                                        const selected = selectedPoints.find((p) => p.tradePointId === point.id);
                                        return (
                                            <div key={point.id} onClick={() => togglePoint(point.id)}
                                                style={{
                                                    display: 'flex', alignItems: 'center', gap: 14,
                                                    padding: '12px 14px', borderRadius: 14, marginBottom: 4,
                                                    cursor: 'pointer',
                                                    background: selected ? 'rgba(34,197,94,0.1)' : 'rgba(255,255,255,0.03)',
                                                    border: '1px solid',
                                                    borderColor: selected ? '#22c55e' : 'var(--border)',
                                                    transition: 'all 0.15s ease',
                                                }}>
                                                <div style={{
                                                    width: 30, height: 30, borderRadius: '50%',
                                                    border: '2px solid', borderColor: selected ? '#22c55e' : 'var(--border)',
                                                    background: selected ? '#22c55e' : 'transparent',
                                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                    fontSize: 12, fontWeight: 700, color: 'white', flexShrink: 0,
                                                }}>
                                                    {selected ? selected.order : ''}
                                                </div>
                                                <div style={{ flex: 1, minWidth: 0 }}>
                                                    <div style={{ fontSize: 14, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{point.name}</div>
                                                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{point.address}</div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                    {loadingMore && <div style={{ textAlign: 'center', padding: 12, color: 'var(--text-secondary)', fontSize: 13 }}>Загрузка...</div>}
                                    {!loadingMore && modalPoints.length < modalTotal && (
                                        <div style={{ textAlign: 'center', padding: 8, fontSize: 12, color: 'var(--text-secondary)' }}>
                                            Прокрутите для загрузки ({modalPoints.length}/{modalTotal})
                                        </div>
                                    )}
                                </div>

                                {!useOptimal && selectedPoints.length > 0 && (
                                    <div>
                                        <label className="label">Порядок</label>
                                        <div style={{ padding: '10px 12px', borderRadius: 14, background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border)', marginTop: 8 }}>
                                            {selectedPoints.map((sp, i) => (
                                                <div key={sp.tradePointId} style={{
                                                    display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0',
                                                    borderBottom: i < selectedPoints.length - 1 ? '1px dashed var(--border)' : 'none',
                                                }}>
                                                    <span style={{
                                                        width: 22, height: 22, borderRadius: '50%',
                                                        background: `${SEGMENT_COLORS[i % SEGMENT_COLORS.length]}33`,
                                                        color: SEGMENT_COLORS[i % SEGMENT_COLORS.length],
                                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                        fontSize: 11, fontWeight: 700, flexShrink: 0,
                                                    }}>{sp.order}</span>
                                                    <span style={{ flex: 1, fontSize: 13 }}>{getPointName(sp.tradePointId)}</span>
                                                    <div style={{ display: 'flex', gap: 2 }}>
                                                        <button type="button" onClick={() => movePoint(i, 'up')}
                                                            style={{ padding: 5, borderRadius: 6, background: 'var(--bg-glass)', border: '1px solid var(--border)', color: 'var(--text-secondary)', cursor: 'pointer', opacity: i === 0 ? 0.3 : 1, display: 'flex', alignItems: 'center' }}
                                                            disabled={i === 0}><FiChevronUp size={14} /></button>
                                                        <button type="button" onClick={() => movePoint(i, 'down')}
                                                            style={{ padding: 5, borderRadius: 6, background: 'var(--bg-glass)', border: '1px solid var(--border)', color: 'var(--text-secondary)', cursor: 'pointer', opacity: i === selectedPoints.length - 1 ? 0.3 : 1, display: 'flex', alignItems: 'center' }}
                                                            disabled={i === selectedPoints.length - 1}><FiChevronDown size={14} /></button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {useOptimal && selectedPoints.length > 0 && (
                                    <div style={{ padding: '10px 14px', borderRadius: 12, background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.2)', display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#22c55e' }}>
                                        <FiZap size={16} />
                                        <span>Оптимальный путь рассчитается автоматически{userPos ? ' от GPS' : ''}</span>
                                    </div>
                                )}
                            </div>

                            <div style={{ padding: '16px 24px 20px', borderTop: '1px solid var(--border)', display: 'flex', gap: 10 }}>
                                <button type="button" onClick={() => setIsCreateOpen(false)}
                                    style={{ flex: 1, padding: '14px', borderRadius: 12, background: 'transparent', border: '1px solid var(--border)', color: 'var(--text-primary)', fontSize: 15, fontWeight: 500, cursor: 'pointer' }}>
                                    Отмена
                                </button>
                                <button type="submit" disabled={selectedPoints.length < 2 || buildingRoute}
                                    style={{
                                        flex: 2, padding: '14px', borderRadius: 12,
                                        background: selectedPoints.length < 2 ? 'rgba(99,102,241,0.3)' : 'linear-gradient(135deg, var(--accent), #8b5cf6)',
                                        border: 'none', color: 'white', fontSize: 15, fontWeight: 600,
                                        cursor: selectedPoints.length < 2 ? 'not-allowed' : 'pointer',
                                        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                                    }}>
                                    {buildingRoute ? (
                                        <><div style={{ width: 18, height: 18, border: '2px solid rgba(255,255,255,0.3)', borderTopColor: 'white', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} /> Построение...</>
                                    ) : (
                                        <>{useOptimal ? <FiZap size={16} /> : <FiNavigation size={16} />} Создать ({selectedPoints.length})</>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            <style>{`
                @keyframes spin { to { transform: rotate(360deg); } }
                @keyframes pulse {
                    0%, 100% { opacity: 1; }
                    50% { opacity: 0.6; }
                }
                @keyframes fadeIn {
                    from { opacity: 0; transform: translateY(4px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                @keyframes slideUp {
                    from { transform: translateY(100%); opacity: 0; }
                    to { transform: translateY(0); opacity: 1; }
                }
            `}</style>
        </div>
    );
}
