const { getDefaultConfig } = require('expo/metro-config');
const { withUnistylesConfig } = require('react-native-unistyles/metro');
const path = require('path');

const config = getDefaultConfig(__dirname);

// Route cheerio to its browser-safe distribution to prevent loading Node-specific built-ins (node:stream, undici)
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === 'cheerio') {
    return {
      filePath: path.resolve(__dirname, 'node_modules/cheerio/dist/browser/index.js'),
      type: 'sourceFile',
    };
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = withUnistylesConfig(config);

