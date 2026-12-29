# CodeMark — QR & Barcode Studio

A 100% client-side, zero-storage static web application for generating QR codes, industry 1D barcodes, and SKU-derived barcodes directly in your browser. Exports crisp **PNG**, **SVG**, and vector **PDF** files with no backend server and no saved data.

## Privacy & Zero Storage

- **No backend server or database**: All encoding and PNG/SVG/PDF rendering runs locally in your browser using pure JavaScript.
- **Nothing is saved**: Generated barcodes, QR codes, and SKU values are never uploaded, logged, or stored in cookies, `localStorage`, or disk.
- The 7-digit SKU serial counter increments only in memory for the current browser tab session.

## Features

- **QR Codes** (Versions 1–40, UTF-8 Unicode, error-correction levels L / M / Q / H, configurable size).
- **1D Barcodes**: CODE128 (auto 128B/128C), CODE39, EAN-13, EAN-8, UPC-A, UPC-E, ITF-14 (with bearer box), ITF, MSI, Pharmacode, and Codabar.
- Editable bar width/scale, bar height, foreground and background colours, and optional human-readable text.
- **SKU mode**: Remove the first four SKU digits, apply the A/B rule, and append a DDMM date plus a seven-digit serial.
- Instant in-memory **PNG**, **SVG**, and vector **PDF** downloads.
- Responsive dark UI with light-theme toggle.

## Deploy for Free

### Option 1: GitHub Pages
1. Push this repository to GitHub.
2. Go to **Settings → Pages**.
3. Under **Build and deployment → Source**, choose **Deploy from a branch**, select **`main`** and **`/ (root)`**, and click **Save**.
4. Your site will be live at `https://<your-username>.github.io/<repo-name>/`.

### Option 2: Vercel
1. Push this repository to GitHub.
2. Go to [vercel.com/new](https://vercel.com/new) and import your GitHub repository.
3. Click **Deploy** (no build command or environment variables needed).

## Run Locally

Open `index.html` directly in your browser, or serve the folder locally:

```bash
python -m http.server 5000
```

Then open http://127.0.0.1:5000.

## Run Tests

Requires Node.js 18+:

```bash
node --test tests/engine.test.js
```

## SKU Transformation

- **A**: Preserve the last digit of the SKU remainder (after removing the first four digits).
- **B**: Replace the last remaining digit with `2`.
- Append the DDMM date and seven-digit serial.

Example (`42420039844291`, Type `B`, Date `2212`, Serial `0012345`):
- Remainder after removing first four: `0039844291`
- B-adjusted remainder: `0039844292`
- Final value: `003984429222120012345`
