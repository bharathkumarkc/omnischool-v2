import { useEffect, useState } from "react";
import { useApi } from "../../hooks/useApi";
import { useSocket } from "../../hooks/useSocket";
import {
  Badge, EmptyState, Input, PageHeader, Table, THead, TH, TR, TD, LoadingRow,
} from "../../components/ui/primitives";

interface Doubt {
  id: string; question: string; status: string; priority: string;
  classGroupId: string | null; topic: string | null; upvoteCount: number;
  isPinned: boolean; updatedAt: string;
  student?: { fullName: string };
}

const STATUS_TONE: Record<string, "neutral" | "info" | "success" | "warning" | "danger"> = {
  OPEN: "info", IN_REVIEW: "warning", ANSWERED: "success",
  ESCALATED: "danger", CLOSED: "neutral",
};

export function DoubtsList() {
  const [classGroupId, setClassGroupId] = useState("");
  const url = classGroupId ? `/doubts?classGroupId=${classGroupId}` : "/doubts";
  const { data, loading, refetch } = useApi<Doubt[]>(url, [classGroupId]);
  const [live, setLive] = useState<Doubt[]>([]);

  useEffect(() => { setLive(data ?? []); }, [data]);

  useSocket({
    enabled: !!classGroupId,
    subscribe: classGroupId ? { kind: "doubts:class", id: classGroupId } : undefined,
    events: {
      "doubt:new":    (p: any) => setLive((cur) => [{ ...p, updatedAt: new Date().toISOString() }, ...cur]),
      "doubt:update": (p: any) => setLive((cur) => cur.map(d => d.id === p.id ? { ...d, ...p } : d)),
    },
  });

  return (
    <>
      <PageHeader
        title="Doubts feed"
        subtitle={classGroupId
          ? "Live updates via WebSocket — new replies appear instantly."
          : "Enter a class group ID to subscribe to the realtime feed."}
        actions={
          <Input
            placeholder="Class group ID"
            value={classGroupId}
            onChange={(e) => setClassGroupId(e.target.value)}
          />
        }
      />
      <div className="p-6">
        <div className="overflow-hidden rounded-lg border bg-white shadow-sm">
          <Table>
            <THead>
              <TR>
                <TH>Topic / Question</TH><TH>Student</TH>
                <TH>Priority</TH><TH className="text-right">↑</TH><TH>Status</TH>
              </TR>
            </THead>
            <tbody>
              {loading && [0,1,2].map(i => <LoadingRow key={i} cols={5} />)}
              {!loading && live.length === 0 && (
                <TR><TD colSpan={5}><EmptyState title="No doubts yet." /></TD></TR>
              )}
              {live.map((d) => (
                <TR key={d.id}>
                  <TD>
                    <div className="font-medium">{d.topic ?? "(no topic)"}</div>
                    <div className="text-xs text-slate-500 line-clamp-1">{d.question}</div>
                  </TD>
                  <TD className="text-xs">{d.student?.fullName ?? "—"}</TD>
                  <TD>{d.priority}</TD>
                  <TD className="text-right text-xs font-semibold text-emerald-700">{d.upvoteCount}</TD>
                  <TD><Badge tone={STATUS_TONE[d.status] ?? "neutral"}>{d.status}</Badge></TD>
                </TR>
              ))}
            </tbody>
          </Table>
        </div>
        {classGroupId && (
          <p className="mt-2 text-xs text-slate-500">
            Watching <span className="font-mono">doubts:class:{classGroupId}</span> in realtime.
            <button onClick={() => refetch()} className="ml-2 underline">refresh</button>
          </p>
        )}
      </div>
    </>
  );
}
