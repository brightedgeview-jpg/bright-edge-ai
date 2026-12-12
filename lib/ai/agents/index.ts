/**
 * BRIGHT EDGE AI — Agent framework.
 *
 * An "agent" is a named, versioned unit of AI work (e.g. website generation).
 * Definitions live in code; each execution is persisted to `agent_runs` for
 * observability (input/output/error/token totals) using the service-role
 * client — agent runs always carry the job owner's id explicitly.
 *
 * The registry is deliberately tiny: register at import time, look up by id
 * in the queue worker. No reflection, no decorators, no client code.
 */

import { getAdminClient } from "@/lib/supabase/admin";

export interface AgentContext {
  /** Job owner (agent_runs.owner_id / rows created on their behalf). */
  ownerId: string;
  /** Linked jobs.id, when the agent was dispatched from the queue. */
  jobId?: string;
  /** Persisted agent_runs.id for progress updates. */
  runId?: string;
  /** Poll between long stages so cancels are honoured promptly. */
  isCancelled?: () => boolean | Promise<boolean>;
}

export type AgentInput = Record<string, unknown>;
export type AgentOutput = Record<string, unknown>;

export interface AgentDefinition {
  id: string;
  name: string;
  description: string;
  version: number;
  execute: (input: AgentInput, ctx: AgentContext) => Promise<AgentOutput>;
}

const registry = new Map<string, AgentDefinition>();

export function registerAgent(def: AgentDefinition): void {
  if (registry.has(def.id)) {
    throw new Error(`Agent "${def.id}" is already registered`);
  }
  registry.set(def.id, def);
}

export function getAgent(id: string): AgentDefinition | undefined {
  return registry.get(id);
}

export function listAgents(): Array<Pick<AgentDefinition, "id" | "name" | "description" | "version">> {
  return [...registry.values()].map(({ id, name, description, version }) => ({
    id,
    name,
    description,
    version,
  }));
}

/* ── agent_runs persistence (service role, owner-scoped by hand) ────────── */

export async function startAgentRun(
  agentId: string,
  input: AgentInput,
  ctx: AgentContext
): Promise<string | null> {
  const { data, error } = await getAdminClient()
    .from("agent_runs")
    .insert({
      owner_id: ctx.ownerId,
      agent_id: agentId,
      status: "running",
      input,
      job_id: ctx.jobId ?? null,
      started_at: new Date().toISOString(),
    })
    .select("id")
    .single();
  if (error) {
    console.error("[agents] startAgentRun failed:", error.message);
    return null;
  }
  return data.id as string;
}

export async function finishAgentRun(
  runId: string | null | undefined,
  status: "completed" | "failed" | "cancelled",
  patch: {
    output?: AgentOutput;
    error?: string;
    promptTokens?: number;
    completionTokens?: number;
  } = {}
): Promise<void> {
  if (!runId) return;
  const { error } = await getAdminClient()
    .from("agent_runs")
    .update({
      status,
      output: patch.output ?? null,
      error: patch.error ?? null,
      prompt_tokens: patch.promptTokens ?? 0,
      completion_tokens: patch.completionTokens ?? 0,
      finished_at: new Date().toISOString(),
    })
    .eq("id", runId);
  if (error) console.error("[agents] finishAgentRun failed:", error.message);
}
