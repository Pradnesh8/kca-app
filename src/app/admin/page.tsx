import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminReviewQueue } from "@/components/admin-review-queue";
import AdminTeamReviewQueue from "@/components/admin-team-review-queue";
import { SiteHeader } from "@/components/site-header";
import { createServerSupabaseClient } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
    const supabase = await createServerSupabaseClient();
    if (!supabase) redirect("/sign-in");
    const {
        data: { user },
    } = await supabase.auth.getUser();
    if (!user) redirect("/sign-in");
    const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();
    if (!profile || profile.role !== "admin") redirect("/");

    return (
        <div className="page-shell">
            <SiteHeader />
            <main className="dashboard-wrap">
                <div className="dashboard-hero">
                    <div>
                        <div className="eyebrow">Admin review queue</div>
                        <h1>Verify player applications</h1>
                        <p>
                            Review players who have completed payment and are
                            ready for verification.
                        </p>
                    </div>
                    <Link href="/dashboard" className="button button-light">
                        Back to dashboard
                    </Link>
                </div>
                <section className="dashboard-panel">
                    <p className="form-note">
                        The queue is populated by the admin review API and can
                        be used immediately for manual verification.
                    </p>
                    <div className="summary-list">
                        <div>
                            <span>Endpoint</span>
                            <strong>/api/admin/player-review</strong>
                        </div>
                        <div>
                            <span>Action</span>
                            <strong>Approve / request changes / reject</strong>
                        </div>
                        <div>
                            <span>Outcome</span>
                            <strong>Issues KCA ID for verified players</strong>
                        </div>
                    </div>
                </section>
                <AdminReviewQueue />
                <AdminTeamReviewQueue />
            </main>
        </div>
    );
}
