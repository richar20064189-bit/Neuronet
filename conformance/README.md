# AIP Core v0.1 Conformance Suite

Requires Node.js 18.20.8 or newer and AJV 8.17.1. AJV is the only production dependency and is used only by `conformance/runner` to validate JSON Schema Draft 2020-12.

Run all checks locally without network access:

```bash
npm test
npm run conformance
```

The runner validates message structure, Core semantic rules and task sequences. A third-party implementation can use the exported `validateMessage` and `validateSequence` functions with its own locally produced messages; passing the published vectors is required before it can claim AIP Core v0.1 compatibility. Transport, cryptographic identity, evidence integrity and other extensions are outside this suite.
