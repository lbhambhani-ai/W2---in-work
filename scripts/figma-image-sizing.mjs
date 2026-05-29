export function resizedHeightForImageAspect({ nodeWidth, imageWidth, imageHeight }) {
  if (!nodeWidth || !imageWidth || !imageHeight) {
    throw new Error("nodeWidth, imageWidth, and imageHeight are required.");
  }
  return nodeWidth * (imageHeight / imageWidth);
}
