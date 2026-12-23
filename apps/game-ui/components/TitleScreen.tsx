"use client";

import { useEffect, useState } from "react";
import { DialogueSpeaker, titleIdleDefaults, titleIdleSequence } from "@rummy/shared-types";
import { KITCHEN_SPRITE, place, SOURCE_HEIGHT, SOURCE_WIDTH, SPRITE_BOX, u, type SourceBox } from "@/lib/kitchen-sprites";

const BUBBLE_SHIRLEY: SourceBox = [24, 112, 228, 262];
const BUBBLE_JIM: SourceBox = [540, 112, 736, 262];
const PLAY_BTN: SourceBox = [248, 600, 508, 700];
const RULES_BTN: SourceBox = [78, 620, 228, 700];
const ABOUT_BTN: SourceBox = [528, 620, 678, 700];

/** Idle kitchen talk. Each line replaces that grandparent's bubble; the other stays. */
const CHAT = titleIdleSequence();
const TITLE_IDLE_DEFAULTS = titleIdleDefaults();

function SpeechBubble({ box, name, text, tail }: { box: SourceBox; name: string; text: string; tail: "left" | "right" }) {
  const background = name === "Shirley" ? "#d4a198" : "#b7c48f";
  return (
    <div
      className="z-20 border-solid border-[#222] text-[#141414]"
      style={{
        ...place(box),
        background,
        borderWidth: u(3),
        borderRadius: u(18),
        padding: `${u(10)} ${u(14)}`,
        fontSize: u(20),
        lineHeight: 1.15,
      }}
    >
      <p className="line-clamp-6 overflow-hidden">
        <span className="font-extrabold">{name}:</span> {text}
      </p>
      <span
        aria-hidden
        className="absolute rotate-45 border-solid border-[#222]"
        style={{
          width: u(20),
          height: u(20),
          bottom: u(-12),
          background,
          [tail === "left" ? "left" : "right"]: u(34),
          borderRightWidth: u(3),
          borderBottomWidth: u(3),
        }}
      />
    </div>
  );
}

function MenuButton({ box, onClick, children, emphasis }: { box: SourceBox; onClick: () => void; children: string; emphasis?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="kitchen-btn"
      style={{
        ...place(box),
        fontSize: u(emphasis ? 36 : 22),
        borderWidth: u(4),
        borderRadius: u(14),
        background: emphasis ? "linear-gradient(180deg, #f6d27a 0%, #e0a23a 100%)" : undefined,
      }}
    >
      {children}
    </button>
  );
}

/** Big block letters drawn small, then scaled so the edges stay chunky. */
function PixelTitle() {
  const lines = ["Rummy", "with my", "Grandparents"];
  const width = 180;
  const height = 96;
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#fff6df";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    const sizes = [26, 16, 22];
    let y = 4;
    lines.forEach((line, i) => {
      ctx.font = `900 ${sizes[i]}px "Arial Black", Impact, sans-serif`;
      ctx.fillStyle = "#3a2412";
      ctx.fillText(line, width / 2 + 3, y + 3);
      ctx.fillStyle = "#09266e";
      ctx.fillText(line, width / 2 + 2, y + 2);
      ctx.fillStyle = "#fff6df";
      ctx.fillText(line, width / 2, y);
      y += sizes[i] + (i === 0 ? 8 : 6);
    });
    setUrl(canvas.toDataURL());
  }, []);

  return (
    <div className="pointer-events-none absolute inset-x-0 top-[1%] z-30 flex h-[28%] items-center justify-center px-[4%]">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt="Rummy with my Grandparents"
          draggable={false}
          className="h-full max-w-[34rem] select-none object-contain"
          style={{ imageRendering: "pixelated" }}
        />
      ) : (
        <h1 className="text-center text-4xl font-black text-[#fff6df]">Rummy with my Grandparents</h1>
      )}
    </div>
  );
}

