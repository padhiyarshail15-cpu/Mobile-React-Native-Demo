const { createJestConfig } = require('@repo/config-jest');

module.exports = createJestConfig({
  displayName: 'mobile',
  // Overriding moduleNameMapper replaces the shared one, so the "~" alias is repeated.
  // Jest does not transform .mjs, so lucide is loaded from its CommonJS build.
  moduleNameMapper: {
    '^~/(.*)$': '<rootDir>/src/$1',
    '^lucide-react-native$':
      '<rootDir>/node_modules/lucide-react-native/dist/cjs/lucide-react-native.js',
  },
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|@react-native-async-storage|@react-navigation|react-native-screens|react-native-svg)/)',
  ],
});
