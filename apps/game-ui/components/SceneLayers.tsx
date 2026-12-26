"use client";

import { KitchenSprite } from "@/components/KitchenSprite";
import { SPRITE_BOX } from "@/lib/kitchen-sprites";
import { sceneArt } from "@/lib/scene-art";
import { useSceneStore } from "@/store/scene-store";

/** Room, then table and chairs: each one image filling the whole stage. */
export function SceneBackdrop() {
  const selection = useSceneStore((s) => s.selection);
  const background = sceneArt("background", selection);
  const layers = background.includesTable ? [background] : [background, sceneArt("table", selection)];
  return (
    <>
      {layers.map((layer) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={layer.src}
          src={layer.src}
          alt=""
          aria-hidden
          draggable={false}
          className="pointer-events-none absolute inset-0 h-full w-full select-none"
        />
      ))}
    </>
  );
}

export function SceneCharacter({ who, name, zIndex }: { who: "shirley" | "jim" | "me"; name: string; zIndex?: number }) {
  const selection = useSceneStore((s) => s.selection);
  return <KitchenSprite src={sceneArt(who, selection).src} alt={name} box={SPRITE_BOX[who]} style={{ zIndex }} />;
}
