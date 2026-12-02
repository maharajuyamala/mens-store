"use client";

import { useEffect, useRef, useState } from "react";
import { ProductImage, ProductImagePlaceholder } from "@/components/ProductImage";
import { imageKitLoaderFor } from "@/lib/uploads/imagekit-loader";
import Link from "next/link";
import { Heart, ShoppingBag } from "lucide-react";
import type { ExploreProduct } from "@/lib/explore/types";
import { swatchColor } from "@/lib/explore/color-swatches";
import { cn, inr } from "@/lib/utils";
import { useWishlistStore } from "@/store/wishlistStore";


import { purchaseOptions, type PurchaseOption } from "@/lib/explore/purchase-options";

type Props = {
  product: ExploreProduct;
  onQuickAdd?: (product: ExploreProduct, option: PurchaseOption) => boolean;
  sizes?: string[];
  colors?: string[];
  imagePriority?: boolean;
  className?: string;
};

export function ExploreProductCard({
  product,
  onQuickAdd,
  sizes = [], colors = [],
  imagePriority = false,
  className,
}: Props) {
  const [addedFlash, setAddedFlash] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const flashTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [hasHovered, setHasHovered] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const toggleWishlist = useWishlistStore((s) => s.toggle);
  const inWishlist = useWishlistStore((s) => s.ids.includes(product.doc_id));

  const images =
    product.images.length > 0
      ? product.images
      : product.image
        ? [product.image]
        : [];
  const hasMultiple = images.length > 1;

  // Show up to 4 color swatches; collapse the rest behind a "+N" pill.
  const swatchColors = product.colors.slice(0, 4);
  const extraSwatchCount = Math.max(0, product.colors.length - swatchColors.length);

  /**
   * Black and white (and their near-pure equivalents) need a hairline border
   * so they don't blend into the surrounding dark gradient. Every other color
   * has enough chroma to stand on its own.
   */
  const needsSwatchBorder = (name: string, hex?: string) => {
    const n = name.trim().toLowerCase();
    if (n === "white" || n === "black") return true;
    if (!hex) return false;
    const h = hex.replace("#", "").toLowerCase();
    const normalized =
      h.length === 3
        ? h
            .split("")
            .map((c) => c + c)
            .join("")
        : h;
    if (!/^[0-9a-f]{6}$/.test(normalized)) return false;
    if (normalized === "000000") return true;
    if (normalized === "ffffff") return true;
    return false;
  };

  useEffect(() => {
    if (!hasMultiple || !isHovered || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Preview the next photo once, rather than running a carousel on every hovered card.
    const timer = window.setTimeout(() => setActiveIndex(1), 220);
    return () => window.clearTimeout(timer);
  }, [isHovered, hasMultiple]);

  useEffect(() => () => {
    if (flashTimeoutRef.current) clearTimeout(flashTimeoutRef.current);
  }, []);

  const [picking, setPicking] = useState(false);
  const options = onQuickAdd ? purchaseOptions(product, sizes, colors) : [];
  const label = (o: PurchaseOption) => [o.color, o.size].filter(Boolean).join(" / ");
  function choose(option: PurchaseOption) {
    if (!onQuickAdd?.(product, option)) return;
    setPicking(false);
    setAddedFlash(true);
    if (flashTimeoutRef.current) clearTimeout(flashTimeoutRef.current);
    flashTimeoutRef.current = setTimeout(() => setAddedFlash(false), 1400);
  }

  const onTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const dx = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
    if (Math.abs(dx) > 30 && hasMultiple) {
      if (dx < 0) {
        setActiveIndex((i) => (i + 1) % images.length);
      } else {
        setActiveIndex((i) => (i - 1 + images.length) % images.length);
      }
    }
    touchStartX.current = null;
  };

  const isSale =
    typeof product.compareAtPrice === "number" &&
    product.compareAtPrice > product.price;
  const isOut = product.stockStatus === "out_of_stock";

  const href = `/product-details?id=${encodeURIComponent(product.doc_id)}${sizes.length === 1 ? "&size=" + encodeURIComponent(sizes[0]) : ""}`;

  return (
    <article
      className={cn(
        "group/card relative isolate h-full min-h-0 overflow-hidden rounded-xl border border-white/[0.08] bg-zinc-950 shadow-[0_2px_20px_-4px_rgba(0,0,0,0.75)] ring-1 ring-black/40 transition-[transform,box-shadow,border-color] duration-300 sm:rounded-2xl",
        "hover:-translate-y-0.5 hover:border-orange-500/25 hover:shadow-[0_16px_40px_-12px_rgba(249,115,22,0.22)]",
        className
      )}
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") { setHasHovered(true); setIsHovered(true); }
      }}
      onPointerLeave={() => {
        if (isHovered) setActiveIndex(0);
        setIsHovered(false);
      }}
    >
      <div data-card-photo className="pointer-events-none relative aspect-[3/4] w-full bg-zinc-950">
        {/* Hit target + swipe — auto pointer-events above none parent */}
        <Link
          href={href}
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
          className="pointer-events-auto absolute inset-0 z-[2] rounded-[inherit] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950"
        >
          <span className="sr-only">
            View {product.name}, {inr.format(product.price)}
          </span>
        </Link>
        {images.length > 0 ? (
          <>
            {images.map((src, i) => {
              // Only render the active slide (+ the immediate next/prev once the
              // user has interacted) so a 5-image card doesn't kick off 5 network
              // fetches on first paint. Other slides stay null until needed.
              const nextIdx = (activeIndex + 1) % images.length;
              const prevIdx = (activeIndex - 1 + images.length) % images.length;
              const shouldRender =
                i === activeIndex ||
                (hasHovered && i < 2) ||
                (isHovered && (i === nextIdx || i === prevIdx));
              if (!shouldRender) return null;
              return (
                <div
                  key={`${src}-${i}`}
                  className={cn(
                    "absolute inset-0 motion-safe:transition-opacity motion-safe:duration-300 ease-out",
                    i === activeIndex ? "z-[1] opacity-100" : "z-0 opacity-0"
                  )}
                >
                  <ProductImage
                    src={src}
                    loader={imageKitLoaderFor(src)}
                    alt={
                      i === 0
                        ? product.name
                        : `${product.name} – view ${i + 1}`
                    }
                    fill
                    className={cn(
                      "object-contain object-center"
                    )}
                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                    priority={imagePriority && i === 0}
                    fetchPriority={imagePriority && i === 0 ? "high" : "auto"}

                  />
                </div>
              );
            })}
          </>
        ) : (
          <ProductImagePlaceholder />
        )}

        {/* Readability wash */}
        <div data-photo-wash
          className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-t from-black via-black/25 to-black/40 opacity-80 transition-opacity duration-300 group-hover/card:opacity-95"
          aria-hidden
        />

        {/* Added feedback — no extra footer space */}
        {addedFlash ? (
          <div className="pointer-events-none absolute left-1/2 top-12 z-[25] -translate-x-1/2 rounded-full border border-emerald-500/40 bg-emerald-600/95 px-3 py-1 text-[11px] font-semibold text-white shadow-lg backdrop-blur-sm">
            <span data-motion-confirm="true" className="inline-block">Added to bag</span>
          </div>
        ) : null}

        <div className="pointer-events-none absolute left-2.5 top-2.5 z-[15] flex flex-col gap-1 sm:left-3 sm:top-3">
          {isSale && (
            <span className="w-fit rounded-md bg-gradient-to-r from-orange-500 to-amber-400 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white shadow-md">
              Sale
            </span>
          )}
          {isOut && (
            <span className="w-fit rounded-md border border-white/20 bg-black/60 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-300 backdrop-blur-sm">
              Sold out
            </span>
          )}
        </div>

        {hasMultiple && (
          <div data-image-count className="pointer-events-none absolute right-2.5 top-2.5 z-[15] rounded-md border border-white/15 bg-black/55 px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-white/90 backdrop-blur-md sm:right-3 sm:top-3">
            {activeIndex + 1}/{images.length}
          </div>
        )}

        {hasMultiple && (
          <button
            type="button"
            data-next-photo
            className="hidden"
            aria-label={`Next photo of ${product.name}. Photo ${activeIndex + 1} of ${images.length}`}
            onClick={() => setActiveIndex((index) => (index + 1) % images.length)}
          >
            <span>{activeIndex + 1} / {images.length}</span>
          </button>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            toggleWishlist(product.doc_id);
          }}
          data-save
          data-motion-tap
          aria-label={inWishlist ? "Remove from wishlist" : "Add to wishlist"}
          aria-pressed={inWishlist}
          className={cn(
            "pointer-events-auto absolute right-2.5 z-[20] flex size-8 items-center justify-center rounded-full border shadow-md transition-all duration-200 sm:size-9 sm:right-3",
            hasMultiple ? "top-9 sm:top-10" : "top-2.5 sm:top-3",
            inWishlist
              ? "border-orange-400/50 bg-orange-500/25 text-orange-300"
              : "border-white/20 bg-black/45 text-white/90 backdrop-blur-md hover:border-orange-400/50 hover:bg-black/60 hover:text-orange-300"
          )}
        >
          <Heart
            data-motion-confirm={inWishlist}
            className={cn(
              "size-3.5 transition-transform active:scale-90 sm:size-4",
              inWishlist && "fill-orange-400 text-orange-300"
            )}
          />
        </button>

        {hasMultiple && (
          <div data-slide-dots
            className={cn(
              "pointer-events-auto absolute bottom-[3.25rem] inset-x-0 z-[20] flex justify-center gap-1 sm:bottom-[3.5rem]",
              "opacity-100 sm:opacity-0 sm:group-hover/card:opacity-100"
            )}
          >
            {images.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setActiveIndex(i);

                }}
                aria-label={`View image ${i + 1}`}
                className={cn(
                  "h-1 rounded-full transition-all duration-300",
                  i === activeIndex
                    ? "w-4 bg-white shadow-sm"
                    : "w-1 bg-white/40 hover:bg-white/80"
                )}
              />
            ))}
          </div>
        )}

      </div>
      <div data-card-caption className="pointer-events-none absolute inset-x-0 bottom-0 z-[10] bg-gradient-to-t from-black via-black/75 to-transparent px-2.5 pb-2 pt-10 sm:px-3 sm:pb-2.5 sm:pt-11">
        <h3
          className="truncate text-[13px] font-semibold leading-tight tracking-tight text-white drop-shadow-md sm:text-sm"
          title={product.name}
        >
          <Link href={href} tabIndex={-1}>{product.name}</Link>
        </h3>
        <div data-card-price className="mt-0.5 flex flex-nowrap items-baseline gap-1.5">
          <span className="shrink-0 text-[15px] font-bold tabular-nums tracking-tight text-orange-400 drop-shadow-sm sm:text-base">
            {inr.format(product.price)}
          </span>
          {isSale && typeof product.compareAtPrice === "number" && (
            <span className="min-w-0 truncate text-[11px] tabular-nums text-white/45 line-through">
              {inr.format(product.compareAtPrice)}
            </span>
          )}
        </div>
        {swatchColors.length > 0 && (
          <div className="mt-1 flex items-center gap-1">
            {swatchColors.map((c) => {
              const variant = product.colorVariants.find((v) => v.color === c);
              const fill = variant?.hex ?? swatchColor(c);
              const showBorder = needsSwatchBorder(c, variant?.hex);
              return (
                <span
                  key={c}
                  title={c}
                  aria-label={`Available in ${c}`}
                  className={cn(
                    "h-3 w-3 rounded-full ring-0",
                    showBorder
                      ? "border border-white/60 shadow-[0_0_0_1px_rgba(0,0,0,0.35)]"
                      : ""
                  )}
                  style={{ backgroundColor: fill }}
                />
              );
            })}
            {extraSwatchCount > 0 && (
              <span className="rounded-full bg-white/15 px-1.5 py-px text-[9px] font-semibold leading-none text-white/90 backdrop-blur-sm">
                +{extraSwatchCount}
              </span>
            )}
          </div>
        )}
      </div>

      {onQuickAdd && (
        <div data-quick-add className="pointer-events-auto absolute inset-x-0 bottom-0 z-[20] translate-y-full p-2 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/card:translate-y-0">
          <button
            type="button"
            onClick={() => options.length === 1 ? choose(options[0]) : setPicking(!picking)}
            data-motion-tap
            disabled={!options.length}
            className={cn(
              "flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold shadow-lg transition-all active:scale-[0.98] sm:gap-2 sm:py-2.5 sm:text-sm",
              addedFlash
                ? "bg-emerald-600 text-white"
                : isOut
                  ? "cursor-not-allowed border border-white/10 bg-zinc-800/95 text-zinc-500"
                  : "bg-gradient-to-r from-orange-500 to-amber-500 text-white hover:brightness-110"
            )}
          >
            <ShoppingBag data-motion-confirm={addedFlash} className="size-3.5 shrink-0 opacity-95 sm:size-4" />
            {addedFlash ? "Added ✓" : !options.length ? "Unavailable" : options.length === 1 ? ["Add", label(options[0])].filter(Boolean).join(" · ") : picking ? "Close picker" : "Choose size"}
          </button>
          {picking && options.length > 1 && (
            <fieldset className="relative z-30 mt-2 grid gap-1 bg-background p-1">
              <legend className="sr-only">Choose color and size</legend>
              {options.map(o => <button type="button" key={JSON.stringify([o.color, o.size])}
                className="min-h-11 rounded border px-2 text-sm" onClick={() => choose(o)}>{label(o)}</button>)}
            </fieldset>
          )}
        </div>
      )}
    </article>
  );
}
