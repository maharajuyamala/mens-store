import { beforeEach, expect, it, vi } from "vitest";
import { placePosSale } from "@/lib/checkout/placePosSale";

const records = vi.hoisted(() => new Map<string, Record<string, unknown>>());
vi.mock("@/app/firebase", () => ({ getDb: () => ({}) }));
vi.mock("firebase/firestore", () => ({
  doc: (_: unknown, ...parts: string[]) => ({ path: parts.join("/"), id: parts.at(-1) }),
  serverTimestamp: () => 100,
  runTransaction: async (_: unknown, run: Function) => run({
    get: async ({ path }: { path: string }) => ({
      exists: () => records.has(path), data: () => records.get(path),
    }),
    set: ({ path }: { path: string }, data: Record<string, unknown>) => records.set(path, data),
    update: ({ path }: { path: string }, patch: Record<string, unknown>) =>
      records.set(path, { ...records.get(path), ...patch }),
  }),
}));

beforeEach(() => {
  records.clear();
  records.set("products/shirt", { sizes: { L: 3 }, stock: 3 });
});

it.each(["cash", "upi", "card"] as const)("recovers the same %s bill after a receipt failure", async paymentMethod => {
  const sale = {
    billId: "bill-123", userId: "cashier", paymentMethod,
    items: [{ id: "line", productId: "shirt", name: "Shirt", image: "", price: 1200, size: "L", color: "", quantity: 1 }],
  };
  const recorded = await placePosSale(sale);
  expect(await placePosSale(sale)).toEqual(recorded);
  expect(records.get("products/shirt")).toMatchObject({ stock: 2, sizes: { L: 2 } });
  expect(records.get("orders/bill-123")).toMatchObject({
    paymentMethod, saleChannel: "pos", status: "delivered", paymentStatus: "paid",
  });
});
