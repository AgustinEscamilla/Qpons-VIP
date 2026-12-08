import React from 'react';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { Button, Card, Header, Label } from '../../shared/components/UI.js';
import { couponApi } from '../../services/api/coupon.service.js';
import { parseCouponQrValue } from './couponQr.js';
import { colors as C } from '../../shared/theme/colors.js';

function redemptionMessage(result) {
  const count = `${result.redeemedUses ?? 0} de ${result.totalUses ?? 0}`;
  const remaining = Number(result.remainingUses) || 0;
  if (result.status === 'redeemed') {
    const remainingText = remaining === 1 ? 'Te queda 1 uso.' : `Te quedan ${remaining} usos.`;
    return `${result.couponName || 'Cupón'}: canje exitoso. Llevas ${count} usos. ${remainingText}`;
  }
  if (result.status === 'limit_reached') return `${result.message} Te quedan ${remaining} usos.`;
  if (result.status === 'not_started') return result.message || 'Este cupón todavía no está disponible.';
  if (result.status === 'customer_limit_reached') return result.message || 'Este cupón alcanzó el límite de clientes.';
  if (result.status === 'expired') return 'Este cupón ya venció y no se puede canjear.';
  return result.message || 'No se pudo validar este cupón.';
}

export function QrScannerScreen({ customerToken, onBack, onRequireAuth }) {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanMessage, setScanMessage] = React.useState('Centra el código QR del negocio dentro del recuadro.');
  const [scanLocked, setScanLocked] = React.useState(false);
  const [isRedeeming, setIsRedeeming] = React.useState(false);
  const scanLockRef = React.useRef(false);
  const [cameraError, setCameraError] = React.useState('');
  const [resultKind, setResultKind] = React.useState('info');

  const handleBarcodeScanned = async ({ data }) => {
    if (scanLockRef.current) return;
    scanLockRef.current = true;
    setScanLocked(true);
    setResultKind('info');
    if (!customerToken) {
      setScanMessage('Inicia sesión como cliente para registrar el canje de un cupón.');
      return;
    }
    const payload = parseCouponQrValue(data);
    if (!payload) {
      setScanMessage('Este código QR no es válido o no pertenece a una promoción de QPONS VIP.');
      return;
    }
    setIsRedeeming(true);
    setScanMessage('Validando el cupón…');
    try {
      const result = await couponApi.redeem(payload.couponId, payload.qrToken, customerToken);
      setResultKind(result.success ? 'success' : 'error');
      setScanMessage(redemptionMessage(result));
    } catch (error) {
      setResultKind('error');
      setScanMessage(error.message || 'No se pudo conectar con el servidor para validar el cupón.');
    } finally {
      setIsRedeeming(false);
    }
  };

  const resetScanner = () => {
    setScanLocked(false);
    scanLockRef.current = false;
    setResultKind('info');
    setScanMessage('Centra el código QR del negocio dentro del recuadro.');
  };

  return <View>
    <Header title="Escanear código QR" back={onBack} />
    <Card style={{ padding: 16 }}>
      <Label>Canjear una promoción</Label>
      <Text style={{ color: C.muted, fontSize: 12, lineHeight: 18, marginTop: 5, marginBottom: 14 }}>
        Cada cliente puede usar su cupón varias veces, hasta alcanzar el límite establecido por el negocio.
      </Text>

      {!customerToken ? <View style={{ minHeight: 220, borderRadius: 20, backgroundColor: C.pale, padding: 20, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: C.navy, fontSize: 16, fontWeight: '700', textAlign: 'center' }}>Inicia sesión para escanear</Text>
        <Text style={{ color: C.muted, fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 8 }}>Tus canjes se guardan en tu cuenta para mostrar cuántos usos te quedan.</Text>
        <Button onPress={onRequireAuth} style={{ alignSelf: 'stretch' }}>Iniciar sesión</Button>
      </View> : !permission ? <View style={{ height: 330, borderRadius: 20, backgroundColor: C.pale, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: C.muted }}>Preparando la cámara…</Text>
      </View> : !permission.granted ? <View style={{ minHeight: 250, borderRadius: 20, backgroundColor: C.pale, padding: 20, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: C.navy, fontSize: 16, fontWeight: '700', textAlign: 'center' }}>Permite el acceso a la cámara</Text>
        <Text style={{ color: C.muted, fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 8 }}>QPONS VIP necesita la cámara para leer el código QR del cupón.</Text>
        {permission.canAskAgain ? <Button onPress={requestPermission} style={{ alignSelf: 'stretch' }}>Permitir cámara</Button> : <Text style={{ color: C.pink, fontSize: 11, lineHeight: 16, textAlign: 'center', marginTop: 14 }}>Activa el permiso de cámara para QPONS VIP desde los ajustes de tu dispositivo.</Text>}
      </View> : <View style={{ height: 360, overflow: 'hidden', borderRadius: 20, backgroundColor: C.navy }}>
        {!cameraError ? <CameraView
          style={{ flex: 1 }}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={scanLocked ? undefined : handleBarcodeScanned}
          onMountError={(event) => setCameraError(event?.message || 'No se pudo iniciar la cámara.')}
        /> : <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <Text style={{ color: C.white, fontWeight: '700', textAlign: 'center' }}>{cameraError}</Text>
          <Text style={{ color: '#D4DCEC', fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 8 }}>Comprueba los permisos de cámara e inténtalo de nuevo.</Text>
        </View>}
        {!cameraError ? <View pointerEvents="none" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: 218, height: 218, borderColor: C.white, borderWidth: 3, borderRadius: 22, backgroundColor: 'transparent' }} />
        </View> : null}
      </View>}

      {customerToken ? <>
        <View accessibilityRole={scanLocked ? 'alert' : undefined} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 12 }}>
          {isRedeeming ? <ActivityIndicator size="small" color={C.navy} /> : null}
          <Text style={{ color: resultKind === 'success' ? '#047857' : resultKind === 'error' ? C.pink : C.muted, fontSize: 12, textAlign: 'center', lineHeight: 19, flexShrink: 1 }}>
            {scanMessage}
          </Text>
        </View>
        {scanLocked && permission?.granted ? <Pressable onPress={resetScanner} accessibilityRole="button" style={{ alignSelf: 'center', paddingHorizontal: 18, paddingVertical: 10, marginTop: 4 }}>
          <Text style={{ color: C.navy, fontSize: 12, fontWeight: '700' }}>Escanear otro código</Text>
        </Pressable> : null}
      </> : null}
    </Card>
    <Text style={{ color: C.muted, fontSize: 10, lineHeight: 15, textAlign: 'center', marginHorizontal: 12 }}>
      El servidor registra cada canje en tu cuenta y muestra cuántos usos personales te quedan.
    </Text>
  </View>;
}
