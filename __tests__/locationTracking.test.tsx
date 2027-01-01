import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {
  AppState,
  AppStateStatus,
  PermissionsAndroid,
  Platform,
} from 'react-native';
import Geolocation, {
  GeolocationOptions,
  GeolocationResponse,
} from '@react-native-community/geolocation';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { HikARScreen } from '../src/screens/HikARScreen';
import { useLocation } from '../src/sensors/useLocation';
import { DEFAULT_SETTINGS } from '../src/storage/settings';

const position = (latitude = 37.824828): GeolocationResponse => ({
  coords: {
    latitude,
    longitude: -83.618233,
    altitude: 340,
    accuracy: 6,
    altitudeAccuracy: 6,
    heading: 0,
    speed: 0,
  } as GeolocationResponse['coords'],
  timestamp: Date.now(),
});

type Success = (p: GeolocationResponse) => void;
type Failure = (e: any) => void;
let requests: {
  success: Success;
  failure: Failure;
  options: GeolocationOptions;
}[];
let watchers: Map<number, { success: Success; failure: Failure }>;
let tree: ReactTestRenderer.ReactTestRenderer | undefined;
let appStateListener: ((state: AppStateStatus) => void) | undefined;

function maps() {
  return tree!.root
    .findAll(n => n.props?.onDropCar != null && n.props?.headingLive === true)
    .slice(0, 1);
}

function findButtons(label: string) {
  return tree!.root.findAll(n => {
    if (typeof n.props?.onPress !== 'function') {
      return false;
    }
    if (n.props.accessibilityLabel === label) {
      return true;
    }
    if (label !== 'Map' && label !== 'Camera') {
      return false;
    }
    return (
      n.findAll(child => child !== n && child.props?.children === label, {
        deep: false,
      }).length > 0
    );
  });
}

async function press(label: string) {
  const button = findButtons(label)[0];
  expect(button).toBeDefined();
  await ReactTestRenderer.act(async () => {
    button.props.onPress();
  });
}

async function advance(ms: number) {
  await ReactTestRenderer.act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

async function render(element: React.ReactElement) {
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 390, height: 844 },
          insets: { top: 47, left: 0, right: 0, bottom: 34 },
        }}
      >
        {element}
      </SafeAreaProvider>,
    );
  });
}

describe('shared location tracking', () => {
  beforeEach(async () => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    jest.replaceProperty(Platform, 'OS', 'android');
    jest.spyOn(console, 'log').mockImplementation(() => undefined);
    jest.spyOn(PermissionsAndroid, 'request').mockResolvedValue('granted');
    jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(true);
    jest
      .spyOn(AppState, 'addEventListener')
      .mockImplementation((_event, listener) => {
        appStateListener = listener;
        return { remove: jest.fn() } as any;
      });
    requests = [];
    watchers = new Map();
    let nextId = 1;
    (Geolocation.getCurrentPosition as jest.Mock).mockImplementation(
      (success: Success, failure: Failure, options: GeolocationOptions) => {
        requests.push({ success, failure, options });
      },
    );
    (Geolocation.watchPosition as jest.Mock).mockImplementation(
      (success: Success, failure: Failure) => {
        const id = nextId++;
        watchers.set(id, { success, failure });
        return id;
      },
    );
    (Geolocation.clearWatch as jest.Mock).mockImplementation((id: number) => {
      watchers.delete(id);
    });
    await AsyncStorage.setItem(
      'hikar.settings.v1',
      JSON.stringify({
        ...DEFAULT_SETTINGS,
        hasCompletedOnboarding: true,
        fieldLogs: false,
      }),
    );
  });

  afterEach(async () => {
    if (tree) {
      await ReactTestRenderer.act(async () => {
        tree!.unmount();
      });
      tree = undefined;
    }
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('falls back to network location and keeps the fix across map unmounts', async () => {
    await render(<HikARScreen />);
    expect(watchers.size).toBe(1);
    expect(maps()).toHaveLength(0);

    await press('Map');
    expect(findButtons('Recenter on me')[0].props.disabled).toBe(true);
    await press('Camera');
    expect(maps()).toHaveLength(0);

    await advance(5000);
    const fallback = requests.find(r => r.options.enableHighAccuracy === false);
    expect(fallback).toBeDefined();
    await ReactTestRenderer.act(async () => {
      fallback!.success(position(37.82));
    });
    expect(maps()).toHaveLength(0);

    await press('Map');
    expect(findButtons('Recenter on me')[0].props.disabled).toBe(false);
    expect(maps()[0].props.user.latitude).toBe(37.82);

    await press('Camera');
    await ReactTestRenderer.act(async () => {
      Array.from(watchers.values())[0].success(position(37.825));
      // A late fallback must not replace a GPS fix.
      fallback!.success(position(37.82));
    });
    await press('Map');
    expect(maps()[0].props.user.latitude).toBe(37.825);
    expect(findButtons('Recenter on me')[0].props.disabled).toBe(false);
    expect(Geolocation.watchPosition).toHaveBeenCalledTimes(1);
    expect(Geolocation.clearWatch).not.toHaveBeenCalled();
  });

  function Harness({
    enabled = true,
    mockLocation = false,
  }: {
    enabled?: boolean;
    mockLocation?: boolean;
  }) {
    useLocation({ enabled, mockLocation });
    return null;
  }

  it('does not request a network fallback when GPS arrives promptly', async () => {
    await render(<Harness />);
    await ReactTestRenderer.act(async () => {
      requests[0].success(position());
    });
    await advance(30000);
    expect(requests).toHaveLength(1);
  });

  it('retries failed fallbacks and restarts tracking when returning to the foreground', async () => {
    await render(<Harness />);
    const error = { code: 2, message: 'No location provider available.' };
    await ReactTestRenderer.act(async () => {
      Array.from(watchers.values())[0].failure(error);
      requests[0].failure(error);
    });
    expect(requests[1].options.enableHighAccuracy).toBe(false);
    await ReactTestRenderer.act(async () => {
      requests[1].failure(error);
    });
    await advance(10000);
    expect(requests).toHaveLength(3);

    await ReactTestRenderer.act(async () => {
      requests[2].failure(error);
    });
    await ReactTestRenderer.act(async () => {
      appStateListener!('background');
    });
    await advance(20000);
    expect(requests).toHaveLength(3);

    await ReactTestRenderer.act(async () => {
      appStateListener!('active');
    });
    expect(Geolocation.watchPosition).toHaveBeenCalledTimes(2);
    expect(watchers.size).toBe(1);
    expect(requests.length).toBeGreaterThan(3);
  });

  it('does not leave a watcher running if unmounted while permission is pending', async () => {
    let resolvePermission!: (value: 'granted') => void;
    (PermissionsAndroid.request as jest.Mock).mockImplementation(
      () =>
        new Promise(resolve => {
          resolvePermission = resolve;
        }),
    );
    await render(<Harness />);
    await ReactTestRenderer.act(async () => {
      tree!.unmount();
    });
    tree = undefined;
    await ReactTestRenderer.act(async () => {
      resolvePermission('granted');
    });
    await advance(30000);
    expect(Geolocation.watchPosition).not.toHaveBeenCalled();
    expect(requests).toHaveLength(0);
  });

  it('uses mock location without starting real tracking', async () => {
    await render(<Harness mockLocation />);
    await advance(30000);
    expect(Geolocation.watchPosition).not.toHaveBeenCalled();
    expect(requests).toHaveLength(0);
  });
});
