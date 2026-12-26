"use client";

import { useLayoutEffect, useRef } from "react";
import { place, u, type SourceBox } from "@/lib/kitchen-sprites";
import { bubbleBackground } from "@/lib/table-talk";

export const CHAT_PANEL: SourceBox = [0, 8, 756, 248];

export function Conversation({
  lines,
  seatName,
  fadeMs = 3000,
  box = CHAT_PANEL,
}: {
  lines: { seat: number; text: string }[];
  seatName: (seat: number) => string;
  fadeMs?: number;
  box?: SourceBox;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const newestKey = `${lines.length}:${lines.at(-1)?.seat ?? ""}:${lines.at(-1)?.text ?? ""}`;

  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [lines, newestKey]);

  return (
    <div
      ref={scroller}
      className="chat-scroll z-20 overflow-y-scroll"
      style={place(box)}
      aria-label="Table conversation"
    >
      <div
        className="flex min-h-full flex-col justify-end"
        style={{ gap: u(12), padding: `${u(6)} ${u(22)} ${u(8)} ${u(12)}` }}
      >
        {lines.map((line, i) => {
          const mine = line.seat !== 1;
          const isNewest = i === lines.length - 1;
          const name = seatName(line.seat);
          return (
            <div
              key={`${i}-${line.seat}-${line.text}`}
              className={`flex ${mine ? "justify-end" : "justify-start"}`}
            >
              <p
                className={`w-fit max-w-[78%] border-solid border-[#222] text-[#141414] ${
                  isNewest ? "chat-fade-in" : ""
                }`}
                style={{
                  background: bubbleBackground(line.seat),
                  borderWidth: u(3),
                  borderRadius: u(18),
                  padding: `${u(9)} ${u(18)}`,
                  fontSize: u(27),
                  lineHeight: 1.15,
                  ["--chat-fade-ms" as string]: `${fadeMs}ms`,
                }}
              >
                <span className="font-extrabold">{name}:</span> {line.text}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
