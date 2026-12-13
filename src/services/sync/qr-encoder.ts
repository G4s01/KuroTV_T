/**
 * Pure TypeScript ISO/IEC 18004 QR Code Matrix Generator (Byte mode, ECC Level M, Versions 1-14).
 * Zero Node dependencies, 100% Hermes-compatible for React Native / Android TV SVG rendering.
 */

export interface QrMatrix {
  size: number;
  version: number;
  modules: boolean[][];
  toSvgPath: (margin?: number, cellSize?: number) => string;
}

// [totalDataCodewords, group1Blocks, group1DataPerBlock, group2Blocks, group2DataPerBlock, ecPerBlock]
const EC_M_TABLE: readonly [number, number, number, number, number, number][] = [
  [0, 0, 0, 0, 0, 0], // placeholder index 0
  [16, 1, 16, 0, 0, 10], // V1
  [28, 1, 28, 0, 0, 16], // V2
  [44, 1, 44, 0, 0, 26], // V3
  [64, 2, 32, 0, 0, 18], // V4
  [86, 2, 43, 0, 0, 24], // V5
  [108, 4, 27, 0, 0, 16], // V6
  [124, 4, 31, 0, 0, 18], // V7
  [154, 2, 38, 2, 39, 22], // V8
  [182, 3, 36, 2, 37, 22], // V9
  [216, 4, 43, 1, 44, 26], // V10
  [254, 1, 50, 4, 51, 30], // V11
  [290, 6, 36, 2, 37, 22], // V12
  [334, 8, 37, 1, 38, 22], // V13
  [365, 4, 40, 5, 41, 24], // V14
];

const ALIGNMENT_CENTERS: readonly number[][] = [
  [], // 0
  [], // V1
  [6, 18], // V2
  [6, 22], // V3
  [6, 26], // V4
  [6, 30], // V5
  [6, 34], // V6
  [6, 22, 38], // V7
  [6, 24, 42], // V8
  [6, 26, 46], // V9
  [6, 28, 50], // V10
  [6, 30, 54], // V11
  [6, 32, 58], // V12
  [6, 34, 62], // V13
  [6, 26, 46, 66], // V14
];

// GF(256) with primitive polynomial 0x11d (285)
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) {
      x ^= 0x11d;
    }
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function getGeneratorPoly(ecLength: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < ecLength; i++) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function computeReedSolomon(data: Uint8Array, ecLength: number): Uint8Array {
  const gen = getGeneratorPoly(ecLength);
  const res = new Uint8Array(data.length + ecLength);
  res.set(data, 0);

  for (let i = 0; i < data.length; i++) {
    const factor = res[i];
    if (factor !== 0) {
      for (let j = 0; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], factor);
      }
    }
  }

  return res.slice(data.length);
}

function encodeUtf8Bytes(input: string): number[] {
  const bytes: number[] = [];
  for (let i = 0; i < input.length; i++) {
    let code = input.charCodeAt(i);
    if (code < 0x80) {
      bytes.push(code);
    } else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < input.length) {
      const next = input.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        code = 0x10000 + ((code - 0xd800) << 10) + (next - 0xdc00);
        i++;
        bytes.push(
          0xf0 | (code >> 18),
          0x80 | ((code >> 12) & 0x3f),
          0x80 | ((code >> 6) & 0x3f),
          0x80 | (code & 0x3f)
        );
      } else {
        bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
      }
    } else {
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    }
  }
  return bytes;
}

function selectVersion(byteLength: number): number {
  for (let v = 1; v < EC_M_TABLE.length; v++) {
    const totalDataBytes = EC_M_TABLE[v][0];
    const headerBits = 4 + (v >= 10 ? 16 : 8);
    const maxBytes = Math.floor((totalDataBytes * 8 - headerBits) / 8);
    if (byteLength <= maxBytes) {
      return v;
    }
  }
  return EC_M_TABLE.length - 1;
}

function buildDataCodewords(bytes: number[], version: number): Uint8Array {
  const totalDataBytes = EC_M_TABLE[version][0];
  const countBits = version >= 10 ? 16 : 8;
  const maxBytes = Math.floor((totalDataBytes * 8 - (4 + countBits)) / 8);
  const payload = bytes.length > maxBytes ? bytes.slice(0, maxBytes) : bytes;

  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >> i) & 1);
    }
  };

  // Byte mode indicator: 0100
  pushBits(0b0100, 4);
  pushBits(payload.length, countBits);
  for (const b of payload) {
    pushBits(b, 8);
  }

  const totalBits = totalDataBytes * 8;
  const terminatorLen = Math.min(4, totalBits - bits.length);
  for (let i = 0; i < terminatorLen; i++) {
    bits.push(0);
  }
  while (bits.length % 8 !== 0) {
    bits.push(0);
  }

  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (bits.length < totalBits) {
    pushBits(padBytes[padIdx % 2], 8);
    padIdx++;
  }

  const codewords = new Uint8Array(totalDataBytes);
  for (let i = 0; i < totalDataBytes; i++) {
    let val = 0;
    for (let b = 0; b < 8; b++) {
      val = (val << 1) | bits[i * 8 + b];
    }
    codewords[i] = val;
  }
  return codewords;
}

