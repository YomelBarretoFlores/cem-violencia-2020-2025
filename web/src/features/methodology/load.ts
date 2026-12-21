import cleaningJson from "@/data/generated/methodology_cleaning.json";
import modelsJson from "@/data/generated/methodology_models.json";
import qualityJson from "@/data/generated/methodology_quality.json";
import statsJson from "@/data/generated/methodology_stats.json";
import { parseArtifact } from "@/data/parse";
import { methodologySchemas } from "@/data/schemas";

// Typed per-report loaders: the generic loadMethodology returns a union of the four report types.
function once<T>(load: () => T): () => T {
  let value: T | undefined;
  return () => (value ??= load());
}

export const loadQuality = once(() => parseArtifact("methodology_quality", methodologySchemas.quality, qualityJson));
export const loadCleaning = once(() => parseArtifact("methodology_cleaning", methodologySchemas.cleaning, cleaningJson));
export const loadStats = once(() => parseArtifact("methodology_stats", methodologySchemas.stats, statsJson));
export const loadModels = once(() => parseArtifact("methodology_models", methodologySchemas.models, modelsJson));
