# Source Corpus

The local source corpus is intentionally not committed.

## Local-Only Paths

```text
light/
strategic|normal/
```

These paths are ignored by git. The `strategic|normal` name is not Windows-safe, so committed fixtures must use normalized names.

## Fixture Rule

Only commit sanitized, minimal fixtures under Windows-safe paths such as:

```text
fixtures/source-corpus/strategic-normal/
```

The first useful fixture set is:

- synthetic RFP text or PDF
- workbook fixture
- DOCX template fixture
- expected extraction manifest
- expected generated export manifest

Detailed source corpus policy: https://github.com/uwais-ix/elcathon/blob/main/docs/source-corpus.md
