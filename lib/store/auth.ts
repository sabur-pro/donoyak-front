import { create } from 'zustand';
import type { User } from '../types';
import { authApi } from '../api';

interface AuthState {
    user: User | null;
    token: string | null;
    isLoading: boolean;
    login: (login: string, password: string) => Promise<void>;
    logout: () => void;
    loadUser: () => Promise<void>;
    hydrate: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
    user: null,
    token: null,
    isLoading: true,

    hydrate: () => {
        if (typeof window !== 'undefined') {
            const token = localStorage.getItem('token');
            const userStr = localStorage.getItem('user');
            if (token && userStr) {
                try {
                    const user = JSON.parse(userStr) as User;
                    set({ token, user, isLoading: false });
                } catch {
                    set({ isLoading: false });
                }
            } else {
                set({ isLoading: false });
            }
        }
    },

    login: async (login: string, password: string) => {
        const res = await authApi.login(login, password);
        const token = res.data.access_token;
        localStorage.setItem('token', token);

        const profileRes = await authApi.getProfile();
        const user = profileRes.data;
        localStorage.setItem('user', JSON.stringify(user));

        set({ token, user });
    },

    logout: () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        set({ user: null, token: null });
    },

    loadUser: async () => {
        try {
            const res = await authApi.getProfile();
            const user = res.data;
            localStorage.setItem('user', JSON.stringify(user));
            set({ user, isLoading: false });
        } catch {
            set({ isLoading: false });
        }
    },
}));
