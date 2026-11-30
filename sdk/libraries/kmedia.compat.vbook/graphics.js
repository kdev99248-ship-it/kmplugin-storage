import { KMediaError } from "kmedia";

const images = new WeakMap();
function number(value, name) {
  if (!Number.isFinite(value)) throw new KMediaError("invalid", `${name} must be finite`);
  return value;
}

/** Canvas calls collect rectangles; the TV.3 host decodes and draws off main. */
export function createGraphics(image) {
  function api() {
    if (!image?.compose || !image?.info) throw new KMediaError("unavailable", "This app does not provide TV.3 image composition");
    return image;
  }
  return Object.freeze({
    async createImage(base64) {
      const src = String(base64).startsWith("data:") ? String(base64) : `data:image/jpeg;base64,${String(base64)}`;
      const dimensions = await api().info(src);
      const result = Object.freeze({ width: dimensions.width, height: dimensions.height });
      images.set(result, src);
      return result;
    },
    createCanvas(width, height) {
      for (const dimension of [width, height]) {
        if (!Number.isInteger(dimension) || dimension < 1 || dimension > 8192) throw new KMediaError("invalid", "Canvas dimensions must be 1..8192");
      }
      if (width * height > 16000000) throw new KMediaError("quota", "Canvas exceeds 16 million pixels");
      const parts = [];
      const canvas = {
        width, height,
        drawImage(source, ...args) {
          if (!images.has(source)) throw new KMediaError("invalid", "Expected an image returned by createImage");
          if (![2, 4, 8].includes(args.length)) throw new KMediaError("invalid", "drawImage expects 3, 5 or 9 arguments");
          args.forEach((value) => number(value, "drawImage coordinate"));
          let sx = 0, sy = 0, sw = source.width, sh = source.height;
          let dx, dy, dw = sw, dh = sh;
          if (args.length === 8) [sx, sy, sw, sh, dx, dy, dw, dh] = args;
          else if (args.length === 4) [dx, dy, dw, dh] = args;
          else [dx, dy] = args;
          if (sw <= 0 || sh <= 0 || dw <= 0 || dh <= 0 || sx < 0 || sy < 0 || sx + sw > source.width || sy + sh > source.height) {
            throw new KMediaError("invalid", "Invalid drawImage source or dimensions");
          }
          if (parts.length >= 1024) throw new KMediaError("quota", "Canvas exceeds 1024 draw calls");
          parts.push({ src: images.get(source), sx, sy, sw, sh, dx, dy, dw, dh, rotate: 0 });
          return canvas;
        },
        async capture() {
          const result = await api().compose({ width, height, parts: parts.map((part) => ({ ...part })), format: "jpeg", output: "dataUri" });
          if (typeof result !== "string" || !result.startsWith("data:image/jpeg;base64,")) throw new KMediaError("invalid", "Image host must return a JPEG data URI");
          return result.slice(result.indexOf(",") + 1);
        },
        clear() { parts.length = 0; return canvas; },
      };
      return Object.freeze(canvas);
    },
  });
}
