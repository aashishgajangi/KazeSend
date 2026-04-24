import { create } from 'zustand';
import axios from 'axios';

interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
}

interface Organization {
  id: string;
  name: string;
  slug: string;
  role: string;
}

interface AuthState {
  user: User | null;
  organization: Organization | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  rehydrating: boolean;
  setAuth: (user: User, organization: Organization, accessToken: string, refreshToken: string) => void;
  setAccessToken: (token: string) => void;
  rehydrate: () => Promise<void>;
  clearAuth: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  organization: null,
  accessToken: localStorage.getItem('accessToken'),
  isAuthenticated: !!localStorage.getItem('accessToken'),
  rehydrating: false,

  setAuth: (user, organization, accessToken, refreshToken) => {
    localStorage.setItem('accessToken', accessToken);
    localStorage.setItem('refreshToken', refreshToken);
    set({ user, organization, accessToken, isAuthenticated: true });
  },

  setAccessToken: (token) => {
    localStorage.setItem('accessToken', token);
    set({ accessToken: token });
  },

  rehydrate: async () => {
    const token = localStorage.getItem('accessToken');
    if (!token || get().user) return;
    set({ rehydrating: true });

    const loadUser = async (accessToken: string) => {
      const { data } = await axios.get('/api/auth/me', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const u = data.data;
      const storedOrgId = (() => {
        try { return JSON.parse(atob(accessToken.split('.')[1])).organizationId; } catch { return null; }
      })();
      const membership = u.organizations?.find((o: { organizationId: string }) => o.organizationId === storedOrgId)
        ?? u.organizations?.[0];
      if (!membership) throw new Error('No org');
      set({
        user: { id: u.id, email: u.email, firstName: u.firstName, lastName: u.lastName },
        organization: {
          id: membership.organizationId,
          name: membership.organization.name,
          slug: membership.organization.slug,
          role: membership.role,
        },
        accessToken: accessToken,
        isAuthenticated: true,
      });
    };

    try {
      await loadUser(token);
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 401) {
        // Access token expired — try refreshing before giving up
        const refreshToken = localStorage.getItem('refreshToken');
        if (refreshToken) {
          try {
            const { data } = await axios.post('/api/auth/refresh', { refreshToken });
            const { accessToken: newAccess, refreshToken: newRefresh } = data.data;
            localStorage.setItem('accessToken', newAccess);
            localStorage.setItem('refreshToken', newRefresh);
            await loadUser(newAccess);
            return;
          } catch {
            // refresh also failed — clear everything
          }
        }
      }
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      set({ user: null, organization: null, accessToken: null, isAuthenticated: false });
    } finally {
      set({ rehydrating: false });
    }
  },

  clearAuth: () => {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    set({ user: null, organization: null, accessToken: null, isAuthenticated: false });
  },
}));
