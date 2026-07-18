"use client";

import { useEffect, useState } from "react";
import styles from "./admin-team-review.module.css";

interface TeamReview {
    id: string;
    name: string;
    city: string;
    contactPerson: string;
    status: string;
    createdAt: string;
    memberCount: number;
    captainName: string;
    captainKcaId: string;
}

interface AdminTeamReviewProps {
    onRefresh: () => void;
}

export default function AdminTeamReviewQueue({
    onRefresh,
}: AdminTeamReviewProps) {
    const [teams, setTeams] = useState<TeamReview[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);
    const [busyTeamId, setBusyTeamId] = useState<string | null>(null);

    useEffect(() => {
        loadTeams();
    }, []);

    const loadTeams = async () => {
        try {
            setLoading(true);
            const response = await fetch("/api/admin/teams");
            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.error ?? "Failed to load teams");
            }
            const data = await response.json();
            setTeams(data.teams ?? []);
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Failed to load teams",
            );
        } finally {
            setLoading(false);
        }
    };

    const handleApprove = async (teamId: string) => {
        setBusyTeamId(teamId);
        setError(null);
        setSuccess(null);

        try {
            const response = await fetch(`/api/admin/teams/${teamId}`, {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ action: "approve" }),
            });

            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.error ?? "Failed to approve team");
            }

            setSuccess("Team approved successfully!");
            loadTeams();
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Failed to approve team",
            );
        } finally {
            setBusyTeamId(null);
        }
    };

    const handleReject = async (teamId: string) => {
        setBusyTeamId(teamId);
        setError(null);
        setSuccess(null);

        try {
            const response = await fetch(`/api/admin/teams/${teamId}`, {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ action: "reject" }),
            });

            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.error ?? "Failed to reject team");
            }

            setSuccess("Team rejected successfully!");
            loadTeams();
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Failed to reject team",
            );
        } finally {
            setBusyTeamId(null);
        }
    };

    const getReasonInput = (teamId: string) => {
        const [reasonInput] = useState("");
        return reasonInput;
    };

    const handleAddReason = async (teamId: string, reason: string) => {
        // This would typically go to a separate endpoint or be handled differently
        // For now, just show a message
        console.log(`Adding reason for team ${teamId}: ${reason}`);
    };

    if (loading) {
        return <div className={styles.loading}>Loading teams...</div>;
    }

    if (error) {
        return <div className={styles.error}>{error}</div>;
    }

    return (
        <div className={styles.container}>
            <div className={styles.header}>
                <h2>Teams Pending Review</h2>
                <p className={styles.header}>
                    Admin review queue for team approvals
                </p>
            </div>

            {success && <div className={styles.success}>{success}</div>}
            {error && <div className={styles.error}>{error}</div>}

            <div className={styles.teamList}>
                {teams.length === 0 ? (
                    <div className={styles.empty}>
                        <p>No teams are currently pending review.</p>
                        <p>
                            Check back later as teams become available for
                            review.
                        </p>
                    </div>
                ) : (
                    teams.map((team) => (
                        <div key={team.id} className={styles.teamCard}>
                            <div className={styles.teamHeader}>
                                <div className={styles.teamName}>
                                    {team.name}
                                </div>
                                <span className={styles.teamStatus}>
                                    {team.status}
                                </span>
                            </div>

                            <div className={styles.teamDetails}>
                                <div className={styles.detailRow}>
                                    <span className={styles.detailLabel}>
                                        Captain:
                                    </span>
                                    <span className={styles.detailValue}>
                                        {team.captainName} ({team.captainKcaId})
                                    </span>
                                </div>
                                <div className={styles.detailRow}>
                                    <span className={styles.detailLabel}>
                                        Members:
                                    </span>
                                    <span className={styles.detailValue}>
                                        {team.memberCount}
                                    </span>
                                </div>
                                <div className={styles.detailRow}>
                                    <span className={styles.detailLabel}>
                                        Created:
                                    </span>
                                    <span className={styles.detailValue}>
                                        {new Date(
                                            team.createdAt,
                                        ).toLocaleDateString()}
                                    </span>
                                </div>
                            </div>

                            <div className={styles.actions}>
                                <div className={styles.reasonContainer}>
                                    <input
                                        type="text"
                                        className={styles.reasonInput}
                                        placeholder="Enter reason for action..."
                                        onChange={(e) => {
                                            // Store the reason for later use
                                        }}
                                    />
                                    <button
                                        className={styles.addReasonButton}
                                        onClick={() =>
                                            handleAddReason(team.id, "")
                                        }
                                    >
                                        Add Reason
                                    </button>
                                </div>

                                <div className={styles.actionsGrid}>
                                    <button
                                        className={`${styles.approveButton} ${busyTeamId === team.id ? styles.disabled : ""}`}
                                        onClick={() => handleApprove(team.id)}
                                        disabled={busyTeamId === team.id}
                                    >
                                        {busyTeamId === team.id
                                            ? "Processing..."
                                            : "Approve"}
                                    </button>
                                    <button
                                        className={`${styles.rejectButton} ${busyTeamId === team.id ? styles.disabled : ""}`}
                                        onClick={() => handleReject(team.id)}
                                        disabled={busyTeamId === team.id}
                                    >
                                        {busyTeamId === team.id
                                            ? "Processing..."
                                            : "Reject"}
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
}
