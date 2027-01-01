import React, { memo, useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { bottomOverlayPadding } from '../../layout/safeArea';
import { useAnimatedBottomSheet } from '../../gestures/useAnimatedBottomSheet';
import { SHEET_BACKDROP_OPACITY } from '../../gestures/sheetMotion';
import {
  compassAccuracyLabel,
  isCompassAccuracyAlert,
} from '../../sensors/compassAccuracy';
import { DeviceOrientation } from '../../types';
import { useOrientation } from '../../sensors/useOrientation';

interface CalibrateCompassSheetProps {
  visible: boolean;
  accuracy?: DeviceOrientation['accuracy'];
  onClose: () => void;
  onOpenAlign: () => void;
}

function CalibrateCompassSheetInner({
  visible,
  accuracy = 'unavailable',
  onClose,
  onOpenAlign,
}: CalibrateCompassSheetProps) {
  const insets = useSafeAreaInsets();
  const sheet = useAnimatedBottomSheet({ visible, onClose });
  const recoveredRef = useRef(false);
  const closeRef = useRef(sheet.requestClose);
  closeRef.current = sheet.requestClose;
  const low = isCompassAccuracyAlert(accuracy ?? 'unavailable');

  useEffect(() => {
    if (!visible) {
      recoveredRef.current = false;
      return;
    }
    if (low) {
      recoveredRef.current = false;
      return;
    }
    if (recoveredRef.current) {
      return;
    }
    recoveredRef.current = true;
    const timer = setTimeout(() => {
      closeRef.current();
    }, 1400);
    return () => clearTimeout(timer);
  }, [visible, low]);

  if (!sheet.mounted) {
    return null;
  }

  return (
    <View style={styles.overlay} pointerEvents="box-none">
      <Animated.View
        style={[
          styles.backdrop,
          {
            opacity: sheet.backdropOpacity.interpolate({
              inputRange: [0, 1],
              outputRange: [0, SHEET_BACKDROP_OPACITY],
            }),
          },
        ]}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={sheet.requestClose} />
      </Animated.View>
      <Animated.View
        style={[
          styles.sheet,
          {
            paddingBottom: bottomOverlayPadding(insets.bottom, 16),
            transform: [{ translateY: sheet.translateY }],
          },
        ]}
      >
        <View {...sheet.panHandlers} collapsable={false}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <Text style={styles.title}>Calibrate Compass</Text>
            <Pressable onPress={sheet.requestClose}>
              <Text style={styles.close}>Done</Text>
            </Pressable>
          </View>
        </View>
        <View style={styles.figureWrap}>
          <Svg width={168} height={96} viewBox="0 0 168 96" fill="none">
            <Path
              d="M28 48 C28 22 56 22 84 48 C112 74 140 74 140 48 C140 22 112 22 84 48 C56 74 28 74 28 48 Z"
              stroke="#F0B429"
              strokeWidth={3}
              strokeLinecap="round"
            />
          </Svg>
          <Text style={styles.figureHint}>Move the phone slowly in a figure-8</Text>
        </View>
        <Text style={[styles.status, low ? styles.statusLow : styles.statusGood]}>
          Compass accuracy: {compassAccuracyLabel(accuracy)}
        </Text>
        <Text style={styles.tip}>
          Magnetic cases, MagSafe rings, car mounts, and metal railings can pull the compass off.
        </Text>
        <Pressable style={styles.primary} onPress={onOpenAlign}>
          <Text style={styles.primaryText}>Open Tap to Align</Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const MemoCalibrateCompassSheet = memo(CalibrateCompassSheetInner);

function LiveCalibrateCompassSheet(props: CalibrateCompassSheetProps) {
  const liveAccuracy = useOrientation().accuracy;
  return (
    <MemoCalibrateCompassSheet
      {...props}
      accuracy={props.accuracy ?? liveAccuracy}
    />
  );
}

export function CalibrateCompassSheet(props: CalibrateCompassSheetProps) {
  if (!props.visible) {
    return (
      <MemoCalibrateCompassSheet
        {...props}
        accuracy={props.accuracy ?? 'unavailable'}
      />
    );
  }
  return <LiveCalibrateCompassSheet {...props} />;
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'flex-end',
    zIndex: 40,
    elevation: 24,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#000',
  },
  sheet: {
    backgroundColor: 'rgba(16, 20, 15, 0.96)',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  handle: {
    alignSelf: 'center',
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.25)',
    marginBottom: 12,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  title: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '800',
  },
  close: {
    color: '#F0B429',
    fontWeight: '700',
    fontSize: 16,
  },
  figureWrap: {
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 12,
  },
  figureHint: {
    marginTop: 8,
    color: 'rgba(255,255,255,0.7)',
    fontSize: 13,
  },
  status: {
    fontWeight: '800',
    fontSize: 15,
    marginBottom: 8,
  },
  statusLow: {
    color: '#F0B429',
  },
  statusGood: {
    color: '#86EFAC',
  },
  tip: {
    color: 'rgba(255,255,255,0.68)',
    lineHeight: 18,
    marginBottom: 16,
  },
  primary: {
    backgroundColor: '#F0B429',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryText: {
    color: '#1a1404',
    fontWeight: '800',
  },
});
