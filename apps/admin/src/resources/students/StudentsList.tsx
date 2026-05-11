import { useApi } from "../../hooks/useApi";
import {
  Badge, EmptyState, PageHeader, Table, THead, TH, TR, TD, LoadingRow,
} from "../../components/ui/primitives";

interface Student {
  id: string; studentNumber: string; fullName: string;
  joinedAt: string; graduatedAt: string | null; imageUrl: string | null;
}

export function StudentsList() {
  const { data, loading, error } = useApi<Student[]>("/students");

  return (
    <>
      <PageHeader title="Students" subtitle="Active student roster." />
      <div className="p-6">
        {error && <div className="text-sm text-red-600 mb-3">{error}</div>}
        <div className="overflow-hidden rounded-lg border bg-white shadow-sm">
          <Table>
            <THead>
              <TR>
                <TH>Student #</TH>
                <TH>Name</TH>
                <TH>Joined</TH>
                <TH>Status</TH>
              </TR>
            </THead>
            <tbody>
              {loading && [0,1,2].map(i => <LoadingRow key={i} cols={4} />)}
              {!loading && data?.length === 0 && (
                <TR><TD colSpan={4}><EmptyState title="No students yet" /></TD></TR>
              )}
              {data?.map((s) => (
                <TR key={s.id}>
                  <TD className="font-mono text-xs">{s.studentNumber}</TD>
                  <TD className="font-medium">{s.fullName}</TD>
                  <TD className="text-slate-500">{new Date(s.joinedAt).toLocaleDateString()}</TD>
                  <TD>
                    {s.graduatedAt
                      ? <Badge tone="neutral">Alumni</Badge>
                      : <Badge tone="success">Active</Badge>}
                  </TD>
                </TR>
              ))}
            </tbody>
          </Table>
        </div>
      </div>
    </>
  );
}
