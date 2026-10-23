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

  // Handle react-native-mmkv mock in test environment
  if (specifier === 'react-native-mmkv') {
    return {
      shortCircuit: true,
      url: pathToFileURL(fsResolve(BASE_DIR, 'scripts/mocks/react-native-mmkv.mjs')).href,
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

