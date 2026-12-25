# Lattice Editor

The editor validates 0.2.0 and 0.3.0 documents using local schemas and the same semantic checks as the command line. The default example is the 0.3.0 site. The build copies versioned artifacts from the repository using `scripts/copy-artifacts.mjs`.

To replay the Hub example, paste the [fragment](../0.3.0/examples/example-hub.topology.json) and [samples](../0.3.0/telemetry/example-hub.samples.json) into the editor and samples panes. Select the inverter to inspect its measured and derived capabilities. The Merge tab uses the reference merger. Discover simulates probes locally.

## Develop

```bash
cd editor
npm ci
npm test
npm run dev      # http://localhost:5173
```

## Build

```bash
npm run build    # outputs to editor/dist
./node_modules/.bin/tsc --noEmit
```

## Deploy (Cloudflare Pages → editor.lattice-spec.org)

- **Root directory:** `editor`
- **Build command:** `npm run build`
- **Build output directory:** `editor/dist` (or `dist` if root is set to `editor`)
- SPA fallback is handled by `public/_redirects`.