function interleaveCodewords(dataCodewords: Uint8Array, version: number): number[] {
  const [, g1Count, g1Len, g2Count, g2Len, ecPerBlock] = EC_M_TABLE[version];
  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];

  let offset = 0;
  for (let i = 0; i < g1Count; i++) {
    const block = dataCodewords.slice(offset, offset + g1Len);
    offset += g1Len;
    dataBlocks.push(block);
    ecBlocks.push(computeReedSolomon(block, ecPerBlock));
  }
  for (let i = 0; i < g2Count; i++) {
    const block = dataCodewords.slice(offset, offset + g2Len);
    offset += g2Len;
    dataBlocks.push(block);
    ecBlocks.push(computeReedSolomon(block, ecPerBlock));
  }

  const result: number[] = [];
  const maxDataLen = Math.max(g1Len, g2Len);
  for (let col = 0; col < maxDataLen; col++) {
    for (const block of dataBlocks) {
      if (col < block.length) {
        result.push(block[col]);
      }
    }
  }
  for (let col = 0; col < ecPerBlock; col++) {
    for (const ec of ecBlocks) {
      result.push(ec[col]);
    }
  }
  return result;
}

function placeFunctionPatterns(version: number): {
  modules: boolean[][];
  isFunction: boolean[][];
  size: number;
} {
  const size = 21 + (version - 1) * 4;
  const modules: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  const isFunction: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const setFn = (r: number, c: number, val: boolean) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      modules[r][c] = val;
      isFunction[r][c] = true;
    }
  };

  // Finder patterns + 1-module white separator
  const drawFinder = (top: number, left: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = top + r;
        const cc = left + c;
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
        if (r === -1 || r === 7 || c === -1 || c === 7) {
          setFn(rr, cc, false);
        } else {
          const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
          const isCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          setFn(rr, cc, isBorder || isCenter);
        }
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    const bit = i % 2 === 0;
    setFn(6, i, bit);
    setFn(i, 6, bit);
  }

  // Alignment patterns
  const centers = ALIGNMENT_CENTERS[version] || [];
  for (const rCenter of centers) {
    for (const cCenter of centers) {
      const overlapsFinder =
        (rCenter <= 8 && cCenter <= 8) ||
        (rCenter <= 8 && cCenter >= size - 9) ||
        (rCenter >= size - 9 && cCenter <= 8);
      if (overlapsFinder) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dist = Math.max(Math.abs(dr), Math.abs(dc));
          setFn(rCenter + dr, cCenter + dc, dist === 0 || dist === 2);
        }
      }
    }
  }

  // Dark module
  setFn(4 * version + 9, 8, true);

  // Reserve format info areas
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) {
      isFunction[8][i] = true;
      isFunction[i][8] = true;
    }
  }
  for (let i = 0; i < 8; i++) {
    isFunction[8][size - 1 - i] = true;
    if (i < 7) {
      isFunction[size - 1 - i][8] = true;
    }
  }

  // Version info areas (version >= 7)
  if (version >= 7) {
    let rem = version;
    for (let i = 0; i < 12; i++) {
      rem = (rem << 1) ^ ((rem >> 11) * 0x1f25);
    }
    const versionBits = (version << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const bit = ((versionBits >> i) & 1) === 1;
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      setFn(a, b, bit);
      setFn(b, a, bit);
    }
  }

  return { modules, isFunction, size };
}

function drawCodewords(
  modules: boolean[][],
  isFunction: boolean[][],
  size: number,
  allCodewords: number[]
): void {
  const totalBits = allCodewords.length * 8;
  let bitIndex = 0;
  let upward = true;

  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      const row = upward ? size - 1 - vert : vert;
      for (let j = 0; j < 2; j++) {
        const col = right - j;
        if (!isFunction[row][col]) {
          let bit = false;
          if (bitIndex < totalBits) {
            const cw = allCodewords[bitIndex >> 3];
            bit = ((cw >> (7 - (bitIndex & 7))) & 1) === 1;
            bitIndex++;
          }
          modules[row][col] = bit;
        }
      }
    }
    upward = !upward;
  }
}

function shouldInvertMask(mask: number, r: number, c: number): boolean {
  switch (mask) {
    case 0:
      return (r + c) % 2 === 0;
    case 1:
      return r % 2 === 0;
    case 2:
      return c % 3 === 0;
    case 3:
      return (r + c) % 3 === 0;
    case 4:
      return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5:
      return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6:
      return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7:
      return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    default:
      return false;
  }
}

