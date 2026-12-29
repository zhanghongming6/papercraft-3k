import { MAX_SOLDIERS } from './SoldierStore';

export class SpatialGrid {
  readonly minX = -130;
  readonly minZ = -130;
  readonly cellSize = 2.0;
  readonly invCellSize = 0.5;
  readonly cols = 130;
  readonly cellHead: Int32Array;
  readonly next = new Int32Array(MAX_SOLDIERS);

  constructor() {
    this.cellHead = new Int32Array(this.cols * this.cols);
    this.cellHead.fill(-1);
  }

  clear(): void {
    this.cellHead.fill(-1);
  }

  insert(id: number, x: number, z: number): void {
    let cx = ((x - this.minX) * this.invCellSize) | 0;
    let cz = ((z - this.minZ) * this.invCellSize) | 0;
    if (cx < 0) cx = 0;
    else if (cx >= this.cols) cx = this.cols - 1;
    if (cz < 0) cz = 0;
    else if (cz >= this.cols) cz = this.cols - 1;

    const cellIdx = cz * this.cols + cx;
    this.next[id] = this.cellHead[cellIdx];
    this.cellHead[cellIdx] = id;
  }
}
