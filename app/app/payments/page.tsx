import { CreditCard } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { SetupNotice } from "@/components/setup-notice";
import { isStripeConfigured } from "@/lib/config";

export const metadata = { title: "Payments" };

export default function PaymentsPage() {
  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <PageHeader
        title="Payments"
        description="Invoices, transactions and billing history for your customers — powered by Stripe."
      />

      {!isStripeConfigured && (
        <SetupNotice
          service="Stripe"
          message="Payment processing requires Stripe keys in the environment. This module activates in Phase 06."
        />
      )}

      <EmptyState
        icon={CreditCard}
        title="No transactions yet"
        description="Once Stripe is connected, invoices and payments will appear here."
      />
    </div>
  );
}
