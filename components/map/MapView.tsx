'use client';

import { useState, useRef, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, Circle, useMapEvents, useMap } from 'react-leaflet';
import MarkerClusterGroup from 'react-leaflet-cluster';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'react-leaflet-cluster/dist/assets/MarkerCluster.css';
import 'react-leaflet-cluster/dist/assets/MarkerCluster.Default.css';
import { FiLayers } from 'react-icons/fi';

const SHADOW_URL = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png';
const ICON_OPTS = {
    iconSize: [25, 41] as L.PointTuple,
    iconAnchor: [12, 41] as L.PointTuple,
    popupAnchor: [1, -34] as L.PointTuple,
    shadowSize: [41, 41] as L.PointTuple,
    shadowUrl: SHADOW_URL,
};

const blueIcon = new L.Icon({
    ...ICON_OPTS,
    iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
    iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
});

const redIcon = new L.Icon({
    ...ICON_OPTS,
    iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-red.png',
});

const greenIcon = new L.Icon({
    ...ICON_OPTS,
    iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-green.png',
});

// Segment colors for multi-color routes
const SEGMENT_COLORS = [
    '#6366f1', '#22c55e', '#f59e0b', '#ef4444', '#8b5cf6',
    '#06b6d4', '#ec4899', '#14b8a6', '#f97316', '#3b82f6',
];

const MAP_THEMES = {
    standard: {
        name: 'Стандарт',
        url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>',
    },
    dark: {
        name: 'Тёмная',
        url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
        attribution: '&copy; <a href="https://carto.com/">CARTO</a>',
    },
    satellite: {
        name: 'Спутник',
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        attribution: '&copy; Esri',
    },
    light: {
        name: 'Светлая',
        url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
        attribution: '&copy; <a href="https://carto.com/">CARTO</a>',
    },
};

type ThemeKey = keyof typeof MAP_THEMES;

interface MarkerData {
    id: number;
    lat: number;
    lng: number;
    name: string;
    address?: string;
    color?: 'blue' | 'red' | 'green';
}

interface RouteSegment {
    coords: [number, number][];
    color: string;
}

interface UserPosition {
    lat: number;
    lng: number;
    accuracy: number;
}

interface MapViewProps {
    center?: [number, number];
    zoom?: number;
    markers?: MarkerData[];
    routeCoords?: [number, number][];
    routeSegments?: RouteSegment[];
    userPosition?: UserPosition | null;
    userTrack?: [number, number][];
    onClick?: (lat: number, lng: number) => void;
    onMarkerClick?: (markerId: number) => void;
    height?: string;
    selectedIds?: number[];
    showControls?: boolean;
    fullscreen?: boolean;
    enableClustering?: boolean;
}

function ClickHandler({ onClick }: { onClick?: (lat: number, lng: number) => void }) {
    useMapEvents({
        click(e) {
            onClick?.(e.latlng.lat, e.latlng.lng);
        },
    });
    return null;
}

function FitBounds({ routeCoords, routeSegments, markers }: {
    routeCoords?: [number, number][];
    routeSegments?: RouteSegment[];
    markers?: MarkerData[];
}) {
    const map = useMap();
    const fitted = useRef(false);

    useEffect(() => {
        const allCoords: [number, number][] = [];
        if (routeCoords) allCoords.push(...routeCoords);
        if (routeSegments) routeSegments.forEach(s => allCoords.push(...s.coords));
        if (markers) markers.forEach(m => allCoords.push([m.lat, m.lng]));

        if (allCoords.length > 1 && !fitted.current) {
            const bounds = L.latLngBounds(allCoords.map(c => L.latLng(c[0], c[1])));
            setTimeout(() => map.fitBounds(bounds, { padding: [50, 50] }), 300);
            fitted.current = true;
        }
    }, [routeCoords, routeSegments, markers, map]);

    return null;
}

