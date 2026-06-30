import { z } from "zod";
import type { EmbeddingInputType, EmbeddingProvider, EmbeddingResult } from "../embeddings/types";

const voyageResponseSchema = z.object({
  data: z.array(z.object({
    embedding: z.array(z.number().finite()).length(512),
    index: z.number().int().min(0)
  })),
  usage: z.object({ total_tokens: z.number().int().min(0) })
}).passthrough();

export type VoyageEmbeddingProviderOptions = {
  apiKey?: string;
  fetchImplementation?: typeof fetch;
  timeoutMs?: number;
  maxBatchSize?: number;
};

const MODEL = "voyage-3-lite";
const DIMENSIONS = 512;
const COST_PER_MILLION_TOKENS_USD = 0.02;

export class VoyageEmbeddingProvider implements EmbeddingProvider {
  readonly provider = "voyage";
  readonly model = MODEL;
  readonly dimensions = DIMENSIONS;
  private readonly apiKey: string;
  private readonly fetchImplementation: typeof fetch;
  private readonly timeoutMs: number;
  private readonly maxBatchSize: number;

  constructor(options: VoyageEmbeddingProviderOptions = {}) {
    const apiKey = options.apiKey ?? process.env.VOYAGE_API_KEY;
    if (!apiKey?.trim()) throw new Error("VOYAGE_API_KEY is not configured");
    this.apiKey = apiKey;
    this.fetchImplementation = options.fetchImplementation ?? fetch;
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxBatchSize = options.maxBatchSize ?? 64;
    if (this.maxBatchSize < 1 || this.maxBatchSize > 1_000) throw new Error("Voyage batch size is invalid");
  }

  embedDocuments(texts: string[]) {
    return this.embed(texts, "document");
  }

  embedQuery(text: string) {
    return this.embed([text], "query");
  }

  private async request(input: string[], inputType: EmbeddingInputType) {
    let lastStatus = 0;

    for (let attempt = 0; attempt < 3; attempt += 1) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), this.timeoutMs);

      try {
        const response = await this.fetchImplementation("https://api.voyageai.com/v1/embeddings", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${this.apiKey}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ input, model: this.model, input_type: inputType, truncation: false }),
          signal: controller.signal
        });
        lastStatus = response.status;

        if (response.ok) return voyageResponseSchema.parse(await response.json());
        if (response.status !== 429 && response.status < 500) break;
      } catch (error) {
        if (error instanceof z.ZodError) throw new Error("Voyage returned an invalid embedding response");
        if (attempt === 2) throw new Error("Voyage embedding request failed");
      } finally {
        clearTimeout(timeout);
      }

      await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
    }

    throw new Error(`Voyage embedding request failed with status ${lastStatus || "unknown"}`);
  }

  private async embed(texts: string[], inputType: EmbeddingInputType): Promise<EmbeddingResult> {
    if (texts.length === 0) return { vectors: [], totalTokens: 0, estimatedCostUsd: 0 };
    if (texts.some((text) => !text.trim())) throw new Error("Embedding input cannot be empty");

    const vectors: number[][] = [];
    let totalTokens = 0;

    for (let start = 0; start < texts.length; start += this.maxBatchSize) {
      const batch = texts.slice(start, start + this.maxBatchSize);
      const response = await this.request(batch, inputType);
      const ordered = [...response.data].sort((left, right) => left.index - right.index);
      if (ordered.length !== batch.length) throw new Error("Voyage returned the wrong number of embeddings");
      vectors.push(...ordered.map((item) => item.embedding));
      totalTokens += response.usage.total_tokens;
    }

    return {
      vectors,
      totalTokens,
      estimatedCostUsd: Number(((totalTokens / 1_000_000) * COST_PER_MILLION_TOKENS_USD).toFixed(6))
    };
  }
}
