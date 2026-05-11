import { useState } from "react";
import { useApi } from "../../hooks/useApi";
import {
  Badge, Button, EmptyState, Input, PageHeader, Select, Table, THead, TH, TR, TD, LoadingRow,
} from "../../components/ui/primitives";
import { http } from "../../lib/api";

interface GradebookRow {
  id: string; studentId: string; courseId: string; curriculum: string;
  rawMarks: number; maxMarks: number; percentage: number;
  gradeLetter: string | null; ibBand: number | null; status: string;
}

export function GradebookList() {
  const [termId, setTermId] = useState("");
  const { data, loading, refetch } = useApi<GradebookRow[]>(
    termId ? `/gradebook/term/${termId}` : null, [termId],
  );

  return (
    <>
      <PageHeader
        title="Gradebook"
        subtitle="Per-term submitted and published grades."
        actions={
          <>
            <Input
              placeholder="Term ID"
              value={termId} onChange={(e) => setTermId(e.target.value)}
            />
            <Button variant="outline" onClick={() => refetch()}>Refresh</Button>
          </>
        }
      />
      <div className="p-6">
        {!termId && (
          <EmptyState title="Enter an Academic Term ID to load grades." />
        )}
        {termId && (
          <div className="overflow-hidden rounded-lg border bg-white shadow-sm">
            <Table>
              <THead>
                <TR>
                  <TH>Student</TH>
                  <TH>Course</TH>
                  <TH>Curriculum</TH>
                  <TH className="text-right">Marks</TH>
                  <TH>Grade</TH>
                  <TH>Status</TH>
                </TR>
              </THead>
              <tbody>
                {loading && [0,1,2,3].map(i => <LoadingRow key={i} cols={6} />)}
                {!loading && data?.length === 0 && (
                  <TR><TD colSpan={6}><EmptyState title="No grades for this term." /></TD></TR>
                )}
                {data?.map((g) => (
                  <TR key={g.id}>
                    <TD className="font-mono text-xs">{g.studentId.slice(0, 8)}</TD>
                    <TD className="font-mono text-xs">{g.courseId.slice(0, 8)}</TD>
                    <TD>{g.curriculum}</TD>
                    <TD className="text-right">
                      {g.rawMarks} / {g.maxMarks}
                      <span className="text-slate-400"> · {g.percentage}%</span>
                    </TD>
                    <TD>
                      {g.ibBand != null
                        ? <Badge tone="info">IB {g.ibBand}</Badge>
                        : g.gradeLetter
                          ? <Badge tone="success">{g.gradeLetter}</Badge>
                          : "—"}
                    </TD>
                    <TD>
                      <Badge tone={g.status === "PUBLISHED" ? "success" :
                                   g.status === "SUBMITTED" ? "info" : "neutral"}>
                        {g.status}
                      </Badge>
                    </TD>
                  </TR>
                ))}
              </tbody>
            </Table>
          </div>
        )}
      </div>
    </>
  );
}

export function GradebookCreate() {
  const [form, setForm] = useState({
    studentId: "", courseId: "", termId: "", curriculum: "CBSE",
    rawMarks: 0, maxMarks: 100, remarks: "",
  });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true); setMsg(null);
    try {
      await http.post("/gradebook", form);
      setMsg("Created. Submit it from the row to publish.");
    } catch (e: any) {
      setMsg(e?.response?.data?.message ?? "Failed");
    } finally { setBusy(false); }
  };

  return (
    <>
      <PageHeader title="New gradebook entry" />
      <div className="p-6 max-w-xl space-y-3">
        {(["studentId", "courseId", "termId"] as const).map((k) => (
          <div key={k}>
            <label className="text-xs font-medium text-slate-600 capitalize">{k}</label>
            <Input value={form[k] as string} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
          </div>
        ))}
        <div>
          <label className="text-xs font-medium text-slate-600">Curriculum</label>
          <Select value={form.curriculum} onChange={(e) => setForm({ ...form, curriculum: e.target.value })}>
            <option>CBSE</option><option>ICSE</option><option>IGCSE</option>
            <option>IB</option><option>STATE</option>
          </Select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-medium text-slate-600">Raw marks</label>
            <Input type="number" value={form.rawMarks}
                   onChange={(e) => setForm({ ...form, rawMarks: Number(e.target.value) })} />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-600">Max marks</label>
            <Input type="number" value={form.maxMarks}
                   onChange={(e) => setForm({ ...form, maxMarks: Number(e.target.value) })} />
          </div>
        </div>
        <Button onClick={submit} disabled={busy}>Create</Button>
        {msg && <p className="text-sm text-slate-700">{msg}</p>}
      </div>
    </>
  );
}
