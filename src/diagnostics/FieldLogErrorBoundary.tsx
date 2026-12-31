import React from 'react';
import { Text, View } from 'react-native';
import { recordCrash } from './fieldLog';

interface State {
  failed: boolean;
}

export class FieldLogErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error): void {
    recordCrash(error, 'react').catch(() => undefined);
  }

  render() {
    if (this.state.failed) {
      return (
        <View style={{ flex: 1, backgroundColor: '#000', justifyContent: 'center', padding: 24 }}>
          <Text style={{ color: '#fff' }}>HikAR hit an error. The field log was saved.</Text>
        </View>
      );
    }
    return this.props.children;
  }
}
