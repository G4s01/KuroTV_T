import React from 'react';
import Svg, { Path, Circle, Defs, Mask, G } from 'react-native-svg';
import { useUnistyles } from 'react-native-unistyles';

export interface ThemeIconProps {
  size?: number;
  color?: string;
}

/**
 * OLED Theme Icon: Crescent moon with celestial eclipse and ray
 * Based on assets/icons/theme-oled.svg
 */
export const OledIcon: React.FC<ThemeIconProps> = ({
  size = 28,
  color: customColor,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;
  const color = customColor ?? theme.colors.text;

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Defs>
        <Mask id="oledMask1">
          <Circle cx={7.5} cy={7.5} r={5.5} fill="#fff" />
          <Circle cx={11} cy={7.5} r={6.5} fill="#000" />
        </Mask>
        <Mask id="oledMask2">
          <G fill="#fff">
            <Circle cx={12} cy={15} r={5.5} transform="rotate(-45 12 12)" />
            <Path d="M12.62 20.62h3l-1.5 2.5Z" transform="rotate(-95 14.12 14.12)" />
            <Path d="M12.62 20.62h3l-1.5 2.5Z" transform="rotate(-45 14.12 14.12)" />
            <Path d="M12.62 20.62h3l-1.5 2.5Z" transform="rotate(5 14.12 14.12)" />
            <Path d="M12.62 20.62h3l-1.5 2.5Z" transform="rotate(55 14.12 14.12)" />
          </G>
          <Path d="M-4.97 12l18.38 -18.38l10.61 10.61l-18.38 18.38Z" fill="#000" />
        </Mask>
      </Defs>
      <G fill={color}>
        <Path d="M0 0h24v24H0z" mask="url(#oledMask1)" fill={color} />
        <Path d="M0 0h24v24H0z" mask="url(#oledMask2)" fill={color} />
      </G>
      <Path
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M22 12h-22"
        transform="rotate(-45 12 12)"
      />
    </Svg>
  );
};

/**
 * Orchid Theme Icon: Elegant orchid flower blossom
 * Based on assets/icons/theme-orchid.svg
 */
export const OrchidIcon: React.FC<ThemeIconProps> = ({
  size = 28,
  color: customColor,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;
  const strokeColor = customColor ?? theme.colors.primary;

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <G fill="none" stroke={strokeColor} strokeLinecap="round" strokeLinejoin="round">
        <Path
          strokeWidth={1.5}
          d="M12 8.5c1.9-.9 1.9-5.75 0-5.75S10.1 7.6 12 8.5m-2.25 2.35c.14-3.46-5.45-5.5-6.58-2.39c-1.13 3.1 4.46 5.13 6.58 2.39m4.5 0c2.12 2.74 7.71.71 6.58-2.39c-1.13-3.11-6.72-1.07-6.58 2.39m-3.75 2.9c-2.31-.04-5.11 5.21-3.29 6.18s4.62-4.28 3.29-6.18m3 0c-1.33 1.9 1.47 7.15 3.29 6.18s-.98-6.22-3.29-6.18"
        />
        <Path strokeWidth={2} d="M12 11.75h.01" />
      </G>
    </Svg>
  );
};

/**
 * Light Theme Icon: Radiant Sun with central disk and balanced rays
 * Based on assets/icons/theme-light.svg
 */
export const LightIcon: React.FC<ThemeIconProps> = ({
  size = 28,
  color: customColor,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;
  const color = customColor ?? theme.colors.text;

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="4.5" fill={color} stroke={color} strokeWidth={1} />
      <Path
        d="M12 2v2.5M12 19.5v2.5M2 12h2.5M19.5 12h2.5M4.93 4.93l1.77 1.77M17.3 17.3l1.77 1.77M4.93 19.07l1.77-1.77M17.3 6.7l1.77-1.77"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </Svg>
  );
};

