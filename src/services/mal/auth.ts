import { create, type AxiosInstance } from 'axios';
import { AppStorage, StorageKeys } from '../storage';
import {
  MAL_API_BASE_URL,
  MAL_OAUTH_TOKEN_URL,
  clearMalListCache,
  getActiveKuroSyncProfileInfo,
  getActiveMalProfileScope,
  getEffectiveMalClientId,
  getMalAuthSyncRecordForScope,
  getMalScopedKey,
  isValidMalClientId,
  notifyMalDataListeners,
} from './config';
import type { MalAuthSession, MalUserProfile } from './types';

export class MalAuthError extends Error {
  status?: number;
  code?: string;
  isRevoked: boolean;

  constructor(message: string, options?: { status?: number; code?: string; isRevoked?: boolean }) {
    super(message);
    this.name = 'MalAuthError';
    this.status = options?.status;
    this.code = options?.code;
    this.isRevoked = Boolean(options?.isRevoked);
  }
}

export interface MalAuthStatus {
  isConnected: boolean;
  username?: string;
  userId?: number;
  picture?: string;
  clientId: string;
  hasClientId: boolean;
  profileScopeId: string;
  kuroSyncProfileName?: string;
  isKuroSyncLinked: boolean;
}

type MalAuthListener = (status: MalAuthStatus) => void;

export function shouldRevokeMalSessionOnRefreshError(
  status?: number,
  errorCode?: string | null,
): boolean {
  if (status === 401 || status === 403) return true;
  if (status === 400 && errorCode) {
    const normalized = errorCode.toLowerCase().trim();
    return normalized === 'invalid_grant' || normalized === 'invalid_client';
  }
  return false;
}

function extractHttpErrorInfo(err: any): {
  status?: number;
  errorCode?: string;
  message: string;
} {
  const status = typeof err?.response?.status === 'number' ? err.response.status : err?.status;
  const data = err?.response?.data;
  const errorCode =
    typeof data?.error === 'string'
      ? data.error
      : typeof err?.code === 'string'
        ? err.code
        : undefined;
  const message =
    (typeof data?.message === 'string' && data.message) ||
    (typeof data?.error_description === 'string' && data.error_description) ||
    (typeof data?.error === 'string' && data.error) ||
    (typeof err?.message === 'string' && err.message) ||
    'Errore di rete MyAnimeList';
  return { status, errorCode, message };
}

class MalAuthServiceClass {
  private http: AxiosInstance = create({ timeout: 15000 });
  private listeners = new Set<MalAuthListener>();
  private refreshInFlight: Promise<string> | null = null;

  setHttpClientForTest(client?: AxiosInstance | null): void {
    this.http = client || create({ timeout: 15000 });
  }

  getSession(scopeId?: string): MalAuthSession | null {
    const raw = AppStorage.getObject<Partial<MalAuthSession>>(
      getMalScopedKey(StorageKeys.MAL_AUTH_SESSION, scopeId),
    );
    if (!raw || typeof raw.accessToken !== 'string' || !raw.accessToken.trim()) {
      return null;
    }
    return {
      accessToken: raw.accessToken,
      refreshToken: typeof raw.refreshToken === 'string' ? raw.refreshToken : '',
      expiresAt: typeof raw.expiresAt === 'number' ? raw.expiresAt : 0,
      tokenType: typeof raw.tokenType === 'string' ? raw.tokenType : 'Bearer',
      username: typeof raw.username === 'string' ? raw.username : undefined,
      userId: typeof raw.userId === 'number' ? raw.userId : undefined,
      picture: typeof raw.picture === 'string' ? raw.picture : undefined,
      updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : undefined,
    };
  }

  isConnected(): boolean {
    return Boolean(this.getSession()?.accessToken);
  }

  getStatus(): MalAuthStatus {
    const profileInfo = getActiveKuroSyncProfileInfo();
    const session = this.getSession(profileInfo.profileId);
    const clientId = getEffectiveMalClientId(profileInfo.profileId);
    return {
      isConnected: Boolean(session?.accessToken),
      username: session?.username,
      userId: session?.userId,
      picture: session?.picture,
      clientId,
      hasClientId: isValidMalClientId(clientId),
      profileScopeId: profileInfo.profileId,
      kuroSyncProfileName: profileInfo.profileName,
      isKuroSyncLinked: profileInfo.isConnected,
    };
  }

  private notify(): void {
    const status = this.getStatus();
    for (const listener of this.listeners) {
      try {
        listener(status);
      } catch {
        // Safe listener catch
      }
    }
    notifyMalDataListeners();
  }

  addAuthListener(listener: MalAuthListener): () => void {
    this.listeners.add(listener);
    try {
      listener(this.getStatus());
    } catch {
      // Safe fallback
    }
    return () => {
      this.listeners.delete(listener);
    };
  }

  private saveSession(session: MalAuthSession, scopeId?: string): void {
    const targetScope = (scopeId ?? getActiveMalProfileScope()).trim() || 'local';
    const nextSession: MalAuthSession = {
      ...session,
      updatedAt:
        typeof session.updatedAt === 'number' && session.updatedAt > 0
          ? session.updatedAt
          : Date.now(),
    };
    AppStorage.setObject(getMalScopedKey(StorageKeys.MAL_AUTH_SESSION, targetScope), nextSession);
    if (targetScope !== 'local' && targetScope === getActiveMalProfileScope()) {
      const syncRecord = getMalAuthSyncRecordForScope(targetScope);
      if (syncRecord) {
        AppStorage.recordSyncMutation('malAuth', syncRecord);
      }
    }
    this.notify();
  }