export function TitleScreen({
  onPlay,
  onRules,
  onAbout,
}: {
  onPlay: () => void;
  onRules: () => void;
  onAbout: () => void;
}) {
  const [step, setStep] = useState(0);
  const [lines, setLines] = useState({
    shirley: TITLE_IDLE_DEFAULTS[DialogueSpeaker.Shirley],
    jim: TITLE_IDLE_DEFAULTS[DialogueSpeaker.Jim],
  });

  useEffect(() => {
    const id = window.setInterval(() => {
      setStep((n) => {
        const next = (n + 1) % CHAT.length;
        const line = CHAT[next];
        if (line) setLines((prev) => ({ ...prev, [line.speaker]: line.text }));
        return next;
      });
    }, 3200);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div
      className="relative h-[100dvh] w-full overflow-hidden"
      style={{ background: "radial-gradient(ellipse at 50% 30%, #6a4a30 0%, #2a1810 72%)" }}
    >
      <PixelTitle />
      <div className="absolute inset-x-0 bottom-0 overflow-hidden" style={{ top: "30%" }}>
        <div
          className="absolute left-1/2 -translate-x-1/2 [container-type:size]"
          style={{
            aspectRatio: `${SOURCE_WIDTH} / ${SOURCE_HEIGHT}`,
            height: `${(SOURCE_HEIGHT / 820) * 100}%`,
            top: "0%",
            ["--u" as string]: `calc(100cqw / ${SOURCE_WIDTH})`,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={KITCHEN_SPRITE.plate} alt="" aria-hidden draggable={false} className="pointer-events-none absolute inset-0 h-full w-full select-none" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={KITCHEN_SPRITE.shirley} alt="Shirley" draggable={false} className="pointer-events-none absolute select-none" style={place(SPRITE_BOX.shirley)} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={KITCHEN_SPRITE.jim} alt="Jim" draggable={false} className="pointer-events-none absolute select-none" style={place(SPRITE_BOX.jim)} />
          <SpeechBubble box={BUBBLE_SHIRLEY} name="Shirley" text={lines.shirley} tail="right" />
          <SpeechBubble box={BUBBLE_JIM} name="Jim" text={lines.jim} tail="left" />
          <MenuButton box={RULES_BTN} onClick={onRules}>
            RULES
          </MenuButton>
          <MenuButton box={PLAY_BTN} onClick={onPlay} emphasis>
            PLAY!
          </MenuButton>
          <MenuButton box={ABOUT_BTN} onClick={onAbout}>
            ABOUT
          </MenuButton>
        </div>
      </div>
      <span className="sr-only">Idle line {step}</span>
    </div>
  );
}

export function ScenePicker({ onPick, onBack }: { onPick: () => void; onBack: () => void }) {
  return (
    <div
      className="flex h-[100dvh] w-full flex-col items-center justify-center gap-6 px-6"
      style={{ background: "radial-gradient(ellipse at 50% 30%, #6a4a30 0%, #2a1810 72%)" }}
    >
      <h2
        className="text-center text-2xl font-black tracking-wide text-[#fff6df] sm:text-4xl"
        style={{ textShadow: "3px 3px 0 #09266e" }}
      >
        Where are we playing?
      </h2>
      <div className="grid w-full max-w-md gap-4">
        <button type="button" onClick={onPick} className="kitchen-btn rounded-xl border-4 border-[#3a3f44] px-4 py-5 text-lg font-extrabold">
          My House at Christmas
        </button>
        <button type="button" onClick={onPick} className="kitchen-btn rounded-xl border-4 border-[#3a3f44] px-4 py-5 text-lg font-extrabold">
          Thanksgiving at Pop &amp; Grandma&apos;s
        </button>
        <button
          type="button"
          onClick={onBack}
          className="rounded-xl border-2 border-[#fff6df]/40 px-4 py-3 text-sm font-bold text-[#fff6df]"
        >
          Back
        </button>
      </div>
    </div>
  );
}
