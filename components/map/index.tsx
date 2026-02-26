'use client';

import dynamic from 'next/dynamic';

const MapView = dynamic(() => import('./MapView'), {
    ssr: false,
    loading: () => (
        <div style={{
            height: '400px',
            borderRadius: 12,
            background: 'var(--bg-glass)',
            border: '1px solid var(--border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--text-secondary)',
            fontSize: 14,
        }}>
            Загрузка карты...
        </div>
    ),
});

export default MapView;

// Re-export static constants (no Leaflet dependency)
export { SEGMENT_COLORS } from './MapView';

