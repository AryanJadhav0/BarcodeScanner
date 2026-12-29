const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const CodeMarkQR = require("../static/js/qr-encoder.js");
const engine = require("../static/js/barcode-engine.js");

function createMockCanvas() {
  const ops = [];
  return {
    width: 0,
    height: 0,
    getContext() {
      return {
        scale: (...args) => ops.push(["scale", ...args]),
        fillRect: (...args) => ops.push(["fillRect", ...args]),
        strokeRect: (...args) => ops.push(["strokeRect", ...args]),
        fillText: (...args) => ops.push(["fillText", ...args]),
        fillStyle: "",
        strokeStyle: "",
        lineWidth: 1,
        font: "",
        textAlign: "",
        textBaseline: ""
      };
    },
    toDataURL(mime) {
      assert.equal(mime, "image/png");
      assert.ok(this.width > 0 && this.height > 0);
      assert.ok(ops.length > 0);
      // Valid 1x1 PNG header payload for mock assertion
      return "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
    }
  };
}

function assertValidExports(result) {
  assert.ok(result.preview.startsWith("data:image/png;base64,"));
  assert.ok(result.downloads.png.startsWith("data:image/png;base64,"));
  assert.ok(result.downloads.svg.startsWith("data:image/svg+xml;base64,"));
  assert.ok(result.downloads.pdf.startsWith("data:application/pdf;base64,"));

  const svgText = Buffer.from(result.downloads.svg.split(",")[1], "base64").toString("utf8");
  assert.ok(svgText.includes("<svg "));
  assert.ok(svgText.includes("</svg>"));

  const pdfText = Buffer.from(result.downloads.pdf.split(",")[1], "base64").toString("utf8");
  assert.ok(pdfText.startsWith("%PDF-1.4\n"));
  assert.ok(pdfText.includes("xref\n"));
  assert.ok(pdfText.trimEnd().endsWith("%%EOF"));
}

test("all 11 1D barcode formats generate valid SVG, PDF, and PNG outputs", () => {
  const cases = [
    ["CODE128", "00627870029120000013", "00627870029120000013"],
    ["CODE128", "ABC-12345678-xyz", "ABC-12345678-xyz"],
    ["CODE39", "ABC123", "ABC123"],
    ["EAN13", "590123412345", "5901234123457"],
    ["EAN8", "9638507", "96385074"],
    ["UPCA", "03600029145", "036000291452"],
    ["UPCE", "012345", "00123457"],
    ["ITF14", "1001234500001", "10012345000017"],
    ["ITF", "123456", "123456"],
    ["MSI", "123456", "123456"],
    ["PHARMA", "12345", "12345"],
    ["CODABAR", "A12345B", "A12345B"]
  ];

  for (const [kind, input, expectedEncoded] of cases) {
    const res = engine.generateCode(
      {
        mode: "barcode",
        barcode_type: kind,
        data: input,
        bar_width: 4,
        bar_height: 80,
        foreground: "#172127",
        background: "#FFFFFF",
        show_text: true
      },
      { canvasFactory: createMockCanvas }
    );
    assert.equal(res.encoded, expectedEncoded, `mismatch for ${kind}`);
    assertValidExports(res);
  }
});

test("invalid check digits are rejected for EAN/UPC/ITF14", () => {
  const bad = [
    ["EAN13", "5901234123450"],
    ["EAN8", "96385070"],
    ["UPCA", "036000291450"],
    ["UPCE", "00123459"],
    ["ITF14", "10012345000010"]
  ];
  for (const [kind, value] of bad) {
    assert.throws(
      () => engine.validateBarcode(value, kind),
      engine.ValidationError,
      `expected ValidationError for ${kind} ${value}`
    );
  }
});

test("CODE128 and CODABAR validation rejects unsafe inputs and normalizes valid ones", () => {
  assert.throws(() => engine.validateBarcode("café", "CODE128"), engine.ValidationError);
  assert.throws(() => engine.validateBarcode("₹100", "CODE128"), engine.ValidationError);
  assert.throws(() => engine.validateBarcode("A".repeat(81), "CODE128"), engine.ValidationError);

  assert.equal(engine.validateBarcode("a12345b", "CODABAR"), "A12345B");
  assert.equal(engine.validateBarcode("12345", "CODABAR"), "A12345A");
  for (const bad of ["A123A45B", "AB", "A", "A12345"]) {
    assert.throws(() => engine.validateBarcode(bad, "CODABAR"), engine.ValidationError);
  }
});

test("QR code encodes ASCII, UTF-8 Unicode, all EC levels, and rejects overflow", () => {
  for (const level of ["L", "M", "Q", "H"]) {
    const res = engine.generateCode(
      {
        mode: "qr",
        data: "https://example.com — ₹500 🚀",
        error_correction: level,
        box_size: 8,
        border: 4
      },
      { canvasFactory: createMockCanvas }
    );
    assertValidExports(res);
  }

  const qr = CodeMarkQR.encode("https://example.com", "M");
  assert.equal(qr.version, 2);
  assert.equal(qr.moduleCount, 25);

  assert.throws(
    () =>
      engine.generateScene({
        mode: "qr",
        data: "A".repeat(2000),
        error_correction: "H"
      }),
    engine.ValidationError
  );
});

test("SKU transformation, calendar dates, serial bounds, and color rules", () => {
  const b = engine.validateSkuPayload({
    sku: "42420039844291",
    is_a: false,
    sku_type: "B",
    date_code: "2212",
    serial: "0012345"
  });
  assert.equal(b.final_value, "003984429222120012345");

  const a = engine.validateSkuPayload({
    sku: "42420039844291",
    is_a: true,
    date_code: "2902",
    serial: "0012345"
  });
  assert.equal(a.final_value, "003984429129020012345");

  for (const badDate of ["3102", "3104", "0012", "1513"]) {
    assert.throws(
      () =>
        engine.validateSkuPayload({
          sku: "42420039844291",
          is_a: true,
          date_code: badDate,
          serial: "0000001"
        }),
      engine.ValidationError
    );
  }

  for (const badSerial of ["123", "0000000"]) {
    assert.throws(
      () =>
        engine.validateSkuPayload({
          sku: "42420039844291",
          is_a: true,
          date_code: "2212",
          serial: badSerial
        }),
      engine.ValidationError
    );
  }

  assert.throws(
    () =>
      engine.generateScene({
        mode: "barcode",
        barcode_type: "CODE128",
        data: "ABC123",
        foreground: "#FFFFFF",
        background: "#FFFFFF"
      }),
    engine.ValidationError
  );
});

test("root index.html is self-contained for GitHub Pages and Vercel", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  assert.ok(html.includes("<style>"));
  assert.ok(html.includes("CodeMarkQR"));
  assert.ok(html.includes("CodeMarkEngine"));
  assert.ok(!html.includes("./static/"));
  assert.ok(!html.includes("{{"));
});

