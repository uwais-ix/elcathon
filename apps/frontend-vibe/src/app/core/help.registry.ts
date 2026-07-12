import type { components } from '@elcathon/api-client';

type Role = components['schemas']['Role'];

export interface HelpAction {
  label: string;
  roles?: readonly Role[];
}

export interface HelpTopic {
  title: string;
  purpose: string;
  actions: readonly HelpAction[];
  terms: readonly { term: string; meaning: string }[];
  recovery: string;
}

const offerTerms = [
  { term: 'Active revision', meaning: 'The promoted web-offer revision used by checks, approval, and export.' },
  { term: 'Trace', meaning: 'The immutable lineage connecting sources, AI attempts, revisions, decisions, and outputs.' },
] as const;

const studioTerms = [
  { term: 'Draft revision', meaning: "The edit number that stops one person from overwriting another person's saved changes." },
  { term: 'Canonical field', meaning: 'A shared typed value that connects source templates, calculations, web views, and outputs.' },
] as const;

export const STUDIO_HELP_STEPS = ['overview', 'files', 'templates', 'calculations', 'checks', 'ai', 'review'] as const;

export const HELP_TOPICS: Readonly<Record<string, HelpTopic>> = {
  streams: {
    title: 'Offer Streams', purpose: 'Choose a published stream that defines the files, checks, AI policy, and deliverables for a new offer.',
    actions: [{ label: 'Open the offer list.' }, { label: 'Create an offer from a published stream.', roles: ['AUTHOR'] }, { label: 'Manage stream definitions.', roles: ['ADMIN'] }],
    terms: [{ term: 'Stream', meaning: 'A reusable, versioned offer configuration.' }], recovery: 'If no stream is available, an Admin must complete and publish a draft version.',
  },
  offers: {
    title: 'Offers', purpose: 'Find offers visible to your role and open their stable overview.',
    actions: [{ label: 'Filter offers by lifecycle state.' }, { label: 'Open an offer dashboard.' }, { label: 'Create a new offer.', roles: ['AUTHOR'] }],
    terms: offerTerms, recovery: 'Clear the state filter if an expected offer is not visible.',
  },
  'offer-create': {
    title: 'Create Offer', purpose: 'Name an offer and pin it to one immutable published stream version.',
    actions: [{ label: 'Enter a clear customer or engagement title.', roles: ['AUTHOR'] }, { label: 'Select the published stream version.', roles: ['AUTHOR'] }],
    terms: [{ term: 'Pinned version', meaning: 'The exact stream definition that remains attached for the offer lifetime.' }], recovery: 'If no version can be selected, return to Streams and confirm that an Admin published one.',
  },
  'offer-overview': {
    title: 'Offer Overview', purpose: 'See current progress, blockers, evidence counts, and the next legal action for your role.',
    actions: [{ label: 'Follow the highlighted next action.' }, { label: 'Switch to any visible offer view.' }],
    terms: offerTerms, recovery: 'Reload the overview after a background operation completes; persisted progress is not lost.',
  },
  'offer-sources': {
    title: 'Source Intake', purpose: 'Supply each file required by the pinned stream and monitor processing evidence.',
    actions: [{ label: 'Upload or replace a required source file.', roles: ['AUTHOR'] }, { label: 'Wait for every required file to finish processing.' }],
    terms: [{ term: 'Source version', meaning: 'An immutable upload with its own checksum and processing result.' }], recovery: 'Open the failed source message, correct the file, and upload a replacement version.',
  },
  'offer-workspace': {
    title: 'Offer Workspace', purpose: 'Read the active web offer, inspect generation history, and create governed revisions.',
    actions: [{ label: 'Generate a revision in explicit Live or Replay mode.', roles: ['AUTHOR'] }, { label: 'Submit targeted feedback and request a candidate.', roles: ['REVIEWER'] }],
    terms: offerTerms, recovery: 'If generation fails, inspect the failed attempt and start a new explicit attempt after correcting its cause.',
  },
  revision: {
    title: 'Offer Revision', purpose: 'Inspect immutable structured content, source support, citations, and feedback for one revision.',
    actions: [{ label: 'Follow citation evidence back to its source.' }, { label: 'Create a manual revision for simple fields.', roles: ['AUTHOR'] }],
    terms: offerTerms, recovery: 'Complex sections should be changed through reviewer feedback and a new candidate rather than overwritten.',
  },
  compare: {
    title: 'Compare Revisions', purpose: 'Review content, citation, support, and check-impact differences before a candidate decision.',
    actions: [{ label: 'Promote a supported current candidate.', roles: ['REVIEWER'] }, { label: 'Reject a candidate with a recorded reason.', roles: ['REVIEWER'] }],
    terms: [{ term: 'Stale candidate', meaning: 'A candidate whose base is no longer the active revision.' }], recovery: 'Regenerate from the current active revision when a candidate is stale.',
  },
  governance: {
    title: 'Review & Checks', purpose: 'Run revision-specific checks, acknowledge advisory warnings, and record independent approval.',
    actions: [{ label: 'Run checks or acknowledge advisory warnings.', roles: ['REVIEWER'] }, { label: 'Approve or request changes after checks complete.', roles: ['APPROVER'] }],
    terms: [{ term: 'Blocking check', meaning: 'A failed rule that prevents approval and export.' }, { term: 'Advisory warning', meaning: 'A non-blocking result that still requires a reasoned acknowledgement.' }], recovery: 'Resolve blocking results in a new revision, then run checks again.',
  },
  exports: {
    title: 'Offer Exports', purpose: 'Create and download the deterministic package for the current approved revision.',
    actions: [{ label: 'Start the final export after approval.', roles: ['APPROVER'] }, { label: 'Download each available asset.', roles: ['APPROVER'] }],
    terms: [{ term: 'Current package', meaning: 'A complete package whose assets all reference the active approved revision.' }], recovery: 'A failed retry creates a new export attempt; prior partial evidence remains visible.',
  },
  trace: {
    title: 'Offer Trace', purpose: 'Follow the complete chronological lineage from stream and sources to the current package.',
    actions: [{ label: 'Open any linked source, revision, decision, or export record.' }], terms: offerTerms,
    recovery: 'Use the displayed correlation and integrity identifiers when reporting inconsistent evidence.',
  },
  'admin-streams': {
    title: 'Manage Streams', purpose: 'Start a guided draft, duplicate a proven stream, create a successor, or retire a version.',
    actions: [{ label: 'Duplicate the closest published stream as the primary reuse path.', roles: ['ADMIN'] }, { label: 'Start blank when no existing definition fits.', roles: ['ADMIN'] }, { label: 'Retire a version with an explicit reason.', roles: ['ADMIN'] }],
    terms: [{ term: 'Duplicate', meaning: 'Creates an independent version-one draft with lineage to the source version.' }, { term: 'New version', meaning: 'Creates a linked successor within the same logical stream.' }], recovery: 'A conflict does not create a partial stream; adjust the new URL key and retry.',
  },
  'admin-stream-studio-overview': {
    title: 'Stream Studio: Overview', purpose: 'Name the stream, review its composition, and preview its web representation.',
    actions: [{ label: 'Describe when teams should use this stream.', roles: ['ADMIN'] }, { label: 'Open each guided section and resolve its issue count.', roles: ['ADMIN'] }],
    terms: studioTerms, recovery: 'Save before leaving the draft; an update conflict never overwrites the newer revision.',
  },
  'admin-stream-studio-files': {
    title: 'Stream Studio: Files Needed', purpose: 'Define friendly source requirements without entering media types or byte limits.',
    actions: [{ label: 'Add, duplicate, or remove a file requirement.', roles: ['ADMIN'] }, { label: 'Mark at least one file as required.', roles: ['ADMIN'] }],
    terms: studioTerms, recovery: 'Use Documents, Spreadsheets, Text, or PDF and keep each maximum at 25 MB or below.',
  },
  'admin-stream-studio-templates': {
    title: 'Stream Studio: Templates & Content', purpose: 'Analyze DOCX/XLSX templates and define canonical fields and browser sections.',
    actions: [{ label: 'Upload and analyze a safe Office template.', roles: ['ADMIN'] }, { label: 'Add canonical fields and arrange web sections.', roles: ['ADMIN'] }],
    terms: studioTerms, recovery: 'Replace templates that fail analysis; macros and external links are intentionally rejected.',
  },
  'admin-stream-studio-calculations': {
    title: 'Stream Studio: Calculations & Links', purpose: 'Create allowlisted calculations and connect template regions through canonical fields.',
    actions: [{ label: 'Build calculations from named fields.', roles: ['ADMIN'] }, { label: 'Map input and output regions to shared fields.', roles: ['ADMIN'] }],
    terms: studioTerms, recovery: 'Unsupported imported formulas remain warnings; model them with the approved operations instead.',
  },
  'admin-stream-studio-checks': {
    title: 'Stream Studio: Checks', purpose: 'Configure approval blockers, advisory warnings, and required final deliverables.',
    actions: [{ label: 'Add at least one blocking quality check.', roles: ['ADMIN'] }, { label: 'Select output templates for Word and Excel.', roles: ['ADMIN'] }],
    terms: [{ term: 'Check', meaning: 'A deterministic rule evaluated against an exact offer revision.' }], recovery: 'The Review step links every missing check or deliverable back here.',
  },
  'admin-stream-studio-ai': {
    title: 'Stream Studio: AI & Runtime', purpose: 'Select a sanitized Spring runtime preset and generate reviewable configuration proposals.',
    actions: [{ label: 'Keep the application default or choose an approved preset.', roles: ['ADMIN'] }, { label: 'Generate in explicit Live or Replay mode.', roles: ['ADMIN'] }, { label: 'Apply selected proposal groups or dismiss the proposal.', roles: ['ADMIN'] }],
    terms: [{ term: 'Runtime preset', meaning: 'A safe provider, model, and bounded parameter set; credentials remain server-only.' }, { term: 'Proposal', meaning: 'Immutable suggested changes that do not mutate the draft until explicitly applied.' }], recovery: 'A failed or stale proposal leaves the current draft unchanged; create another proposal from the latest revision.',
  },
  'admin-stream-studio-review': {
    title: 'Stream Studio: Review', purpose: 'Resolve grouped blockers, inspect the compiled web view, and publish an immutable stream version.',
    actions: [{ label: 'Follow each issue link to the relevant step.', roles: ['ADMIN'] }, { label: 'Save all changes and publish the valid draft.', roles: ['ADMIN'] }],
    terms: [{ term: 'Definition integrity', meaning: 'The hash covering the pinned runtime, templates, fields, mappings, calculations, checks, and deliverables.' }], recovery: 'Published versions cannot be edited; create a successor or duplicate one for further changes.',
  },
  'admin-users': {
    title: 'Users & Roles', purpose: 'Review identities and maintain append-only role assignments.',
    actions: [{ label: 'Grant a role at the appropriate scope.', roles: ['ADMIN'] }, { label: 'Revoke access with an explicit reason.', roles: ['ADMIN'] }],
    terms: [{ term: 'Scope', meaning: 'The domain, stream, offer, or global boundary where a role applies.' }], recovery: 'Role history remains visible after revocation; grant a new assignment when access is needed again.',
  },
  'admin-audit': {
    title: 'Audit Evidence', purpose: 'Inspect append-only user and system outcomes with correlation and integrity identities.',
    actions: [{ label: 'Filter by offer or entity.', roles: ['ADMIN'] }, { label: 'Expand an event to inspect structured evidence.', roles: ['ADMIN'] }],
    terms: [{ term: 'Correlation', meaning: 'The identifier connecting related commands, background work, and failures.' }], recovery: 'Clear filters when no event matches, then use the relevant entity or correlation identifier.',
  },
  error: {
    title: 'Error & Access Recovery', purpose: 'Understand whether access was denied or a service operation failed.',
    actions: [{ label: 'Check access again after the underlying issue changes.' }, { label: 'Return to Streams to choose an available workflow.' }],
    terms: [{ term: 'Correlation', meaning: 'The support identifier for the failed request.' }], recovery: 'Keep the correlation identifier when escalating a service failure.',
  },
};

export function resolveHelpTopic(baseKey: string, step: string | null, roles: readonly Role[]): HelpTopic {
  const studioStep = step && STUDIO_HELP_STEPS.some((candidate) => candidate === step) ? step : 'overview';
  const key = baseKey === 'admin-stream-studio' ? `admin-stream-studio-${studioStep}` : baseKey;
  const topic = HELP_TOPICS[key] ?? HELP_TOPICS['error'];
  return {
    ...topic,
    actions: topic.actions.filter((action) => !action.roles || action.roles.some((role) => roles.includes(role))),
  };
}
