import React from 'react';
import Svg, { Polygon, Text as SvgText } from 'react-native-svg';

// Wordmark transparente con las marcas de color integradas en Q, P y O.
export function BrandLogo({ size = 14, style }) {
  return (
    <Svg width={size * 5.85} height={size * 1.3} viewBox="0 0 320 70" style={style} accessibilityLabel="QPONS VIP">
      <SvgText x="3" y="54" fill="#000000" fontFamily="Arial" fontSize="54" fontWeight="900">
        QPONS VIP
      </SvgText>
      <Polygon points="17,21 30,32 17,43" fill="#E21D32" />
      <Polygon points="54,22 64,27 54,32" fill="#28A745" />
      <Polygon points="92,21 105,32 92,43" fill="#1689D4" />
    </Svg>
  );
}
