import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  Easing,
  PanResponder,
} from 'react-native';
import {
  clampSwipeTranslateY,
  shouldClaimSwipe,
  shouldDismissSwipe,
} from './swipeDismiss';
import { SHEET_ENTER_MS, SHEET_EXIT_MS, sheetOffscreenY } from './sheetMotion';

interface AnimatedBottomSheetOptions {
  visible: boolean;
  onClose: () => void;
  swipeEnabled?: boolean;
}

export function useAnimatedBottomSheet({
  visible,
  onClose,
  swipeEnabled = true,
}: AnimatedBottomSheetOptions) {
  const offscreen = sheetOffscreenY(Dimensions.get('window').height);
  const translateY = useRef(new Animated.Value(offscreen)).current;
  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const [mounted, setMounted] = useState(visible);
  const exitingRef = useRef(false);
  const onCloseRef = useRef(onClose);
  const playExitRef = useRef<(notifyClose: boolean) => void>(() => undefined);
  onCloseRef.current = onClose;

  const playEnter = () => {
    exitingRef.current = false;
    translateY.setValue(offscreen);
    backdropOpacity.setValue(0);
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: 0,
        duration: SHEET_ENTER_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(backdropOpacity, {
        toValue: 1,
        duration: SHEET_ENTER_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  };

  const playExit = (notifyClose: boolean) => {
    if (exitingRef.current) {
      return;
    }
    exitingRef.current = true;
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: offscreen,
        duration: SHEET_EXIT_MS,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(backdropOpacity, {
        toValue: 0,
        duration: SHEET_EXIT_MS,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(({ finished }) => {
      exitingRef.current = false;
      if (!finished) {
        return;
      }
      setMounted(false);
      translateY.setValue(offscreen);
      backdropOpacity.setValue(0);
      if (notifyClose) {
        onCloseRef.current();
      }
    });
  };

  useEffect(() => {
    if (visible) {
      setMounted(true);
      playEnter();
      return;
    }
    if (mounted) {
      playExit(false);
    }
    // Entrance and exit are driven only by visibility changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  playExitRef.current = playExit;

  const requestClose = () => {
    playExit(true);
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_, gesture) =>
          swipeEnabled && shouldClaimSwipe(gesture.dy, gesture.dx),
        onPanResponderMove: (_, gesture) => {
          translateY.setValue(clampSwipeTranslateY(gesture.dy));
        },
        onPanResponderRelease: (_, gesture) => {
          if (shouldDismissSwipe(gesture.dy, gesture.vy)) {
            playExitRef.current(true);
            return;
          }
          Animated.spring(translateY, {
            toValue: 0,
            useNativeDriver: true,
            bounciness: 0,
            speed: 18,
          }).start();
        },
        onPanResponderTerminate: () => {
          Animated.spring(translateY, {
            toValue: 0,
            useNativeDriver: true,
            bounciness: 0,
            speed: 18,
          }).start();
        },
      }),
    [swipeEnabled, translateY],
  );

  return {
    mounted,
    translateY,
    backdropOpacity,
    panHandlers: panResponder.panHandlers,
    requestClose,
  };
}
