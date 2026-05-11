import { useEffect, useState } from "react";
import { useApi } from "../../hooks/useApi";
import { useSocket } from "../../hooks/useSocket";
import { Badge, Card, CardBody, CardHeader, EmptyState, PageHeader } from "../../components/ui/primitives";

interface ActiveBus {
  vehicleId: string; registration: string;
  latitude: number; longitude: number;
  speedKmph: number; alertKind: string | null; pingedAt: string;
}

/**
 * No Google Maps key on a free deploy — we render a coordinate list with
 * live updates. Swap to react-leaflet (free, OpenStreetMap tiles) when ready.
 */
export function LiveMap() {
  const initial = useApi<ActiveBus[]>("/transport/vehicles/active");
  const [buses, setBuses] = useState<Record<string, ActiveBus>>({});

  useEffect(() => {
    if (!initial.data) return;
    const m: Record<string, ActiveBus> = {};
    for (const b of initial.data) m[b.vehicleId] = b;
    setBuses(m);
  }, [initial.data]);

  // Subscribe to each vehicle individually. For a real fleet you'd
  // subscribe to a school-level "vehicles" room instead.
  for (const v of initial.data ?? []) {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    useSocket({
      enabled: !!v.vehicleId,
      subscribe: { kind: "vehicle", id: v.vehicleId },
      events: {
        "vehicle:ping": (p: ActiveBus) => {
          setBuses((m) => ({ ...m, [p.vehicleId]: p }));
        },
      },
    });
  }

  const list = Object.values(buses);

  return (
    <>
      <PageHeader title="Live bus tracking" subtitle="Realtime GPS, updates via WebSocket." />
      <div className="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {!list.length && <EmptyState title="No active buses right now." />}
        {list.map((b) => (
          <Card key={b.vehicleId}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">{b.registration}</h3>
                {b.alertKind
                  ? <Badge tone="warning">{b.alertKind.replace(/_/g, " ")}</Badge>
                  : <Badge tone="success">OK</Badge>}
              </div>
            </CardHeader>
            <CardBody className="space-y-1 text-xs">
              <div>
                <span className="text-slate-500">Coords: </span>
                <span className="font-mono">
                  {b.latitude.toFixed(5)}, {b.longitude.toFixed(5)}
                </span>
              </div>
              <div>
                <span className="text-slate-500">Speed: </span>
                <span className="font-medium">{b.speedKmph.toFixed(1)} km/h</span>
              </div>
              <div className="text-slate-400">
                Updated {new Date(b.pingedAt).toLocaleTimeString()}
              </div>
            </CardBody>
          </Card>
        ))}
      </div>
    </>
  );
}
