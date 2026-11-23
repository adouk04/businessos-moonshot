import { Badge } from "@/components/ui/badge";
import { STATUS_LABELS, type AppointmentStatus } from "@/domain/appointments/status";

const VARIANT: Record<AppointmentStatus, "default" | "secondary" | "outline" | "destructive"> = {
  scheduled: "outline",
  completed: "secondary",
  cancelled: "outline",
  no_show: "destructive",
};

export function StatusBadge({ status }: { status: AppointmentStatus }) {
  return <Badge variant={VARIANT[status]}>{STATUS_LABELS[status]}</Badge>;
}
