import { useApi } from "../hooks/useApi";
import { Card, CardBody, CardHeader, PageHeader, Badge, EmptyState } from "../components/ui/primitives";
import { Inbox, GraduationCap, Bus, MessageCircle, Sparkles, AlertCircle } from "lucide-react";

interface Lead {
  id: string; leadName: string; state: string; score: number; slaBreached: boolean;
}
interface Vehicle { vehicleId: string; registration: string; alertKind: string | null; }
interface Doubt { id: string; status: string; question: string; }
interface LessonPlan { id: string; title: string; status: string; }

export function DashboardPage() {
  const leads = useApi<Lead[]>("/admissions/leads");
  const breached = useApi<Lead[]>("/admissions/leads/breached");
  const buses = useApi<Vehicle[]>("/transport/vehicles/active");
  const doubts = useApi<Doubt[]>("/doubts?status=OPEN");
  const plans = useApi<LessonPlan[]>("/lesson-plans");

  return (
    <>
      <PageHeader title="Dashboard" subtitle="At-a-glance overview across modules." />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 p-6">
        <StatCard
          icon={Inbox} label="Active leads"
          value={leads.data?.length ?? 0}
          tone={leads.loading ? "neutral" : "info"}
        />
        <StatCard
          icon={AlertCircle} label="SLA breaches"
          value={breached.data?.length ?? 0}
          tone={(breached.data?.length ?? 0) > 0 ? "danger" : "neutral"}
        />
        <StatCard
          icon={Bus} label="Buses active"
          value={buses.data?.length ?? 0}
          tone="success"
        />
        <StatCard
          icon={MessageCircle} label="Open doubts"
          value={doubts.data?.length ?? 0}
          tone={(doubts.data?.length ?? 0) > 5 ? "warning" : "neutral"}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 px-6 pb-6">
        <Card>
          <CardHeader>
            <h3 className="text-sm font-semibold">Recent leads</h3>
          </CardHeader>
          <CardBody>
            {leads.loading ? <LoadingList /> :
             !leads.data?.length ? <EmptyState title="No leads yet" /> :
             <ul className="space-y-2">
               {leads.data.slice(0, 6).map((l) => (
                 <li key={l.id} className="flex items-center justify-between text-sm">
                   <span className="font-medium">{l.leadName}</span>
                   <div className="flex items-center gap-2">
                     <Badge tone="info">{l.state.replace(/_/g, " ")}</Badge>
                     <span className="text-xs font-semibold text-emerald-700">{l.score}</span>
                     {l.slaBreached && <Badge tone="danger">SLA</Badge>}
                   </div>
                 </li>
               ))}
             </ul>}
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <h3 className="text-sm font-semibold">Recent lesson plans</h3>
          </CardHeader>
          <CardBody>
            {plans.loading ? <LoadingList /> :
             !plans.data?.length ? <EmptyState title="No lesson plans yet" /> :
             <ul className="space-y-2">
               {plans.data.slice(0, 6).map((p) => (
                 <li key={p.id} className="flex items-center justify-between text-sm">
                   <span className="flex items-center gap-2">
                     <Sparkles size={14} className="text-slate-400" />
                     {p.title}
                   </span>
                   <Badge tone={p.status === "PUBLISHED" ? "success" : "neutral"}>
                     {p.status}
                   </Badge>
                 </li>
               ))}
             </ul>}
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <h3 className="text-sm font-semibold">Open doubts</h3>
          </CardHeader>
          <CardBody>
            {doubts.loading ? <LoadingList /> :
             !doubts.data?.length ? <EmptyState title="No open doubts." /> :
             <ul className="space-y-2">
               {doubts.data.slice(0, 6).map((d) => (
                 <li key={d.id} className="text-sm">
                   <span className="line-clamp-1 text-slate-700">{d.question}</span>
                 </li>
               ))}
             </ul>}
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <h3 className="text-sm font-semibold">Buses with alerts</h3>
          </CardHeader>
          <CardBody>
            {buses.loading ? <LoadingList /> :
             !buses.data?.length ? <EmptyState title="No active buses." /> :
             <ul className="space-y-2">
               {buses.data.slice(0, 6).map((v) => (
                 <li key={v.vehicleId} className="flex items-center justify-between text-sm">
                   <span className="font-medium">{v.registration}</span>
                   {v.alertKind
                     ? <Badge tone="warning">{v.alertKind.replace(/_/g, " ")}</Badge>
                     : <Badge tone="success">OK</Badge>}
                 </li>
               ))}
             </ul>}
          </CardBody>
        </Card>
      </div>
    </>
  );
}

function StatCard({
  icon: Icon, label, value, tone,
}: { icon: typeof Inbox; label: string; value: number;
     tone: "neutral" | "info" | "success" | "warning" | "danger" }) {
  const ringTone: Record<typeof tone, string> = {
    neutral: "ring-slate-200", info: "ring-indigo-200",
    success: "ring-emerald-200", warning: "ring-amber-200", danger: "ring-red-300",
  };
  return (
    <Card className={`p-4 ring-1 ${ringTone[tone]}`}>
      <div className="flex items-center justify-between">
        <span className="text-xs uppercase tracking-wide text-slate-500">{label}</span>
        <Icon size={16} className="text-slate-400" />
      </div>
      <div className="mt-1 text-2xl font-semibold tracking-tight">{value}</div>
    </Card>
  );
}

function LoadingList() {
  return (
    <ul className="space-y-2">
      {Array.from({ length: 4 }).map((_, i) => (
        <li key={i} className="h-4 animate-pulse rounded bg-slate-100" />
      ))}
    </ul>
  );
}
