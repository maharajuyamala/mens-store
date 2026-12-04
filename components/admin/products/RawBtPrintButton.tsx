"use client";

import { useEffect, useMemo, useState } from "react";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { buildThermalLabels, printViaRawBt } from "@/lib/barcode/rawbt";
import { RAWBT_MAX_LABELS } from "@/lib/barcode/thermal-raster";
import type { ColorVariant } from "@/lib/products/color-variants";
import { toast } from "sonner";

type Product = { productId: string; name: string; price: number; variants: ColorVariant[] };

export function RawBtPrintButton({ product }: { product: Product }) {
  const [android, setAndroid] = useState(false);
  const [batch, setBatch] = useState(0);
  const [attempted, setAttempted] = useState(false);
  useEffect(() => { setAndroid(/Android/i.test(navigator.userAgent)); }, []);
  const labels = useMemo(() => buildThermalLabels(product), [product]);
  const count = Math.ceil(labels.length / RAWBT_MAX_LABELS);
  const current = Math.min(batch, count - 1);
  const first = current * RAWBT_MAX_LABELS;
  const last = Math.min(first + RAWBT_MAX_LABELS, labels.length);

  function print() {
    try {
      printViaRawBt(labels.slice(first, last));
      setAttempted(true);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to prepare print job");
    }
  }

  return (
    <div className="w-full space-y-2 print:hidden">
      {android ? (
        <>
          {count > 1 && (
            <label className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
              Label batch
              <select className="min-h-11 rounded-lg border border-input bg-background px-3 text-foreground"
                value={current} onChange={(event) => { setBatch(Number(event.target.value)); setAttempted(false); }}>
                {Array.from({ length: count }, (_, i) => (
                  <option key={i} value={i}>Batch {i + 1}: labels {i * RAWBT_MAX_LABELS + 1}–{Math.min((i + 1) * RAWBT_MAX_LABELS, labels.length)}</option>
                ))}
              </select>
            </label>
          )}
          <Button type="button" onClick={print} className="w-full gap-2 bg-primary text-primary-foreground hover:bg-primary-hover">
            <Printer className="size-4" aria-hidden="true" />
            {attempted ? "Print again via RawBT" : "Print directly via RawBT"} ({last - first})
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            {attempted ? "Print requested. Check the physical labels before printing again." : "Uses your connected RawBT printer · 384 dots · one label per color and size."}
          </p>
          <Button type="button" variant="ghost" className="w-full text-xs" onClick={() => window.print()}>Use browser print instead</Button>
        </>
      ) : (
        <Button type="button" variant="outline" className="w-full gap-2" onClick={() => window.print()}>
          <Printer className="size-4" aria-hidden="true" /> Print labels
        </Button>
      )}
    </div>
  );
}
