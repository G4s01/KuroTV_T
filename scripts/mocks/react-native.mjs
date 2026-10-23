export const Platform = {
  OS: 'android',
  select: (obj) => obj.android ?? obj.default,
};

export const TVEventHandler = {
  addListener: () => ({ remove: () => {} }),
};

export const DeviceEventEmitter = {
  addListener: () => ({ remove: () => {} }),
};

export default {
  Platform,
  TVEventHandler,
  DeviceEventEmitter,
};
