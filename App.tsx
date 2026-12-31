import React from 'react';
import { StatusBar, StyleSheet } from 'react-native';
import {
  initialWindowMetrics,
  SafeAreaProvider,
} from 'react-native-safe-area-context';
import { HikARScreen } from './src/screens/HikARScreen';
import { FieldLogErrorBoundary } from './src/diagnostics/FieldLogErrorBoundary';
import { recordCrash } from './src/diagnostics/fieldLog';

const globalErrors = globalThis as typeof globalThis & {
  ErrorUtils?: {
    getGlobalHandler?: () => (error: unknown, isFatal?: boolean) => void;
    setGlobalHandler?: (handler: (error: unknown, isFatal?: boolean) => void) => void;
  };
};

const previousHandler = globalErrors.ErrorUtils?.getGlobalHandler?.();
globalErrors.ErrorUtils?.setGlobalHandler?.((error, isFatal) => {
  recordCrash(error, isFatal ? 'js-fatal' : 'js').catch(() => undefined);
  previousHandler?.(error, isFatal);
});

const rejectionTracker = globalThis as typeof globalThis & {
  onunhandledrejection?: ((event: { reason?: unknown }) => void) | null;
};
const previousRejection = rejectionTracker.onunhandledrejection;
rejectionTracker.onunhandledrejection = (event) => {
  recordCrash(event?.reason ?? 'unhandled rejection', 'promise').catch(() => undefined);
  previousRejection?.(event);
};

function App() {
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics} style={styles.root}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
      <FieldLogErrorBoundary>
        <HikARScreen />
      </FieldLogErrorBoundary>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000',
  },
});

export default App;
