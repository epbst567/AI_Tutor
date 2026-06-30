export type EmbeddingInputType = "document" | "query";

export type EmbeddingResult = {
  vectors: number[][];
  totalTokens: number;
  estimatedCostUsd: number;
};

export interface EmbeddingProvider {
  readonly provider: string;
  readonly model: string;
  readonly dimensions: number;
  embedDocuments(texts: string[]): Promise<EmbeddingResult>;
  embedQuery(text: string): Promise<EmbeddingResult>;
}