// Custom cluster icon with modern styling
function createClusterCustomIcon(cluster: any) {
    const count = cluster.getChildCount();
    let size = 36;
    let bg = 'rgba(99, 102, 241, 0.85)';

    if (count >= 50) {
        size = 52;
        bg = 'rgba(239, 68, 68, 0.85)';
    } else if (count >= 20) {
        size = 46;
        bg = 'rgba(245, 158, 11, 0.85)';
    } else if (count >= 10) {
        size = 40;
        bg = 'rgba(34, 197, 94, 0.85)';
    }

    return L.divIcon({
        html: `<div style="
            width: ${size}px; height: ${size}px;
            display: flex; align-items: center; justify-content: center;
            background: ${bg};
            border: 3px solid rgba(255,255,255,0.8);
            border-radius: 50%;
            color: white; font-weight: 700; font-size: ${count >= 100 ? 12 : 14}px;
            box-shadow: 0 4px 16px rgba(0,0,0,0.3);
            backdrop-filter: blur(4px);
        ">${count}</div>`,
        className: 'custom-cluster-icon',
        iconSize: L.point(size, size),
        iconAnchor: L.point(size / 2, size / 2),
    });
}

export default function MapView({
    center = [38.56, 68.77],
    zoom = 13,
    markers = [],
    routeCoords,
    routeSegments,
    userPosition,
    userTrack,
    onClick,
    onMarkerClick,
    height = '400px',
    selectedIds = [],
    showControls = false,
    fullscreen = false,
    enableClustering = false,
}: MapViewProps) {
    const [theme, setTheme] = useState<ThemeKey>('standard');
    const [showThemeMenu, setShowThemeMenu] = useState(false);

    const tileConfig = MAP_THEMES[theme];

    const renderMarkers = () => {
        const markerElements = markers.map((m) => {
            const isSelected = selectedIds.includes(m.id);
            const icon = m.color === 'red' ? redIcon :
                m.color === 'green' ? greenIcon :
                    isSelected ? greenIcon : blueIcon;
            return (
                <Marker key={m.id} position={[m.lat, m.lng]} icon={icon}
                    eventHandlers={onMarkerClick ? {
                        click: () => onMarkerClick(m.id),
                    } : undefined}
                >
                    <Popup>
                        <strong>{m.name}</strong>
                        {m.address && <><br />{m.address}</>}
                    </Popup>
                </Marker>
            );
        });

        if (enableClustering) {
            return (
                <MarkerClusterGroup
                    chunkedLoading
                    maxClusterRadius={60}
                    spiderfyOnMaxZoom
                    showCoverageOnHover={false}
                    iconCreateFunction={createClusterCustomIcon}
                >
                    {markerElements}
                </MarkerClusterGroup>
            );
        }

        return <>{markerElements}</>;
    };

    // User GPS DivIcon — fixed pixel size, doesn't scale with zoom
    const userGpsIcon = L.divIcon({
        className: 'user-gps-marker',
        iconSize: [24, 24],
        iconAnchor: [12, 12],
        html: `
            <div style="
                width: 24px; height: 24px; position: relative;
                display: flex; align-items: center; justify-content: center;
            ">
                <div style="
                    position: absolute; inset: 0;
                    background: rgba(59, 130, 246, 0.25);
                    border-radius: 50%;
                    animation: gpsPulse 2s ease-out infinite;
                "></div>
                <div style="
                    width: 14px; height: 14px;
                    background: #3b82f6;
                    border: 3px solid white;
                    border-radius: 50%;
                    box-shadow: 0 2px 8px rgba(59,130,246,0.6);
                    position: relative; z-index: 1;
                "></div>
            </div>
        `,
    });

    return (
        <div style={{
            height: fullscreen ? '100%' : height,
            width: '100%',
            borderRadius: fullscreen ? 0 : 12,
            overflow: 'hidden',
            border: fullscreen ? 'none' : '1px solid var(--border)',
            position: 'relative',
        }}>
            <div style={{ height: '100%', width: '100%' }}>
                <MapContainer
                    center={center}
                    zoom={zoom}
                    style={{ height: '100%', width: '100%' }}
                    scrollWheelZoom={true}
                    zoomControl={false}
                >
                    <TileLayer key={theme} attribution={tileConfig.attribution} url={tileConfig.url} />
                    <ClickHandler onClick={onClick} />
                    <FitBounds routeCoords={routeCoords} routeSegments={routeSegments} markers={markers} />

                    {/* Markers (clustered or normal) */}
                    {renderMarkers()}

                    {/* Single-color route */}
                    {routeCoords && routeCoords.length > 1 && !routeSegments && (
                        <Polyline
                            positions={routeCoords}
                            pathOptions={{ color: '#6366f1', weight: 5, opacity: 0.8 }}
                        />
                    )}

                    {/* Multi-color route segments */}
                    {routeSegments && routeSegments.map((seg, i) => (
                        seg.coords.length > 1 && (
                            <Polyline
                                key={i}
                                positions={seg.coords}
                                pathOptions={{ color: seg.color, weight: 5, opacity: 0.85 }}
                            />
                        )
                    ))}

                    {/* User GPS track (ghost trail) */}
                    {userTrack && userTrack.length > 1 && (
                        <Polyline
                            positions={userTrack}
                            pathOptions={{ color: '#ef4444', weight: 3, opacity: 0.5, dashArray: '6, 4' }}
                        />
                    )}

                    {/* User position — fixed-size GPS dot + accuracy circle */}
                    {userPosition && (
                        <>
                            <Circle
                                center={[userPosition.lat, userPosition.lng]}
                                radius={userPosition.accuracy}
                                pathOptions={{
                                    color: '#3b82f6',
                                    fillColor: '#3b82f6',
                                    fillOpacity: 0.08,
                                    weight: 1,
                                    opacity: 0.3,
                                }}
                            />
                            <Marker
                                position={[userPosition.lat, userPosition.lng]}
                                icon={userGpsIcon}
                                zIndexOffset={1000}
                            />
                        </>
                    )}
                </MapContainer>
            </div>

            {/* Map controls */}
            {showControls && (
                <div style={{
                    position: 'absolute', top: 12, right: 12, zIndex: 1000,
                    display: 'flex', flexDirection: 'column', gap: 6,
                }}>
                    <div style={{ position: 'relative' }}>
                        <button onClick={() => setShowThemeMenu(!showThemeMenu)}
                            style={{
                                width: 40, height: 40, borderRadius: 10,
                                background: 'rgba(30,30,70,0.85)',
                                backdropFilter: 'blur(10px)',
                                border: '1px solid rgba(255,255,255,0.15)',
                                color: 'white', cursor: 'pointer',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                            }}
                            title="Тема карты"
                        >
                            <FiLayers size={18} />
                        </button>

                        {showThemeMenu && (
                            <div style={{
                                position: 'absolute', top: 0, right: 48,
                                background: 'rgba(30,30,70,0.95)',
                                backdropFilter: 'blur(20px)',
                                border: '1px solid rgba(255,255,255,0.15)',
                                borderRadius: 12, padding: 6,
                                display: 'flex', flexDirection: 'column', gap: 2,
                                minWidth: 130,
                                animation: 'fadeIn 0.2s ease-out',
                            }}>
                                {(Object.keys(MAP_THEMES) as ThemeKey[]).map((key) => (
                                    <button key={key}
                                        onClick={() => { setTheme(key); setShowThemeMenu(false); }}
                                        style={{
                                            padding: '8px 14px', borderRadius: 8,
                                            border: 'none',
                                            background: theme === key ? 'var(--accent)' : 'transparent',
                                            color: 'white', fontSize: 13, cursor: 'pointer',
                                            textAlign: 'left',
                                        }}
                                    >
                                        {MAP_THEMES[key].name}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Styles */}
            <style>{`
                @keyframes gpsPulse {
                    0% { transform: scale(1); opacity: 1; }
                    100% { transform: scale(2.5); opacity: 0; }
                }
                .user-gps-marker {
                    background: transparent !important;
                    border: none !important;
                }
                .custom-cluster-icon {
                    background: transparent !important;
                    border: none !important;
                }
            `}</style>
        </div>
    );
}

export { SEGMENT_COLORS };
