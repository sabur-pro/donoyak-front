/**
 * Fetch a driving route from the OSRM public demo server.
 * Returns an array of [lat, lng] coordinates representing the road geometry.
 */
export async function fetchDrivingRoute(
    waypoints: { lat: number; lng: number }[],
): Promise<{ coords: [number, number][]; distance: number; duration: number }> {
    if (waypoints.length < 2) {
        return { coords: [], distance: 0, duration: 0 };
    }

    const coordinates = waypoints.map((w) => `${w.lng},${w.lat}`).join(';');
    const url = `https://router.project-osrm.org/route/v1/driving/${coordinates}?overview=full&geometries=geojson`;

    const response = await fetch(url);
    const data = await response.json();

    if (data.code !== 'Ok' || !data.routes || data.routes.length === 0) {
        console.error('OSRM error:', data);
        return {
            coords: waypoints.map((w) => [w.lat, w.lng] as [number, number]),
            distance: 0,
            duration: 0,
        };
    }

    const route = data.routes[0];
    const coords: [number, number][] = route.geometry.coordinates.map(
        (coord: [number, number]) => [coord[1], coord[0]] as [number, number],
    );

    return {
        coords,
        distance: route.distance,
        duration: route.duration,
    };
}

/**
 * Fetch the OPTIMAL driving route using OSRM Trip (TSP solver).
 * Finds the shortest round trip or one-way route through all waypoints.
 * Returns optimally ordered waypoint indices + route geometry.
 */
export async function fetchOptimalRoute(
    waypoints: { lat: number; lng: number }[],
    options?: { roundtrip?: boolean; source?: 'first' | 'any'; destination?: 'last' | 'any' },
): Promise<{
    coords: [number, number][];
    distance: number;
    duration: number;
    waypointOrder: number[];
}> {
    if (waypoints.length < 2) {
        return { coords: [], distance: 0, duration: 0, waypointOrder: [] };
    }

    const coordinates = waypoints.map((w) => `${w.lng},${w.lat}`).join(';');
    const roundtrip = options?.roundtrip ?? false;
    const source = options?.source ?? 'first';
    const destination = options?.destination ?? 'last';

    const url = `https://router.project-osrm.org/trip/v1/driving/${coordinates}?overview=full&geometries=geojson&roundtrip=${roundtrip}&source=${source}&destination=${destination}`;

    const response = await fetch(url);
    const data = await response.json();

    if (data.code !== 'Ok' || !data.trips || data.trips.length === 0) {
        console.error('OSRM Trip error:', data);
        // Fallback to normal routing
        const fallback = await fetchDrivingRoute(waypoints);
        return { ...fallback, waypointOrder: waypoints.map((_, i) => i) };
    }

    const trip = data.trips[0];
    const coords: [number, number][] = trip.geometry.coordinates.map(
        (coord: [number, number]) => [coord[1], coord[0]] as [number, number],
    );

    const waypointOrder: number[] = data.waypoints
        .sort((a: any, b: any) => a.trips_index === b.trips_index
            ? a.waypoint_index - b.waypoint_index
            : a.trips_index - b.trips_index)
        .map((w: any) => w.waypoint_index);

    return {
        coords,
        distance: trip.distance,
        duration: trip.duration,
        waypointOrder,
    };
}

/** Format meters to readable km string */
export function formatDistance(meters: number): string {
    if (meters < 1000) return `${Math.round(meters)} м`;
    return `${(meters / 1000).toFixed(1)} км`;
}

/** Format seconds to readable time string */
export function formatDuration(seconds: number): string {
    const mins = Math.round(seconds / 60);
    if (mins < 60) return `${mins} мин`;
    const hours = Math.floor(mins / 60);
    const remainMins = mins % 60;
    return `${hours} ч ${remainMins} мин`;
}
