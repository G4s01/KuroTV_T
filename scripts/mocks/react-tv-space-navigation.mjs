export const Directions = {
  LEFT: 'left',
  RIGHT: 'right',
  UP: 'up',
  DOWN: 'down',
  ENTER: 'enter',
  LONG_ENTER: 'long_enter',
  UNSPECIFIED: '*',
};

export const SpatialNavigationRoot = 'SpatialNavigationRoot';
export const SpatialNavigationView = 'SpatialNavigationView';
export const SpatialNavigationScrollView = 'SpatialNavigationScrollView';
export const SpatialNavigationFocusableView = 'SpatialNavigationFocusableView';
export const SpatialNavigationDeviceTypeProvider = 'SpatialNavigationDeviceTypeProvider';
export const SpatialNavigationVirtualizedList = 'SpatialNavigationVirtualizedList';
export const SpatialNavigationVirtualizedGrid = 'SpatialNavigationVirtualizedGrid';

export const SpatialNavigation = {
  configureRemoteControl: () => {},
};

export const useSpatialNavigationDeviceType = () => ({
  deviceType: 'remoteKeys',
  deviceTypeRef: { current: 'remoteKeys' },
  setDeviceType: () => {},
  getScrollingIntervalId: () => null,
  setScrollingIntervalId: () => {},
});

export const useLockSpatialNavigation = () => ({
  lock: () => {},
  unlock: () => {},
});

export default {
  Directions,
  SpatialNavigationRoot,
  SpatialNavigationView,
  SpatialNavigationScrollView,
  SpatialNavigationFocusableView,
  SpatialNavigationDeviceTypeProvider,
  SpatialNavigationVirtualizedList,
  SpatialNavigationVirtualizedGrid,
  SpatialNavigation,
};
