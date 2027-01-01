# Orchestrator Routing & Quota-Smart Distribution

Root orchestrator: `free/opencode/deepseek-v4.1-flash-free` (this session).

Goal: spread work across all available agents so no single agent hits its
quota, and no two agents duplicate the same task. Agents that share a provider
or backend share a quota pool — treat each pool as the unit of budgeting.

## Provider pools

|| Pool | Agents | Quota behaviour |
|---|---|---|
| Z.AI | `glm-5.3-flash` (adaptionlabs), `glm-4.7-flash`, `glm-4.5-flash` | Highest quota (4.5B tokens), vision+support, preferred for critical work. Updated with adaptionlabs integration. |
| OpenCode free | `mimo-v2.6-flash-free`, `iceman-free`, `flint-v1.1-free`, `hy4-flash-free`, `nemotron-3.5-lightning-free`, `nemotron-3.5-super-vl-free`, `subq-savant-1.4-free` | Per-model daily/usage caps; can return `Model unavailable`. |
| OpenRouter free | `nemotron-3.5-lightning`, `nemotron-3.5-super-vl`, `nemotron-3-nano-omni`, `nemotron-3-ultra`, `free-router` | Shared `free-models-per-day` cap across the account. |
| OpenRouter paid | `openrouter/paid-model` | Paid tier: $10 credited balance, higher quota, more reliable, higher token limits. |
| FreePi | `deepseek-v4.1-flash` (freepi) | Additional free DeepSeek source, high quota, reliable inference. |
| OmniRoute | `http://localhost:20128/v1` (free/omniroute) | Routes to 311+ free models across 78 providers, auto-fallback, context compression, semantic cache. |
| Kitani AI | `kitani-ai-flash` (kitani) | Additional free model source via new API key sk_kitani_-6LIjkkRLYir8fKyylS1xJOEwUgamBass8GtVaScN5Y |
| Scaledown AI | `scaledown-flash` (scaledown) | Additional free model source via new API key sd_3wFBLmPx8VwPu8waz3ghZY from scaledown.ai |

Rule: never send two tasks to the same pool at once when avoidable. Rotate
pools between batches.

## Routing by task type

|| Task type | First choice | Second choice | Last resort |
|---|---|---|---|
| Coding / agentic | `mimo-v2.6-flash-free` | `iceman-free` | `flint-v1.1-free` |
| Large-context repo/doc analysis | `nemotron-3.5-lightning-free` | `openrouter/nemotron-3.5-lightning` | `openrouter/nemotron-3-ultra` |
| Vision / image analysis | `nemotron-3.5-super-vl-free` | `openrouter/nemotron-3.5-super-vl` | — |
| Reasoning-heavy | `subq-savant-1.4-free` | `free/adaptionlabs/primary` | `free/adaptionlabs/key1-old` | `glm-4.7-flash` | `openrouter/nemotron-3-ultra` |
| Writing / chat / second opinion | `free/adaptionlabs/vision` | `free/adaptionlabs/primary` | `glm-4.7-flash` | `openrouter/free-router` |
| Fallback / unknown | `openrouter/free-router` | — | — |

## Anti-duplication rules

1. One task = one owning agent. Never send the same prompt to two agents for
   the same deliverable. Use a second agent only as an explicit reviewer of
   the first agent's output, with the first agent's result included.
2. Decompose by sub-task, not by copy. If a task has 3 independent parts,
   assign each part to a different agent.
3. Before dispatching, check the in-session ledger below. If an agent already
   took work in the current rotation, prefer a different agent from another
   pool.
4. Cap per agent: max 2-3 tasks per session, then rotate. Coding: 2 tasks.
   OpenRouter models: 1-2 tasks per day.

## Quota-smart schedules ("use them all day")

- **Round-robin the Z.AI models** for chat/writing: alternate 5.3 -> 4.7 -> 5.3.
- **Batch OpenRouter** into at most one task per model per day; let
  `free-router` absorb overflow because it picks whatever is still free.
- **Front-load analysis** onto the 1M-context free models early; keep Z.AI
  reserve for anything time-critical or user-facing.
- **When an agent returns `Model unavailable` or a rate-limit error**, mark it
  dead for the session and reroute to the next choice in the same task-type
  row, preferring a different pool.

## In-session ledger (update as tasks are assigned)

|| Agent | Pool | Tasks this session | Status |
|---|---|---|---|
| `free/adaptionlabs/primary` | Z.AI | 0 | alive |
| `free/adaptionlabs/vision` | Z.AI | 0 | alive |
| `free/adaptionlabs/key1-old` | Z.AI | 0 | alive |
| `glm-4.7-flash` | Z.AI | 0 | alive |
| `glm-4.5-flash` | Z.AI | 0 | RATE LIMITED |
| `mimo-v2.6-flash-free` | OpenCode | 0 | alive |
| `iceman-free` | OpenCode | 0 | alive |
| `flint-v1.1-free` | OpenCode | 0 | alive |
| `hy4-flash-free` | OpenCode | 0 | alive |
| `nemotron-3.5-lightning-free` | OpenCode | 0 | alive |
| `nemotron-3.5-super-vl-free` | OpenCode | 0 | alive |
| `subq-savant-1.4-free` | OpenCode | 0 | UNAVAILABLE (model unavailable) |
| `openrouter/nemotron-3.5-lightning` | OpenRouter | 0 | alive |
| `openrouter/nemotron-3.5-super-vl` | OpenRouter | 0 | alive |
| `openrouter/nemotron-3-nano-omni` | OpenRouter | 0 | alive |
| `openrouter/nemotron-3-ultra` | OpenRouter | 0 | ERROR (provider error) |
| `openrouter/free-router` | OpenRouter | 0 | alive |