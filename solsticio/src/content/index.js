import { ML_BLOCKS_1_4 } from './ml/blocks-1-4.js';
import { ML_BLOCKS_5_7 } from './ml/blocks-5-7.js';
import { IA_BLOCKS_1_3 } from './ia/blocks-1-3.js';
import { IA_BLOCKS_4_6 } from './ia/blocks-4-6.js';
import { IA_BLOCK_7 } from './ia/block-7.js';
import { BI_BLOCKS_1_3 } from './bi/blocks-1-3.js';
import { BI_BLOCKS_4_7 } from './bi/blocks-4-7.js';
import { CRISES } from './crises.js';

export const ALL_MISSIONS = [
  ...BI_BLOCKS_1_3,
  ...BI_BLOCKS_4_7,
  ...ML_BLOCKS_1_4,
  ...ML_BLOCKS_5_7,
  ...IA_BLOCKS_1_3,
  ...IA_BLOCKS_4_6,
  ...IA_BLOCK_7,
];

export const MISSION_BY_ID = Object.fromEntries(ALL_MISSIONS.map(m => [m.id, m]));

export const ALL_CRISES = CRISES;
export const CRISIS_BY_ID = Object.fromEntries(ALL_CRISES.map(c => [c.id, c]));
