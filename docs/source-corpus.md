# Source Corpus

## Current Local Corpus

The current local files are under:

```text
light/
strategic|normal/
```

These folders are ignored. They contain source Office/PDF material and should not be committed directly.

## Windows Safety

The path `strategic|normal` is not Windows-safe because `|` is illegal in Windows file names. Any committed fixture path must use normalized names, for example:

```text
fixtures/source-corpus/strategic-normal/
```

## Curation Rule

Curate only the minimum demo fixtures needed:

- one synthetic RFP text/PDF fixture
- one workbook fixture
- one DOCX template fixture
- one expected extraction manifest
- one expected generated export manifest

Do not commit confidential source files unless explicitly cleared.

## Suggested First Fixtures

Use synthetic or sanitized derivatives of:

- `CF_ChangeRequest_EN.xlsx`
- `St39RiskPreparationTable.xlsx`
- `CloudSolutionChecklist.docx`

The source file can remain local while tests use sanitized metadata fixtures.
