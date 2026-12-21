"use client";

/**
 * Loader for the Phase 5 quantized point-cloud binaries. Pure TypeScript,
 * no rendering library; the Three.js work stays in portrait-scene-runtime.
 */

const MAGIC = "ATRB";
const VERSION = 1;
const RANGE = 1.5;

export interface AtriumPointShape {
  readonly positions: Uint8Array;
  readonly luminance: Uint8Array;
  readonly motion: Uint8Array;
}

export interface AtriumPointData {
  readonly count: number;
  readonly grid: number;
  readonly shapes: readonly AtriumPointShape[];
}

export function dequantize(value: number): number {
  return (value / 255) * (2 * RANGE) - RANGE;
}

export async function loadAtriumPoints(source: string): Promise<AtriumPointData> {
  const response = await fetch(source);
  if (!response.ok) {
    throw new Error(`Atrium point binary failed: ${response.status}`);
  }
  const buffer = await response.arrayBuffer();
  const view = new DataView(buffer);
  if (buffer.byteLength < 16) throw new Error("Atrium point binary truncated");
  const magic = String.fromCharCode(
    view.getUint8(0),
    view.getUint8(1),
    view.getUint8(2),
    view.getUint8(3),
  );
  if (magic !== MAGIC) throw new Error("Atrium point binary has wrong magic");
  const version = view.getUint16(4, true);
  const shapeCount = view.getUint16(6, true);
  const count = view.getUint32(8, true);
  const grid = view.getUint32(12, true);
  if (version !== VERSION || shapeCount < 1 || shapeCount > 4 || count < 1) {
    throw new Error("Atrium point binary has unsupported header");
  }
  const expected = 16 + shapeCount * count * 5;
  if (buffer.byteLength < expected) {
    throw new Error("Atrium point binary body truncated");
  }

  let offset = 16;
  const shapes: AtriumPointShape[] = [];
  for (let shape = 0; shape < shapeCount; shape += 1) {
    const positions = new Uint8Array(buffer, offset, count * 3);
    offset += count * 3;
    const luminance = new Uint8Array(buffer, offset, count);
    offset += count;
    const motion = new Uint8Array(buffer, offset, count);
    offset += count;
    shapes.push({ positions, luminance, motion });
  }
  return { count, grid, shapes };
}

/** Fills a Float32Array from a quantized shape, for geometry updates. */
export function decodeAtriumShape(
  shape: AtriumPointShape,
  target: Float32Array,
): void {
  const count = target.length / 3;
  for (let index = 0; index < count; index += 1) {
    const offset = index * 3;
    target[offset] = dequantize(shape.positions[offset] ?? 0);
    target[offset + 1] = dequantize(shape.positions[offset + 1] ?? 0);
    target[offset + 2] = dequantize(shape.positions[offset + 2] ?? 0);
  }
}
