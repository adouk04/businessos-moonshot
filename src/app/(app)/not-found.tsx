import Link from "next/link";
import { SearchX } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { buttonVariants } from "@/components/ui/button";

// Rendered inside the app shell when a page calls notFound(), e.g. a record
// that doesn't exist or belongs to another business (RLS makes both look the same).
export default function AppNotFound() {
  return (
    <EmptyState
      icon={SearchX}
      title="Not found"
      description="This record doesn't exist or isn't available in your business."
      action={
        <Link href="/dashboard" className={buttonVariants({ variant: "outline" })}>
          Back to dashboard
        </Link>
      }
    />
  );
}
