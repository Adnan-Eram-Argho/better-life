/** বাংলা টেক্সট: lineHeight সবসময় অন্তত ১.৫ গুণ, নইলে যুক্তাক্ষর কাটে। */
import React from 'react';
import { Text, type TextProps } from 'react-native';
import { fonts, usePalette } from '../theme';

const KIND = {
  display: { size: 46, font: fonts.heading },
  title: { size: 26, font: fonts.heading },
  heading: { size: 19, font: fonts.headingMedium },
  body: { size: 16, font: fonts.body },
  strong: { size: 16, font: fonts.bodyBold },
  small: { size: 14, font: fonts.body },
  smallStrong: { size: 14, font: fonts.bodyBold },
} as const;

export interface TxtProps extends TextProps {
  kind?: keyof typeof KIND;
  color?: string;
  center?: boolean;
  dim?: boolean;
}

export function Txt({ kind = 'body', color, center, dim, style, ...rest }: TxtProps) {
  const c = usePalette();
  const k = KIND[kind];
  return (
    <Text
      maxFontSizeMultiplier={1.25}
      {...rest}
      style={[
        {
          fontFamily: k.font,
          fontSize: k.size,
          lineHeight: Math.round(k.size * 1.52),
          color: color ?? (dim ? c.sub : c.ink),
          textAlign: center ? 'center' : undefined,
        },
        style,
      ]}
    />
  );
}
