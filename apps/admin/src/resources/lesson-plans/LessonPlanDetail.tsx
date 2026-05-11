import { useState } from "react";
import { useParams } from "react-router-dom";
import { useApi } from "../../hooks/useApi";
import { http } from "../../lib/api";
import {
  Badge, Button, Card, CardBody, CardHeader, PageHeader,
} from "../../components/ui/primitives";

interface LessonPlan {
  id: string; title: string; topic: string; gradeLevel: string;
  curriculum: string; durationMinutes: number; status: string;
  modelProvider: string; modelName: string;
  planMarkdown: string | null; planJson: any;
  isPublished: boolean; generatedAt: string | null; lastError: string | null;
}

export function LessonPlanDetail() {
  const { id } = useParams<{ id: string }>();
  const { data, refetch } = useApi<LessonPlan>(id ? `/lesson-plans/${id}` : null, [id]);
  const [busy, setBusy] = useState(false);

  const action = async (path: string) => {
    setBusy(true);
    try {
      await http.post(`/lesson-plans/${id}/${path}`);
      await refetch();
    } catch (e: any) {
      alert(e?.response?.data?.message ?? "Action failed");
    } finally { setBusy(false); }
  };

  if (!data) return <div className="p-6 text-sm text-slate-500">Loading…</div>;

  return (
    <>
      <PageHeader
        title={data.title}
        subtitle={`${data.topic} · Grade ${data.gradeLevel} · ${data.curriculum} · ${data.durationMinutes}m`}
        actions={
          <>
            <Badge tone={data.status === "PUBLISHED" ? "success" :
                          data.status === "FAILED" ? "danger" : "info"}>
              {data.status}
            </Badge>
            {data.status === "DRAFT" && (
              <Button disabled={busy} onClick={() => action("generate")}>
                Generate with AI
              </Button>
            )}
            {data.status === "GENERATED" && (
              <Button disabled={busy} variant="secondary" onClick={() => action("approve")}>
                Approve
              </Button>
            )}
            {(data.status === "GENERATED" || data.status === "APPROVED") && (
              <Button disabled={busy} variant="secondary" onClick={() => action("publish")}>
                Publish
              </Button>
            )}
          </>
        }
      />
      <div className="p-6 space-y-4 max-w-4xl">
        <Card>
          <CardHeader>
            <h3 className="text-sm font-semibold">Plan (Markdown)</h3>
          </CardHeader>
          <CardBody>
            {data.planMarkdown
              ? <pre className="whitespace-pre-wrap text-sm leading-6 text-slate-700">
                  {data.planMarkdown}
                </pre>
              : <p className="text-sm text-slate-500">
                  Not generated yet. Click <strong>Generate with AI</strong> to enqueue a job
                  ({data.modelProvider} · {data.modelName}).
                </p>}
            {data.lastError && (
              <p className="mt-2 text-sm text-red-600">Last error: {data.lastError}</p>
            )}
          </CardBody>
        </Card>

        {data.planJson && (
          <Card>
            <CardHeader>
              <h3 className="text-sm font-semibold">Plan (structured)</h3>
            </CardHeader>
            <CardBody>
              <pre className="text-xs bg-slate-50 rounded p-3 overflow-x-auto">
                {JSON.stringify(data.planJson, null, 2)}
              </pre>
            </CardBody>
          </Card>
        )}
      </div>
    </>
  );
}
