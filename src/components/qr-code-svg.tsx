import React, { useMemo } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { encodeQrCode } from '@/services/sync/qr-encoder';
import { lightTheme } from '@/theme';

export interface QrCodeSvgProps {
  value: string;
  size?: number;
  fgColor?: string;
  bgColor?: string;
  margin?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Native SVG QR Code renderer powered by the pure-JS ISO/IEC 18004 encoder.
 * Defaults to pure black modules on pure white background for reliable camera scanning
 * across all KuroTV themes (OLED, Light, Pikachu, Orchid, Rainbow, Custom).
 */
export const QrCodeSvg: React.FC<QrCodeSvgProps> = React.memo(
  ({
    value,
    size = 200,
    fgColor = lightTheme.colors.text,
    bgColor = lightTheme.colors.background,
    margin = 3,
    style,
  }) => {
    const { viewBoxSize, pathData } = useMemo(() => {
      const qr = encodeQrCode(value || 'kurosync');
      const cellSize = 10;
      const totalModules = qr.size + margin * 2;
      return {
        viewBoxSize: totalModules * cellSize,
        pathData: qr.toSvgPath(margin, cellSize),
      };
    }, [value, margin]);

    return (
      <View
        style={[
          {
            backgroundColor: bgColor,
            padding: 10,
            borderRadius: 12,
            alignItems: 'center',
            justifyContent: 'center',
          },
          style,
        ]}
      >
        <Svg
          width={size}
          height={size}
          viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
        >
          <Rect x={0} y={0} width={viewBoxSize} height={viewBoxSize} fill={bgColor} />
          <Path d={pathData} fill={fgColor} />
        </Svg>
      </View>
    );
  }
);

QrCodeSvg.displayName = 'QrCodeSvg';
