(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    const qr = require("./qr-encoder.js");
    module.exports = factory(qr);
  } else {
    root.CodeMarkEngine = factory(root.CodeMarkQR);
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function (CodeMarkQR) {
  "use strict";

  class ValidationError extends Error {
    constructor(message) {
      super(message);
      this.name = "ValidationError";
    }
  }

  const BARCODE_TYPES = new Set([
    "CODE128", "CODE39", "EAN13", "EAN8", "UPCA", "UPCE",
    "ITF14", "ITF", "MSI", "PHARMA", "CODABAR"
  ]);

  const MAX_BARCODE_LENGTH = 80;

  const DAYS_IN_MONTH = {
    1: 31, 2: 29, 3: 31, 4: 30, 5: 31, 6: 30,
    7: 31, 8: 31, 9: 30, 10: 31, 11: 30, 12: 31
  };

  // Standard 107 Code 128 patterns (widths of bar/space alternating, starting with bar).
  const CODE128_PATTERNS = [
    "212222","222122","222221","121223","121322","131222","122213","122312",
    "132212","221213","221312","231212","112232","122132","122231","113222",
    "123122","123221","223211","221132","221231","213212","223112","312131",
    "311222","321122","321221","312212","322112","322211","212123","212321",
    "232121","111323","131123","131321","112313","132113","132311","211313",
    "231113","231311","112133","112331","132131","113123","113321","133121",
    "313121","211331","231131","213113","213311","213131","311123","311321",
    "331121","312113","312311","332111","314111","221411","431111","111224",
    "111422","121124","121421","141122","141221","112214","112412","122114",
    "122411","142112","142211","241211","221114","413111","241112","134111",
    "111242","121142","121241","114212","124112","124211","411212","421112",
    "421211","212141","214121","412121","111143","111341","131141","114113",
    "114311","411113","411311","113141","114131","311141","411131","211412",
    "211214","211232","2331112"
  ];

  const CODE39_PATTERNS = {
    "0":"bsbSBsBsb","1":"BsbSbsbsB","2":"bsBSbsbsB","3":"BsBSbsbsb","4":"bsbSBsbsB",
    "5":"BsbSBsbsb","6":"bsBSBsbsb","7":"bsbSbsBsB","8":"BsbSbsBsb","9":"bsBSbsBsb",
    "A":"BsbsbSbsB","B":"bsBsbSbsB","C":"BsBsbSbsb","D":"bsbsBSbsB","E":"BsbsBSbsb",
    "F":"bsBsBSbsb","G":"bsbsbSBsB","H":"BsbsbSBsb","I":"bsBsbSBsb","J":"bsbsBSBsb",
    "K":"BsbsbsbSB","L":"bsBsbsbSB","M":"BsBsbsbSb","N":"bsbsBsbSB","O":"BsbsBsbSb",
    "P":"bsBsBsbSb","Q":"bsbsbsBSB","R":"BsbsbsBSb","S":"bsBsbsBSb","T":"bsbsBsBSb",
    "U":"BSbsbsbsB","V":"bSBsbsbsB","W":"BSBsbsbsb","X":"bSbsBsbsB","Y":"BSbsBsbsb",
    "Z":"bSBsBsbsb","-":"bSbsbsBsB",".":"BSbsbsBsb"," ":"bSBsbsBsb","*":"bSbsBsBsb",
    "$":"bSbSbSbsb","/":"bSbSbsbSb","+":"bSbsbSbSb","%":"bsbSbSbSb"
  };

  const L_PATTERNS = {
    "0":"0001101","1":"0011001","2":"0010011","3":"0111101","4":"0100011",
    "5":"0110001","6":"0101111","7":"0111011","8":"0110111","9":"0001011"
  };
  const G_PATTERNS = {
    "0":"0100111","1":"0110011","2":"0011011","3":"0100001","4":"0011101",
    "5":"0111001","6":"0000101","7":"0010001","8":"0001001","9":"0010111"
  };
  const R_PATTERNS = {
    "0":"1110010","1":"1100110","2":"1101100","3":"1000010","4":"1011100",
    "5":"1001110","6":"1010000","7":"1000100","8":"1001000","9":"1110100"
  };
  const EAN13_PARITY = [
    "LLLLLL","LLGLGG","LLGGLG","LLGGGL","LGLLGG",
    "LGGLLG","LGGGLL","LGLGLG","LGLGGL","LGGLGL"
  ];
  const UPCE0_PARITY = [
    "GGGLLL","GGLGLL","GGLLGL","GGLLLG","GLGGLL",
    "GLLGGL","GLLLGG","GLGLGL","GLGLLG","GLLGLG"
  ];

  const ITF_WEIGHTS = {
    "0":"nnWWn","1":"WnnnW","2":"nWnnW","3":"WWnnn","4":"nnWnW",
    "5":"WnWnn","6":"nWWnn","7":"nnnWW","8":"WnnWn","9":"nWnWn"
  };

  const CODABAR_PATTERNS = {
    "0":"bsbsbSB","1":"bsbsBSb","2":"bsbSbsB","3":"BSbsbsb","4":"bsBsbSb",
    "5":"BsbsbSb","6":"bSbsbsB","7":"bSbsBsb","8":"bSBsbsb","9":"BsbSbsb",
    "-":"bsbSBsb","$":"bsBSbsb",":":"BsbsBsB","/":"BsBsbsB",".":"BsBsBsb",
    "+":"bsBsBsB","A":"bsBSbSb","B":"bSbSbsB","C":"bsbSbSB","D":"bsbSBSb"
  };

  function parseBool(value, defaultValue) {
    if (value === undefined || value === null) return defaultValue;
    if (typeof value === "boolean") return value;
    if (typeof value === "number") return value !== 0;
    if (typeof value === "string") {
      const cleaned = value.trim().toLowerCase();
      if (["true", "1", "yes", "on"].includes(cleaned)) return true;
      if (["false", "0", "no", "off", ""].includes(cleaned)) return false;
    }
    return Boolean(value);
  }

  function calculateCheckDigit(gtinWithoutCheck) {
    const str = String(gtinWithoutCheck);
    let total = 0;
    for (let i = 0; i < str.length; i++) {
      const digit = Number(str[str.length - 1 - i]);
      total += digit * (i % 2 === 0 ? 3 : 1);
    }
    return String((10 - (total % 10)) % 10);
  }

  function expandUpce(numberSystem, six) {
    const [a, b, c, d, e, f] = six;
    if ("012".includes(f)) return numberSystem + a + b + f + "0000" + c + d + e;
    if (f === "3") return numberSystem + a + b + c + "00000" + d + e;
    if (f === "4") return numberSystem + a + b + c + d + "00000" + e;
    return numberSystem + a + b + c + d + e + "0000" + f;
  }

  function normalizeUpce(value) {
    const str = String(value == null ? "" : value).trim();
    if (!/^\d+$/.test(str)) {
      throw new ValidationError("UPCE requires numeric input.");
    }
    let numberSystem;
    let six;
    let check;
    if (str.length === 6) {
      numberSystem = "0";
      six = str;
      check = calculateCheckDigit(expandUpce(numberSystem, six));
    } else if (str.length === 7 || str.length === 8) {
      numberSystem = str[0];
      six = str.slice(1, 7);
      if (numberSystem !== "0" && numberSystem !== "1") {
        throw new ValidationError("UPC-E number system must be 0 or 1.");
      }
      const calculated = calculateCheckDigit(expandUpce(numberSystem, six));
      if (str.length === 8 && str[7] !== calculated) {
        throw new ValidationError("UPC-E check digit is invalid.");
      }
      check = calculated;
    } else {
      throw new ValidationError(
        "UPC-E requires 6 digits, or 7–8 digits including number system and optional check digit."
      );
    }
    return { numberSystem, six, check, full: numberSystem + six + check };
  }

  function cleanColor(value, defaultHex) {
    const raw = String(value || defaultHex).trim().replace(/^#+/, "");
    if (!/^[0-9a-fA-F]{6}$/.test(raw)) {
      throw new ValidationError("Enter a valid six-digit hexadecimal colour.");
    }
    return raw.toUpperCase();
  }

  function validateDimensions(width, height) {
    if (typeof width === "boolean" || typeof height === "boolean") {
      throw new ValidationError("Bar width and height must be numeric.");
    }
    if (width === "" || height === "" || width === null || height === null) {
      throw new ValidationError("Bar width and height must be numeric.");
    }
    const w = Number(width);
    const h = Number(height);
    if (!Number.isFinite(w) || !Number.isFinite(h)) {
      throw new ValidationError("Bar width and height must be numeric.");
    }
    if (!(w >= 0.5 && w <= 5)) {
      throw new ValidationError("Bar width must be between 0.5 and 5.");
    }
    if (!(h >= 10 && h <= 500)) {
      throw new ValidationError("Bar height must be between 10 and 500.");
    }
    return { width: w, height: h };
  }

  function validateBarcode(data, kind) {
    const type = String(kind || "").trim().toUpperCase();
    if (!BARCODE_TYPES.has(type)) {
      throw new ValidationError("Select a supported barcode type.");
    }
    const value = String(data == null ? "" : data).trim();
    if (!value) {
      throw new ValidationError("Enter data to encode.");
    }
    if (/[\r\n]/.test(value)) {
      throw new ValidationError("Enter one code at a time. Remove line breaks.");
    }
    if (value.length > MAX_BARCODE_LENGTH) {
      throw new ValidationError(
        `Barcode value is too long (maximum ${MAX_BARCODE_LENGTH} characters).`
      );
    }
    const digits = /^\d+$/.test(value);

    if (type === "CODE128") {
      for (let i = 0; i < value.length; i++) {
        const code = value.charCodeAt(i);
        if (code < 32 || code > 126) {
          throw new ValidationError("CODE128 supports printable ASCII characters only.");
        }
      }
      return value;
    }

    if (type === "CODE39") {
      if (!/^[0-9A-Z .$/+%-]+$/.test(value)) {
        throw new ValidationError(
          "CODE39 supports uppercase letters, digits and its standard special characters."
        );
      }
      return value;
    }

    if (["EAN13", "EAN8", "UPCA", "UPCE", "ITF14", "ITF", "MSI", "PHARMA"].includes(type) && !digits) {
      throw new ValidationError(`${type} requires numeric input.`);
    }

    if (type === "EAN13") {
      if (value.length !== 12 && value.length !== 13) {
        throw new ValidationError("EAN-13 requires 12 data digits or 13 digits including the check digit.");
      }
      const expected = calculateCheckDigit(value.slice(0, 12));
      if (value.length === 13 && value[12] !== expected) {
        throw new ValidationError("EAN-13 check digit is invalid.");
      }
      return value.slice(0, 12) + expected;
    }

    if (type === "EAN8") {
      if (value.length !== 7 && value.length !== 8) {
        throw new ValidationError("EAN-8 requires 7 data digits or 8 digits including the check digit.");
      }
      const expected = calculateCheckDigit(value.slice(0, 7));
      if (value.length === 8 && value[7] !== expected) {
        throw new ValidationError("EAN-8 check digit is invalid.");
      }
      return value.slice(0, 7) + expected;
    }

    if (type === "UPCA") {
      if (value.length !== 11 && value.length !== 12) {
        throw new ValidationError("UPC-A requires 11 data digits or 12 digits including the check digit.");
      }
      const expected = calculateCheckDigit(value.slice(0, 11));
      if (value.length === 12 && value[11] !== expected) {
        throw new ValidationError("UPC-A check digit is invalid.");
      }
      return value.slice(0, 11) + expected;
    }

    if (type === "UPCE") {
      return normalizeUpce(value).full;
    }

    if (type === "ITF14") {
      if (value.length !== 13 && value.length !== 14) {
        throw new ValidationError("ITF-14 requires 13 data digits or 14 digits including the check digit.");
      }
      const expected = calculateCheckDigit(value.slice(0, 13));
      if (value.length === 14 && value[13] !== expected) {
        throw new ValidationError("ITF-14 check digit is invalid.");
      }
      return value.slice(0, 13) + expected;
    }

    if (type === "ITF") {
      if (value.length % 2 !== 0) {
        throw new ValidationError("ITF requires an even number of digits.");
      }
      return value;
    }

    if (type === "PHARMA") {
      const num = Number(value);
      if (!(num >= 3 && num <= 131070)) {
        throw new ValidationError("Pharmacode accepts values from 3 to 131070.");
      }
      return value;
    }

    if (type === "CODABAR") {
      const upper = value.toUpperCase();
      if (!/^([A-D][0-9$+\-./:]+[A-D]|[0-9$+\-./:]+)$/.test(upper)) {
        throw new ValidationError(
          "Codabar supports digits and $ + - . / : characters, optionally wrapped in start/stop letters A–D (e.g. A12345B)."
        );
      }
      return "ABCD".includes(upper[0]) ? upper : `A${upper}A`;
    }

    return value;
  }

  function validateSkuPayload(payload) {
    const sku = String(payload.sku == null ? "" : payload.sku).trim();
    if (!/^\d{5,30}$/.test(sku)) {
      throw new ValidationError("SKU must contain 5–30 digits.");
    }
    let remainder = sku.slice(4);
    if (!remainder) {
      throw new ValidationError("SKU must contain at least one digit after its first four digits.");
    }

    const isA = parseBool(payload.is_a, true);
    let skuType = "A";
    if (!isA) {
      skuType = String(payload.sku_type == null ? "" : payload.sku_type).trim().toUpperCase();
      if (skuType !== "A" && skuType !== "B") {
        throw new ValidationError("Select SKU type A or B.");
      }
    }
    if (skuType === "B") {
      remainder = remainder.length > 1 ? remainder.slice(0, -1) + "2" : "2";
    }

    const dateCode = String(payload.date_code == null ? "" : payload.date_code).trim();
    if (!/^\d{4}$/.test(dateCode)) {
      throw new ValidationError("Date must contain exactly four digits in DDMM format.");
    }
    const day = Number(dateCode.slice(0, 2));
    const month = Number(dateCode.slice(2, 4));
    const maxDay = DAYS_IN_MONTH[month] || 0;
    if (!(month >= 1 && month <= 12 && day >= 1 && day <= maxDay)) {
      throw new ValidationError("Enter a valid DDMM date.");
    }

    const serial = String(payload.serial == null ? "" : payload.serial).trim();
    if (!/^\d{7}$/.test(serial)) {
      throw new ValidationError("Serial number must contain exactly seven digits.");
    }
    const serialNum = Number(serial);
    if (!(serialNum >= 1 && serialNum <= 9999999)) {
      throw new ValidationError("Serial number must be between 0000001 and 9999999.");
    }

    return {
      original_sku: sku,
      sku_type: skuType,
      sku_remainder: remainder,
      date_code: dateCode,
      serial,
      final_value: remainder + dateCode + serial
    };
  }

  // --- 1D Barcode Encoders ---

  function encodeCode128Symbols(text) {
    const codes = [];
    let i = 0;

    function countDigitsFrom(pos) {
      let n = 0;
      while (pos + n < text.length && text[pos + n] >= "0" && text[pos + n] <= "9") n++;
      return n;
    }

    const leadingDigits = countDigitsFrom(0);
    let inC = leadingDigits >= 4 || (leadingDigits === text.length && leadingDigits >= 2 && leadingDigits % 2 === 0);
    codes.push(inC ? 105 : 104); // Start C or Start B

    while (i < text.length) {
      if (inC) {
        const dCount = countDigitsFrom(i);
        if (dCount >= 2) {
          codes.push(Number(text.slice(i, i + 2)));
          i += 2;
        } else {
          codes.push(100); // Switch to Code B
          inC = false;
        }
      } else {
        const dCount = countDigitsFrom(i);
        if (dCount >= 4 && (dCount % 2 === 0 || dCount >= 6)) {
          if (dCount % 2 === 1) {
            codes.push(text.charCodeAt(i) - 32);
            i++;
          }
          codes.push(99); // Switch to Code C
          inC = true;
        } else {
          codes.push(text.charCodeAt(i) - 32);
          i++;
        }
      }
    }

    let checksum = codes[0];
    for (let idx = 1; idx < codes.length; idx++) {
      checksum += codes[idx] * idx;
    }
    codes.push(checksum % 103);
    codes.push(106); // Stop
    return codes;
  }

  function runsFromBits(bits) {
    const runs = [];
    for (let i = 0; i < bits.length; ) {
      const bit = bits[i];
      let len = 1;
      while (i + len < bits.length && bits[i + len] === bit) len++;
      runs.push({ bar: bit === "1", w: len });
      i += len;
    }
    return runs;
  }

  function runsFromWidthsString(pattern) {
    const runs = [];
    for (let i = 0; i < pattern.length; i++) {
      runs.push({ bar: i % 2 === 0, w: Number(pattern[i]) });
    }
    return runs;
  }

  function runsFromCode39(text) {
    const full = `*${text}*`;
    const runs = [];
    for (let i = 0; i < full.length; i++) {
      const pat = CODE39_PATTERNS[full[i]];
      for (let j = 0; j < pat.length; j++) {
        const ch = pat[j];
        const isBar = ch === "b" || ch === "B";
        const isWide = ch === "B" || ch === "S";
        runs.push({ bar: isBar, w: isWide ? 2.5 : 1 });
      }
      if (i < full.length - 1) runs.push({ bar: false, w: 1 });
    }
    return runs;
  }

  function runsFromItf(digits) {
    const runs = [
      { bar: true, w: 1 }, { bar: false, w: 1 },
      { bar: true, w: 1 }, { bar: false, w: 1 }
    ];
    for (let i = 0; i < digits.length; i += 2) {
      const bars = ITF_WEIGHTS[digits[i]];
      const spaces = ITF_WEIGHTS[digits[i + 1]];
      for (let j = 0; j < 5; j++) {
        runs.push({ bar: true, w: bars[j] === "W" ? 2.5 : 1 });
        runs.push({ bar: false, w: spaces[j] === "W" ? 2.5 : 1 });
      }
    }
    runs.push({ bar: true, w: 2.5 }, { bar: false, w: 1 }, { bar: true, w: 1 });
    return runs;
  }

  function msiCheckDigit(digits) {
    let odd = "";
    let evenSum = 0;
    for (let i = digits.length - 1, pos = 0; i >= 0; i--, pos++) {
      if (pos % 2 === 0) odd = digits[i] + odd;
      else evenSum += Number(digits[i]);
    }
    const doubled = String(BigInt(odd || "0") * 2n);
    let sum = evenSum;
    for (const ch of doubled) sum += Number(ch);
    return String((10 - (sum % 10)) % 10);
  }

  function runsFromMsi(digits) {
    const full = digits + msiCheckDigit(digits);
    let bits = "110"; // start
    for (const d of full) {
      const val = Number(d);
      for (let b = 3; b >= 0; b--) {
        bits += ((val >> b) & 1) ? "110" : "100";
      }
    }
    bits += "1001"; // stop
    return runsFromBits(bits);
  }

  function pharmacodeWidths(num) {
    let n = Number(num);
    const widths = [];
    while (n > 0) {
      const rem = n % 3;
      if (rem === 0) {
        widths.push(2);
        n = (n - 3) / 3;
      } else if (rem === 1) {
        widths.push(1);
        n = (n - 1) / 3;
      } else {
        widths.push(2);
        n = (n - 2) / 3;
      }
    }
    return widths.reverse();
  }

  function runsFromPharmacode(digits) {
    const widths = pharmacodeWidths(digits);
    const runs = [];
    for (let i = 0; i < widths.length; i++) {
      runs.push({ bar: true, w: widths[i] });
      if (i < widths.length - 1) runs.push({ bar: false, w: 1 });
    }
    return runs;
  }

  function runsFromCodabar(text) {
    const runs = [];
    for (let i = 0; i < text.length; i++) {
      const pat = CODABAR_PATTERNS[text[i]];
      for (let j = 0; j < pat.length; j++) {
        const ch = pat[j];
        const isBar = ch === "b" || ch === "B";
        const isWide = ch === "B" || ch === "S";
        runs.push({ bar: isBar, w: isWide ? 2.5 : 1 });
      }
      if (i < text.length - 1) runs.push({ bar: false, w: 1 });
    }
    return runs;
  }

  function buildLinearScene(runs, humanText, barWidth, barHeight, fg, bg, showText, options) {
    const opts = options || {};
    const module = Math.max(0.45, barWidth * 0.45);
    const totalModules = runs.reduce((acc, r) => acc + r.w, 0);
    const quiet = (opts.quietModules || 10) * module;
    const padX = 8;
    const padTop = 8;
    const textArea = showText ? 14 : 0;
    const padBottom = 8;
    const bearerPad = opts.bearerBox ? module * 3.5 : 0;
    const bearerStroke = opts.bearerBox ? Math.max(2, module * 2.5) : 0;

    const innerW = totalModules * module + quiet * 2;
    const width = innerW + (padX + bearerPad) * 2;
    const height = barHeight + textArea + padTop + padBottom + bearerPad * 2;
    const rects = [];
    const boxes = [];
    const texts = [];

    let x = padX + bearerPad + quiet;
    const barY = padTop + bearerPad;
    for (const run of runs) {
      const w = run.w * module;
      if (run.bar) {
        rects.push({ x, y: barY, w, h: barHeight });
      }
      x += w;
    }

    if (opts.bearerBox) {
      boxes.push({
        x: padX + bearerStroke / 2,
        y: padTop + bearerStroke / 2,
        w: width - padX * 2 - bearerStroke,
        h: barHeight + bearerPad * 2 - bearerStroke,
        strokeWidth: bearerStroke
      });
    }

    if (showText && humanText) {
      texts.push({
        x: width / 2,
        y: barY + barHeight + bearerPad + 11,
        text: humanText,
        fontSize: 9,
        anchor: "middle"
      });
    }

    return { width, height, fg, bg, rects, boxes, texts };
  }

  function buildEanUpcScene(kind, value, barWidth, barHeight, fg, bg, showText) {
    const module = Math.max(0.55, barWidth * 0.5);
    let bits = "";
    let guardRanges = [];
    let labelGroups = [];

    if (kind === "EAN13") {
      const parity = EAN13_PARITY[Number(value[0])];
      bits += "101";
      guardRanges.push([0, 3]);
      for (let i = 0; i < 6; i++) {
        bits += (parity[i] === "L" ? L_PATTERNS : G_PATTERNS)[value[i + 1]];
      }
      guardRanges.push([bits.length, bits.length + 5]);
      bits += "01010";
      for (let i = 7; i < 13; i++) {
        bits += R_PATTERNS[value[i]];
      }
      guardRanges.push([bits.length, bits.length + 3]);
      bits += "101";
      labelGroups = [
        { text: value[0], moduleX: -5 },
        { text: value.slice(1, 7), moduleX: 24 },
        { text: value.slice(7, 13), moduleX: 71 }
      ];
    } else if (kind === "EAN8") {
      bits += "101";
      guardRanges.push([0, 3]);
      for (let i = 0; i < 4; i++) bits += L_PATTERNS[value[i]];
      guardRanges.push([bits.length, bits.length + 5]);
      bits += "01010";
      for (let i = 4; i < 8; i++) bits += R_PATTERNS[value[i]];
      guardRanges.push([bits.length, bits.length + 3]);
      bits += "101";
      labelGroups = [
        { text: value.slice(0, 4), moduleX: 17 },
        { text: value.slice(4, 8), moduleX: 50 }
      ];
    } else if (kind === "UPCA") {
      bits += "101";
      guardRanges.push([0, 10]); // start + first digit guard
      for (let i = 0; i < 6; i++) bits += L_PATTERNS[value[i]];
      guardRanges.push([bits.length, bits.length + 5]);
      bits += "01010";
      for (let i = 6; i < 12; i++) bits += R_PATTERNS[value[i]];
      guardRanges.push([bits.length - 7, bits.length + 3]); // last digit + end guard
      bits += "101";
      labelGroups = [
        { text: value[0], moduleX: -5 },
        { text: value.slice(1, 6), moduleX: 27.5 },
        { text: value.slice(6, 11), moduleX: 67.5 },
        { text: value[11], moduleX: 100 }
      ];
    } else {
      // UPCE
      const { numberSystem, six, check } = normalizeUpce(value);
      let parity = UPCE0_PARITY[Number(check)];
      if (numberSystem === "1") {
        parity = parity.split("").map(c => (c === "G" ? "L" : "G")).join("");
      }
      bits += "101";
      guardRanges.push([0, 3]);
      for (let i = 0; i < 6; i++) {
        bits += (parity[i] === "L" ? L_PATTERNS : G_PATTERNS)[six[i]];
      }
      guardRanges.push([bits.length, bits.length + 6]);
      bits += "010101";
      labelGroups = [
        { text: numberSystem, moduleX: -5 },
        { text: six, moduleX: 24 },
        { text: check, moduleX: 56 }
      ];
    }

    function isGuard(idx) {
      return guardRanges.some(([start, end]) => idx >= start && idx < end);
    }

    const leftQuiet = 11 * module;
    const rightQuiet = 11 * module;
    const padX = 8;
    const padTop = 8;
    const guardExtra = showText ? 5 : 0;
    const textArea = showText ? 14 : 0;
    const padBottom = 8;
    const width = bits.length * module + leftQuiet + rightQuiet + padX * 2;
    const height = barHeight + textArea + padTop + padBottom;
    const startX = padX + leftQuiet;
    const rects = [];
    const texts = [];

    for (let i = 0; i < bits.length; ) {
      if (bits[i] !== "1") {
        i++;
        continue;
      }
      const guard = isGuard(i);
      let len = 1;
      while (i + len < bits.length && bits[i + len] === "1" && isGuard(i + len) === guard) {
        len++;
      }
      rects.push({
        x: startX + i * module,
        y: padTop,
        w: len * module,
        h: barHeight + (guard ? guardExtra : 0)
      });
      i += len;
    }

    if (showText) {
      for (const grp of labelGroups) {
        texts.push({
          x: startX + grp.moduleX * module,
          y: padTop + barHeight + 11,
          text: grp.text,
          fontSize: 9,
          anchor: "middle"
        });
      }
    }

    return { width, height, fg, bg, rects, boxes: [], texts };
  }

  function buildBarcodeScene(data, kind, barWidth, barHeight, fg, bg, showText) {
    if (["EAN13", "EAN8", "UPCA", "UPCE"].includes(kind)) {
      return buildEanUpcScene(kind, data, barWidth, barHeight, fg, bg, showText);
    }
    if (kind === "CODE128") {
      const symbols = encodeCode128Symbols(data);
      const runs = [];
      for (const sym of symbols) {
        runs.push(...runsFromWidthsString(CODE128_PATTERNS[sym]));
      }
      return buildLinearScene(runs, data, barWidth, barHeight, fg, bg, showText);
    }
    if (kind === "CODE39") {
      return buildLinearScene(runsFromCode39(data), data, barWidth, barHeight, fg, bg, showText);
    }
    if (kind === "ITF14") {
      return buildLinearScene(runsFromItf(data), data, barWidth, barHeight, fg, bg, showText, { bearerBox: true });
    }
    if (kind === "ITF") {
      return buildLinearScene(runsFromItf(data), data, barWidth, barHeight, fg, bg, showText);
    }
    if (kind === "MSI") {
      return buildLinearScene(runsFromMsi(data), data, barWidth, barHeight, fg, bg, showText);
    }
    if (kind === "PHARMA") {
      return buildLinearScene(runsFromPharmacode(data), data, barWidth * 2.2, barHeight, fg, bg, showText);
    }
    if (kind === "CODABAR") {
      return buildLinearScene(runsFromCodabar(data), data, barWidth, barHeight, fg, bg, showText);
    }
    throw new ValidationError("Select a supported barcode type.");
  }

  function buildQrScene(data, fg, bg, boxSizeRaw, borderRaw, errorCorrection) {
    const level = String(errorCorrection || "M").toUpperCase();
    if (!["L", "M", "Q", "H"].includes(level)) {
      throw new ValidationError("Select a valid QR error-correction level.");
    }
    if (typeof boxSizeRaw === "boolean" || typeof borderRaw === "boolean") {
      throw new ValidationError("QR size and border must be whole numbers.");
    }
    const boxSize = Number(boxSizeRaw);
    const border = Number(borderRaw);
    if (!Number.isInteger(boxSize) || !Number.isInteger(border)) {
      throw new ValidationError("QR size and border must be whole numbers.");
    }
    if (!(boxSize >= 2 && boxSize <= 20)) {
      throw new ValidationError("QR size must be between 2 and 20.");
    }
    if (!(border >= 1 && border <= 10)) {
      throw new ValidationError("QR border must be between 1 and 10.");
    }

    let encoded;
    try {
      encoded = CodeMarkQR.encode(data, level);
    } catch (err) {
      if (err && /code length overflow/i.test(String(err.message))) {
        throw new ValidationError("QR data is too long for the selected error-correction level.");
      }
      throw err;
    }

    const totalModules = encoded.moduleCount + border * 2;
    const size = Math.min(Math.max(totalModules * (boxSize * 0.5), totalModules), 720);
    const cell = size / totalModules;
    const rects = [];

    for (let r = 0; r < encoded.moduleCount; r++) {
      const row = encoded.modules[r];
      let c = 0;
      while (c < encoded.moduleCount) {
        if (!row[c]) {
          c++;
          continue;
        }
        let span = 1;
        while (c + span < encoded.moduleCount && row[c + span]) span++;
        rects.push({
          x: (c + border) * cell,
          y: (r + border) * cell,
          w: span * cell,
          h: cell
        });
        c += span;
      }
    }

    return { width: size, height: size, fg, bg, rects, boxes: [], texts: [] };
  }

  // --- Exporters (SVG, Vector PDF 1.4, High-DPI PNG) ---

  function escapeXml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function toBase64Bytes(bytes) {
    if (typeof Buffer !== "undefined") {
      return Buffer.from(bytes).toString("base64");
    }
    let binary = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  function stringToUtf8Bytes(str) {
    if (typeof TextEncoder !== "undefined") {
      return new TextEncoder().encode(str);
    }
    return Buffer.from(str, "utf8");
  }

  function fmt(n) {
    return Number(n.toFixed(3));
  }

  function sceneToSvgString(scene) {
    const w = fmt(scene.width);
    const h = fmt(scene.height);
    const parts = [
      `<?xml version="1.0" encoding="UTF-8"?>`,
      `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`,
      `<rect x="0" y="0" width="${w}" height="${h}" fill="#${scene.bg}"/>`
    ];
    for (const r of scene.rects) {
      parts.push(`<rect x="${fmt(r.x)}" y="${fmt(r.y)}" width="${fmt(r.w)}" height="${fmt(r.h)}" fill="#${scene.fg}"/>`);
    }
    for (const b of scene.boxes) {
      parts.push(
        `<rect x="${fmt(b.x)}" y="${fmt(b.y)}" width="${fmt(b.w)}" height="${fmt(b.h)}" fill="none" stroke="#${scene.fg}" stroke-width="${fmt(b.strokeWidth)}"/>`
      );
    }
    for (const t of scene.texts) {
      parts.push(
        `<text x="${fmt(t.x)}" y="${fmt(t.y)}" fill="#${scene.fg}" font-family="Helvetica, Arial, sans-serif" font-size="${fmt(t.fontSize)}" text-anchor="${t.anchor || "middle"}">${escapeXml(t.text)}</text>`
      );
    }
    parts.push("</svg>");
    return parts.join("\n");
  }

  function sceneToSvgDataUri(scene) {
    const svg = sceneToSvgString(scene);
    return "data:image/svg+xml;base64," + toBase64Bytes(stringToUtf8Bytes(svg));
  }

  function hexToPdfRgb(hex) {
    const r = (parseInt(hex.slice(0, 2), 16) / 255).toFixed(4);
    const g = (parseInt(hex.slice(2, 4), 16) / 255).toFixed(4);
    const b = (parseInt(hex.slice(4, 6), 16) / 255).toFixed(4);
    return `${r} ${g} ${b}`;
  }

  function escapePdfString(str) {
    return String(str).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  }

  function approxHelveticaWidth(text, fontSize) {
    let units = 0;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch === " ") units += 278;
      else if (".,:;'|!ilI".includes(ch)) units += 278;
      else if ("fjt()[]".includes(ch)) units += 333;
      else if ("mwMW".includes(ch)) units += 833;
      else if (ch >= "0" && ch <= "9") units += 556;
      else if (ch >= "A" && ch <= "Z") units += 667;
      else units += 556;
    }
    return (units / 1000) * fontSize;
  }

  function sceneToPdfBytes(scene) {
    const w = fmt(scene.width);
    const h = fmt(scene.height);
    const fgRgb = hexToPdfRgb(scene.fg);
    const bgRgb = hexToPdfRgb(scene.bg);
    const ops = [];

    // Background rectangle
    ops.push(`${bgRgb} rg 0 0 ${w} ${h} re f`);

    // Bars / QR modules (PDF y-axis is bottom-up)
    ops.push(`${fgRgb} rg`);
    for (const r of scene.rects) {
      const py = fmt(scene.height - r.y - r.h);
      ops.push(`${fmt(r.x)} ${py} ${fmt(r.w)} ${fmt(r.h)} re f`);
    }

    // Stroked boxes (e.g. ITF-14 bearer box)
    if (scene.boxes.length > 0) {
      ops.push(`${fgRgb} RG`);
      for (const b of scene.boxes) {
        const py = fmt(scene.height - b.y - b.h);
        ops.push(`${fmt(b.strokeWidth)} w ${fmt(b.x)} ${py} ${fmt(b.w)} ${fmt(b.h)} re S`);
      }
    }

    // Human-readable text
    for (const t of scene.texts) {
      const textWidth = approxHelveticaWidth(t.text, t.fontSize);
      const tx = t.anchor === "middle" ? fmt(t.x - textWidth / 2) : fmt(t.x);
      const ty = fmt(scene.height - t.y);
      ops.push(`BT /F1 ${fmt(t.fontSize)} Tf ${tx} ${ty} Td (${escapePdfString(t.text)}) Tj ET`);
    }

    const stream = ops.join("\n") + "\n";
    const objects = [
      "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
      "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
      `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`,
      "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
      `5 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}endstream\nendobj\n`
    ];

    let pdf = "%PDF-1.4\n";
    const offsets = [0];
    for (const obj of objects) {
      offsets.push(pdf.length);
      pdf += obj;
    }
    const xrefPos = pdf.length;
    pdf += `xref\n0 ${objects.length + 1}\n`;
    pdf += "0000000000 65535 f \n";
    for (let i = 1; i < offsets.length; i++) {
      pdf += String(offsets[i]).padStart(10, "0") + " 00000 n \n";
    }
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
    return stringToUtf8Bytes(pdf);
  }

  function sceneToPdfDataUri(scene) {
    return "data:application/pdf;base64," + toBase64Bytes(sceneToPdfBytes(scene));
  }

  function sceneToPngDataUri(scene, canvasFactory) {
    const scale = 300 / 72;
    const pixelW = Math.max(1, Math.round(scene.width * scale));
    const pixelH = Math.max(1, Math.round(scene.height * scale));
    const createCanvas = canvasFactory || (() => {
      if (typeof document === "undefined") {
        throw new Error("Canvas is unavailable in this environment.");
      }
      return document.createElement("canvas");
    });

    const canvas = createCanvas(pixelW, pixelH);
    canvas.width = pixelW;
    canvas.height = pixelH;
    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);

    ctx.fillStyle = `#${scene.bg}`;
    ctx.fillRect(0, 0, scene.width, scene.height);

    ctx.fillStyle = `#${scene.fg}`;
    for (const r of scene.rects) {
      ctx.fillRect(r.x, r.y, r.w, r.h);
    }

    if (scene.boxes.length > 0) {
      ctx.strokeStyle = `#${scene.fg}`;
      for (const b of scene.boxes) {
        ctx.lineWidth = b.strokeWidth;
        ctx.strokeRect(b.x, b.y, b.w, b.h);
      }
    }

    if (scene.texts.length > 0) {
      ctx.fillStyle = `#${scene.fg}`;
      ctx.textBaseline = "alphabetic";
      for (const t of scene.texts) {
        ctx.font = `${t.fontSize}px Helvetica, Arial, sans-serif`;
        ctx.textAlign = t.anchor === "middle" ? "center" : "left";
        ctx.fillText(t.text, t.x, t.y);
      }
    }

    return canvas.toDataURL("image/png");
  }

  function randomToken() {
    if (typeof crypto !== "undefined" && crypto.getRandomValues) {
      const buf = new Uint8Array(12);
      crypto.getRandomValues(buf);
      return Array.from(buf, b => b.toString(16).padStart(2, "0")).join("");
    }
    return Date.now().toString(16) + Math.random().toString(16).slice(2, 10);
  }

  function generateScene(payload) {
    const mode = String(payload.mode || "").toLowerCase();
    const fg = cleanColor(payload.foreground, "172127");
    const bg = cleanColor(payload.background, "FFFFFF");
    if (fg === bg) {
      throw new ValidationError("Foreground and background colours must be different.");
    }

    if (mode === "qr") {
      const data = String(payload.data == null ? "" : payload.data).trim();
      if (!data) throw new ValidationError("Enter data to encode.");
      if (data.length > 4000) {
        throw new ValidationError("QR data is too long (maximum 4,000 characters).");
      }
      const scene = buildQrScene(
        data,
        fg,
        bg,
        payload.box_size === undefined ? 8 : payload.box_size,
        payload.border === undefined ? 4 : payload.border,
        payload.error_correction || "M"
      );
      return { mode, encoded: data, barcode_type: "QR Code", scene, details: {} };
    }

    if (mode === "barcode") {
      const kind = String(payload.barcode_type || "CODE128").toUpperCase();
      const data = validateBarcode(payload.data, kind);
      const dims = validateDimensions(
        payload.bar_width === undefined ? 4 : payload.bar_width,
        payload.bar_height === undefined ? 80 : payload.bar_height
      );
      const showText = parseBool(payload.show_text, true);
      const scene = buildBarcodeScene(data, kind, dims.width, dims.height, fg, bg, showText);
      return { mode, encoded: data, barcode_type: kind, scene, details: {} };
    }

    if (mode === "sku") {
      const skuData = validateSkuPayload(payload);
      const kind = String(payload.barcode_type || "CODE128").toUpperCase();
      const dims = validateDimensions(
        payload.bar_width === undefined ? 4 : payload.bar_width,
        payload.bar_height === undefined ? 80 : payload.bar_height
      );
      const showText = parseBool(payload.show_text, true);
      const finalValue = validateBarcode(skuData.final_value, kind);
      const scene = buildBarcodeScene(finalValue, kind, dims.width, dims.height, fg, bg, showText);
      return {
        mode,
        encoded: finalValue,
        barcode_type: kind,
        scene,
        details: {
          original_sku: skuData.original_sku,
          sku_type: skuData.sku_type,
          sku_remainder: skuData.sku_remainder,
          date_code: skuData.date_code,
          serial: skuData.serial
        }
      };
    }

    throw new ValidationError("Choose QR Code, Barcode, or SKU Barcode mode.");
  }

  function generateCode(payload, options) {
    const opts = options || {};
    const built = generateScene(payload);
    const png = sceneToPngDataUri(built.scene, opts.canvasFactory);
    const svg = sceneToSvgDataUri(built.scene);
    const pdf = sceneToPdfDataUri(built.scene);

    return {
      token: randomToken(),
      mode: built.mode,
      encoded: built.encoded,
      barcode_type: built.barcode_type,
      preview: png,
      downloads: { png, svg, pdf },
      details: built.details
    };
  }

  return {
    ValidationError,
    parseBool,
    calculateCheckDigit,
    normalizeUpce,
    cleanColor,
    validateDimensions,
    validateBarcode,
    validateSkuPayload,
    generateScene,
    generateCode,
    sceneToSvgString,
    sceneToSvgDataUri,
    sceneToPdfBytes,
    sceneToPdfDataUri,
    sceneToPngDataUri
  };
});

