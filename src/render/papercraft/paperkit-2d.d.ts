export function paperSheet(opts?: {
  size?: number;
  color?: string;
  seed?: number;
  fibres?: number;
  mottle?: number;
  grain?: number;
  tooth?: number;
  inclusions?: number;
  direction?: number;
}): HTMLCanvasElement;

export function normalMap(sheet: HTMLCanvasElement, strength?: number): HTMLCanvasElement;

export function rng(seed?: number): () => number;

export function mix(a: string, b: string, t: number): string;

export function shade(c: string, k: number): string;

export const shape: {
  rect: (w: number, h: number, y0?: number) => [number, number][];
  rounded?: (w: number, h: number, r: number, n?: number) => [number, number][];
  arch?: (w: number, h: number, n?: number) => [number, number][];
  [key: string]: unknown;
};
