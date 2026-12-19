/** @type {import('expo/config').ExpoConfig} */
const path = require('path');

// Expo SDK 58: babel-preset-expo already includes react-native-reanimated/plugin.
// reactCompiler is enabled via app.json experiments.

module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
  };
};
