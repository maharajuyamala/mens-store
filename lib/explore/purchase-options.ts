import type { ExploreProduct } from "./types";

export type PurchaseOption = { color: string; size: string; image: string; stock: number };

export function purchaseOptions(product: ExploreProduct, sizes: string[], colors: string[]): PurchaseOption[] {
  if (product.stockStatus === "out_of_stock") return [];
  const groups = product.colorVariants.length ? product.colorVariants :
    (product.colors.length ? product.colors : [""]).map(color => ({
      color, sizes: product.sizesStock, images: product.images,
    }));
  return groups.flatMap(group => {
    if (colors.length && !colors.includes(group.color.toLowerCase())) return [];
    if (product.colorVariants.length && !Object.keys(group.sizes).length) return [];
    const entries: [string, number][] = Object.keys(group.sizes).length
      ? Object.entries(group.sizes)
      : (product.sizes.length ? product.sizes : [""]).map(size => [size, product.stock]);
    return entries.filter(([size, stock]) => stock > 0 && (!sizes.length || sizes.includes(size.toUpperCase())))
      .map(([size, stock]) => ({ color: group.color, size, stock, image: group.images[0] || product.image }));
  });
}
