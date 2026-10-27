import React from 'react';
import Svg, { Path } from 'react-native-svg';
import { useUnistyles } from 'react-native-unistyles';

export interface SunMoonProps {
  size?: number;
  color?: string;
}

export const SunMoon: React.FC<SunMoonProps> = ({
  size = 22,
  color: customColor,
}) => {
  const { theme } = useUnistyles();
  const color = customColor ?? theme.colors.text;

  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
    >
      {/* Left side: Partial Sun arc and vertical dividing axis */}
      <Path
        d="M12 7a5 5 0 0 0 0 10V7z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Radiant Sun rays on the left hemisphere */}
      <Path
        d="M12 2v2.5M5.64 5.64l1.77 1.77M2 12h2.5M5.64 18.36l1.77-1.77M12 19.5v2.5"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Right side: Partial Crescent Moon */}
      <Path
        d="M12 7a5 5 0 0 1 0 10 7.25 7.25 0 0 0 0-10z"
        fill={color}
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Night sparkle / star on the right side */}
      <Path
        d="M19 5.5v3M17.5 7h3"
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
      />
    </Svg>
  );
};

