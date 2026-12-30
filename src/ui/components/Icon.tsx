/** একই দাগের মোটা নিয়ে আঁকা ছোট আইকনের সেট (24×24)। */
import React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';

const PATHS = {
  home: 'M4 11 12 4l8 7v8.5a.5.5 0 0 1-.5.5H15v-6H9v6H4.5a.5.5 0 0 1-.5-.5Z',
  list: 'M9 6h11M9 12h11M9 18h11M4 6l1 1 1.6-2M4 12l1 1 1.6-2M4 18l1 1 1.6-2',
  chart: 'M5 20v-7M12 20V5M19 20v-10',
  back: 'M15 5l-7 7 7 7',
  close: 'M6 6l12 12M18 6 6 18',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  check: 'M5 12.5 10 17.5 19.5 7',
  share: 'M12 15V4M8 7.5 12 3.5l4 4M5 13v6.5h14V13',
  bell: 'M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15ZM10 20.5h4',
  pencil: 'M5 19l1-4L16.5 4.5l3 3L9 18Z',
} as const;

export type IconName = keyof typeof PATHS | 'gear';

export function Icon({ name, size = 24, color }: { name: IconName; size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'gear' ? (
        <>
          <Path d="M4 7h9M17 7h3M4 17h3M11 17h9" stroke={color} strokeWidth={2} strokeLinecap="round" fill="none" />
          <Circle cx={15} cy={7} r={2.2} stroke={color} strokeWidth={2} fill="none" />
          <Circle cx={9} cy={17} r={2.2} stroke={color} strokeWidth={2} fill="none" />
        </>
      ) : (
        <Path d={PATHS[name]} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      )}
    </Svg>
  );
}
