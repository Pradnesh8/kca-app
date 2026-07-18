"use client";

import { useEffect, useState } from "react";
import styles from "./player-invitations.module.css";

interface Invitation {
    id: string;
    teamId: string;
    teamName: string;
    captainName: string;
    status: string;
    invitedAt: string;
    expiresAt: string | null;
}

export default function PlayerInvitations() {
    const [invitations, setInvitations] = useState<Invitation[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);
    const [busyId, setBusyId] = useState<string | null>(null);

    useEffect(() => {
        loadInvitations();
    }, []);

    const loadInvitations = async () => {
        try {
            setLoading(true);
            const response = await fetch("/api/teams/invitations");
            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.error ?? "Failed to load invitations");
            }
            const data = await response.json();
            setInvitations(data.invitations ?? []);
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Failed to load invitations",
            );
        } finally {
            setLoading(false);
        }
    };

    const handleRespond = async (
        invitationId: string,
        action: "accept" | "decline",
    ) => {
        setBusyId(invitationId);
        setError(null);
        setSuccess(null);

        try {
            const response = await fetch("/api/teams/invitations/respond", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ invitationId, action }),
            });

            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.error ?? `Failed to ${action} invitation`);
            }

            setSuccess(
                action === "accept"
                    ? "You have joined the team!"
                    : "Invitation declined.",
            );
            setInvitations((current) =>
                current.filter((inv) => inv.id !== invitationId),
            );
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : `Failed to ${action} invitation.`,
            );
        } finally {
            setBusyId(null);
        }
    };

    const isExpired = (expiresAt: string | null) => {
        if (!expiresAt) return false;
        return new Date(expiresAt) < new Date();
    };

    const getExpiryText = (expiresAt: string | null) => {
        if (!expiresAt) return null;
        const now = new Date();
        const expiry = new Date(expiresAt);
        if (expiry < now) {
            return { text: "Expired", className: styles.expired };
        }
        const daysLeft = Math.ceil(
            (expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
        );
        if (daysLeft <= 1) {
            return { text: "Expires today!", className: styles.expiryWarning };
        }
        if (daysLeft <= 3) {
            return {
                text: `Expires in ${daysLeft} days`,
                className: styles.expiryWarning,
            };
        }
        return null;
    };

    if (loading) {
        return <div className={styles.loading}>Loading invitations...</div>;
    }

    if (invitations.length === 0) {
        return null; // Don't show the section if no invitations
    }

    return (
        <div className={styles.container}>
            <div className={styles.header}>
                <h2>Team Invitations</h2>
            </div>

            {error && <div className={styles.error}>{error}</div>}
            {success && <div className={styles.success}>{success}</div>}

            <div className={styles.invitationList}>
                {invitations.map((inv) => {
                    const expiryInfo = getExpiryText(inv.expiresAt);
                    const expired = isExpired(inv.expiresAt);

                    return (
                        <div key={inv.id} className={styles.invitationCard}>
                            <div className={styles.invitationInfo}>
                                <span className={styles.teamName}>
                                    {inv.teamName}
                                </span>
                                <span className={styles.captainName}>
                                    Invited by: {inv.captainName}
                                </span>
                                <span className={styles.invitedDate}>
                                    Received:{" "}
                                    {new Date(
                                        inv.invitedAt,
                                    ).toLocaleDateString()}
                                </span>
                                {expiryInfo && (
                                    <span className={expiryInfo.className}>
                                        {expiryInfo.text}
                                    </span>
                                )}
                            </div>
                            {!expired && (
                                <div className={styles.actions}>
                                    <button
                                        className={styles.acceptButton}
                                        onClick={() =>
                                            handleRespond(inv.id, "accept")
                                        }
                                        disabled={busyId === inv.id}
                                    >
                                        {busyId === inv.id
                                            ? "Processing..."
                                            : "Accept"}
                                    </button>
                                    <button
                                        className={styles.declineButton}
                                        onClick={() =>
                                            handleRespond(inv.id, "decline")
                                        }
                                        disabled={busyId === inv.id}
                                    >
                                        {busyId === inv.id
                                            ? "Processing..."
                                            : "Decline"}
                                    </button>
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
