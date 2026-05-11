import { useState } from "react";
import { useApi } from "../../hooks/useApi";
import {
  Badge, Button, EmptyState, Input, PageHeader, Table, THead, TH, TR, TD, LoadingRow,
} from "../../components/ui/primitives";
import { http } from "../../lib/api";

interface Vehicle {
  id: string; registration: string; capacity: number; isActive: boolean;
  make: string | null; model: string | null;
}

export function VehiclesList() {
  const { data, loading, refetch } = useApi<Vehicle[]>("/transport/vehicles");
  const [reg, setReg] = useState("");
  const [creating, setCreating] = useState(false);

  const create = async () => {
    if (!reg) return;
    setCreating(true);
    try {
      await http.post("/transport/vehicles", { registration: reg });
      setReg("");
      await refetch();
    } finally { setCreating(false); }
  };

  return (
    <>
      <PageHeader
        title="Vehicles"
        subtitle="Fleet roster."
        actions={
          <>
            <Input placeholder="KA-01-AB-1234" value={reg} onChange={(e) => setReg(e.target.value)} />
            <Button onClick={create} disabled={creating || !reg}>Add</Button>
          </>
        }
      />
      <div className="p-6">
        <div className="overflow-hidden rounded-lg border bg-white shadow-sm">
          <Table>
            <THead>
              <TR>
                <TH>Registration</TH><TH>Make/Model</TH>
                <TH className="text-right">Capacity</TH><TH>Status</TH>
              </TR>
            </THead>
            <tbody>
              {loading && [0,1].map(i => <LoadingRow key={i} cols={4} />)}
              {!loading && data?.length === 0 && (
                <TR><TD colSpan={4}><EmptyState title="No vehicles yet" /></TD></TR>
              )}
              {data?.map((v) => (
                <TR key={v.id}>
                  <TD className="font-mono text-xs">{v.registration}</TD>
                  <TD>{[v.make, v.model].filter(Boolean).join(" ") || "—"}</TD>
                  <TD className="text-right">{v.capacity}</TD>
                  <TD>{v.isActive
                    ? <Badge tone="success">Active</Badge>
                    : <Badge tone="neutral">Inactive</Badge>}</TD>
                </TR>
              ))}
            </tbody>
          </Table>
        </div>
      </div>
    </>
  );
}
