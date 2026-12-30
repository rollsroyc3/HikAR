import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Camera, useCameraPermission } from 'react-native-vision-camera';

interface CameraPreviewProps {
  active: boolean;
}

function CameraPreviewInner({ active }: CameraPreviewProps) {
  const { hasPermission } = useCameraPermission();

  if (!hasPermission) {
    return (
      <View style={styles.fallback}>
        <Text style={styles.fallbackTitle}>Camera access needed</Text>
        <Text style={styles.fallbackBody}>
          HikAR opens on the live viewfinder so trail labels can sit on the landscape.
        </Text>
      </View>
    );
  }

  return (
    <Camera
      style={StyleSheet.absoluteFill}
      isActive={active}
      device="back"
      enableNativeTapToFocusGesture
    />
  );
}

export const CameraPreview = memo(CameraPreviewInner);

const styles = StyleSheet.create({
  fallback: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#10140f',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  fallbackTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
  },
  fallbackBody: {
    color: 'rgba(255,255,255,0.7)',
    textAlign: 'center',
    lineHeight: 20,
  },
});
