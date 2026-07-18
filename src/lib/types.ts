export type Role = "player" | "captain" | "admin";

export type PlayerStatus =
    | "draft"
    | "submitted"
    | "payment_pending"
    | "under_review"
    | "needs_changes"
    | "verified"
    | "rejected";

export type TeamStatus = "under_review" | "active" | "suspended" | "disbanded";

export type TeamMembershipStatus = "invited" | "active" | "declined";

export type Category = "batter" | "bowler" | "all-rounder";

export type PaymentStatus =
    | "created"
    | "pending"
    | "paid"
    | "failed"
    | "refunded"
    | "offline_pending";

export type AuditAction =
    | "sign_in"
    | "role_changed"
    | "player_draft_saved"
    | "player_submitted"
    | "player_document_uploaded"
    | "player_reviewed"
    | "payment_changed"
    | "payment_order_created"
    | "team_created"
    | "team_reviewed"
    | "team_member_invited"
    | "team_member_accepted"
    | "team_member_removed"
    | "team_changed"
    | "season_changed";

export type PlayerDocument = {
    id: string;
    document_type: "residence_proof" | "identity_proof";
    uploaded_at: string;
    last_four: string | null;
};

export type PlayerPayment = {
    id: string;
    amount_paise: number;
    status: PaymentStatus;
    provider: string;
    created_at: string;
};

export type Team = {
    id: string;
    captain_player_id: string;
    name: string;
    city: string;
    contact_person: string;
    logo_path: string | null;
    status: TeamStatus;
    created_at: string;
    updated_at: string;
};

export type TeamMembership = {
    id: string;
    team_id: string;
    player_id: string;
    status: TeamMembershipStatus;
    invited_at: string;
    accepted_at: string | null;
    expires_at: string | null;
};

export type TeamInvitation = {
    id: string;
    team_id: string;
    team_name: string;
    captain_name: string;
    player_id: string;
    status: TeamMembershipStatus;
    invited_at: string;
    expires_at: string | null;
};