/**
 * Pikachu Theme Icon: Official Pikachu outline illustration
 * Based on assets/icons/theme-pikachu.svg
 */
export const PikachuIcon: React.FC<ThemeIconProps> = ({
  size = 28,
  color: customColor,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;
  const strokeColor = customColor ?? theme.colors.primary;

  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" fill="none">
      <Path
        fill="none"
        stroke={strokeColor}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M22.417 24.596c.766-.936 6.478-4.56 10.959-4.107c0 0-1.402 4.73-10.363 5.95m-9.423-2.955c-.042-.66 3.34-8.765 7.444-9.594c.575 3.126-3.403 7.763-4.339 8.571"
      />
      <Path
        fill="none"
        stroke={strokeColor}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M15.164 22.738a6.3 6.3 0 0 0-3.615 2.765a17 17 0 0 0-.936 3.042c-.192.51-1.255 1.956-1.213 2.956s.404 4.105 4.594 5.487s6.913.681 7.955-.83a1.354 1.354 0 0 0-.744-2.254a1.805 1.805 0 0 0-2.276 1.914c-.042 1.913 2.358 1.024 2.358 1.024"
      />
      <Path
        fill="none"
        stroke={strokeColor}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M9.727 30.235c.152-.317 1.233-.48 1.148 1.476s-.932 1.85-1.26 1.139m14.545-6.593c.576 1.458 1.3 4.202-.743 8.052m-6.48-12.074c1.162.035 4.156.405 5.775 2.07m8.394-5.385l-.16-.563l1.595-.415"
      />
      <Path
        fill="none"
        stroke={strokeColor}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        d="m32.414 19.707l-.213-.691l1.819-.787l-.968-1.999a10 10 0 0 1 2.627-1.117l-.702-2.648a24 24 0 0 1 7.444-2.499s.383-5.381.702-6.966a49 49 0 0 0-6.508 2.637c-1.66 1.021-4.946 3.606-4.946 3.606s1.808 5.2 1.925 5.391l-2.446 1.287l1.224 2.065m-5.63 16.195a28 28 0 0 1-4.92 8.196c-.993.822-2.95 2.481-3.474 2.51s-.525-.071-.525-.071l-.241.184l-.34-.27l-.61.185l-.142-.666s-.666.155-.836-.071s.638-.908.638-.908s.184-4.16 1.645-5.54"
      />
      <Path
        fill="none"
        stroke={strokeColor}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M19.306 22.569c1.09-1.915 3.537-4.149 5.749-4.531s6.253.265 7.901 1.978s3.254 5.126 2.659 7.252s-1.287 3-2.606 3.659s-5.296 2.217-6.572 4.086m-16.919-2.56c-.926.551-3.592 3.372-3.946 4.514m.638-.12l-1.333.553l.78.454l-.397.383l.581.113v.284l.369-.071l.128.51h.468a6.5 6.5 0 0 0 .978.113c1.86.006 4.963-1.46 6.147-2.219"
      />
      <Path
        fill="none"
        stroke={strokeColor}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        d="m7.16 37.868l-.525.397l.525.227m5.3-2.169a2.39 2.39 0 0 1 .226-2.014c.34-.479.617-.862 1.075-.83a3.245 3.245 0 0 1 2.19 2.914a1.15 1.15 0 0 1-.775.941"
      />
      <Path
        fill="none"
        stroke={strokeColor}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12.321 35.755c.257-.653 2.268-1.453 2.773-1.407m8.192-15.661c1.067.095 4.859 1.048 6.334 2.188m1.835 2.22a6.5 6.5 0 0 1 .661 2.62m-2.829 2.213a12 12 0 0 0-1.627-2.624m-2.89-2.386c-.566-.414-3.844-.61-5.054-.563m9.694-1.422a6.42 6.42 0 0 1-.759 3.954m-10.954-8.782c.53.06 1.38 1.393 1.402 3.45m1.411 10.991l-3.056 1.042m-5.494-3.934l1.006 2.699m.433 1.701l.309.149m4.058-.721c-.117.394-.106 1.914 1.106 1.914s1.319-.925 1.319-1.467a1.29 1.29 0 0 0-.582-1.076m-7.359-2.42a1.27 1.27 0 0 0-.854 1.335c.032.46.393 1.074.776 1.085s.693-.489.666-.844m21.362.088a9 9 0 0 1 1.096.713l-.117.276l.415.543l.478-.766"
      />
      <Path
        fill="none"
        stroke={strokeColor}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M35.287 28.286s1.136 1.535 1.21 1.758a5.4 5.4 0 0 1 0 1.106l-.755.242"
      />
    </Svg>
  );
};

