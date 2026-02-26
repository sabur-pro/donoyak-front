export interface User {
    id: number;
    login: string;
    role: 'ADMIN' | 'COURIER';
    courier?: { id: number; name: string } | null;
}

export interface TradePoint {
    id: number;
    name: string;
    address: string;
    lat: number;
    lng: number;
    createdAt: string;
    couriers?: { courier: { id: number; name: string } }[];
}

export interface Courier {
    id: number;
    name: string;
    phone?: string | null;
    userId: number;
    user: { id: number; login: string; role: string };
    tradePoints: { tradePoint: TradePoint }[];
    createdAt: string;
}

export interface Route {
    id: number;
    name: string;
    courierId: number;
    points: RoutePoint[];
    createdAt: string;
}

export interface TrackPoint {
    lat: number;
    lng: number;
    timestamp: number;
    accuracy?: number;
}

export interface RouteSession {
    id: number;
    routeId: number;
    courierId: number;
    startedAt: string;
    finishedAt: string | null;
    trackPoints: TrackPoint[];
    totalDistance: number;
    isActive: boolean;
    route?: Route;
}

export interface RoutePoint {
    id: number;
    order: number;
    tradePoint: TradePoint;
}

export interface LoginResponse {
    access_token: string;
}

export interface CreateTradePointDto {
    name: string;
    address: string;
    lat: number;
    lng: number;
}

export interface CreateCourierDto {
    name: string;
    phone?: string;
    login: string;
    password: string;
}

export interface CreateRouteDto {
    name: string;
    points: { tradePointId: number; order: number }[];
}

export interface AssignTradePointsDto {
    tradePointIds: number[];
}
