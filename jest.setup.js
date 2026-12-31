jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('@react-native-clipboard/clipboard', () => ({
  setString: jest.fn(),
  getString: jest.fn(async () => ''),
}));

jest.mock('@react-native-community/geolocation', () => ({
  requestAuthorization: jest.fn(),
  getCurrentPosition: jest.fn(),
  watchPosition: jest.fn(() => 1),
  clearWatch: jest.fn(),
}));

jest.mock('react-native-view-shot', () => ({
  captureRef: jest.fn(async () => 'memory://shot.jpg'),
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(async () => false),
  shareAsync: jest.fn(async () => undefined),
}));

jest.mock('expo-sensors', () => ({
  DeviceMotion: {
    isAvailableAsync: jest.fn(async () => false),
    setUpdateInterval: jest.fn(),
    addListener: jest.fn(() => ({ remove: jest.fn() })),
  },
  Magnetometer: {
    isAvailableAsync: jest.fn(async () => false),
    setUpdateInterval: jest.fn(),
    addListener: jest.fn(() => ({ remove: jest.fn() })),
  },
}));

jest.mock('react-native-vision-camera', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    Camera: (props) => React.createElement(View, props),
    VisionCamera: {
      cameraPermissionStatus: 'authorized',
      requestCameraPermission: jest.fn(async () => true),
    },
    useCameraPermission: () => ({
      hasPermission: true,
      requestPermission: jest.fn(async () => true),
    }),
  };
});

jest.mock('@maplibre/maplibre-react-native', () => {
  const React = require('react');
  const { View } = require('react-native');
  const Passthrough = ({ children, ...props }) =>
    React.createElement(View, props, children);
  return {
    Map: Passthrough,
    Camera: Passthrough,
    Marker: Passthrough,
    GeoJSONSource: Passthrough,
    RasterSource: Passthrough,
    Layer: Passthrough,
    Images: Passthrough,
    OfflineManager: {
      getPacks: jest.fn(async () => []),
      getPack: jest.fn(),
      createPack: jest.fn(),
      deletePack: jest.fn(async () => undefined),
      addListener: jest.fn(async () => undefined),
      removeListener: jest.fn(),
      setTileCountLimit: jest.fn(),
      setProgressEventThrottle: jest.fn(),
    },
  };
});

jest.mock('expo-file-system', () => ({
  Paths: { document: { uri: 'file:///tmp/hikar-docs' } },
  File: class {
    uri;
    constructor(...parts) {
      this.uri = parts
        .map((part) => (typeof part === 'string' ? part : part?.uri ?? ''))
        .filter(Boolean)
        .join('/');
    }
    write = jest.fn(async () => undefined);
  },
}));

jest.mock('react-native-svg', () => {
  const React = require('react');
  const { View } = require('react-native');
  const Passthrough = ({ children, ...props }) =>
    React.createElement(View, props, children);
  return {
    __esModule: true,
    default: Passthrough,
    Svg: Passthrough,
    Path: Passthrough,
    Circle: Passthrough,
    Rect: Passthrough,
    Line: Passthrough,
    Polyline: Passthrough,
    Polygon: Passthrough,
    Defs: Passthrough,
    LinearGradient: Passthrough,
    Stop: Passthrough,
  };
});