/**
 * Custom Theme Icon: Artist Paint Palette with colorful paints and brush
 * Based on assets/icons/theme-custom.svg
 */
export const CustomIcon: React.FC<ThemeIconProps> = ({
  size = 28,
  color: customColor,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;
  const paletteBorderColor = customColor ?? theme.colors.text;

  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
      {/* Palette Body */}
      <Path
        fill="#f6c799"
        stroke={paletteBorderColor}
        strokeWidth={1}
        d="M49.6 23.6C58.4 8.5 40.3-1.3 17.3 9.2C3.2 15.7-6.6 35.7 13 52.9c13.9 12.2 49 5.3 49-8.7c0-15.5-21.7-4.8-12.4-20.6m4.9 24.6c-2.8 2.4-7.2 2.4-10 0s-2.8-4.5 0-6.9s7.2-2.4 10 0s2.7 4.5 0 6.9"
      />
      {/* Colorful Paint Blobs */}
      <Path fill="#2caece" d="M33.2 45.1c-3.1-2.4-8-2.4-11.1 0s-3.1 6.2 0 8.6s8 2.4 11.1 0c3-2.4 3-6.3 0-8.6" />
      <Path fill="#fdf516" d="M19.6 33.6c-3.4-1.6-8-.6-10.4 2.3S7.6 42.4 11 44s8 .6 10.4-2.3s1.6-6.5-1.8-8.1" />
      <Path fill="#f55" d="M17 20.6c-2.9-1.6-7.2-.9-9.4 1.6c-2.3 2.5-1.7 5.8 1.2 7.3c2.9 1.6 7.2.9 9.4-1.6s1.7-5.7-1.2-7.3" />
      <Path fill="#83bf4f" d="M28.4 10.8c-2.8-1.6-6.9-1-9.1 1.4s-1.8 5.5 1.1 7.1c2.8 1.6 6.9 1 9.1-1.4s1.7-5.6-1.1-7.1" />
      <Path fill="#9156b7" d="M44.7 9.7c-2.2-1.8-5.9-2.2-8.5-1c-2.5 1.2-2.8 3.7-.6 5.5s5.9 2.2 8.5 1c2.5-1.3 2.7-3.7.6-5.5" />
      <Path fill="#947151" d="M40 42.1c-1.9 2.1-11.5 4-11.5 4s3.8-3.5 5.5-9.2c.8-2.7 4.7-2.7 6.4-1.2c1.7 1.4 1.5 4.3-.4 6.4" />
      {/* Brush */}
      <Path fill="#666" d="M58.7 12.3c1-.1 2.9 1.6 3 2.5C62 19.1 44 34.5 44 34.5L41 32s13.3-19.4 17.7-19.7" />
      <Path fill="#ccc" d="m38.4 34.9l3 2.5l2.6-2.9l-3-2.5z" />
    </Svg>
  );
};

/**
 * Rainbow Theme Icon: Colorful Neon Lights Rainbow
 * Based on assets/icons/theme-rainbow.svg
 */
