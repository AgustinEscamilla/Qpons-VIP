import React from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { colors as C } from '../theme/colors.js';

export function ConfirmationDialog({ visible, title, message, cancelLabel = 'Cancelar', confirmLabel = 'Sí, eliminar', busy = false, onCancel, onConfirm }) {
  return <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel} statusBarTranslucent>
    <View accessibilityViewIsModal style={{ flex: 1, backgroundColor: 'rgba(16,27,48,0.58)', alignItems: 'center', justifyContent: 'center', padding: 22 }}>
      <View style={{ width: '100%', maxWidth: 440, backgroundColor: C.white, borderRadius: 20, padding: 20, borderWidth: 1, borderColor: '#E7EBF3' }}>
        <Text style={{ color: C.navy, fontSize: 17, fontWeight: '800' }}>{title}</Text>
        <Text style={{ color: C.muted, fontSize: 12, lineHeight: 19, marginTop: 9 }}>{message}</Text>
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap', marginTop: 18 }}>
          <Pressable onPress={onCancel} disabled={busy} accessibilityRole="button" style={{ paddingHorizontal: 15, paddingVertical: 11, borderRadius: 20, backgroundColor: '#EEF2FC', marginRight: 8, marginTop: 5 }}><Text style={{ color: C.navy, fontSize: 11, fontWeight: '800' }}>{cancelLabel}</Text></Pressable>
          <Pressable onPress={onConfirm} disabled={busy} accessibilityRole="button" style={{ paddingHorizontal: 15, paddingVertical: 11, borderRadius: 20, backgroundColor: C.pink, marginTop: 5, opacity: busy ? 0.6 : 1 }}><Text style={{ color: C.white, fontSize: 11, fontWeight: '800' }}>{busy ? 'Eliminando…' : confirmLabel}</Text></Pressable>
        </View>
      </View>
    </View>
  </Modal>;
}
