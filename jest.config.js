module.exports = {
  preset: 'react-native',
  setupFiles: ['./jest.setup.js'],
  transformIgnorePatterns: [
    'node_modules/(?!(react-native|@react-native|@react-native-community|react-native-vision-camera|react-native-svg|@maplibre|expo|expo-sensors|expo-modules-core)/)',
  ],
};
