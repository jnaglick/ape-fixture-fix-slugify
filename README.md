# ape-fixtures

Task fixtures for [agent-pricing-evals](https://github.com/jnaglick/agent-pricing-evals).

Nothing here is meant to be checked out as a whole. Each task is a pair of pinned tags,
and the runner fetches them independently:

| Tag | What it is |
|---|---|
| `<task>-v<n>` | The starting state, cloned into the agent's workspace |
| `<task>-v<n>-verify` | The same tree plus the grader, never visible to the agent |

The two names are `-verify` rather than `/verify` because git stores refs as paths, so
`<task>-v<n>` as a ref file would block `<task>-v<n>/` as a ref directory.

## Tasks

| Task | Fixture | Grader |
|---|---|---|
| `coding/fix-slugify` | `fix-slugify-v1` | `fix-slugify-v1-verify` |
| `data-analysis/quarterly-margin` | `quarterly-margin-v1` | `quarterly-margin-v1-verify` |

## tooling/

Generators for synthetic fixture data. They are seeded and reproduce their tag's data
byte for byte, so a dataset can be regenerated or extended without guessing at how the
original was built:

```
node tooling/quarterly-margin.mjs out/     # write the CSVs
node tooling/quarterly-margin.mjs --search # re-run the seed search
```
