import type { Metadata } from "next";
import { ExperimentForm } from "@/components/experiments/experiment-form";
import { PageHeader } from "@/components/page-header";
import { createExperimentAction } from "@/server/actions/experiments";

export const metadata: Metadata = { title: "New experiment" };

// Authorization: the (app) layout gates rendering, and createExperimentAction
// calls requireBusiness() itself. This page reads no data.
export default function NewExperimentPage() {
  return (
    <>
      <PageHeader
        title="New experiment"
        description="Write down what you expect before you start, so you can compare it honestly afterwards. New experiments start as drafts."
      />
      <ExperimentForm
        action={createExperimentAction}
        submitLabel="Create experiment"
        cancelHref="/intelligence/experiments"
      />
    </>
  );
}
