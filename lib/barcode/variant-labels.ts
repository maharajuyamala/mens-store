import { variantLabel, type ColorVariant } from "@/lib/products/color-variants";

export type LabelCombo = {
  key: string;
  color: string;
  colorLabel: string;
  size: string;
  qty: number;
};

export function buildLabelCombos(variants: ColorVariant[]): LabelCombo[] {
  const out: LabelCombo[] = [];
  for (const v of variants) {
    const label = variantLabel(v);
    const entries = Object.entries(v.sizes ?? {});
    if (entries.length === 0) {
      // No per-size stock yet — still render one QR per color so the cashier
      // can label a hanging swatch.
      out.push({
        key: `${v.color}::__`,
        color: v.color,
        colorLabel: label,
        size: "",
        qty: 0,
      });
      continue;
    }
    for (const [size, qty] of entries) {
      out.push({
        key: `${v.color}::${size}`,
        color: v.color,
        colorLabel: label,
        size,
        qty: Number(qty) || 0,
      });
    }
  }
  return out;
}

