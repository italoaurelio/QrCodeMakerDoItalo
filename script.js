const linkInput = document.getElementById("linkInput");
const sizeInput = document.getElementById("sizeInput");
const sizeLabel = document.getElementById("sizeLabel");
const logoInput = document.getElementById("logoInput");
const generateBtn = document.getElementById("generateBtn");
const downloadBtn = document.getElementById("downloadBtn");
const statusText = document.getElementById("status");
const canvas = document.getElementById("qrCanvas");
const ctx = canvas.getContext("2d");

let logoDataUrl = null;
let qrLibPromise = null;

sizeInput.addEventListener("input", () => {
  sizeLabel.textContent = `${sizeInput.value}px`;
});

logoInput.addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  if (!file) {
    logoDataUrl = null;
    return;
  }

  try {
    logoDataUrl = await fileToDataUrl(file);
    statusText.textContent = "";
  } catch {
    logoDataUrl = null;
    statusText.textContent = "Nao foi possivel carregar a logo.";
  }
});

generateBtn.addEventListener("click", async () => {
  const qrFactory = await ensureQrLibrary();
  if (!qrFactory) {
    statusText.textContent = "Biblioteca de QR Code indisponivel.";
    downloadBtn.disabled = true;
    return;
  }

  const raw = linkInput.value.trim();

  if (!raw) {
    statusText.textContent = "Digite um link para gerar o QR Code.";
    downloadBtn.disabled = true;
    return;
  }

  if (!isValidUrl(raw)) {
    statusText.textContent = "Link invalido. Use um formato como https://site.com";
    downloadBtn.disabled = true;
    return;
  }

  const size = Number(sizeInput.value);
  canvas.width = size;
  canvas.height = size;

  try {
    await renderQrToCanvas(qrFactory, raw, size);

    if (logoDataUrl) {
      await drawLogoCentered(canvas, logoDataUrl, Math.floor(size * 0.22));
    }

    statusText.textContent = "";
    downloadBtn.disabled = false;
  } catch {
    statusText.textContent = "Erro ao gerar o QR Code.";
    downloadBtn.disabled = true;
  }
});

downloadBtn.addEventListener("click", () => {
  const link = document.createElement("a");
  link.download = "qrcode.png";
  link.href = canvas.toDataURL("image/png");
  link.click();
});

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function drawLogoCentered(targetCanvas, imageSrc, logoSize) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const x = (targetCanvas.width - logoSize) / 2;
      const y = (targetCanvas.height - logoSize) / 2;

      // Fundo branco para manter contraste no centro.
      ctx.fillStyle = "#ffffff";
      roundRect(ctx, x - 6, y - 6, logoSize + 12, logoSize + 12, 10);
      ctx.fill();

      ctx.drawImage(img, x, y, logoSize, logoSize);
      resolve();
    };
    img.onerror = reject;
    img.src = imageSrc;
  });
}

function roundRect(context, x, y, width, height, radius) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + width, y, x + width, y + height, radius);
  context.arcTo(x + width, y + height, x, y + height, radius);
  context.arcTo(x, y + height, x, y, radius);
  context.arcTo(x, y, x + width, y, radius);
  context.closePath();
}

function isValidUrl(value) {
  try {
    const u = new URL(value);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

async function ensureQrLibrary() {
  if (typeof window.qrcode === "function") {
    return window.qrcode;
  }

  if (!qrLibPromise) {
    qrLibPromise = loadQrLibraryWithFallback();
  }

  return qrLibPromise;
}

async function loadQrLibraryWithFallback() {
  const sources = [
    "https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js",
    "https://unpkg.com/qrcode-generator@1.4.4/qrcode.min.js"
  ];

  for (const src of sources) {
    try {
      await loadScript(src);
      if (typeof window.qrcode === "function") {
        return window.qrcode;
      }
    } catch {
      // Tenta a proxima origem.
    }
  }

  return null;
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Falha ao carregar: ${src}`));
    document.head.appendChild(script);
  });
}

function renderQrToCanvas(qrFactory, text, size) {
  return new Promise((resolve, reject) => {
    try {
      const qr = qrFactory(0, "H");
      qr.addData(text);
      qr.make();

      const cellSize = Math.max(2, Math.floor(size / qr.getModuleCount()));
      const margin = Math.max(2, Math.floor(cellSize));
      const svgTag = qr.createSvgTag(cellSize, margin);
      const svgBlob = new Blob([svgTag], { type: "image/svg+xml;charset=utf-8" });
      const svgUrl = URL.createObjectURL(svgBlob);
      const img = new Image();

      img.onload = () => {
        ctx.clearRect(0, 0, size, size);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, 0, 0, size, size);
        URL.revokeObjectURL(svgUrl);
        resolve();
      };

      img.onerror = () => {
        URL.revokeObjectURL(svgUrl);
        reject(new Error("Falha ao desenhar QR"));
      };

      img.src = svgUrl;
    } catch (error) {
      reject(error);
    }
  });
}
