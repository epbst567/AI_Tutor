import type { SupabaseClient } from "@supabase/supabase-js";
import type { AIUsageEvent, AIUsageRecorder } from "./usage";

export class SupabaseServiceUsageRecorder implements AIUsageRecorder {
  constructor(private readonly client: SupabaseClient) {}

  async record(event: AIUsageEvent) {
    const { error } = await this.client.from("usage_log").insert({
      institution_id: event.institutionId,
      user_id: event.userId,
      operation: event.operation,
      provider: event.provider,
      model: event.model,
      input_tokens: event.inputTokens,
      output_tokens: event.outputTokens,
      estimated_cost: event.estimatedCostUsd
    });

    if (error) throw new Error("AI usage could not be recorded");
  }
}

