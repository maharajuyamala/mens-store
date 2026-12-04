import { describe, expect, it } from "vitest";
import { buildThermalLabels } from "../lib/barcode/rawbt";
import { gsV0Raster, joinRasterLabels, rawBtIntent } from "../lib/barcode/thermal-raster";
import { parseScanPayload } from "../lib/barcode/payload";

describe("RawBT thermal label jobs", () => {
  it("packs black pixels most significant bit first and writes the GS v 0 header", () => {
    const rgba = new Uint8ClampedArray(8 * 4).fill(255);
    rgba.set([0, 0, 0, 255], 0);
    rgba.set([0, 0, 0, 255], 7 * 4);
    expect(Array.from(gsV0Raster(rgba, 8, 1))).toEqual([29, 118, 48, 0, 1, 0, 1, 0, 129]);
  });
  it("uses 48 bytes per 384-dot row and white for transparent pixels", () => {
    const raster = gsV0Raster(new Uint8ClampedArray(384 * 4), 384, 1);
    expect(Array.from(raster.slice(0, 8))).toEqual([29, 118, 48, 0, 48, 0, 1, 0]);
    expect(raster.slice(8).every((b) => b === 0)).toBe(true);
  });
  it("rejects invalid sizes and oversized batches", () => {
    expect(() => gsV0Raster(new Uint8ClampedArray(4), 385, 1)).toThrow();
    expect(() => joinRasterLabels(Array.from({ length: 7 }, () => new Uint8Array(1)))).toThrow();
    expect(() => rawBtIntent(new Uint8Array(150001))).toThrow();
  });
  it("initializes once and preserves binary data in an Android intent", () => {
    const job = joinRasterLabels([new Uint8Array([0, 255]), new Uint8Array([29, 128])]);
    expect(Array.from(job)).toEqual([27, 64, 0, 255, 29, 128]);
    expect(rawBtIntent(job)).toBe("intent:base64,G0AA/x2A#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;");
  });
  it("keeps variant-aware scan links and one label per color/size (not stock quantity)", () => {
    const labels = buildThermalLabels({ productId: "abcdefghijk", name: "Shirt", price: 999,
      variants: [{ color: "navy", label: "Navy", code: "ABC12", images: [], sizes: { M: 5, L: 1 } }] });
    expect(labels).toHaveLength(2);
    expect(labels[0]?.variant).toBe("Navy · M");
    expect(labels[0]?.code).toBe("ABC12");
    expect(parseScanPayload(labels[0]!.url)).toEqual({ productId: "abcdefghijk", color: "navy", size: "M" });
  });
  it("keeps a single product QR for legacy products", () => {
    const labels = buildThermalLabels({ productId: "abcdefghijk", name: "Shirt", price: 999, variants: [] });
    expect(labels).toHaveLength(1);
    expect(parseScanPayload(labels[0]!.url)?.productId).toBe("abcdefghijk");
  });
});
