import React from 'react';
import {StyleSheet, View, ViewProps} from 'react-native';
import {useM3Colors} from '../../theme/M3PaletteContext';
import {isTV} from '../../lib/tv';

type SurfaceLevel = 'lowest' | 'low' | 'default' | 'high' | 'highest';

interface SurfaceProps extends ViewProps {
  level?: SurfaceLevel;
  outlined?: boolean;
}

const Surface = ({
  level = 'default',
  outlined = false,
  style,
  ...props
}: SurfaceProps) => {
  const colors = useM3Colors();
  // Glass look on the black Netflix/iOS background: slightly lifted tones with
  // a faint white hairline, like frosted cards.
  const backgrounds: Record<SurfaceLevel, string> = {
    lowest: '#0C0C0E',
    low: '#151517',
    default: '#1B1B1E',
    high: '#222225',
    highest: '#2B2B2F',
  };

  // This surface only paints a color, rounded corners and an optional border.
  // Keeping its children in RN avoids a Compose -> RN measurement boundary
  // for every card, including all the offscreen settings sections.
  return (
    <View
      {...props}
      style={[
        {
          backgroundColor: backgrounds[level],
          borderRadius: isTV ? 24 : 16,
          borderWidth: outlined ? 1 : StyleSheet.hairlineWidth,
          borderColor: outlined ? colors.outline : 'rgba(255,255,255,0.10)',
        },
        style,
      ]}
    />
  );
};

export default Surface;
