import type {
  ActivityLog,
  AdminDashboardData,
  Announcement,
  GeneratedFixtureDraft,
  Match,
  MatchResultDetails,
  Profile,
  ScoreLog,
  SportEvent,
  SportsDaySettings,
  Team,
} from './types';

const RAW_API_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? 'https://rungboomi-backend.vercel.app/api'
).replace(/\/+$/, '');
const API_BASE = RAW_API_URL.endsWith('/api') ? RAW_API_URL : `${RAW_API_URL}/api`;
const TOKEN_STORAGE_KEY = 'rb_session_token';

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, message: string, code = 'API_ERROR') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.sessionStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  if (token) {
    window.sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
    credentials: 'include',
    cache: 'no-store',
  });

  const payload = await res.json().catch(() => null);
  if (!res.ok || !payload?.success) {
    const errMsg = payload?.error?.message ?? `Request failed (${res.status})`;
    const errCode = payload?.error?.code ?? 'REQUEST_FAILED';
    throw new ApiError(res.status, errMsg, errCode);
  }

  return payload.data as T;
}

export const authApi = {
  async login(identifier: string, password: string) {
    const data = await apiRequest<{ user: Profile; accessToken: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    });
    setStoredToken(data.accessToken);
    return data;
  },
  async logout() {
    setStoredToken(null);
    return apiRequest<{ message: string }>('/auth/logout', { method: 'POST' });
  },
  async me() {
    return apiRequest<{ user: Profile }>('/auth/me');
  },
};

export const publicApi = {
  getSettings: () =>
    apiRequest<{ settings: SportsDaySettings; announcements: Announcement[] }>('/public/settings'),
  getEvents: (params?: { status?: string; category?: string }) => {
    const search = new URLSearchParams();
    if (params?.status && params.status !== 'ALL') search.set('status', params.status);
    if (params?.category && params.category !== 'ALL') search.set('category', params.category);
    const qs = search.toString();
    return apiRequest<{ events: SportEvent[] }>(`/public/events${qs ? `?${qs}` : ''}`);
  },
  getEventDetails: (id: string) =>
    apiRequest<{
      event: SportEvent;
      teams: Team[];
      matches: Match[];
      liveMatches: Match[];
      upcomingMatches: Match[];
      completedMatches: Match[];
    }>(`/public/events/${id}`),
  getMatches: (params?: { status?: string; category?: string; eventId?: string }) => {
    const search = new URLSearchParams();
    if (params?.status && params.status !== 'ALL') search.set('status', params.status);
    if (params?.category && params.category !== 'ALL') search.set('category', params.category);
    if (params?.eventId) search.set('eventId', params.eventId);
    const qs = search.toString();
    return apiRequest<{ matches: Match[] }>(`/public/matches${qs ? `?${qs}` : ''}`);
  },
  getMatchById: (id: string) => apiRequest<{ match: Match }>(`/public/matches/${id}`),
  getResults: () => apiRequest<{ results: Match[] }>('/public/results'),
};

