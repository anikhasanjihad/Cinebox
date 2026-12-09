import React, {ReactNode} from 'react';
import {View} from 'react-native';
import Surface from './Surface';
import AppText from './Text';
import {isTV} from '../../lib/tv';

interface SettingsSectionProps {
  title: string;
  children: ReactNode;
}

const SettingsSection = ({title, children}: SettingsSectionProps) => (
  <View className="mb-6">
    <AppText
      role="labelMedium"
      className="mb-2 ml-4 text-m3-on-surface-variant"
      style={{letterSpacing: 0.6, textTransform: 'uppercase'}}>
      {title}
    </AppText>
    <Surface level="low" className={isTV ? undefined : 'overflow-hidden'}>
      {children}
    </Surface>
  </View>
);

export default SettingsSection;
