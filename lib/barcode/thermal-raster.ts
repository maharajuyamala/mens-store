/** Raw ESC/POS graphics for 203 DPI, 384-dot thermal printers. */
export const THERMAL_WIDTH = 384;
export const RAWBT_MAX_LABELS = 6;

/** Pack one bit per pixel, black = 1, most significant bit first. */
export function gsV0Raster(rgba: Uint8ClampedArray, width: number, height: number): Uint8Array {
  if (!Number.isInteger(width) || width < 8 || width > THERMAL_WIDTH || width % 8 !== 0 ||
      !Number.isInteger(height) || height < 1 || height > 512 || rgba.length !== width * height * 4) {
    throw new Error("Invalid thermal raster dimensions");
  }
  const stride = width / 8;
  const result = new Uint8Array(8 + stride * height);
  result.set([0x1d, 0x76, 0x30, 0, stride & 255, stride >> 8, height & 255, height >> 8]);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const alpha = rgba[i + 3]! / 255;
      const luminance = (rgba[i]! * .299 + rgba[i + 1]! * .587 + rgba[i + 2]! * .114) * alpha + 255 * (1 - alpha);
      if (luminance < 170) {
        const byte = 8 + y * stride + (x >> 3);
        result[byte] = result[byte]! | (0x80 >> (x & 7));
      }
    }
  }
  return result;
}

/** All labels are sent as one print job; no cut, drawer or model-specific heat commands. */
export function joinRasterLabels(labels: Uint8Array[]): Uint8Array {
  if (labels.length < 1 || labels.length > RAWBT_MAX_LABELS) throw new Error("Select a batch of 1–6 labels");
  const bytes = new Uint8Array(2 + labels.reduce((sum, label) => sum + label.length, 0));
  bytes.set([0x1b, 0x40]); // ESC @ — initialize
  let offset = 2;
  for (const label of labels) {
    bytes.set(label, offset);
    offset += label.length;
  }
  return bytes;
}

export function rawBtIntent(bytes: Uint8Array): string {
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
  }
  const base64 = btoa(binary);
  // Conservative application limit, not a promise of a browser-specific maximum.
  if (base64.length > 200_000) throw new Error("Print batch too large. Select fewer labels.");
  return "intent:base64," + base64 + "#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;";
}