export const refereeApi = {
  getMatches: () =>
    apiRequest<{
      referee: Profile;
      assignedEvents: SportEvent[];
      matches: Match[];
      liveMatches: Match[];
      upcomingMatches: Match[];
      completedMatches: Match[];
    }>('/referee/matches'),
  getMatchDetail: (id: string) =>
    apiRequest<{ match: Match; scoreLogs: ScoreLog[] }>(`/referee/matches/${id}`),
  startMatch: (id: string) =>
    apiRequest<{ match: Match }>(`/referee/matches/${id}/start`, { method: 'POST' }),
  updateScore: (
    id: string,
    payload: {
      deltaA?: number;
      deltaB?: number;
      scoreA?: number;
      scoreB?: number;
      details?: MatchResultDetails;
      actionType?: string;
      reason?: string;
    }
  ) =>
    apiRequest<{ match: Match }>(`/referee/matches/${id}/score`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  completeMatch: (
    id: string,
    payload: {
      details?: MatchResultDetails;
      explicitTieDecision?: boolean;
      notes?: string;
    }
  ) =>
    apiRequest<{ match: Match }>(`/referee/matches/${id}/complete`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

export const adminApi = {
  getDashboard: () => apiRequest<AdminDashboardData>('/admin/dashboard'),
  updateSettings: (payload: {
    sportsDayName: string;
    collegeName: string;
    editionYear: number;
    tagline: string;
    isLiveBannerActive: boolean;
  }) =>
    apiRequest<{ settings: SportsDaySettings }>('/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  getReferees: () => apiRequest<{ referees: Profile[] }>('/admin/referees'),
  createReferee: (payload: {
    fullName: string;
    username: string;
    email: string;
    password: string;
    phone?: string;
    assignedSportSpecialty?: string;
  }) =>
    apiRequest<{ referee: Profile }>('/admin/referees', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateReferee: (
    id: string,
    payload: {
      fullName?: string;
      username?: string;
      phone?: string | null;
      assignedSportSpecialty?: string | null;
      isActive?: boolean;
    }
  ) =>
    apiRequest<{ referee: Profile }>(`/admin/referees/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  resetRefereePassword: (id: string, newPassword: string) =>
    apiRequest<{ message: string }>(`/admin/referees/${id}/reset-password`, {
      method: 'POST',
      body: JSON.stringify({ newPassword }),
    }),
  getEvents: () => apiRequest<{ events: SportEvent[] }>('/admin/events'),
  createEvent: (payload: Record<string, unknown>) =>
    apiRequest<{ event: SportEvent }>('/admin/events', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateEvent: (id: string, payload: Record<string, unknown>) =>
    apiRequest<{ event: SportEvent }>(`/admin/events/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteEvent: (id: string) =>
    apiRequest<{ message: string }>(`/admin/events/${id}`, { method: 'DELETE' }),
  getTeams: () => apiRequest<{ teams: Team[] }>('/admin/teams'),
  createTeam: (payload: {
    name: string;
    shortCode?: string;
    departmentOrHouse?: string;
    description?: string;
  }) =>
    apiRequest<{ team: Team }>('/admin/teams', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateTeam: (id: string, payload: Record<string, unknown>) =>
    apiRequest<{ team: Team }>(`/admin/teams/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteTeam: (id: string) =>
    apiRequest<{ message: string }>(`/admin/teams/${id}`, { method: 'DELETE' }),
  addTeamsToEvent: (eventId: string, teamIds: string[]) =>
    apiRequest<{ added: unknown[] }>(`/admin/events/${eventId}/teams`, {
      method: 'POST',
      body: JSON.stringify({ teamIds }),
    }),
  removeTeamFromEvent: (eventId: string, teamId: string) =>
    apiRequest<{ message: string }>(`/admin/events/${eventId}/teams/${teamId}`, {
      method: 'DELETE',
    }),
  getMatches: () => apiRequest<{ matches: Match[] }>('/admin/matches'),
  createMatch: (payload: Record<string, unknown>) =>
    apiRequest<{ match: Match }>('/admin/matches', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateMatch: (id: string, payload: Record<string, unknown>) =>
    apiRequest<{ match: Match }>(`/admin/matches/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  assignReferee: (matchId: string, refereeId: string | null) =>
    apiRequest<{ match: Match }>(`/admin/matches/${matchId}/assign-referee`, {
      method: 'POST',
      body: JSON.stringify({ refereeId }),
    }),
  generateFixtures: (payload: {
    eventId: string;
    teamIds?: string[];
    startTimeIso: string;
    intervalMinutes: number;
    venue?: string;
    previewOnly?: boolean;
    replaceUpcoming?: boolean;
    customFixtures?: GeneratedFixtureDraft[];
  }) =>
    apiRequest<{ preview?: GeneratedFixtureDraft[]; matches?: Match[] }>(
      '/admin/matches/generate-fixtures',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
  correctResult: (
    matchId: string,
    payload: {
      scoreA: number;
      scoreB: number;
      winnerSide?: 'A' | 'B' | 'TIE';
      winningMargin?: string;
      reason: string;
    }
  ) =>
    apiRequest<{ match: Match }>(`/admin/matches/${matchId}/correct-result`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getAnnouncements: () => apiRequest<{ announcements: Announcement[] }>('/admin/announcements'),
  createAnnouncement: (payload: { title: string; message: string }) =>
    apiRequest<{ announcement: Announcement }>('/admin/announcements', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteAnnouncement: (id: string) =>
    apiRequest<{ message: string }>(`/admin/announcements/${id}`, { method: 'DELETE' }),
  getActivityLogs: () =>
    apiRequest<{ activityLogs: ActivityLog[]; scoreLogs: ScoreLog[] }>('/admin/activity-logs'),
};
