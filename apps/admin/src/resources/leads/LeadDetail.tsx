import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { http } from "../../lib/api";

interface Activity {
  id: string;
  fromState: string | null;
  toState: string | null;
  channel: string;
  note: string | null;
  createdAt: string;
}

interface LeadDetailDto {
  id: string;
  leadName: string;
  guardianName: string;
  phone: string;
  email: string | null;
  state: string;
  score: number;
  slaBreached: boolean;
  targetGrade: string;
  academicYear: string;
  source: string;
  notes: string | null;
  offerAmount: string | null;
  interviewScore: number | null;
  activityLog: Activity[];
}

export function LeadDetail() {
  const { id } = useParams<{ id: string }>();
  const [lead, setLead] = useState<LeadDetailDto | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!id) return;
    http.get<LeadDetailDto>(`/admissions/leads/${id}`).then(({ data }) => setLead(data));
  }, [id]);

  const action = async (path: string, body?: unknown) => {
    setBusy(true);
    try {
      await http.post(`/admissions/leads/${id}/${path}`, body);
      const { data } = await http.get<LeadDetailDto>(`/admissions/leads/${id}`);
      setLead(data);
    } catch (e: any) {
      alert(e?.response?.data?.message ?? "Action failed");
    } finally {
      setBusy(false);
    }
  };

  if (!lead) return <div className="p-6 text-sm text-slate-500">Loading…</div>;

  return (
    <div className="p-6 space-y-6 max-w-4xl">
      <header className="flex items-start justify-between">
        <div>
          <h2 className="text-xl font-semibold">{lead.leadName}</h2>
          <p className="text-sm text-slate-500">
            {lead.guardianName} · {lead.phone} · Grade {lead.targetGrade}
          </p>
        </div>
        <div className="text-right">
          <div className="text-xs uppercase tracking-wide text-slate-500">Score</div>
          <div className="text-2xl font-semibold text-emerald-700">{lead.score}</div>
        </div>
      </header>

      <div className="flex flex-wrap gap-2">
        <button disabled={busy} onClick={() => action("transition", { toState: "TOUR_SCHEDULED" })}
                className="px-3 py-1.5 text-sm rounded-md bg-slate-900 text-white disabled:opacity-50">
          Schedule Tour
        </button>
        <button disabled={busy} onClick={() => {
          const amount = Number(prompt("Offer amount?") ?? 0);
          if (amount > 0) action("offer", { amount });
        }} className="px-3 py-1.5 text-sm rounded-md bg-emerald-700 text-white disabled:opacity-50">
          Make Offer
        </button>
        <button disabled={busy} onClick={() => action("offer/accept")}
                className="px-3 py-1.5 text-sm rounded-md border">
          Accept Offer
        </button>
        <button disabled={busy} onClick={() => action("enrol", {})}
                className="px-3 py-1.5 text-sm rounded-md bg-indigo-600 text-white disabled:opacity-50">
          Enrol
        </button>
        <button disabled={busy} onClick={() => {
          const reason = prompt("Reject reason?");
          if (reason) action("reject", { reason });
        }} className="px-3 py-1.5 text-sm rounded-md border border-red-300 text-red-700">
          Reject
        </button>
      </div>

      <section>
        <h3 className="text-sm font-semibold mb-2">Activity</h3>
        <ol className="border-l ml-2 pl-4 space-y-3">
          {lead.activityLog.map((a) => (
            <li key={a.id} className="text-sm">
              <div className="text-slate-700">
                {a.fromState ?? "—"} → <span className="font-medium">{a.toState ?? "—"}</span>
                <span className="text-slate-400"> · {a.channel}</span>
              </div>
              {a.note && <div className="text-slate-500">{a.note}</div>}
              <div className="text-xs text-slate-400">{new Date(a.createdAt).toLocaleString()}</div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
