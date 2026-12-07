import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/list-skeleton";
import { PageHeader } from "@/components/page-header";
import { SettingsForm } from "@/components/settings/settings-form";
import { Card, CardContent } from "@/components/ui/card";
import { allTimeZones, COMMON_TIMEZONES } from "@/lib/timezones";
import { updateBusinessSettingsAction } from "@/server/actions/business";
import { requireBusiness } from "@/server/auth/session";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" description="Your business profile, timezone, and how Opportunities finds overdue customers." />
      <Suspense fallback={<ListSkeleton rows={4} />}>
        <SettingsContent />
      </Suspense>
    </>
  );
}

async function SettingsContent() {
  const { business, user, role } = await requireBusiness();
  const common = COMMON_TIMEZONES.map((z) => ({ value: z.value, label: z.label }));
  const commonSet = new Set<string>(common.map((z) => z.value));
  const others = allTimeZones().filter((z) => !commonSet.has(z));

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="p-5">
          <SettingsForm
            action={updateBusinessSettingsAction}
            canEdit={role === "owner"}
            commonZones={common}
            otherZones={others}
            initial={{
              name: business.name,
              industry: business.industry,
              timezone: business.timezone,
              returnIntervalFallbackDays: String(business.returnIntervalFallbackDays),
              minVisitsForInterval: String(business.minVisitsForInterval),
            }}
          />
        </CardContent>
      </Card>
      <Card>
        <CardContent className="space-y-1 p-5 text-sm">
          <h2 className="text-base font-semibold">Account</h2>
          <p className="text-muted-foreground">
            Signed in as <span className="text-foreground">{user.email ?? "—"}</span> ({role}). Use the sign-out button
            in the top bar to sign out.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
