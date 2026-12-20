import { z } from "zod";

export class ArtifactError extends Error {
  constructor(artifact: string, detail: string) {
    super(`Invalid artifact "${artifact}":\n${detail}`);
    this.name = "ArtifactError";
  }
}

export function parseArtifact<T extends z.ZodType>(artifact: string, schema: T, data: unknown): z.infer<T> {
  const result = schema.safeParse(data);
  if (!result.success) throw new ArtifactError(artifact, z.prettifyError(result.error));
  return result.data;
}
