import { registerMalSyncBridge } from '../sync/sync-manager';
import { MalAuthService } from './auth';
import {
  applyRemoteMalAuthRecordForScope,
  applyRemoteMalSettingsForScope,
  clearSyncedMalProfileData,
  getActiveMalProfileScope,
  getMalAuthSyncRecordForScope,
  getMalSettings,
  getMalSettingsSyncRecordForScope,
  notifyMalSettingsListeners,
} from './config';
import { MalSyncService } from './sync';

export * from './types';
export * from './config';
export * from './id-map-store';
export * from './auth';
export * from './client';
export * from './mapper';
export * from './sync';

export function registerMalSyncManagerBridge(): void {
  registerMalSyncBridge({
    getActiveScope: getActiveMalProfileScope,
    getAuthRecordForScope: getMalAuthSyncRecordForScope,
    applyRemoteAuthRecordForScope: applyRemoteMalAuthRecordForScope,
    getMalSettingsForScope: getMalSettingsSyncRecordForScope,
    applyRemoteMalSettingsForScope: applyRemoteMalSettingsForScope,
    clearProfileDataForScope: clearSyncedMalProfileData,
    onSyncScopeChanged: () => {
      MalAuthService.handleSyncScopeChanged();
      MalSyncService.handleSyncScopeChanged();
      notifyMalSettingsListeners(getMalSettings());
    },
    onSyncPullSuccess: () => {
      if (MalAuthService.isConnected() && MalSyncService.getPendingUpdatesCount() > 0) {
        void MalSyncService.flushPendingUpdates().catch(() => {});
      }
    },
  });
}

registerMalSyncManagerBridge();
