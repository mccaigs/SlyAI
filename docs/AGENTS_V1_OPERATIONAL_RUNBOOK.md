# Agents v1 Operational Runbook

## Rollout Risks

- Feature flag drift:
  - Risk: `agents_enabled` may be toggled inconsistently across environments.
  - Mitigation: verify flag state before and after deployment in admin kill switches.

- Agent availability mismatches:
  - Risk: users can retain stale `agent` URL params after an agent is deleted or disabled.
  - Mitigation: server-side resolution returns user-safe fallback guidance and blocks execution.

- Tool scope drift:
  - Risk: misconfigured `allowedTools` could permit broader tool routing than intended.
  - Mitigation: server enforces mapped tool allowlist and falls back to `chat` when blocked.

- Mid-session revocation:
  - Risk: feature access can be revoked while a session is open.
  - Mitigation: each message re-checks feature access and usage/subscription enforcement server-side.

- Observability blind spots:
  - Risk: agent traffic blends into baseline chat usage.
  - Mitigation: usage records for agent requests are tagged as `agent_<tool>`.

## Rollback Strategy (No Data Migration Required)

1. Disable Agents immediately:
   - Set feature flag `agents_enabled = false`.
2. Validate fallback:
   - Confirm agent requests return user-safe access-blocked messages.
   - Confirm baseline chat remains operational.
3. Monitor:
   - Watch error logs for `agent_access_blocked` and `agent_chat_completion` events.
4. Re-enable only after fix validation:
   - Restore `agents_enabled = true` and run smoke checks on agent and non-agent chats.

## Smoke Checks

- Agents ON:
  - Agent chat works and usage is logged as `agent_<tool>`.
- Agents OFF:
  - Agent chat is blocked safely with no stack traces.
- Standard chat:
  - Works unchanged with no extra agent network calls.
