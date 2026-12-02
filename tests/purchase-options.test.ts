import { describe, expect, it } from "vitest";
import { docToExploreProduct } from "@/lib/explore/types";
import { purchaseOptions } from "@/lib/explore/purchase-options";
import { parseProductDetail } from "@/lib/product-detail";
import { useCartStore } from "@/store/cartStore";

const data = { name: "Shirt", price: 500, colorVariants: [
  { color: "black", images: ["black.jpg"], sizes: { S: 1, L: 2 } },
  { color: "blue", images: ["blue.jpg"], sizes: { S: 1, L: 0 } },
] };

describe("shopping by size", () => {
  it("keeps L in the cart and rules out blue / L on both shopping pages", () => {
    const product = docToExploreProduct("shirt", data);
    const options = purchaseOptions(product, ["L"], []);
    expect(options).toEqual([{ color: "black", size: "L", stock: 2, image: "black.jpg" }]);
    expect(purchaseOptions(product, ["L"], ["blue"])).toEqual([]);
    const detail = parseProductDetail("shirt", data);
    if (!detail) throw new Error("Expected a product detail record");
    expect(detail.stockForSize("L", "black")).toBe(2);
    expect(detail.stockForSize("L", "blue")).toBe(0);
    useCartStore.getState().addItem({ ...options[0], productId: "shirt", name: data.name, price: data.price });
    expect(useCartStore.getState().items[0]).toMatchObject({ color: "black", size: "L", quantity: 1 });
    useCartStore.getState().clearCart();
  });

  it("supports legacy products with flat stock and no variants", () => {
    const product = docToExploreProduct("belt", { name: "Belt", price: 500, stock: 2 });
    expect(purchaseOptions(product, [], [])).toMatchObject([{ color: "", size: "", stock: 2 }]);
  });
});
