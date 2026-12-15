export const Platform = {
  OS: 'android',
  select: (obj) => obj.android ?? obj.default,
};

export const TVEventHandler = {
  addListener: () => ({ remove: () => {} }),
};

const deviceEventListeners = new Map();

export const DeviceEventEmitter = {
  addListener: (eventName, listener) => {
    if (!deviceEventListeners.has(eventName)) {
      deviceEventListeners.set(eventName, new Set());
    }
    const listeners = deviceEventListeners.get(eventName);
    listeners.add(listener);
    return {
      remove: () => {
        listeners.delete(listener);
      },
    };
  },
  emit: (eventName, payload) => {
    const listeners = deviceEventListeners.get(eventName);
    if (!listeners) return;
    for (const listener of [...listeners]) {
      listener(payload);
    }
  },
};

export const AppState = {
  currentState: 'active',
  addEventListener: () => ({ remove: () => {} }),
};

export const Animated = {
  Value: class {
    constructor(val) {
      this.val = val;
    }
  },
  timing: () => ({ start: (cb) => cb && cb() }),
  spring: () => ({ start: (cb) => cb && cb() }),
};

export const StyleSheet = {
  create: (styles) => styles,
  flatten: (style) => style,
  hairlineWidth: 1,
};

export const Dimensions = {
  get: () => ({ width: 1920, height: 1080 }),
  addEventListener: () => ({ remove: () => {} }),
};

export const PixelRatio = {
  get: () => 1,
  roundToNearestPixel: (n) => n,
};

export const useWindowDimensions = () => ({
  width: 1920,
  height: 1080,
  scale: 1,
  fontScale: 1,
});

export const View = 'View';
export const Text = 'Text';
export const Image = 'Image';
export const Pressable = 'Pressable';
export const ScrollView = 'ScrollView';
export const TextInput = 'TextInput';
export const Modal = 'Modal';
export const ActivityIndicator = 'ActivityIndicator';
export const NativeModules = {};
export const Linking = {
  canOpenURL: async () => true,
  openURL: async () => true,
};

export const PermissionsAndroid = {
  PERMISSIONS: {
    RECORD_AUDIO: 'android.permission.RECORD_AUDIO',
  },
  RESULTS: {
    GRANTED: 'granted',
    DENIED: 'denied',
    NEVER_ASK_AGAIN: 'never_ask_again',
  },
  check: async () => true,
  request: async () => 'granted',
};

export default {
  Platform,
  TVEventHandler,
  DeviceEventEmitter,
  AppState,
  Animated,
  StyleSheet,
  Dimensions,
  useWindowDimensions,
  PixelRatio,
  View,
  Text,
  Image,
  Pressable,
  ScrollView,
  TextInput,
  Modal,
  ActivityIndicator,
  NativeModules,
  Linking,
  PermissionsAndroid,
};

