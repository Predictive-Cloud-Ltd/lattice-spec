import { useEffect, useMemo, useRef, useState } from "react";
import Editor from "@monaco-editor/react";
import example from "./generated/example.json";
import hub from "./generated/example-hub.topology.json";
import hubSamples from "./generated/example-hub.samples.json";
import power from "./generated/power-points.topology.json";
import powerSamples from "./generated/power-points.samples.json";
import { validateDoc } from "./validate";
import { TopologyCanvas } from "./graph/TopologyCanvas";
import { NodeDetailGraph } from "./graph/NodeDetailGraph";
import { DEFAULT_SAMPLES_TEXT } from "./graph/example-samples";
import { Resolver } from "./Resolver";
import { Merge } from "./Merge";
import { Discover } from "./Discover";
import { buildShareUrl, decodeDoc, docFromHash } from "./share-link";

export default function App() {
  const [mode, setMode] = useState<"editor" | "merge" | "discover">("editor");
  // Only bundled examples can initialise the samples pane. Shared documents carry no readings.
  const [demo] = useState(() => {
    switch (window.location.hash) {
      case "#example=hub": return { doc: hub, samples: hubSamples };
      case "#example=power": return { doc: power, samples: powerSamples };
      default: return null;
    }
  });
  const [text, setText] = useState(() => JSON.stringify(demo?.doc ?? example, null, 2));
  const [shareLabel, setShareLabel] = useState<string>("Share");

  // On first load, if the URL carries a shared document (#doc=…), decode it into
  // the editor so a permalink reopens the same doc. A malformed link falls back
  // silently to the default example rather than blanking the editor.
  useEffect(() => {
    const payload = docFromHash(window.location.hash);
    if (!payload) return;
    let cancelled = false;
    decodeDoc(payload)
      .then((doc) => { if (!cancelled) setText(doc); })
      .catch((e) => console.warn("Ignoring malformed share link:", e));
    return () => { cancelled = true; };
  }, []);

  // Encode the current doc into the URL hash and copy the link to the clipboard.
  // replaceState keeps it out of history; the hash means the doc never leaves
  // the browser.
  async function handleShare() {
    try {
      const url = await buildShareUrl(text, window.location);
      window.history.replaceState(null, "", url);
      await navigator.clipboard?.writeText(url);
      setShareLabel(url.length > 8000 ? "Copied (large link)" : "Copied ✓");
    } catch {
      setShareLabel("Copy failed");
    }
    window.setTimeout(() => setShareLabel("Share"), 2000);
  }

  const [samplesText, setSamplesText] = useState(() => demo ? JSON.stringify(demo.samples, null, 2) : DEFAULT_SAMPLES_TEXT);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Parse samples, retaining the last good value on JSON errors so the graph
  // never blanks mid-edit. The last-good value is remembered in a commit-time
  // effect (not during render) so the memo stays pure.
  const lastGoodSamples = useRef<Record<string, Record<string, number>> | null>(null);
  const rawSamples = useMemo(() => {
    try {
      return { samples: JSON.parse(samplesText) as Record<string, Record<string, number>>, err: null as string | null };
    } catch (e) {
      return { samples: null as Record<string, Record<string, number>> | null, err: (e as Error).message };
    }
  }, [samplesText]);

  useEffect(() => {
    if (rawSamples.err === null) lastGoodSamples.current = rawSamples.samples;
  }, [rawSamples]);

  const samplesParse = {
    samples: rawSamples.err === null ? rawSamples.samples : lastGoodSamples.current,
    err: rawSamples.err,
  };

  const parsed = useMemo(() => {
    try {
      return { obj: JSON.parse(text) as unknown, err: null as string | null };
    } catch (e) {
      return { obj: null as unknown, err: (e as Error).message };
    }
  }, [text]);

  const result = useMemo(
    () => (parsed.err === null ? validateDoc(parsed.obj) : null),
    [parsed.obj, parsed.err],
  );

  const status = parsed.err
    ? { cls: "bad", msg: `Invalid JSON, ${parsed.err}` }
    : result?.ok
      ? { cls: "ok", msg: `✓ Valid Lattice v${(parsed.obj as { topologyVersion: string }).topologyVersion} document` }
      : result?.schemaErrors.length
        ? { cls: "bad", msg: `✗ ${result.schemaErrors.length} schema error(s)` }
        : { cls: "bad", msg: `✗ ${result?.conformanceErrors.length ?? 0} conformance error(s)` };

  const doc = parsed.obj as { nodes?: any[] } | null;
  const nodes = Array.isArray(doc?.nodes) ? doc!.nodes : [];

  // Selection survives only while the node still exists in the doc.
  // Compare against the stringified id: React Flow node ids are always strings
  // (inspector-model coerces String(n.id)), so a doc with a numeric id would
  // otherwise never match and the detail panel would never open.
  const selectedNode = useMemo(
    () => nodes.find((n: any) => String(n?.id) === selectedId) ?? null,
    [nodes, selectedId],
  );

  return (
    <div className="app">
      <header>
        <span className="brand">Lattice</span>
        <div className="seg headseg">
          <button className={mode === "editor" ? "on" : ""} onClick={() => setMode("editor")}>Editor</button>
          <button className={mode === "merge" ? "on" : ""} onClick={() => setMode("merge")}>Merge</button>
          <button className={mode === "discover" ? "on" : ""} onClick={() => setMode("discover")}>Discover</button>
        </div>
        <div className="headright">
          <button className="share" data-testid="share-link" onClick={handleShare}
            title="Copy a link that reopens the editor with this document">{shareLabel}</button>
          <a href="https://lattice-spec.org" target="_blank" rel="noreferrer">lattice-spec.org →</a>
        </div>
      </header>

      {mode === "merge" ? (
        <Merge />
      ) : mode === "discover" ? (
        <Discover />
      ) : (
      <div className="panes">
        <div className="left">
          <Editor
            height="100%"
            defaultLanguage="json"
            value={text}
            onChange={(v) => setText(v ?? "")}
            theme="vs-dark"
            options={{ minimap: { enabled: false }, fontSize: 13, tabSize: 2, scrollBeyondLastLine: false }}
          />
        </div>

        <div className="right">
          <div className={`status ${status.cls}`}>{status.msg}</div>

          {result && !result.ok && (
            <ul className="errors">
              {result.errors.slice(0, 14).map((e, i) => (
                <li key={i}>{e}</li>
              ))}
              {result.errors.length > 14 && <li className="muted">… and {result.errors.length - 14} more</li>}
            </ul>
          )}

          <div className="section">Resolve <span className="muted small">— route, access-path fallback &amp; clamp</span></div>
          <Resolver doc={doc} />

          <div className="section">Topology</div>
          <TopologyCanvas
            doc={doc}
            samples={samplesParse.samples}
            selectedId={selectedId}
            onSelect={(id) => setSelectedId((prev) => (prev === id ? null : id))}
          />

          <div className="section">Samples <span className="muted small">— paste {"{ nodeId: { capability: value } }"} and watch derived capabilities evaluate</span></div>
          <div className="samples">
            <textarea
              data-testid="samples-input"
              value={samplesText}
              onChange={(e) => setSamplesText(e.target.value)}
              spellCheck={false}
            />
            {samplesParse.err && <div className="err">Invalid JSON, {samplesParse.err} (showing last valid samples)</div>}
          </div>

          {selectedNode && (
            <>
              <div className="section">Node detail <span className="muted small">— {String(selectedNode.id)}</span></div>
              <NodeDetailGraph node={selectedNode} nodeSamples={samplesParse.samples?.[selectedNode.id] ?? {}} />
            </>
          )}

          <div className="section">Capabilities</div>
          <div className="caps">
            {nodes.length === 0 && <div className="muted small">No nodes.</div>}
            {nodes.flatMap((n: any) =>
              (Array.isArray(n?.capabilities) ? n.capabilities : []).map((c: any, i: number) => (
                <div className="cap" key={`${n.id}-${c.capability}-${i}`}>
                  <span className="cap-node">{String(n.id)}</span>
                  <span className="cap-name">{String(c.capability)}</span>
                  <span className="cap-rw">{c.read ? "R" : ""}{c.control ? "W" : ""}</span>
                  <span className="cap-unit muted">{c.unit ?? ""}</span>
                </div>
              )),
            )}
          </div>
        </div>
      </div>
      )}
    </div>
  );
}
