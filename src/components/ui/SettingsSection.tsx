import React, {ReactNode} from 'react';
import {View} from 'react-native';
import Surface from './Surface';
import AppText from './Text';
import {isTV} from '../../lib/tv';
import {useM3Colors} from '../../theme/M3PaletteContext';

interface SettingsSectionProps {
  title: string;
  children: ReactNode;
}

const SettingsSection = ({title, children}: SettingsSectionProps) => {
  const colors = useM3Colors();
  return (
  <View className="mb-6">
    <View className="mb-2 ml-4 flex-row items-center">
      <View
        style={{
          borderBottomColor: 'transparent',
          borderBottomWidth: 4,
          borderLeftColor: colors.primary,
          borderLeftWidth: 7,
          borderTopColor: 'transparent',
          borderTopWidth: 4,
          height: 0,
          marginRight: 8,
          width: 0,
        }}
      />
      <AppText
        role="labelMedium"
        className="text-m3-on-surface-variant"
        style={{letterSpacing: 0.6, textTransform: 'uppercase'}}>
        {title}
      </AppText>
    </View>
    <Surface level="low" className={isTV ? undefined : 'overflow-hidden'}>
      {children}
    </Surface>
  </View>
  );
};

export default SettingsSection;