function writeFormatBits(modules: boolean[][], size: number, mask: number): void {
  // Error correction level M = 0b00
  const data = (0b00 << 3) | mask;
  let rem = data;
  for (let i = 0; i < 10; i++) {
    rem = (rem << 1) ^ ((rem >> 9) * 0x537);
  }
  const bits = ((data << 10) | rem) ^ 0x5412;

  for (let i = 0; i <= 5; i++) {
    modules[8][i] = ((bits >> (14 - i)) & 1) === 1;
  }
  modules[8][7] = ((bits >> 8) & 1) === 1;
  modules[8][8] = ((bits >> 7) & 1) === 1;
  modules[7][8] = ((bits >> 6) & 1) === 1;
  for (let i = 0; i <= 5; i++) {
    modules[5 - i][8] = ((bits >> (5 - i)) & 1) === 1;
  }

  for (let i = 0; i <= 6; i++) {
    modules[size - 1 - i][8] = ((bits >> (14 - i)) & 1) === 1;
  }
  for (let i = 0; i <= 7; i++) {
    modules[8][size - 8 + i] = ((bits >> (7 - i)) & 1) === 1;
  }
}

function computePenaltyScore(modules: boolean[][], size: number): number {
  let score = 0;

  // N1: 5+ consecutive same-color modules in row/col
  const evalLine = (getBit: (idx: number) => boolean) => {
    let runColor = getBit(0);
    let runLen = 1;
    for (let i = 1; i < size; i++) {
      const b = getBit(i);
      if (b === runColor) {
        runLen++;
      } else {
        if (runLen >= 5) score += 3 + (runLen - 5);
        runColor = b;
        runLen = 1;
      }
    }
    if (runLen >= 5) score += 3 + (runLen - 5);
  };

  for (let r = 0; r < size; r++) {
    evalLine((c) => modules[r][c]);
  }
  for (let c = 0; c < size; c++) {
    evalLine((r) => modules[r][c]);
  }

  // N2: 2x2 same-color blocks
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const b = modules[r][c];
      if (
        b === modules[r][c + 1] &&
        b === modules[r + 1][c] &&
        b === modules[r + 1][c + 1]
      ) {
        score += 3;
      }
    }
  }

  // N3: finder-like 1:1:3:1:1 patterns (with 4 light modules before or after)
  const checkFinderPattern = (getBit: (idx: number) => boolean) => {
    for (let i = 0; i <= size - 11; i++) {
      const p1 =
        getBit(i) &&
        !getBit(i + 1) &&
        getBit(i + 2) &&
        getBit(i + 3) &&
        getBit(i + 4) &&
        !getBit(i + 5) &&
        getBit(i + 6) &&
        !getBit(i + 7) &&
        !getBit(i + 8) &&
        !getBit(i + 9) &&
        !getBit(i + 10);
      const p2 =
        !getBit(i) &&
        !getBit(i + 1) &&
        !getBit(i + 2) &&
        !getBit(i + 3) &&
        getBit(i + 4) &&
        !getBit(i + 5) &&
        getBit(i + 6) &&
        getBit(i + 7) &&
        getBit(i + 8) &&
        !getBit(i + 9) &&
        getBit(i + 10);
      if (p1 || p2) score += 40;
    }
  };

  for (let r = 0; r < size; r++) {
    checkFinderPattern((c) => modules[r][c]);
  }
  for (let c = 0; c < size; c++) {
    checkFinderPattern((r) => modules[r][c]);
  }

  // N4: dark ratio deviation from 50%
  let darkCount = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (modules[r][c]) darkCount++;
    }
  }
  const percent = (darkCount * 100) / (size * size);
  const prev5 = Math.abs(Math.floor(percent / 5) * 5 - 50) / 5;
  const next5 = Math.abs(Math.ceil(percent / 5) * 5 - 50) / 5;
  score += Math.min(prev5, next5) * 10;

  return score;
}

export function encodeQrCode(text: string): QrMatrix {
  const bytes = encodeUtf8Bytes(text || 'kurosync');
  const version = selectVersion(bytes.length);
  const dataCodewords = buildDataCodewords(bytes, version);
  const allCodewords = interleaveCodewords(dataCodewords, version);
  const { modules: baseModules, isFunction, size } = placeFunctionPatterns(version);

  drawCodewords(baseModules, isFunction, size, allCodewords);

  let bestMask = 0;
  let bestScore = Infinity;
  let bestModules = baseModules;

  for (let mask = 0; mask < 8; mask++) {
    const candidate = baseModules.map((row, r) =>
      row.map((val, c) => (isFunction[r][c] ? val : shouldInvertMask(mask, r, c) ? !val : val))
    );
    writeFormatBits(candidate, size, mask);
    const score = computePenaltyScore(candidate, size);
    if (score < bestScore) {
      bestScore = score;
      bestMask = mask;
      bestModules = candidate;
    }
  }

  void bestMask;

  return {
    size,
    version,
    modules: bestModules,
    toSvgPath: (margin = 3, cellSize = 10) => {
      const parts: string[] = [];
      for (let r = 0; r < size; r++) {
        let c = 0;
        while (c < size) {
          if (!bestModules[r][c]) {
            c++;
            continue;
          }
          const startC = c;
          while (c < size && bestModules[r][c]) {
            c++;
          }
          const runWidth = (c - startC) * cellSize;
          const x = (startC + margin) * cellSize;
          const y = (r + margin) * cellSize;
          parts.push(`M${x} ${y}h${runWidth}v${cellSize}h-${runWidth}Z`);
        }
      }
      return parts.join('');
    },
  };
}
