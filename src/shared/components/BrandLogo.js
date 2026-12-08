import React from 'react';
import { Image } from 'react-native';

// Imagen del wordmark QPONS VIP con fondo transparente.
export function BrandLogo({ size = 14, style }) {
  return (
    <Image
      source={require('../../../assets/qpons-vip-logo.png')}
      resizeMode="contain"
      accessibilityLabel="QPONS VIP"
      style={[{ width: size * 7.06, height: size * 2.48 }, style]}
    />
  );
}
