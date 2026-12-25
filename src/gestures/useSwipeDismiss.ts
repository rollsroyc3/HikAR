import { useMemo, useRef } from 'react';
import { Animated, Dimensions, PanResponder } from 'react-native';
import {
  clampSwipeTranslateY,
  shouldClaimSwipe,
  shouldDismissSwipe,
} from './swipeDismiss';

export function useSwipeDismiss(onDismiss: () => void) {
  const translateY = useRef(new Animated.Value(0)).current;
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_, gesture) =>
          shouldClaimSwipe(gesture.dy, gesture.dx),
        onPanResponderMove: (_, gesture) => {
          translateY.setValue(clampSwipeTranslateY(gesture.dy));
        },
        onPanResponderRelease: (_, gesture) => {
          if (shouldDismissSwipe(gesture.dy, gesture.vy)) {
            Animated.timing(translateY, {
              toValue: Dimensions.get('window').height,
              duration: 180,
              useNativeDriver: true,
            }).start(({ finished }) => {
              if (finished) {
                onDismissRef.current();
                translateY.setValue(0);
              }
            });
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
    [translateY],
  );

  return {
    translateY,
    panHandlers: panResponder.panHandlers,
  };
}