  private clearSessionInternal(
    clearLists = false,
    options?: { scopeId?: string; recordDeletion?: boolean },
  ): void {
    const targetScope = (options?.scopeId ?? getActiveMalProfileScope()).trim() || 'local';
    AppStorage.remove(getMalScopedKey(StorageKeys.MAL_AUTH_SESSION, targetScope));
    if (clearLists) {
      clearMalListCache(targetScope);
      AppStorage.remove(getMalScopedKey(StorageKeys.MAL_PENDING_UPDATES, targetScope));
      AppStorage.remove(getMalScopedKey(StorageKeys.MAL_LAST_SYNC_TIME, targetScope));
    }
    if (
      options?.recordDeletion &&
      targetScope !== 'local' &&
      targetScope === getActiveMalProfileScope()
    ) {
      AppStorage.recordSyncDeletion('mal_auth', 'default');
    }
    this.notify();
  }

  handleSyncScopeChanged(): void {
    this.refreshInFlight = null;
    this.notify();
  }

  private async fetchProfileWithToken(accessToken: string): Promise<MalUserProfile | null> {
    const res = await this.http.get(`${MAL_API_BASE_URL}/users/@me?fields=id,name,picture`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/json',
      },
    });
    const d = res?.data;
    if (d && typeof d.name === 'string') {
      return {
        id: Number(d.id) || 0,
        name: d.name,
        picture: typeof d.picture === 'string' ? d.picture : undefined,
      };
    }
    return null;
  }

  async refreshProfile(): Promise<MalUserProfile | null> {
    const scopeId = getActiveMalProfileScope();
    const token = await this.getValidAccessToken();
    const profile = await this.fetchProfileWithToken(token);
    if (profile) {
      const current = this.getSession(scopeId);
      if (current) {
        this.saveSession(
          {
            ...current,
            username: profile.name,
            userId: profile.id,
            picture: profile.picture,
            updatedAt: Date.now(),
          },
          scopeId,
        );
      }
    }
    return profile;
  }

  async getValidAccessToken(forceRefresh = false): Promise<string> {
    const scopeId = getActiveMalProfileScope();
    const session = this.getSession(scopeId);
    if (!session || !session.accessToken) {
      throw new MalAuthError('Account MyAnimeList non connesso', { status: 401, isRevoked: false });
    }

    if (!forceRefresh && session.expiresAt > 0 && Date.now() < session.expiresAt - 60_000) {
      return session.accessToken;
    }

    if (!session.refreshToken) {
      if (!forceRefresh && session.expiresAt === 0) {
        return session.accessToken;
      }
      throw new MalAuthError('Refresh token MyAnimeList non disponibile', {
        status: 401,
        isRevoked: true,
      });
    }

    if (this.refreshInFlight) {
      return await this.refreshInFlight;
    }

    this.refreshInFlight = this.performTokenRefresh(session, scopeId).finally(() => {
      this.refreshInFlight = null;
    });

    return await this.refreshInFlight;
  }

  private async performTokenRefresh(session: MalAuthSession, scopeId: string): Promise<string> {
    const clientId = getEffectiveMalClientId(scopeId);
    if (!isValidMalClientId(clientId)) {
      throw new MalAuthError('Client ID MyAnimeList mancante o non valido', {
        status: 400,
        isRevoked: false,
      });
    }

    try {
      const form = new URLSearchParams();
      form.set('client_id', clientId);
      form.set('grant_type', 'refresh_token');
      form.set('refresh_token', session.refreshToken);

      const res = await this.http.post(MAL_OAUTH_TOKEN_URL, form.toString(), {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
        },
      });

      const data = res?.data || {};
      if (!data.access_token || typeof data.access_token !== 'string') {
        throw new MalAuthError('Risposta refresh token non valida', {
          status: 500,
          isRevoked: false,
        });
      }

      const expiresIn =
        typeof data.expires_in === 'number' && data.expires_in > 0 ? data.expires_in : 3600;
      const updatedSession: MalAuthSession = {
        ...session,
        accessToken: data.access_token,
        refreshToken:
          typeof data.refresh_token === 'string' && data.refresh_token.trim()
            ? data.refresh_token
            : session.refreshToken,
        expiresAt: Date.now() + expiresIn * 1000,
        tokenType:
          typeof data.token_type === 'string' ? data.token_type : session.tokenType || 'Bearer',
        updatedAt: Date.now(),
      };

      this.saveSession(updatedSession, scopeId);
      return updatedSession.accessToken;
    } catch (err: any) {
      if (err instanceof MalAuthError) throw err;

      const info = extractHttpErrorInfo(err);
      const shouldRevoke = shouldRevokeMalSessionOnRefreshError(info.status, info.errorCode);
      if (shouldRevoke) {
        this.clearSessionInternal(false, { scopeId, recordDeletion: false });
        throw new MalAuthError(
          `Sessione MyAnimeList scaduta o revocata (${info.status || info.errorCode})`,
          { status: info.status, code: info.errorCode, isRevoked: true },
        );
      }

      // Network / timeout / 5xx / 429: NEVER wipe local MAL session
      throw new MalAuthError(info.message, {
        status: info.status,
        code: info.errorCode,
        isRevoked: false,
      });
    }
  }

  revokeSessionOnAuthFailure(): void {
    this.clearSessionInternal(false, { recordDeletion: false });
  }

  logout(): void {
    this.refreshInFlight = null;
    this.clearSessionInternal(true, { recordDeletion: true });
  }
}

export const MalAuthService = new MalAuthServiceClass();
