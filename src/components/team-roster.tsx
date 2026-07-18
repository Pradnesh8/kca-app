"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase";
import styles from "./team-roster.module.css";

interface RosterPlayer {
    id: string;
    membershipId: string;
    kcaId: string;
    firstName: string;
    lastName: string;
    category: string;
    shirtSize: string | null;
    isCaptain: boolean;
}

interface TeamRosterProps {
    teamId: string;
    captainPlayerId: string;
    isCaptain: boolean;
    onInviteClick: () => void;
}

export default function TeamRoster({
    teamId,
    captainPlayerId,
    isCaptain,
    onInviteClick,
}: TeamRosterProps) {
    const [members, setMembers] = useState<RosterPlayer[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        loadRoster();
    }, [teamId]);

    const loadRoster = async () => {
        try {
            setLoading(true);
            const supabase = createClient();
            if (!supabase) throw new Error("Client not initialized");

            const { data, error } = await supabase
                .from("team_memberships")
                .select(
                    `
                    id,
                    status,
                    accepted_at,
                    players!inner(
                        id,
                        kca_id,
                        first_name,
                        last_name,
                        primary_category,
                        shirt_size
                    )
                `,
                )
                .eq("team_id", teamId)
                .eq("status", "active")
                .order("accepted_at", { ascending: true });

            if (error) throw error;

            const rosterPlayers: RosterPlayer[] = (data || []).map(
                (membership: any) => ({
                    id: membership.players.id,
                    membershipId: membership.id,
                    kcaId: membership.players.kca_id,
                    firstName: membership.players.first_name,
                    lastName: membership.players.last_name,
                    category: membership.players.primary_category,
                    shirtSize: membership.players.shirt_size,
                    isCaptain: membership.players.id === captainPlayerId,
                }),
            );

            setMembers(rosterPlayers);
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Failed to load roster",
            );
        } finally {
            setLoading(false);
        }
    };

    const handleRemoveMember = async (memberId: string) => {
        if (
            !confirm(
                "Are you sure you want to remove this player from the team?",
            )
        ) {
            return;
        }

        try {
            const response = await fetch(
                `/api/teams/${teamId}/members/${memberId}/remove`,
                {
                    method: "POST",
                    headers: { "content-type": "application/json" },
                },
            );

            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.error ?? "Failed to remove member");
            }

            await loadRoster();
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Failed to remove member",
            );
        }
    };

    if (loading) {
        return <div className={styles.loading}>Loading roster...</div>;
    }

    if (error) {
        return <div className={styles.error}>{error}</div>;
    }

    return (
        <div className={styles.container}>
            <div className={styles.header}>
                <h2>Team Roster ({members.length}/25)</h2>
                {isCaptain && members.length < 25 && (
                    <button
                        className={styles.inviteButton}
                        onClick={onInviteClick}
                    >
                        Invite Players
                    </button>
                )}
            </div>

            {members.length === 0 ? (
                <div className={styles.empty}>
                    <p>No players have joined your team yet.</p>
                    {isCaptain && (
                        <button
                            className={styles.inviteButton}
                            onClick={onInviteClick}
                        >
                            Invite Players
                        </button>
                    )}
                </div>
            ) : (
                <div className={styles.rosterGrid}>
                    {members.map((member) => (
                        <div
                            key={member.membershipId}
                            className={styles.memberCard}
                        >
                            <div className={styles.playerInfo}>
                                <span className={styles.playerName}>
                                    {member.firstName} {member.lastName}
                                    {member.isCaptain && (
                                        <span className={styles.captainBadge}>
                                            {" "}
                                            Captain
                                        </span>
                                    )}
                                </span>
                                <span className={styles.playerKcaId}>
                                    {member.kcaId}
                                </span>
                                <div className={styles.playerMeta}>
                                    <span className={styles.playerCategory}>
                                        {member.category}
                                    </span>
                                    {member.shirtSize && (
                                        <span className={styles.playerShirt}>
                                            Size: {member.shirtSize}
                                        </span>
                                    )}
                                </div>
                            </div>
                            {isCaptain && !member.isCaptain && (
                                <button
                                    className={styles.removeButton}
                                    onClick={() =>
                                        handleRemoveMember(member.membershipId)
                                    }
                                    title="Remove from team"
                                >
                                    Remove
                                </button>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
