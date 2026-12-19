/**
 * src/ui/components/BnText.tsx — বাংলা টেক্সট কম্পোনেন্ট।
 *
 * নিয়ম: lineHeight সবসময় ফন্ট সাইজের অন্তত ১.৫ গুণ, নইলে বাংলা
 * যুক্তাক্ষর ও মাত্রা (রেফ/শিরোরেখা) কেটে যায়।
 */

import React from 'react';
import { Text, type TextProps, type StyleProp, type TextStyle } from 'react-native';
import { bnLineHeight, colors, fonts } from '../theme';

export interface BnTextProps extends TextProps {
  variant?: 'h1' | 'h2' | 'h3' | 'body' | 'bodyS' | 'label' | 'number' | 'timer';
  weight?: 'regular' | 'medium' | 'semiBold' | 'bold';
  color?: string;
  align?: 'auto' | 'left' | 'right' | 'center' | 'justify';
}

function fontFor(variant: BnTextProps['variant'], weight: BnTextProps['weight']): string {
  const w = weight ?? 'regular';
  if (variant === 'h1' || variant === 'h2' || variant === 'h3' || variant === 'timer') {
    if (w === 'bold') return fonts.headingBold;
    if (w === 'semiBold') return fonts.headingSemiBold;
    if (w === 'medium') return fonts.headingMedium;
    return fonts.headingBold; // শিরোনাম ডিফল্ট bold
  }
  if (w === 'bold') return fonts.bodyBold;
  if (w === 'semiBold') return fonts.bodySemiBold;
  if (w === 'medium') return fonts.bodyMedium;
  return fonts.body;
}

const SIZE: Record<NonNullable<BnTextProps['variant']>, number> = {
  h1: 34,
  h2: 26,
  h3: 20,
  body: 17,
  bodyS: 14,
  label: 13,
  number: 16,
  timer: 44,
};

export function BnText({
  variant = 'body',
  weight,
  color,
  align,
  style,
  ...rest
}: BnTextProps) {
  const size = SIZE[variant];
  const extraStyle: StyleProp<TextStyle> = {
    fontFamily: fontFor(variant, weight),
    fontSize: size,
    lineHeight: bnLineHeight(size),
    color: color ?? colors.cream,
    textAlign: align,
  };
  return <Text style={[extraStyle, style]} {...rest} />;
}

export default BnText;
