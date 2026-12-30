import { describe, expect, it } from "vitest";
import { createOcrEngine } from "@/lib/ocr/engine";

const image = (width: number, height: number) => ({ width, height, data: new Uint8Array(width * height).fill(255) });

describe("OCR engine failures", () => {
  it("rejects instead of crashing the process, and keeps working", async () => {
    const engine = await createOcrEngine();
    try {
      // Fewer pixels than the header promises.
      await expect(engine.read({ ...image(400, 400), data: new Uint8Array(0) })).rejects.toThrow("OCR failed");
      expect(await engine.read(image(200, 80))).toEqual([]);
    } finally {
      await engine.close();
    }
  }, 30_000);
  it("does not wait for ever when a reading hangs", async () => {
    const engine = await createOcrEngine({ timeoutMs: 1 });
    await expect(engine.read(image(2000, 2000))).rejects.toThrow("OCR timed out");
    await engine.close();
  }, 30_000);
});
