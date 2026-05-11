import { useEffect, useMemo, useState } from "react";
import { DragDropContext, Draggable, Droppable, type DropResult } from "@hello-pangea/dnd";
import { http } from "../../lib/api";

type LeadState =
  | "INQUIRY" | "TOUR_SCHEDULED" | "TOUR_COMPLETED"
  | "APPLICATION_SUBMITTED" | "DOCUMENTS_VERIFIED"
  | "INTERVIEW_SCHEDULED" | "INTERVIEW_COMPLETED"
  | "OFFER_MADE" | "OFFER_ACCEPTED" | "ENROLLED"
  | "WAITLISTED" | "REJECTED" | "WITHDREW";

interface Lead {
  id: string;
  leadName: string;
  guardianName: string;
  phone: string;
  targetGrade: string;
  state: LeadState;
  score: number;
  slaBreached: boolean;
  nextActionDue: string | null;
}

const COLUMNS: LeadState[] = [
  "INQUIRY", "TOUR_SCHEDULED", "TOUR_COMPLETED",
  "APPLICATION_SUBMITTED", "DOCUMENTS_VERIFIED",
  "INTERVIEW_SCHEDULED", "INTERVIEW_COMPLETED",
  "OFFER_MADE", "OFFER_ACCEPTED", "ENROLLED",
];

const SIDE_COLUMNS: LeadState[] = ["WAITLISTED", "REJECTED", "WITHDREW"];

const TITLES: Record<LeadState, string> = {
  INQUIRY: "Inquiry", TOUR_SCHEDULED: "Tour Scheduled", TOUR_COMPLETED: "Tour Completed",
  APPLICATION_SUBMITTED: "Application", DOCUMENTS_VERIFIED: "Docs Verified",
  INTERVIEW_SCHEDULED: "Interview Set", INTERVIEW_COMPLETED: "Interview Done",
  OFFER_MADE: "Offer Made", OFFER_ACCEPTED: "Offer Accepted", ENROLLED: "Enrolled",
  WAITLISTED: "Waitlisted", REJECTED: "Rejected", WITHDREW: "Withdrew",
};

export function LeadsKanban() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await http.get<Lead[]>("/admissions/leads");
        setLeads(data);
      } catch (e: any) {
        setError(e?.response?.data?.message ?? "Failed to load leads");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const grouped = useMemo(() => {
    const m: Record<LeadState, Lead[]> = {} as any;
    for (const c of [...COLUMNS, ...SIDE_COLUMNS]) m[c] = [];
    for (const l of leads) {
      const bucket = m[l.state] ?? (m[l.state] = []);
      bucket.push(l);
    }
    for (const c of Object.keys(m)) {
      m[c as LeadState].sort((a, b) => b.score - a.score);
    }
    return m;
  }, [leads]);

  const onDragEnd = async (result: DropResult) => {
    if (!result.destination) return;
    const fromCol = result.source.droppableId as LeadState;
    const toCol = result.destination.droppableId as LeadState;
    if (fromCol === toCol) return;

    const id = result.draggableId;
    const previous = leads;
    setLeads((cur) => cur.map((l) => (l.id === id ? { ...l, state: toCol } : l)));

    try {
      await http.post(`/admissions/leads/${id}/transition`, { toState: toCol });
    } catch (e: any) {
      setLeads(previous);
      alert(e?.response?.data?.message ?? "Illegal transition");
    }
  };

  if (loading) return <div className="p-6 text-sm text-slate-500">Loading…</div>;
  if (error)   return <div className="p-6 text-sm text-red-600">{error}</div>;

  return (
    <div className="p-6 space-y-4">
      <header className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold">Admissions Funnel</h2>
          <p className="text-sm text-slate-500">{leads.length} leads · drag to transition</p>
        </div>
      </header>

      <DragDropContext onDragEnd={onDragEnd}>
        <div className="flex gap-3 overflow-x-auto pb-4">
          {COLUMNS.map((col) => (
            <Column
              key={col} state={col} title={TITLES[col]}
              leads={grouped[col] ?? []}
            />
          ))}
        </div>
        <div className="grid grid-cols-3 gap-3 pt-4 border-t">
          {SIDE_COLUMNS.map((col) => (
            <Column
              key={col} state={col} title={TITLES[col]}
              leads={grouped[col] ?? []} muted
            />
          ))}
        </div>
      </DragDropContext>
    </div>
  );
}

function Column({
  state, title, leads, muted,
}: { state: string; title: string; leads: Lead[]; muted?: boolean }) {
  return (
    <Droppable droppableId={state}>
      {(p) => (
        <div
          ref={p.innerRef}
          {...p.droppableProps}
          className={`min-w-[260px] flex-1 rounded-lg border bg-slate-50/60 p-2 ${muted ? "opacity-70" : ""}`}
        >
          <div className="flex items-center justify-between px-1 pb-2">
            <h3 className="text-xs font-semibold tracking-wide text-slate-600 uppercase">
              {title}
            </h3>
            <span className="text-xs text-slate-400">{leads.length}</span>
          </div>
          <div className="space-y-2">
            {leads.map((lead, idx) => (
              <Draggable key={lead.id} draggableId={lead.id} index={idx}>
                {(d) => (
                  <div
                    ref={d.innerRef}
                    {...d.draggableProps}
                    {...d.dragHandleProps}
                    className={`rounded-md border bg-white p-3 shadow-sm hover:shadow transition
                      ${lead.slaBreached ? "border-red-300" : "border-slate-200"}`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="text-sm font-medium">{lead.leadName}</div>
                      <span className="text-xs font-semibold text-emerald-700">{lead.score}</span>
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {lead.guardianName} · {lead.phone}
                    </div>
                    <div className="flex items-center justify-between mt-2 text-xs">
                      <span className="text-slate-500">Grade {lead.targetGrade}</span>
                      {lead.slaBreached && <span className="text-red-600 font-medium">SLA</span>}
                    </div>
                  </div>
                )}
              </Draggable>
            ))}
            {p.placeholder}
          </div>
        </div>
      )}
    </Droppable>
  );
}
