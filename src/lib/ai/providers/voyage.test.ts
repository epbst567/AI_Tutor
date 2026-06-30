import { describe, expect, it, vi } from "vitest";
import { VoyageEmbeddingProvider } from "./voyage";

function responseFor(input: string[]) {
  return new Response(JSON.stringify({
    data: input.map((_, index) => ({ index, embedding: Array(512).fill(index + 0.25) })),
    usage: { total_tokens: input.length * 10 }
  }), { status: 200, headers: { "Content-Type": "application/json" } });
}

describe("Voyage embedding provider", () => {
  it("uses query input type and validates native 512-dimensional vectors", async () => {
    const fetchMock = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      const body = JSON.parse(init?.body as string) as { input: string[]; input_type: string; model: string };
      expect(body.input_type).toBe("query");
      expect(body.model).toBe("voyage-3-lite");
      return responseFor(body.input);
    });
    const provider = new VoyageEmbeddingProvider({ apiKey: "test-key", fetchImplementation: fetchMock });
    const result = await provider.embedQuery("How do Python functions return values?");
    expect(result.vectors[0]).toHaveLength(512);
    expect(result.totalTokens).toBe(10);
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("batches documents without changing order", async () => {
    const batches: string[][] = [];
    const fetchMock = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      const body = JSON.parse(init?.body as string) as { input: string[]; input_type: string };
      batches.push(body.input);
      expect(body.input_type).toBe("document");
      return responseFor(body.input);
    });
    const provider = new VoyageEmbeddingProvider({ apiKey: "test-key", fetchImplementation: fetchMock, maxBatchSize: 2 });
    const result = await provider.embedDocuments(["one", "two", "three"]);
    expect(batches).toEqual([["one", "two"], ["three"]]);
    expect(result.vectors).toHaveLength(3);
    expect(result.totalTokens).toBe(30);
  });

  it("rejects malformed provider output", async () => {
    const provider = new VoyageEmbeddingProvider({
      apiKey: "test-key",
      fetchImplementation: vi.fn(async () => new Response(JSON.stringify({
        data: [{ index: 0, embedding: [1, 2, 3] }],
        usage: { total_tokens: 3 }
      }), { status: 200 }))
    });
    await expect(provider.embedQuery("query")).rejects.toThrow("invalid embedding response");
  });
});

