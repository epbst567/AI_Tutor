export type AIUsageEvent = {
  institutionId: string;
  userId: string | null;
  operation: string;
  provider: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  estimatedCostUsd: number;
};

export interface AIUsageRecorder {
  record(event: AIUsageEvent): Promise<void>;
}

