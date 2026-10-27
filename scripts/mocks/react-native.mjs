export const Platform = {
  OS: 'android',
  select: (obj) => obj.android ?? obj.default,
};

export const TVEventHandler = {
  addListener: () => ({ remove: () => {} }),
};

export const DeviceEventEmitter = {
  addListener: () => ({ remove: () => {} }),
  emit: () => {},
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

export default {
  Platform,
  TVEventHandler,
  DeviceEventEmitter,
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
};

