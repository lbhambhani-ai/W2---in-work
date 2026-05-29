import { describe, expect, it } from "vitest";
import { resizedHeightForImageAspect } from "../scripts/figma-image-sizing.mjs";

describe("Figma screenshot image sizing", () => {
  it("resizes the target node height to preserve the PNG aspect ratio", () => {
    expect(resizedHeightForImageAspect({
      nodeWidth: 375,
      imageWidth: 720,
      imageHeight: 1926
    })).toBeCloseTo(1003.125, 3);
  });
});
