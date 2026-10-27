import { resolve as fsResolve } from 'node:path';
import { statSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const BASE_DIR = process.cwd();

function isFile(p) {
  try {
    return existsSync(p) && statSync(p).isFile();
  } catch {
    return false;
  }
}

export async function resolve(specifier, context, nextResolve) {
  let target = specifier;

  // Handle mocks in test environment
  const mocks = {
    'react-native-mmkv': 'scripts/mocks/react-native-mmkv.mjs',
    'expo-constants': 'scripts/mocks/expo-constants.mjs',
    'expo-file-system': 'scripts/mocks/expo-file-system.mjs',
    'expo-file-system/legacy': 'scripts/mocks/expo-file-system.mjs',
    'expo-intent-launcher': 'scripts/mocks/expo-intent-launcher.mjs',
    'react-native': 'scripts/mocks/react-native.mjs',
    'react-native-svg': 'scripts/mocks/react-native-svg.mjs',
    'react-tv-space-navigation': 'scripts/mocks/react-tv-space-navigation.mjs',
  };

  if (specifier in mocks) {
    return {
      shortCircuit: true,
      url: pathToFileURL(fsResolve(BASE_DIR, mocks[specifier])).href,
    };
  }

  // Handle @/ alias
  if (target.startsWith('@/')) {
    target = fsResolve(BASE_DIR, 'src', target.substring(2));
  } else if (target.startsWith('.') && context.parentURL) {
    const parentPath = new URL(context.parentURL).pathname;
    const parentDir = fsResolve(parentPath, '..');
    target = fsResolve(parentDir, target);
  }

  // Check candidates for file resolution
  const candidates = [
    target,
    `${target}.ts`,
    `${target}.tsx`,
    `${target}.js`,
    `${target}/index.ts`,
    `${target}/index.tsx`,
    `${target}/index.js`,
  ];

  for (const candidate of candidates) {
    if (isFile(candidate)) {
      return {
        shortCircuit: true,
        url: pathToFileURL(candidate).href,
      };
    }
  }

  return nextResolve(specifier, context);
}

