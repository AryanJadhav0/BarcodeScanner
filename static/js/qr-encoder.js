(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.CodeMarkQR = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const EC_LEVELS = { L: 1, M: 0, Q: 3, H: 2 };
  const EC_TABLE_OFFSET = { L: 0, M: 1, Q: 2, H: 3 };

  const RS_BLOCK_TABLE = [
    [1,26,19],[1,26,16],[1,26,13],[1,26,9],
    [1,44,34],[1,44,28],[1,44,22],[1,44,16],
    [1,70,55],[1,70,44],[2,35,17],[2,35,13],
    [1,100,80],[2,50,32],[2,50,24],[4,25,9],
    [1,134,108],[2,67,43],[2,33,15,2,34,16],[2,33,11,2,34,12],
    [2,86,68],[4,43,27],[4,43,19],[4,43,15],
    [2,98,78],[4,49,31],[2,32,14,4,33,15],[4,39,13,1,40,14],
    [2,121,97],[2,60,38,2,61,39],[4,40,18,2,41,19],[4,40,14,2,41,15],
    [2,146,116],[3,58,36,2,59,37],[4,36,16,4,37,17],[4,36,12,4,37,13],
    [2,86,68,2,87,69],[4,69,43,1,70,44],[6,43,19,2,44,20],[6,43,15,2,44,16],
    [4,101,81],[1,80,50,4,81,51],[4,50,22,4,51,23],[3,36,12,8,37,13],
    [2,116,92,2,117,93],[6,58,36,2,59,37],[4,46,20,6,47,21],[7,42,14,4,43,15],
    [4,133,107],[8,59,37,1,60,38],[8,44,20,4,45,21],[12,33,11,4,34,12],
    [3,145,115,1,146,116],[4,64,40,5,65,41],[11,36,16,5,37,17],[11,36,12,5,37,13],
    [5,109,87,1,110,88],[5,65,41,5,66,42],[5,54,24,7,55,25],[11,36,12,7,37,13],
    [5,122,98,1,123,99],[7,73,45,3,74,46],[15,43,19,2,44,20],[3,45,15,13,46,16],
    [1,135,107,5,136,108],[10,74,46,1,75,47],[1,50,22,15,51,23],[2,42,14,17,43,15],
    [5,150,120,1,151,121],[9,69,43,4,70,44],[17,50,22,1,51,23],[2,42,14,19,43,15],
    [3,141,113,4,142,114],[3,70,44,11,71,45],[17,47,21,4,48,22],[9,39,13,16,40,14],
    [3,135,107,5,136,108],[3,67,41,13,68,42],[15,54,24,5,55,25],[15,43,15,10,44,16],
    [4,144,116,4,145,117],[17,68,42],[17,50,22,6,51,23],[19,46,16,6,47,17],
    [2,139,111,7,140,112],[17,74,46],[7,54,24,16,55,25],[34,37,13],
    [4,151,121,5,152,122],[4,75,47,14,76,48],[11,54,24,14,55,25],[16,45,15,14,46,16],
    [6,147,117,4,148,118],[6,73,45,14,74,46],[11,54,24,16,55,25],[30,46,16,2,47,17],
    [8,132,106,4,133,107],[8,75,47,13,76,48],[7,54,24,22,55,25],[22,45,15,13,46,16],
    [10,142,114,2,143,115],[19,74,46,4,75,47],[28,50,22,6,51,23],[33,46,16,4,47,17],
    [8,152,122,4,153,123],[22,73,45,3,74,46],[8,53,23,26,54,24],[12,45,15,28,46,16],
    [3,147,117,10,148,118],[3,73,45,23,74,46],[4,54,24,31,55,25],[11,45,15,31,46,16],
    [7,146,116,7,147,117],[21,73,45,7,74,46],[1,53,23,37,54,24],[19,45,15,26,46,16],
    [5,145,115,10,146,116],[19,75,47,10,76,48],[15,54,24,25,55,25],[23,45,15,25,46,16],
    [13,145,115,3,146,116],[2,74,46,29,75,47],[42,54,24,1,55,25],[23,45,15,28,46,16],
    [17,145,115],[10,74,46,23,75,47],[10,54,24,35,55,25],[19,45,15,35,46,16],
    [17,145,115,1,146,116],[14,74,46,21,75,47],[29,54,24,19,55,25],[11,45,15,46,46,16],
    [13,145,115,6,146,116],[14,74,46,23,75,47],[44,54,24,7,55,25],[59,46,16,1,47,17],
    [12,151,121,7,152,122],[12,75,47,26,76,48],[39,54,24,14,55,25],[22,45,15,41,46,16],
    [6,151,121,14,152,122],[6,75,47,34,76,48],[46,54,24,10,55,25],[2,45,15,64,46,16],
    [17,152,122,4,153,123],[29,74,46,14,75,47],[49,54,24,10,55,25],[24,45,15,46,46,16],
    [4,152,122,18,153,123],[13,74,46,32,75,47],[48,54,24,14,55,25],[42,45,15,32,46,16],
    [20,147,117,4,148,118],[40,75,47,7,76,48],[43,54,24,22,55,25],[10,45,15,67,46,16],
    [19,148,118,6,149,119],[18,75,47,31,76,48],[34,54,24,34,55,25],[20,45,15,61,46,16]
  ];

  const PATTERN_POSITION_TABLE = [
    [],[6,18],[6,22],[6,26],[6,30],[6,34],[6,22,38],[6,24,42],[6,26,46],[6,28,50],
    [6,30,54],[6,32,58],[6,34,62],[6,26,46,66],[6,26,48,70],[6,26,50,74],[6,30,54,78],
    [6,30,56,82],[6,30,58,86],[6,34,62,90],[6,28,50,72,94],[6,26,50,74,98],[6,30,54,78,102],
    [6,28,54,80,106],[6,32,58,84,110],[6,30,58,86,114],[6,34,62,90,118],[6,26,50,74,98,122],
    [6,30,54,78,102,126],[6,26,52,78,104,130],[6,30,56,82,108,134],[6,34,60,86,112,138],
    [6,30,58,86,114,142],[6,34,62,90,118,146],[6,30,54,78,102,126,150],[6,24,50,76,102,128,154],
    [6,28,54,80,106,132,158],[6,32,58,84,110,136,162],[6,26,54,82,110,138,166],[6,30,58,86,114,142,170]
  ];

  const EXP_TABLE = new Array(256);
  const LOG_TABLE = new Array(256);
  for (let i = 0; i < 8; i++) EXP_TABLE[i] = 1 << i;
  for (let i = 8; i < 256; i++) {
    EXP_TABLE[i] = EXP_TABLE[i - 4] ^ EXP_TABLE[i - 5] ^ EXP_TABLE[i - 6] ^ EXP_TABLE[i - 8];
  }
  for (let i = 0; i < 255; i++) LOG_TABLE[EXP_TABLE[i]] = i;

  function glog(n) {
    if (n < 1) throw new Error("glog(" + n + ")");
    return LOG_TABLE[n];
  }

  function gexp(n) {
    while (n < 0) n += 255;
    while (n >= 256) n -= 255;
    return EXP_TABLE[n];
  }

  class Polynomial {
    constructor(nums, shift) {
      let offset = 0;
      while (offset < nums.length && nums[offset] === 0) offset++;
      this.num = new Array(nums.length - offset + shift);
      for (let i = 0; i < nums.length - offset; i++) this.num[i] = nums[i + offset];
      for (let i = nums.length - offset; i < this.num.length; i++) this.num[i] = 0;
    }
    get(i) { return this.num[i]; }
    get length() { return this.num.length; }
    multiply(e) {
      const num = new Array(this.length + e.length - 1).fill(0);
      for (let i = 0; i < this.length; i++) {
        for (let j = 0; j < e.length; j++) {
          num[i + j] ^= gexp(glog(this.get(i)) + glog(e.get(j)));
        }
      }
      return new Polynomial(num, 0);
    }
    mod(e) {
      if (this.length - e.length < 0) return this;
      const ratio = glog(this.get(0)) - glog(e.get(0));
      const num = this.num.slice();
      for (let i = 0; i < e.length; i++) {
        num[i] ^= gexp(glog(e.get(i)) + ratio);
      }
      return new Polynomial(num, 0).mod(e);
    }
  }

  const EC_POLY_CACHE = {};
  function getErrorCorrectPolynomial(ecLength) {
    if (EC_POLY_CACHE[ecLength]) return EC_POLY_CACHE[ecLength];
    let a = new Polynomial([1], 0);
    for (let i = 0; i < ecLength; i++) {
      a = a.multiply(new Polynomial([1, gexp(i)], 0));
    }
    EC_POLY_CACHE[ecLength] = a;
    return a;
  }

  function getRSBlocks(version, level) {
    const spec = RS_BLOCK_TABLE[(version - 1) * 4 + EC_TABLE_OFFSET[level]];
    const list = [];
    for (let i = 0; i < spec.length; i += 3) {
      const count = spec[i];
      const totalCount = spec[i + 1];
      const dataCount = spec[i + 2];
      for (let j = 0; j < count; j++) {
        list.push({ totalCount, dataCount });
      }
    }
    return list;
  }

  function getBCHDigit(data) {
    let digit = 0;
    while (data !== 0) {
      digit++;
      data >>>= 1;
    }
    return digit;
  }

  function getBCHTypeInfo(data) {
    const G15 = (1 << 10) | (1 << 8) | (1 << 5) | (1 << 4) | (1 << 2) | (1 << 1) | 1;
    const G15_MASK = (1 << 14) | (1 << 12) | (1 << 10) | (1 << 4) | (1 << 1);
    let d = data << 10;
    while (getBCHDigit(d) - getBCHDigit(G15) >= 0) {
      d ^= G15 << (getBCHDigit(d) - getBCHDigit(G15));
    }
    return ((data << 10) | d) ^ G15_MASK;
  }

  function getBCHTypeNumber(data) {
    const G18 = (1 << 12) | (1 << 11) | (1 << 10) | (1 << 9) | (1 << 8) | (1 << 5) | (1 << 2) | 1;
    let d = data << 12;
    while (getBCHDigit(d) - getBCHDigit(G18) >= 0) {
      d ^= G18 << (getBCHDigit(d) - getBCHDigit(G18));
    }
    return (data << 12) | d;
  }

  function getMaskFn(pattern) {
    switch (pattern) {
      case 0: return (i, j) => (i + j) % 2 === 0;
      case 1: return (i) => i % 2 === 0;
      case 2: return (_, j) => j % 3 === 0;
      case 3: return (i, j) => (i + j) % 3 === 0;
      case 4: return (i, j) => (Math.floor(i / 2) + Math.floor(j / 3)) % 2 === 0;
      case 5: return (i, j) => ((i * j) % 2) + ((i * j) % 3) === 0;
      case 6: return (i, j) => (((i * j) % 2) + ((i * j) % 3)) % 2 === 0;
      case 7: return (i, j) => (((i * j) % 3) + ((i + j) % 2)) % 2 === 0;
      default: throw new Error("Invalid mask pattern");
    }
  }

  function utf8Bytes(str) {
    if (typeof TextEncoder !== "undefined") {
      return Array.from(new TextEncoder().encode(str));
    }
    const bytes = [];
    for (let i = 0; i < str.length; i++) {
      let code = str.charCodeAt(i);
      if (code < 0x80) {
        bytes.push(code);
      } else if (code < 0x800) {
        bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
      } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < str.length) {
        const next = str.charCodeAt(++i);
        code = 0x10000 + ((code - 0xd800) << 10) + (next - 0xdc00);
        bytes.push(
          0xf0 | (code >> 18),
          0x80 | ((code >> 12) & 0x3f),
          0x80 | ((code >> 6) & 0x3f),
          0x80 | (code & 0x3f)
        );
      } else {
        bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
      }
    }
    return bytes;
  }

  function chooseVersion(byteLen, level) {
    for (let version = 1; version <= 40; version++) {
      const blocks = getRSBlocks(version, level);
      let capacityBytes = 0;
      for (const b of blocks) capacityBytes += b.dataCount;
      const lengthBits = version < 10 ? 8 : 16;
      const requiredBits = 4 + lengthBits + byteLen * 8;
      if (requiredBits <= capacityBytes * 8) return version;
    }
    throw new Error("code length overflow");
  }

  function createData(version, level, bytes) {
    const rsBlocks = getRSBlocks(version, level);
    const buffer = [];
    let bitLen = 0;

    function put(num, len) {
      for (let i = 0; i < len; i++) {
        const bit = ((num >>> (len - i - 1)) & 1) === 1;
        const idx = Math.floor(bitLen / 8);
        if (buffer.length <= idx) buffer.push(0);
        if (bit) buffer[idx] |= 0x80 >>> (bitLen % 8);
        bitLen++;
      }
    }

    // 8-bit byte mode indicator: 0100
    put(4, 4);
    put(bytes.length, version < 10 ? 8 : 16);
    for (const b of bytes) put(b, 8);

    let totalDataCount = 0;
    for (const b of rsBlocks) totalDataCount += b.dataCount;
    if (bitLen > totalDataCount * 8) throw new Error("code length overflow");

    if (bitLen + 4 <= totalDataCount * 8) put(0, 4);
    while (bitLen % 8 !== 0) put(0, 1);

    let padToggle = true;
    while (buffer.length < totalDataCount) {
      put(padToggle ? 0xec : 0x11, 8);
      padToggle = !padToggle;
    }

    let offset = 0;
    let maxDc = 0;
    let maxEc = 0;
    const dcdata = [];
    const ecdata = [];

    for (const block of rsBlocks) {
      const dcCount = block.dataCount;
      const ecCount = block.totalCount - dcCount;
      if (dcCount > maxDc) maxDc = dcCount;
      if (ecCount > maxEc) maxEc = ecCount;

      const dc = buffer.slice(offset, offset + dcCount);
      offset += dcCount;
      dcdata.push(dc);

      const rsPoly = getErrorCorrectPolynomial(ecCount);
      const rawPoly = new Polynomial(dc, rsPoly.length - 1);
      const modPoly = rawPoly.mod(rsPoly);
      const ec = new Array(rsPoly.length - 1).fill(0);
      for (let i = 0; i < ec.length; i++) {
        const modIndex = i + modPoly.length - ec.length;
        ec[i] = modIndex >= 0 ? modPoly.get(modIndex) : 0;
      }
      ecdata.push(ec);
    }

    const totalCodeCount = rsBlocks.reduce((acc, b) => acc + b.totalCount, 0);
    const out = new Array(totalCodeCount);
    let idx = 0;
    for (let i = 0; i < maxDc; i++) {
      for (let r = 0; r < rsBlocks.length; r++) {
        if (i < dcdata[r].length) out[idx++] = dcdata[r][i];
      }
    }
    for (let i = 0; i < maxEc; i++) {
      for (let r = 0; r < rsBlocks.length; r++) {
        if (i < ecdata[r].length) out[idx++] = ecdata[r][i];
      }
    }
    return out;
  }

  function buildMatrix(version, level, data, maskPattern, test) {
    const count = version * 4 + 17;
    const modules = Array.from({ length: count }, () => new Array(count).fill(null));

    function setupFinder(row, col) {
      for (let r = -1; r <= 7; r++) {
        if (row + r <= -1 || count <= row + r) continue;
        for (let c = -1; c <= 7; c++) {
          if (col + c <= -1 || count <= col + c) continue;
          const dark =
            (0 <= r && r <= 6 && (c === 0 || c === 6)) ||
            (0 <= c && c <= 6 && (r === 0 || r === 6)) ||
            (2 <= r && r <= 4 && 2 <= c && c <= 4);
          modules[row + r][col + c] = dark;
        }
      }
    }

    setupFinder(0, 0);
    setupFinder(count - 7, 0);
    setupFinder(0, count - 7);

    // Alignment patterns
    const pos = PATTERN_POSITION_TABLE[version - 1];
    for (let i = 0; i < pos.length; i++) {
      for (let j = 0; j < pos.length; j++) {
        const row = pos[i];
        const col = pos[j];
        if (modules[row][col] !== null) continue;
        for (let r = -2; r <= 2; r++) {
          for (let c = -2; c <= 2; c++) {
            modules[row + r][col + c] =
              r === -2 || r === 2 || c === -2 || c === 2 || (r === 0 && c === 0);
          }
        }
      }
    }

    // Timing patterns
    for (let r = 8; r < count - 8; r++) {
      if (modules[r][6] === null) modules[r][6] = r % 2 === 0;
    }
    for (let c = 8; c < count - 8; c++) {
      if (modules[6][c] === null) modules[6][c] = c % 2 === 0;
    }

    // Format info
    const bits = getBCHTypeInfo((EC_LEVELS[level] << 3) | maskPattern);
    for (let i = 0; i < 15; i++) {
      const mod = !test && ((bits >> i) & 1) === 1;
      if (i < 6) modules[i][8] = mod;
      else if (i < 8) modules[i + 1][8] = mod;
      else modules[count - 15 + i][8] = mod;

      if (i < 8) modules[8][count - i - 1] = mod;
      else if (i < 9) modules[8][15 - i] = mod;
      else modules[8][15 - i - 1] = mod;
    }
    modules[count - 8][8] = !test;

    // Version info
    if (version >= 7) {
      const vbits = getBCHTypeNumber(version);
      for (let i = 0; i < 18; i++) {
        const mod = !test && ((vbits >> i) & 1) === 1;
        modules[Math.floor(i / 3)][(i % 3) + count - 8 - 3] = mod;
        modules[(i % 3) + count - 8 - 3][Math.floor(i / 3)] = mod;
      }
    }

    // Map data
    const maskFn = getMaskFn(maskPattern);
    let inc = -1;
    let row = count - 1;
    let bitIndex = 7;
    let byteIndex = 0;

    for (let col = count - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      while (true) {
        for (let c = 0; c < 2; c++) {
          if (modules[row][col - c] === null) {
            let dark = false;
            if (byteIndex < data.length) {
              dark = ((data[byteIndex] >>> bitIndex) & 1) === 1;
            }
            if (maskFn(row, col - c)) dark = !dark;
            modules[row][col - c] = dark;
            bitIndex--;
            if (bitIndex === -1) {
              byteIndex++;
              bitIndex = 7;
            }
          }
        }
        row += inc;
        if (row < 0 || count <= row) {
          row -= inc;
          inc = -inc;
          break;
        }
      }
    }

    return modules;
  }

  function penaltyScore(modules) {
    const count = modules.length;
    let lost = 0;

    // Level 1: adjacent same-color runs
    for (let row = 0; row < count; row++) {
      for (let col = 0; col < count; col++) {
        let same = 0;
        const dark = modules[row][col];
        for (let r = -1; r <= 1; r++) {
          if (row + r < 0 || count <= row + r) continue;
          for (let c = -1; c <= 1; c++) {
            if (col + c < 0 || count <= col + c) continue;
            if (r === 0 && c === 0) continue;
            if (dark === modules[row + r][col + c]) same++;
          }
        }
        if (same > 5) lost += 3 + same - 5;
      }
    }

    // Level 2: 2x2 blocks
    for (let row = 0; row < count - 1; row++) {
      for (let col = 0; col < count - 1; col++) {
        let d = 0;
        if (modules[row][col]) d++;
        if (modules[row + 1][col]) d++;
        if (modules[row][col + 1]) d++;
        if (modules[row + 1][col + 1]) d++;
        if (d === 0 || d === 4) lost += 3;
      }
    }

    // Level 3: finder-like patterns
    for (let row = 0; row < count; row++) {
      for (let col = 0; col < count - 6; col++) {
        if (
          modules[row][col] &&
          !modules[row][col + 1] &&
          modules[row][col + 2] &&
          modules[row][col + 3] &&
          modules[row][col + 4] &&
          !modules[row][col + 5] &&
          modules[row][col + 6]
        ) {
          lost += 40;
        }
      }
    }
    for (let col = 0; col < count; col++) {
      for (let row = 0; row < count - 6; row++) {
        if (
          modules[row][col] &&
          !modules[row + 1][col] &&
          modules[row + 2][col] &&
          modules[row + 3][col] &&
          modules[row + 4][col] &&
          !modules[row + 5][col] &&
          modules[row + 6][col]
        ) {
          lost += 40;
        }
      }
    }

    // Level 4: dark ratio balance
    let darkCount = 0;
    for (let col = 0; col < count; col++) {
      for (let row = 0; row < count; row++) {
        if (modules[row][col]) darkCount++;
      }
    }
    const ratio = Math.abs((100 * darkCount) / (count * count) - 50) / 5;
    lost += Math.floor(ratio) * 10;
    return lost;
  }

  function encode(text, errorCorrection) {
    const level = String(errorCorrection || "M").toUpperCase();
    if (!(level in EC_LEVELS)) {
      throw new Error("Select a valid QR error-correction level.");
    }
    const bytes = utf8Bytes(String(text));
    const version = chooseVersion(bytes.length, level);
    const data = createData(version, level, bytes);

    let bestMask = 0;
    let bestLost = Infinity;
    for (let mask = 0; mask < 8; mask++) {
      const m = buildMatrix(version, level, data, mask, true);
      const lost = penaltyScore(m);
      if (lost < bestLost) {
        bestLost = lost;
        bestMask = mask;
      }
    }

    const modules = buildMatrix(version, level, data, bestMask, false);
    return { version, moduleCount: modules.length, modules };
  }

  return { encode };
});

