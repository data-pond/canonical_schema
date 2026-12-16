# Canonical Schemas roadmap

`@the_library/canonical-schemas` publishes the World Library’s shared data definitions and classification resources. The Schema Explorer gives readers a way to browse those resources and will give taxonomists a way to improve them.

## Publish the package and Schema Explorer

[x] Publish `@the_library/canonical-schemas` to the npm registry with the versioned schemas, taxonomy resources, and documentation.
[ ] Deploy the Schema Explorer to a dedicated Cloudflare Pages project and connect [schemas.dsafe.ai](https://schemas.dsafe.ai) as its custom domain. Follow the existing `dsafe.ai` Pages deployment pattern. [Cloudflare Pages custom domains](https://developers.cloudflare.com/pages/configuration/custom-domains/)
[ ] Verify the Explorer and versioned JSON Schema URLs on the production domain. Each schema’s `$id` should resolve to the corresponding JSON document.

## Publish reusable taxonomy translation prompts

- Publish and version the [taxonomy translation prompt](taxonomies/translation-prompt.md) used by the internal Book Manager. Document its inputs, SKOS output, and reuse terms, and include examples that other libraries can run with their own classification schemes.
- Extract prompt rendering and output validation into a standalone library. Give callers a documented provider interface so they can use their own model and credentials. Have Book Manager consume the same versioned library so the public and internal workflows stay in sync.
- Use the Model Context Protocol (MCP) as the generic plugin interface. Expose the translation workflow through shared tools that MCP-compatible clients can call. [MCP architecture](https://modelcontextprotocol.io/docs/learn/architecture)
- Package a Claude Code plugin and a ChatGPT plugin around the shared workflow. Verify each integration with the same example classification before publishing it. [Claude Code plugins](https://code.claude.com/docs/en/plugins/overview) · [OpenAI plugin quickstart](https://developers.openai.com/plugins/build/app-quickstart)

## Bring taxonomist review to the Explorer

- Connect the Explorer to Book Manager’s existing SKOS review workflow, starting with proposed cross-taxonomy mappings and extending it to translation results. Show the source concept and proposed change side by side so reviewers can approve, correct, or reject it. Keep draft results and review decisions visible in the workflow.
- Connect the Explorer to World Library membership through `@the_library/accounts`. Attribute qualifying taxonomy contributions to the signed-in member, count each qualifying action once as a Library edit, and apply that credit toward level progression on the Taxonomist pathway.
- Let taxonomists save and manage their own custom taxonomies in their permanent World Library member accounts. Use the existing editorial workflow when a member proposes a change to a shared classification.
