import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CardSprite } from "./CardSprite";

describe("CardSprite", () => {
  it("matches snapshot face-up", () => {
    const markup = renderToStaticMarkup(<CardSprite cardKey="10H" />);
    expect(markup).toMatchSnapshot();
  });

  it("matches snapshot face-down", () => {
    const markup = renderToStaticMarkup(<CardSprite cardKey="BACK" faceDown />);
    expect(markup).toMatchSnapshot();
  });
});
