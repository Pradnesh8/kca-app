import type { PlayerStatus } from "@/lib/types";

export const playerStatusLabels: Record<PlayerStatus, string> = {
    draft: "Draft",
    submitted: "Submitted",
    payment_pending: "Payment pending (KPL/Team)",
    under_review: "Under review",
    needs_changes: "Changes needed",
    verified: "Verified",
    rejected: "Rejected",
};

export const paymentStatusLabels: Record<string, string> = {
    created: "Ready to pay",
    pending: "Processing",
    paid: "Paid",
    failed: "Failed",
    refunded: "Refunded",
    offline_pending: "Offline review",
};
