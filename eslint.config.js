// https://docs.expo.dev/guides/using-eslint/
const expo = require('eslint-config-expo/flat');

module.exports = [
  ...expo,
  {
    ignores: ['dist/*', '.expo/*', 'node_modules/*'],
  },
];