export const RainbowIcon: React.FC<ThemeIconProps> = ({
  size = 28,
}) => {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
      <G fill="none">
        <Path fill="#FF575B" d="m2 9l2 1h24l2-1V7a1 1 0 0 0-1-1H3a1 1 0 0 0-1 1z" />
        <Path fill="#FEA55D" d="m2 12l2 1h24l2-1V9H2z" />
        <Path fill="#FAFEDD" d="M30 16v-4H2v4z" />
        <Path fill="#73FEC8" d="M2 20h28v-4l-2-1H4l-2 1z" />
        <Path fill="#81DBFF" d="M2 23h28v-3l-2-1H4l-2 1z" />
        <Path fill="#FB6EFF" d="M2 25a1 1 0 0 0 1 1h26a1 1 0 0 0 1-1v-2l-2-1H4l-2 1z" />
      </G>
    </Svg>
  );
};

/**
 * MyAnimeList Official Circular Badge Icon (pure react-native-svg)
 */
export const MalIcon: React.FC<{ size?: number; color?: string; weight?: string }> = ({
  size = 22,
}) => {
  return (
    <Svg width={size} height={size} viewBox="0 0 1024 1024" fill="none">
      <Circle cx={512} cy={512} r={512} fill="#2E51A2" />
      <Path
        fill="#FFFFFF"
        d="M432.49 410.61V590.3l-44.86-.06V479l-43.31 51.29-42.43-52.44-.43 112.75H256V410.65h47l39.79 54.29 43-54.31zm184.06 44.14.53 135.15h-50.45l-.17-61.25h-59.73c1.49 10.65 4.48 27 8.9 38 3.31 8.13 6.36 16 12.44 24.06l-36.37 24c-7.45-13.57-13.27-28.52-18.73-44.42a198.31 198.31 0 0 1-10.82-46.49c-1.81-16-2.07-31.38 2.28-47.19a83.37 83.37 0 0 1 24.77-39.81c6.68-6.25 16-10.67 23.47-14.66s15.85-5.63 23.62-7.66a158 158 0 0 1 25.41-3.9c8.49-.73 23.62-1.41 51-.6l11.63 37.31h-58.78c-12.65.17-18.73 0-28.61 4.46a47.7 47.7 0 0 0-27.26 41l56.81.7.81-38.61h49.26zM701.72 410v141.35L768 552l-9.17 37.87H656.28V409.33z"
      />
    </Svg>
  );
};

/**
 * AniList Official Logo Icon (pure react-native-svg)
 */
export const AniListIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 20,
  color: customColor,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;
  const letterAColor = customColor ?? theme.colors.text;

  return (
    <Svg width={size} height={size} viewBox="0 0 172 172" fill="none">
      <G>
        <Path
          fill="#02A9FF"
          fillRule="evenodd"
          d="M111.322,111.157 L111.322,41.029 C111.322,37.010 109.105,34.792 105.086,34.792 L91.365,34.792 C87.346,34.792 85.128,37.010 85.128,41.029 C85.128,41.029 85.128,56.337 85.128,74.333 C85.128,75.271 94.165,79.626 94.401,80.547 C101.286,107.449 95.897,128.980 89.370,129.985 C100.042,130.513 101.216,135.644 93.267,132.138 C94.483,117.784 99.228,117.812 112.869,131.610 C112.986,131.729 115.666,137.351 115.833,137.351 C131.170,137.351 148.050,137.351 148.050,137.351 C152.069,137.351 154.286,135.134 154.286,131.115 L154.286,117.394 C154.286,113.375 152.069,111.157 148.050,111.157 L111.322,111.157 Z"
        />
        <Path
          fill={letterAColor}
          fillRule="evenodd"
          d="M54.365,34.792 L18.331,137.351 L46.327,137.351 L52.425,119.611 L82.915,119.611 L88.875,137.351 L116.732,137.351 L80.836,34.792 L54.365,34.792 ZM58.800,96.882 L67.531,68.470 L77.094,96.882 L58.800,96.882 Z"
        />
      </G>
    </Svg>
  );
};

