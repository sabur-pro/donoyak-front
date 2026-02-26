import api from './client';
import type {
    LoginResponse,
    User,
    TradePoint,
    CreateTradePointDto,
    Courier,
    CreateCourierDto,
    AssignTradePointsDto,
    Route,
    CreateRouteDto,
    RouteSession,
} from '../types';

// Auth
export const authApi = {
    login: (login: string, password: string) =>
        api.post<LoginResponse>('/auth/login', { login, password }),
    seedAdmin: () => api.post('/auth/seed-admin'),
    getProfile: () => api.get<User>('/auth/profile'),
};

// Trade Points
export const tradePointsApi = {
    getAll: () => api.get<TradePoint[]>('/trade-points'),
    getOne: (id: number) => api.get<TradePoint>(`/trade-points/${id}`),
    create: (data: CreateTradePointDto) =>
        api.post<TradePoint>('/trade-points', data),
    update: (id: number, data: Partial<CreateTradePointDto>) =>
        api.patch<TradePoint>(`/trade-points/${id}`, data),
    delete: (id: number) => api.delete(`/trade-points/${id}`),
};

// Couriers
export const couriersApi = {
    getAll: () => api.get<Courier[]>('/couriers'),
    getOne: (id: number) => api.get<Courier>(`/couriers/${id}`),
    create: (data: CreateCourierDto) => api.post<Courier>('/couriers', data),
    update: (id: number, data: Partial<CreateCourierDto>) =>
        api.patch<Courier>(`/couriers/${id}`, data),
    delete: (id: number) => api.delete(`/couriers/${id}`),
    assignTradePoints: (id: number, data: AssignTradePointsDto) =>
        api.post<Courier>(`/couriers/${id}/trade-points`, data),
    getMyTradePoints: (params?: { search?: string; page?: number; limit?: number }) =>
        api.get<{ data: TradePoint[]; total: number; page: number; limit: number }>(
            '/couriers/me/trade-points',
            { params },
        ),
    getAllMyTradePoints: () =>
        api.get<{ data: TradePoint[]; total: number }>('/couriers/me/trade-points', {
            params: { limit: 10000 },
        }),
};

// Routes
export const routesApi = {
    getAll: () => api.get<Route[]>('/routes'),
    create: (data: CreateRouteDto) => api.post<Route>('/routes', data),
    delete: (id: number) => api.post(`/routes/${id}/delete`),
    // Sessions
    startSession: (routeId: number) => api.post<RouteSession>(`/routes/${routeId}/start`),
    getActiveSession: () => api.get<RouteSession | null>('/routes/session/active'),
    updateTrack: (sessionId: number, data: {
        trackPoints: { lat: number; lng: number; timestamp: number; accuracy?: number }[];
        totalDistance: number;
    }) => api.post(`/routes/session/${sessionId}/track`, data),
    finishSession: (sessionId: number) => api.post<RouteSession>(`/routes/session/${sessionId}/finish`),
};
