export class FlapSpring {
  value: number;
  target: number;
  constructor(value?: number, opts?: Record<string, unknown>);
  step(dt: number): number;
  set(v: number): void;
  reset(v?: number): void;
}

export function windSway(t: number, phase?: number, amp?: number): number;
