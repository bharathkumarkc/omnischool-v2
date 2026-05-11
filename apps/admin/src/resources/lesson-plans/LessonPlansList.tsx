import { useState } from "react";
import { useApi } from "../../hooks/useApi";
import {
  Badge, Button, EmptyState, PageHeader, Table, THead, TH, TR, TD, LoadingRow,
} from "../../components/ui/primitives";
import { Link } from "react-router-dom";

interface LessonPlan {
  id: string; title: string; topic: string; gradeLevel: string;
  curriculum: string; durationMinutes: number; status: string;
  isPublished: boolean; generatedAt: string | null;
}

const STATUS_TONE: Record<string, "neutral" | "info" | "success" | "warning" | "danger"> = {
  DRAFT: "neutral", QUEUED: "info", GENERATING: "info",
  GENERATED: "warning", APPROVED: "info", PUBLISHED: "success", FAILED: "danger",
};

export function LessonPlansList() {
  const { data, loading } = useApi<LessonPlan[]>("/lesson-plans");

  return (
    <>
      <PageHeader title="Lesson plans" subtitle="Drafted plans and AI-generated outputs." />
      <div className="p-6">
        <div className="overflow-hidden rounded-lg border bg-white shadow-sm">
          <Table>
            <THead>
              <TR>
                <TH>Title</TH><TH>Topic</TH><TH>Grade</TH>
                <TH>Curriculum</TH><TH className="text-right">Duration</TH><TH>Status</TH>
              </TR>
            </THead>
            <tbody>
              {loading && [0,1,2].map(i => <LoadingRow key={i} cols={6} />)}
              {!loading && data?.length === 0 && (
                <TR><TD colSpan={6}><EmptyState title="No lesson plans yet." /></TD></TR>
              )}
              {data?.map((p) => (
                <TR key={p.id}>
                  <TD>
                    <Link to={`/lesson-plans/${p.id}`} className="font-medium hover:underline">
                      {p.title}
                    </Link>
                  </TD>
                  <TD className="text-slate-600">{p.topic}</TD>
                  <TD>{p.gradeLevel}</TD>
                  <TD>{p.curriculum}</TD>
                  <TD className="text-right">{p.durationMinutes}m</TD>
                  <TD><Badge tone={STATUS_TONE[p.status] ?? "neutral"}>{p.status}</Badge></TD>
                </TR>
              ))}
            </tbody>
          </Table>
        </div>
      </div>
    </>
  );
}
