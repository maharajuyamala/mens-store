import QRCode from "qrcode";
import { productScanStockUrl } from "@/lib/barcode/payload";
import { buildLabelCombos } from "@/lib/barcode/variant-labels";
import { gsV0Raster, joinRasterLabels, rawBtIntent, THERMAL_WIDTH } from "@/lib/barcode/thermal-raster";
import { variantCode, type ColorVariant } from "@/lib/products/color-variants";

export type ThermalLabel = { name: string; price: number; variant: string; code: string; url: string };

export function buildThermalLabels(product: { productId: string; name: string; price: number; variants: ColorVariant[] }): ThermalLabel[] {
  const combos = buildLabelCombos(product.variants);
  const common = { name: product.name, price: product.price };
  if (!combos.length) return [{ ...common, variant: "", code: "", url: productScanStockUrl(product.productId) }];
  return combos.map((combo) => {
    const variant = product.variants.find((v) => v.color === combo.color);
    return {
      ...common,
      variant: [combo.colorLabel, combo.size].filter(Boolean).join(" · "),
      code: variant ? variantCode(product.productId, variant) : "",
      url: productScanStockUrl(product.productId, { color: combo.color, size: combo.size }),
    };
  });
}

function fitLine(ctx: CanvasRenderingContext2D, text: string, y: number, size: number, bold = true) {
  ctx.font = (bold ? "bold " : "") + size + "px sans-serif";
  const available = THERMAL_WIDTH - 24;
  while (size > 18 && ctx.measureText(text).width > available) {
    size -= 1;
    ctx.font = (bold ? "bold " : "") + size + "px sans-serif";
  }
  if (ctx.measureText(text).width > available) {
    const letters = Array.from(text);
    while (letters.length && ctx.measureText(letters.join("") + "…").width > available) letters.pop();
    text = letters.join("") + "…";
  }
  ctx.fillText(text, THERMAL_WIDTH / 2, y);
}

/** Integer QR modules and a four-module quiet zone; no browser print scaling. */
export function renderThermalLabel(label: ThermalLabel): Uint8Array {
  const qr = QRCode.create(label.url, { errorCorrectionLevel: "M" });
  const modules = qr.modules.size;
  const scale = Math.min(4, Math.floor(344 / (modules + 8)));
  if (scale < 3) throw new Error("QR data too long for a readable thermal label");
  const qrSize = (modules + 8) * scale;
  const qrTop = 76;
  const footer = qrTop + qrSize;
  const height = footer + 70;
  const canvas = document.createElement("canvas");
  canvas.width = THERMAL_WIDTH;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("This browser cannot render thermal labels");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#000";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  fitLine(ctx, label.name, 20, 24);
  fitLine(ctx, new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(label.price), 53, 32);
  const left = Math.floor((THERMAL_WIDTH - qrSize) / 2) + 4 * scale;
  const top = qrTop + 4 * scale;
  for (let y = 0; y < modules; y++) {
    for (let x = 0; x < modules; x++) {
      if (qr.modules.data[y * modules + x]) ctx.fillRect(left + x * scale, top + y * scale, scale, scale);
    }
  }
  fitLine(ctx, label.variant || "SecondSkin", footer + 13, 23);
  if (label.code) fitLine(ctx, "Code: " + label.code, footer + 38, 20);
  // Remaining white rows serve as spacing on continuous paper. No cutter assumed.
  return gsV0Raster(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
}

/** Must run synchronously inside a click: Android Chrome requires a user gesture. */
export function printViaRawBt(labels: ThermalLabel[]): void {
  if (!/Android/i.test(navigator.userAgent)) throw new Error("RawBT direct printing requires an Android device. Use browser print instead.");
  const job = joinRasterLabels(labels.map(renderThermalLabel));
  window.location.href = rawBtIntent(job);
}
