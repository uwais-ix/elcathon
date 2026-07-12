# Test Matrix: AI Stream Studio

**Status**: Verified by the final integrated release execution.

## New Active Route

| Route | State | Obligation | Evidence ID | Owner | Status |
|-------|-------|------------|-------------|-------|--------|
| `/offers/:offerId/overview` | Success | Complete role-aware dashboard and navigation | `PW-RT-16-S` | `stream-studio.spec.ts` | COVERED |
| `/offers/:offerId/overview` | Loading | Labeled stable loading state | `PW-RT-16-L` | `route-states.spec.ts` | COVERED |
| `/offers/:offerId/overview` | Empty | New offer shows truthful absence and next action | `PW-RT-16-E` | `route-states.spec.ts` | COVERED |
| `/offers/:offerId/overview` | Denial | Unauthorized actor receives no offer evidence | `PW-RT-16-D` | `route-states.spec.ts` | COVERED |
| `/offers/:offerId/overview` | Failure | Typed read failure retries without fabrication | `PW-RT-16-F` | `route-states.spec.ts` | COVERED |

## Public Operations

| Operation | Success evidence | Negative evidence | Status |
|-----------|------------------|-------------------|--------|
| `listAiRuntimeOptions` | `PW-API-listAiRuntimeOptions-S` | `PW-API-listAiRuntimeOptions-N` | COVERED |
| `duplicateStreamVersion` | `PW-API-duplicateStreamVersion-S` | `PW-API-duplicateStreamVersion-N` | COVERED |
| `uploadStreamTemplate` | `PW-API-uploadStreamTemplate-S` | `PW-API-uploadStreamTemplate-N` | COVERED |
| `validateStreamVersionDraft` | `PW-API-validateStreamVersionDraft-S` | `PW-API-validateStreamVersionDraft-N` | COVERED |
| `listStreamConfigurationProposals` | `PW-API-listStreamConfigurationProposals-S` | `PW-API-listStreamConfigurationProposals-N` | COVERED |
| `createStreamConfigurationProposal` | `PW-API-createStreamConfigurationProposal-S` | `PW-API-createStreamConfigurationProposal-N` | COVERED |
| `decideStreamConfigurationProposal` | `PW-API-decideStreamConfigurationProposal-S` | `PW-API-decideStreamConfigurationProposal-N` | COVERED |
| `getOfferDashboard` | `PW-API-getOfferDashboard-S` | `PW-API-getOfferDashboard-N` | COVERED |

## Stream Studio Transitions

| Transition | Success evidence | Failure evidence | Durable assertion | Status |
|------------|------------------|------------------|-------------------|--------|
| published -> duplicated draft | `PW-SS-TR-01-S` | `PW-SS-TR-01-F` | source immutable; copied lineage exact | COVERED |
| draft -> proposal running | `PW-SS-TR-02-S` | `PW-SS-TR-02-F` | attempt exists before external work | COVERED |
| running -> ready/failed | `PW-SS-TR-03-S` | `PW-SS-TR-03-F` | one terminal proposal or typed failure | COVERED |
| ready -> applied/dismissed/stale | `PW-SS-TR-04-S` | `PW-SS-TR-04-F` | explicit decision; stale has no mutation | COVERED |
| valid/invalid draft -> publication | `PW-SS-TR-05-S` | `PW-SS-TR-05-F` | pinned definition or unchanged draft | COVERED |

## Visual And Accessibility Matrix

The registry, each studio step, proposal review, typed preview, dashboard, offer navigation, and help
dialog must be checked at `1440x1000` and `390x844` for horizontal overflow, clipped controls, focus,
keyboard use, meaningful status, console errors, failed requests, and responsive reading order.
