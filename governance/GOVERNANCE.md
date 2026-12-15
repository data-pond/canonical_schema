# @the_library/canonical-schemas Governance

> **GitFlow & Release CI:** See [GITFLOW.md](../../../GITFLOW.md) for branch naming, PR verification gates, multi-language & bridge checks, and automated npm publishing.

## Who may propose changes

Any contributor to the The World Library project may open a PR. All PRs that touch
`standards/`, `definitions/canonical/`, or `types/` require consensus from
all core maintainers before merge.

## Proposing a new standard

See §6.1 of canonical_schemas_package_spec.md. Short summary:
1. Open a PR against canonical-schemas adding the JSON definition to `standards/`.
2. Open a coordinated PR against standard-adapters adding the implementation.
3. Both PRs must be reviewed and merged together.

## Frozen fields

Once a standard definition ships in a released version, the following fields
are frozen and may never be changed: `id`, `props[].name`, `props[].type`,
`props[].checkDigit.algorithm`, `uriScheme` template variable names.
Changes to frozen fields require a major version bump and a migration guide.

## Version policy

See §6.4 of canonical_schemas_package_spec.md.

| Bump | Triggers |
|---|---|
| **Patch** `x.y.Z` | Typos in labels or descriptions; translation additions or corrections; governance doc edits. |
| **Minor** `x.Y.z` | New standard definition file; new `externalApis[].id` entry; new canonical model prop or enum value. Requires coordinated minor bump on `@the_library/standard-adapters`. |
| **Major** `X.y.z` | Any change to a frozen field; removal of a standard definition; propId reassignment. |
