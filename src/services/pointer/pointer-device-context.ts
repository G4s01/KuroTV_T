import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';

export type PointerDeviceType = 'remoteKeys' | 'remotePointer';

export interface PointerDeviceContextValue {
  deviceType: PointerDeviceType;
  deviceTypeRef: React.MutableRefObject<PointerDeviceType>;
  setDeviceType: (deviceType: PointerDeviceType) => void;
}

const defaultDeviceTypeRef: React.MutableRefObject<PointerDeviceType> = {
  current: 'remoteKeys',
};

const PointerDeviceContext = createContext<PointerDeviceContextValue>({
  deviceType: 'remoteKeys',
  deviceTypeRef: defaultDeviceTypeRef,
  setDeviceType: () => {},
});

/**
 * Tracks whether the latest user input came from a hardware mouse/pointer ('remotePointer')
 * or D-Pad/keyboard ('remoteKeys'), decoupled from react-tv-space-navigation internals so
 * Android hover highlights never force unwanted SpatialNavigationScrollView auto-scrolls.
 */
export const PointerDeviceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [deviceType, setDeviceTypeState] = useState<PointerDeviceType>('remoteKeys');
  const deviceTypeRef = useRef<PointerDeviceType>('remoteKeys');

  const setDeviceType = useCallback((next: PointerDeviceType) => {
    deviceTypeRef.current = next;
    setDeviceTypeState((prev) => (prev === next ? prev : next));
  }, []);

  const value = useMemo<PointerDeviceContextValue>(
    () => ({
      deviceType,
      deviceTypeRef,
      setDeviceType,
    }),
    [deviceType, setDeviceType],
  );

  return React.createElement(PointerDeviceContext.Provider, { value }, children);
};

export const usePointerDevice = (): PointerDeviceContextValue => useContext(PointerDeviceContext);
