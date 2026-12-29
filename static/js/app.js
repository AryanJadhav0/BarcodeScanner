const $ = (id) => document.getElementById(id);
let activeMode = "qr";
let latestResult = null;
// In-memory-only session serial counter (nothing is saved to disk, cookies, or localStorage).
let nextSerialNumber = 1;

function formatSerial(num) {
  return String(num).padStart(7, "0");
}

function setMode(mode) {
  activeMode = mode;
  document.querySelectorAll(".tab").forEach(btn => btn.classList.toggle("active", btn.dataset.mode === mode));
  document.querySelectorAll(".mode-panel[data-panel]").forEach(panel => panel.classList.toggle("hidden", panel.dataset.panel !== mode));
  const isQr = mode === "qr";
  $("skuType").required = mode === "sku";
  $("barcodeDimensions").classList.toggle("hidden", isQr);
  $("showTextRow").classList.toggle("hidden", isQr);
  $("barWidth").disabled = isQr;
  $("barHeight").disabled = isQr;
  document.querySelector(".common-settings").classList.remove("hidden");
  $("downloads").hidden = !latestResult;
  showStatus("");
}
document.querySelectorAll(".tab").forEach(btn => btn.addEventListener("click", () => setMode(btn.dataset.mode)));

function localDDMM() {
  const d = new Date();
  return String(d.getDate()).padStart(2, "0") + String(d.getMonth() + 1).padStart(2, "0");
}
$("dateCode").value = localDDMM();
$("serial").value = formatSerial(nextSerialNumber);

function updateFormula() {
  const sku = $("skuInput").value.trim();
  const date = $("dateCode").value.trim() || "DDMM";
  const serial = $("serial").value.trim() || "0000001";
  let remainder = sku.length > 4 ? sku.slice(4) : "SKU after first 4 digits";
  const type = $("skuType").value;
  if (type === "B" && /^\d+$/.test(remainder)) remainder = remainder.slice(0, -1) + "2";
  $("skuFormula").textContent = `${remainder} + ${date} + ${serial}`;
}

// Restrict SKU, DDMM date and serial fields to digits only.
["skuInput", "dateCode", "serial"].forEach((id) => {
  const field = $(id);
  field.addEventListener("input", () => {
    field.value = field.value.replace(/\D/g, "");
    updateFormula();
  });
  field.addEventListener("keydown", (event) => {
    const allowed = ["Backspace", "Delete", "Tab", "Enter", "ArrowLeft", "ArrowRight", "Home", "End"];
    if (allowed.includes(event.key) || event.ctrlKey || event.metaKey) return;
    if (!/^[0-9]$/.test(event.key)) event.preventDefault();
  });
});

$("skuType").addEventListener("change", updateFormula);

$("themeToggle").addEventListener("click", () => {
  document.body.classList.toggle("light");
  $("themeToggle").textContent = document.body.classList.contains("light") ? "☾ Dark" : "☼ Light";
});

function showStatus(message, isError = false) {
  $("status").textContent = message;
  $("status").classList.toggle("error", isError);
}

function payloadForMode() {
  const common = {
    foreground: $("foreground").value,
    background: $("background").value,
    bar_width: $("barWidth").value,
    bar_height: $("barHeight").value,
    show_text: $("showText").checked
  };
  if (activeMode === "qr") return {
    foreground: common.foreground,
    background: common.background,
    mode: "qr",
    data: $("qrData").value,
    error_correction: $("qrError").value,
    box_size: Number($("qrSize").value)
  };
  if (activeMode === "barcode") return {
    ...common,
    mode: "barcode",
    data: $("barcodeData").value,
    barcode_type: $("barcodeType").value
  };
  return {
    ...common,
    mode: "sku",
    sku: $("skuInput").value,
    is_a: false,
    sku_type: $("skuType").value,
    date_code: $("dateCode").value,
    serial: $("serial").value,
    barcode_type: $("skuBarcodeType").value
  };
}

$("generatorForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const button = $("generateBtn");
  button.disabled = true;
  showStatus("Generating…");
  try {
    const result = window.CodeMarkEngine.generateCode(payloadForMode());
    latestResult = result;
    $("previewStage").innerHTML = "";
    const image = document.createElement("img");
    image.src = result.preview;
    image.alt = "Generated " + result.barcode_type;
    $("previewStage").appendChild(image);
    $("encodedValue").textContent = result.encoded;
    $("codeCount").textContent = "1 code";
    const baseName = `codemark-${result.token}`;
    $("pngDownload").href = result.downloads.png;
    $("pngDownload").download = `${baseName}.png`;
    $("svgDownload").href = result.downloads.svg;
    $("svgDownload").download = `${baseName}.svg`;
    $("pdfDownload").href = result.downloads.pdf;
    $("pdfDownload").download = `${baseName}.pdf`;
    $("downloads").hidden = false;
    $("copyValue").disabled = false;
    if (activeMode === "sku") {
      nextSerialNumber = (nextSerialNumber % 9999999) + 1;
      $("serial").value = formatSerial(nextSerialNumber);
      updateFormula();
    }
    showStatus("Code generated successfully.");
  } catch (error) {
    showStatus(error.message || "Generation failed.", true);
  } finally {
    button.disabled = false;
  }
});

async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  const ok = document.execCommand("copy");
  document.body.removeChild(textarea);
  if (!ok) throw new Error("Copy failed.");
}

$("copyValue").addEventListener("click", async () => {
  if (!latestResult) return;
  try {
    await copyText(latestResult.encoded);
    showStatus("Encoded value copied.");
  } catch {
    showStatus("Could not copy to clipboard.", true);
  }
});

$("generatorForm").addEventListener("reset", () => {
  setTimeout(() => {
    showStatus("");
    $("dateCode").value = localDDMM();
    $("serial").value = formatSerial(nextSerialNumber);
    $("skuType").value = "";
    $("previewStage").innerHTML = '<div class="empty-state">Your generated code will appear here.</div>';
    $("encodedValue").textContent = "—";
    $("codeCount").textContent = "0 codes";
    $("downloads").hidden = true;
    ["pngDownload", "svgDownload", "pdfDownload"].forEach((id) => {
      $(id).removeAttribute("href");
      $(id).removeAttribute("download");
    });
    $("copyValue").disabled = true;
    latestResult = null;
    updateFormula();
  }, 0);
});

setMode(activeMode);
updateFormula();
