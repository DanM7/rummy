import type { CSSProperties } from "react";
import layout from "@/lib/kitchen-layout.json";

/** Assets built by scripts/build-kitchen-assets.py from the Gemini kitchen wireframe. */
const ASSET_V = "17";
export const KITCHEN_SPRITE = {
  /** Christmas living-room wall over the kitchen table and floor (scripts/build-christmas-backdrop.py). */
  plate: `/sprites/kitchen/bg-plate-christmas.png?v=${ASSET_V}`,
  /** The original kitchen wall, kept for a later scene. */
  kitchenPlate: `/sprites/kitchen/bg-plate.png?v=${ASSET_V}`,
  shirley: `/sprites/kitchen/sprite-shirley.png?v=${ASSET_V}`,
  jim: `/sprites/kitchen/sprite-jim.png?v=${ASSET_V}`,
  me: `/sprites/kitchen/sprite-me.png?v=${ASSET_V}`,
} as const;

export type SourceBox = readonly [x0: number, y0: number, x1: number, y1: number];

export const SOURCE_WIDTH = layout.sourceWidth;
export const SOURCE_HEIGHT = layout.sourceHeight;

export const SPRITE_BOX = {
  shirley: layout.sprites.shirley as unknown as SourceBox,
  jim: layout.sprites.jim as unknown as SourceBox,
  me: layout.sprites.me as unknown as SourceBox,
};

/** Where young-me's fists hold cards: [x, y, lean in degrees], source px. */
export const ME_GRIPS = layout.meGrips as unknown as Record<"left" | "right", readonly [number, number, number]>;

/**
 * Length in reference-image pixels. Resolves against `--u`, which the stage
 * defines as one source pixel of the scaled playfield.
 */
export function u(px: number): string {
  return `calc(${px} * var(--u))`;
}

/** Absolute placement for a box given in reference-image pixels. */
export function place([x0, y0, x1, y1]: SourceBox): CSSProperties {
  return {
    position: "absolute",
    left: u(x0),
    top: u(y0),
    width: u(x1 - x0),
    height: u(y1 - y0),
  };
}
