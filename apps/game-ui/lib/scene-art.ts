/**
 * Swappable art for each layer of the table scene, listed back to front.
 *
 * To add a location, table or outfit: drop in an image and append it to its layer.
 * Backgrounds and tables are full 756x1344 canvases (scripts/build-scene-layers.py).
 * Characters fill their SPRITE_BOX, so a new outfit must keep the same pose and crop.
 */
const ASSET_V = "25";

export type SceneArt = {
  id: string;
  label: string;
  src: string;
  /** Backgrounds painted with the table already in them skip the table layer. */
  includesTable?: boolean;
};

const art = (id: string, label: string, path: string): SceneArt => ({
  id,
  label,
  src: `/sprites/${path}?v=${ASSET_V}`,
});

export const SCENE_LAYERS = ["background", "table", "shirley", "jim", "me"] as const;
export type SceneLayer = (typeof SCENE_LAYERS)[number];

/** The first entry of each layer is its default. */
export const SCENE_ART: Record<SceneLayer, readonly [SceneArt, ...SceneArt[]]> = {
  background: [
    { ...art("christmas", "Christmas fireplace", "scenes/background-christmas.png"), includesTable: true },
    art("kitchen", "Kitchen", "scenes/background-kitchen.png"),
  ],
  table: [art("farmhouse", "Farmhouse table", "scenes/table-farmhouse.png")],
  shirley: [art("classic", "Everyday outfit", "kitchen/sprite-shirley.png")],
  jim: [art("classic", "Everyday outfit", "kitchen/sprite-jim.png")],
  me: [art("classic", "Everyday outfit", "kitchen/sprite-me.png")],
};

export type SceneSelection = Partial<Record<SceneLayer, string>>;

/** The chosen image, or the default when the saved id no longer exists. */
export function sceneArt(layer: SceneLayer, selection: SceneSelection): SceneArt {
  const options = SCENE_ART[layer];
  return options.find((option) => option.id === selection[layer]) ?? options[0];
}

/** Id of the image `step` places along, wrapping at both ends. */
export function cycleSceneArt(layer: SceneLayer, selection: SceneSelection, step: 1 | -1): string {
  const options = SCENE_ART[layer];
  const index = options.indexOf(sceneArt(layer, selection));
  return options[(index + step + options.length) % options.length]!.id;
}
