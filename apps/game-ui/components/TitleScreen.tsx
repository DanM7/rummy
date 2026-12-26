"use client";

import { useEffect, useRef, useState } from "react";
import { DialogueSpeaker, titleBanterSequence } from "@rummy/shared-types";
import { Conversation } from "@/components/Conversation";
import { PlayingCard } from "@/components/PlayingCard";
import { SceneBackdrop, SceneCharacter } from "@/components/SceneLayers";
import {
  OPPONENT_GRIPS,
  place,
  SOURCE_HEIGHT,
  SOURCE_WIDTH,
  u,
  type SourceBox,
} from "@/lib/kitchen-sprites";

function TitleHeldCards({ count, grip }: { count: number; grip: readonly [number, number, number] }) {
  const [gx, gy, lean] = grip;
  const cardWidth = 28;
  const height = cardWidth * 1.4;
  const mid = (count - 1) / 2;
  const spread = Math.min(5, 24 / Math.max(1, count));
  const step = Math.min(5, 32 / Math.max(1, count - 1) || 5);
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <PlayingCard
          key={`title-held-${gx}-${i}`}
          faceDown
          width={cardWidth}
          style={{
            position: "absolute",
            left: u(gx - cardWidth / 2 + (i - mid) * step),
            top: u(gy - height + 6),
            zIndex: 8 + i,
            transform: `rotate(${lean + (i - mid) * spread}deg)`,
            transformOrigin: "50% 100%",
            pointerEvents: "none",
          }}
        />
      ))}
    </>
  );
}

const PLAY_BTN: SourceBox = [248, 600, 508, 700];
const RULES_BTN: SourceBox = [78, 620, 228, 700];
const ABOUT_BTN: SourceBox = [528, 620, 678, 700];
const TITLE_CHAT_LIMIT = 6;
const TITLE_CHAT_MS = 3200;

/** Full catalog banter, looped on the title screen. */
const CHAT = titleBanterSequence();

function titleSeat(speaker: DialogueSpeaker): number {
  return speaker === DialogueSpeaker.Shirley ? 1 : 2;
}

function titleSeatName(seat: number): string {
  return seat === 1 ? "Shirley" : "Jim";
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
        color: emphasis ? "#1c1f22" : undefined,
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
  const appendedStep = useRef(0);
  const [lines, setLines] = useState(() => {
    const first = CHAT[0];
    return first ? [{ seat: titleSeat(first.speaker), text: first.text }] : [];
  });

  useEffect(() => {
    if (CHAT.length === 0) return;
    const id = window.setInterval(() => {
      setStep((n) => n + 1);
    }, TITLE_CHAT_MS);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (step === 0 || appendedStep.current === step) return;
    appendedStep.current = step;
    const line = CHAT[step % CHAT.length];
    if (!line) return;
    setLines((prev) => [...prev, { seat: titleSeat(line.speaker), text: line.text }].slice(-TITLE_CHAT_LIMIT));
  }, [step]);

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
          <SceneBackdrop />
          <SceneCharacter who="shirley" name="Shirley" />
          <SceneCharacter who="jim" name="Jim" />
          <TitleHeldCards count={7} grip={OPPONENT_GRIPS.shirley} />
          <TitleHeldCards count={7} grip={OPPONENT_GRIPS.jim} />
          <Conversation lines={lines} seatName={titleSeatName} fadeMs={700} box={[0, 28, 756, 248]} />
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

const SCENE_BG = { background: "radial-gradient(ellipse at 50% 30%, #6a4a30 0%, #2a1810 72%)" } as const;

function LockIcon() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      className="absolute right-3 top-3 h-6 w-6 text-[#fff6df]"
      fill="currentColor"
    >
      <path d="M17 9h-1V7a4 4 0 0 0-8 0v2H7a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2Zm-7-2a2 2 0 1 1 4 0v2h-4V7Zm3 9.7V18h-2v-1.3a1.5 1.5 0 1 1 2 0Z" />
    </svg>
  );
}

function PickerHeading({ children }: { children: string }) {
  return (
    <h2
      className="text-center text-2xl font-black tracking-wide text-[#fff6df] sm:text-4xl"
      style={{ textShadow: "3px 3px 0 #09266e" }}
    >
      {children}
    </h2>
  );
}

function BackLink({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full rounded-xl border-2 border-[#fff6df]/40 px-4 py-3 text-sm font-bold text-[#fff6df]"
    >
      Back
    </button>
  );
}

export function ScenePicker({ onPick, onBack }: { onPick: () => void; onBack: () => void }) {
  return (
    <div className="flex h-[100dvh] w-full flex-col items-center justify-center gap-6 px-6" style={SCENE_BG}>
      <PickerHeading>Where are we playing?</PickerHeading>
      <div className="grid w-full max-w-md gap-4">
        <button type="button" onClick={onPick} className="kitchen-btn rounded-xl border-4 border-[#061a4a] px-4 py-5 text-lg font-extrabold">
          My House at Christmas
        </button>
        <button
          type="button"
          disabled
          aria-label="Thanksgiving at Pop & Grandma's, locked"
          className="kitchen-btn relative rounded-xl border-4 border-[#061a4a] px-4 py-5 pr-12 text-lg font-extrabold"
        >
          Thanksgiving at Pop &amp; Grandma&apos;s
          <LockIcon />
        </button>
        <button
          type="button"
          disabled
          aria-label="Jekyll Island, locked"
          className="kitchen-btn relative rounded-xl border-4 border-[#061a4a] px-4 py-5 pr-12 text-lg font-extrabold"
        >
          Jekyll Island
          <LockIcon />
        </button>
        <BackLink onClick={onBack} />
      </div>
    </div>
  );
}

const LOCKED_NAMED_PLAYERS = ["Timmy", "Kathie", "Magoo"] as const;

export function PlayerPicker({ onPick, onBack }: { onPick: (name: string) => void; onBack: () => void }) {
  return (
    <div className="flex h-[100dvh] w-full flex-col items-center gap-3 px-4 py-4 sm:gap-4 sm:px-6 sm:py-6" style={SCENE_BG}>
      <PickerHeading>Who&apos;s playing?</PickerHeading>
      <div className="grid min-h-0 w-full max-w-md flex-1 grid-cols-2 grid-rows-3 gap-3">
        <button
          type="button"
          onClick={() => onPick("Danny")}
          className="kitchen-btn relative h-full min-h-0 flex-col gap-1 overflow-hidden rounded-xl border-4 border-[#061a4a] p-1.5 pb-2"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/sprites/kitchen/sprite-danny.png"
            alt="Danny"
            draggable={false}
            className="min-h-0 w-full flex-1 rounded-lg object-cover object-[center_18%]"
            style={{ imageRendering: "pixelated" }}
          />
          <span className="text-base font-extrabold sm:text-lg">Danny</span>
        </button>
        {LOCKED_NAMED_PLAYERS.map((name) => (
          <button
            key={name}
            type="button"
            disabled
            aria-label={`${name}, locked`}
            className="kitchen-btn h-full min-h-0 rounded-xl border-4 border-[#061a4a] px-3 py-3 text-lg font-extrabold"
          >
            {name}
          </button>
        ))}
        {["mystery-1", "mystery-2"].map((id) => (
          <button
            key={id}
            type="button"
            disabled
            aria-label="Locked player"
            className="kitchen-btn h-full min-h-0 rounded-xl border-4 border-[#061a4a] px-3 py-3 text-5xl font-black sm:text-6xl"
          >
            ?
          </button>
        ))}
      </div>
      <div className="w-full max-w-md shrink-0">
        <BackLink onClick={onBack} />
      </div>
    </div>
  );
}
