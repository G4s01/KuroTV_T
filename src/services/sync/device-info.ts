import { Platform, NativeModules } from 'react-native';
import Constants from 'expo-constants';

export type TvDevicePlatform = 'android-tv' | 'fire-tv';

export interface DevicePlatformInfo {
  manufacturer: string;
  brand: string;
  model: string;
  isFireTv: boolean;
  isLeanback: boolean;
  deviceType: 'tv';
  platform: TvDevicePlatform;
}

const GENERIC_NAMES = new Set([
  'android',
  'generic',
  'device',
  'phone',
  'mobile',
  'smartphone',
  'simulator',
  'emulator',
  'google_sdk',
  'sdk_gphone',
  'sdk_gphone64_arm64',
  'sdk_gphone_x86',
]);

let cachedNativePlatformInfo: DevicePlatformInfo | null = null;

function capitalizeWord(word: string): string {
  if (!word) return '';
  return word.charAt(0).toUpperCase() + word.slice(1);
}

function isGeneric(name?: string | null): boolean {
  if (!name || typeof name !== 'string') return true;
  const lower = name.trim().toLowerCase();
  if (lower.length === 0) return true;
  if (GENERIC_NAMES.has(lower)) return true;
  for (const g of GENERIC_NAMES) {
    if (lower === g || lower.startsWith(`${g}_`) || lower.startsWith(`${g}-`)) return true;
  }
  return false;
}

function normalizePlatformInfo(raw: unknown): DevicePlatformInfo | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const manufacturer = typeof obj.manufacturer === 'string' ? obj.manufacturer.trim() : '';
  const brand = typeof obj.brand === 'string' ? obj.brand.trim() : '';
  const model = typeof obj.model === 'string' ? obj.model.trim() : '';
  const isFireTv =
    Boolean(obj.isFireTv) ||
    obj.platform === 'fire-tv' ||
    (manufacturer.toLowerCase() === 'amazon' &&
      (model.toUpperCase().startsWith('AFT') || model.toLowerCase().includes('fire')));
  const isLeanback = Boolean(obj.isLeanback);
  const platform: TvDevicePlatform = isFireTv ? 'fire-tv' : 'android-tv';

  return {
    manufacturer,
    brand,
    model,
    isFireTv,
    isLeanback,
    deviceType: 'tv',
    platform,
  };
}

function readSyncNativePlatformInfo(): DevicePlatformInfo | null {
  if (cachedNativePlatformInfo) return cachedNativePlatformInfo;
  try {
    const kuroDevice = NativeModules?.KuroDeviceModule as any;
    if (!kuroDevice) return null;

    const direct = normalizePlatformInfo(kuroDevice.devicePlatformInfo);
    if (direct) {
      cachedNativePlatformInfo = direct;
      return direct;
    }

    if (typeof kuroDevice.getConstants === 'function') {
      const constants = kuroDevice.getConstants();
      const fromConstants = normalizePlatformInfo(constants?.devicePlatformInfo);
      if (fromConstants) {
        cachedNativePlatformInfo = fromConstants;
        return fromConstants;
      }
    }
  } catch {
    // Ignore native read failures cleanly
  }
  return null;
}

function readFallbackPlatformConstants(): {
  manufacturer: string;
  brand: string;
  model: string;
  isFireTv: boolean;
} {
  try {
    const constants = (Platform.constants || {}) as {
      Brand?: string;
      Manufacturer?: string;
      Model?: string;
    };
    const manufacturer = (constants.Manufacturer || '').trim();
    const brand = (constants.Brand || '').trim();
    const model = (constants.Model || '').trim();
    const effectiveMaker = (manufacturer || brand).toLowerCase();
    const isFireTv =
      effectiveMaker === 'amazon' &&
      (model.toUpperCase().startsWith('AFT') || model.toLowerCase().includes('fire'));
    return { manufacturer, brand, model, isFireTv };
  } catch {
    return { manufacturer: '', brand: '', model: '', isFireTv: false };
  }
}

/**
 * Queries KuroDeviceModule.getDevicePlatformInfo() asynchronously so PackageManager
 * checks (amazon.hardware.fire_tv / Leanback) and Build.* are cached for sync metadata.
 */
export async function resolveDevicePlatformInfo(): Promise<DevicePlatformInfo> {
  const syncCached = readSyncNativePlatformInfo();
  try {
    const kuroDevice = NativeModules?.KuroDeviceModule as any;
    if (kuroDevice && typeof kuroDevice.getDevicePlatformInfo === 'function') {
      const res = await kuroDevice.getDevicePlatformInfo();
      const normalized = normalizePlatformInfo(res);
      if (normalized) {
        cachedNativePlatformInfo = normalized;
        return normalized;
      }
    }
  } catch {
    // Fallback below
  }

  if (syncCached) return syncCached;

  const fallback = readFallbackPlatformConstants();
  return {
    manufacturer: fallback.manufacturer,
    brand: fallback.brand,
    model: fallback.model,
    isFireTv: fallback.isFireTv,
    isLeanback: Platform.OS === 'android',
    deviceType: 'tv',
    platform: fallback.isFireTv ? 'fire-tv' : 'android-tv',
  };
}

export function clearCachedDevicePlatformInfoForTests(): void {
  cachedNativePlatformInfo = null;
}

export function getDevicePlatform(): TvDevicePlatform {
  const nativeInfo = readSyncNativePlatformInfo();
  if (nativeInfo) {
    return nativeInfo.platform;
  }
  const fallback = readFallbackPlatformConstants();
  return fallback.isFireTv ? 'fire-tv' : 'android-tv';
}

/**
 * Returns a recognizable TV model name for KuroSync device registration.
 * e.g. "Sony BRAVIA 4K", "Amazon AFTMM", "NVIDIA SHIELD Android TV"
 */
export function getDeviceName(): string {
  const nativeInfo = readSyncNativePlatformInfo();
  const fallback = readFallbackPlatformConstants();

  const manufacturer = nativeInfo?.manufacturer || fallback.manufacturer || nativeInfo?.brand || fallback.brand;
  const model = nativeInfo?.model || fallback.model;
  const isFireTv = nativeInfo ? nativeInfo.isFireTv : fallback.isFireTv;

  if (model && !isGeneric(model)) {
    if (manufacturer && !isGeneric(manufacturer)) {
      if (model.toLowerCase().startsWith(manufacturer.toLowerCase())) {
        return model;
      }
      return `${capitalizeWord(manufacturer)} ${model}`;
    }
    return model;
  }

  if (manufacturer && !isGeneric(manufacturer)) {
    return isFireTv ? `${capitalizeWord(manufacturer)} Fire TV` : `${capitalizeWord(manufacturer)} TV`;
  }

  try {
    const expoName = Constants?.deviceName;
    if (expoName && typeof expoName === 'string' && !isGeneric(expoName)) {
      return expoName.trim();
    }
  } catch {
    // Ignore fallback
  }

  return isFireTv ? 'KuroTV Fire TV' : 'KuroTV Android TV';
}

/**
 * Metadata contract for KuroSync authentication & TV pairing registration
 */
export function getDeviceMetadata(): {
  deviceName: string;
  deviceType: 'tv';
  platform: TvDevicePlatform;
} {
  return {
    deviceName: getDeviceName(),
    deviceType: 'tv',
    platform: getDevicePlatform(),
  };
}
