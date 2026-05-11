import { useMemo } from "react";
import { useApi } from "../../hooks/useApi";
import { Card, CardBody, CardHeader, EmptyState, PageHeader } from "../../components/ui/primitives";

interface Snapshot {
  adjOut: Record<string, string[]>;
  adjIn:  Record<string, string[]>;
}

/**
 * Text-based DAG viewer. Each row is one course; its prerequisites are
 * indented beneath it. Useful as a sanity check while building the graph;
 * swap to a real network-graph library (react-flow / cytoscape) when needed.
 */
export function CourseGraphView() {
  const { data, loading } = useApi<Snapshot>("/courses/graph/snapshot");

  const nodes = useMemo(() => {
    if (!data) return [];
    const all = new Set<string>();
    for (const k of Object.keys(data.adjOut)) all.add(k);
    for (const k of Object.keys(data.adjIn))  all.add(k);
    return [...all].sort();
  }, [data]);

  return (
    <>
      <PageHeader
        title="Course dependency graph"
        subtitle="Prerequisites and their transitive dependencies, per course."
      />
      <div className="p-6">
        {loading && <div className="text-sm text-slate-500">Loading graph…</div>}
        {!loading && nodes.length === 0 && (
          <EmptyState title="No course prerequisites configured yet." />
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {nodes.map((courseId) => {
            const prereqs = data?.adjOut[courseId] ?? [];
            const unlocks = nodes.filter(n => (data?.adjOut[n] ?? []).includes(courseId));
            return (
              <Card key={courseId}>
                <CardHeader>
                  <h3 className="text-sm font-semibold font-mono">{courseId.slice(0, 12)}…</h3>
                </CardHeader>
                <CardBody className="text-xs space-y-2">
                  <div>
                    <div className="text-slate-500 uppercase tracking-wide">Requires</div>
                    {prereqs.length === 0
                      ? <div className="text-slate-400">— (entry-level)</div>
                      : <ul className="font-mono text-slate-700 mt-0.5">
                          {prereqs.map((p) => <li key={p}>↑ {p.slice(0, 12)}…</li>)}
                        </ul>}
                  </div>
                  <div>
                    <div className="text-slate-500 uppercase tracking-wide">Unlocks</div>
                    {unlocks.length === 0
                      ? <div className="text-slate-400">— (leaf)</div>
                      : <ul className="font-mono text-slate-700 mt-0.5">
                          {unlocks.map((u) => <li key={u}>↓ {u.slice(0, 12)}…</li>)}
                        </ul>}
                  </div>
                </CardBody>
              </Card>
            );
          })}
        </div>
      </div>
    </>
  );
}
