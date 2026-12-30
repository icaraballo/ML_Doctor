import regressionLab from './regression-lab.js';
import classifier2d from './classifier-2d.js';
import thresholdMetrics from './threshold-metrics.js';
import dataForge from './data-forge.js';
import daxSchemaLab from './dax-schema-lab.js';
import biCanvasStudio from './bi-canvas-studio.js';
import neuralForge from './neural-forge.js';
import visionOptics from './vision-optics.js';
import sequenceLlmStudio from './sequence-llm-studio.js';
import rlArena from './rl-arena.js';
import aiSystemsLab from './ai-systems-lab.js';

export const CONSOLES = {
  'regression-lab': regressionLab,
  'classifier-2d': classifier2d,
  'threshold-metrics': thresholdMetrics,
  'data-forge': dataForge,
  'dax-schema-lab': daxSchemaLab,
  'bi-canvas-studio': biCanvasStudio,
  'neural-forge': neuralForge,
  'vision-optics': visionOptics,
  'sequence-llm-studio': sequenceLlmStudio,
  'rl-arena': rlArena,
  'ai-systems-lab': aiSystemsLab,
};

export function getConsole(id) {
  const mod = CONSOLES[id];
  if (!mod) throw new Error(`Consola desconocida: ${id}`);
  return mod;
}
