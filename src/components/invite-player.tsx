"use client";

import { useState } from "react";
import styles from "./invite-player.module.css";

interface SearchResult {
    id: string;
    kca_id: string;
    first_name: string;
    last_name: string;
    primary_category: string;
}

interface InvitePlayerModalProps {
    teamId: string;
    teamStatus: string;
    onClose: () => void;
    onInviteSent: () => void;
}

export default function InvitePlayerModal({
    teamId,
    teamStatus,
    onClose,
    onInviteSent,
}: InvitePlayerModalProps) {
    const [searchQuery, setSearchQuery] = useState("");
    const [searching, setSearching] = useState(false);
    const [results, setResults] = useState<SearchResult[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);
    const [invitingId, setInvitingId] = useState<string | null>(null);
    const [sentIds, setSentIds] = useState<Set<string>>(new Set());

    const handleSearch = async () => {
        const query = searchQuery.trim();
        if (!query || query.length < 2) {
            setError("Please enter at least 2 characters to search.");
            return;
        }

        setSearching(true);
        setError(null);
        setResults([]);

        try {
            const response = await fetch(
                `/api/teams/invite?search=${encodeURIComponent(query)}`,
            );
            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.error ?? "Search failed");
            }
            const data = await response.json();
            setResults(data.players ?? []);
            if (data.players?.length === 0) {
                setError("No verified players found matching your search.");
            }
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Search failed. Please try again.",
            );
        } finally {
            setSearching(false);
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === "Enter") {
            handleSearch();
        }
    };

    const handleInvite = async (playerId: string) => {
        setInvitingId(playerId);
        setError(null);
        setSuccess(null);

        try {
            const response = await fetch("/api/teams/invite", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ playerId }),
            });

            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.error ?? "Failed to send invitation");
            }

            setSentIds((prev) => new Set(prev).add(playerId));
            setSuccess("Invitation sent successfully!");
            onInviteSent();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Failed to send invitation.",
            );
        } finally {
            setInvitingId(null);
        }
    };

    return (
        <div className={styles.overlay} onClick={onClose}>
            <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
                <div className={styles.modalHeader}>
                    <h2>Invite Players</h2>
                    <button className={styles.closeButton} onClick={onClose}>
                        &times;
                    </button>
                </div>

                {error && <div className={styles.error}>{error}</div>}
                {success && <div className={styles.success}>{success}</div>}

                <div className={styles.searchBox}>
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder="Search by name or KCA ID..."
                        autoFocus
                    />
                    <button
                        className={styles.searchButton}
                        onClick={handleSearch}
                        disabled={searching}
                    >
                        {searching ? "Searching..." : "Search"}
                    </button>
                </div>

                {teamStatus !== "active" && (
                    <p
                        style={{
                            color: "#d97706",
                            fontSize: "0.85rem",
                            marginBottom: "1rem",
                        }}
                    >
                        Your team is currently under review. Invitations can be
                        sent but will be activated once the team is approved.
                    </p>
                )}

                {results.length > 0 && (
                    <div className={styles.results}>
                        {results.map((player) => (
                            <div
                                key={player.id}
                                className={styles.playerResult}
                            >
                                <div className={styles.playerResultInfo}>
                                    <span className={styles.playerResultName}>
                                        {player.first_name} {player.last_name}
                                    </span>
                                    <span className={styles.playerResultKcaId}>
                                        {player.kca_id}
                                    </span>
                                    <span
                                        className={styles.playerResultCategory}
                                    >
                                        {player.primary_category}
                                    </span>
                                </div>
                                <button
                                    className={`${styles.inviteResultButton} ${sentIds.has(player.id) ? styles.sent : ""}`}
                                    onClick={() => handleInvite(player.id)}
                                    disabled={
                                        invitingId === player.id ||
                                        sentIds.has(player.id)
                                    }
                                >
                                    {sentIds.has(player.id)
                                        ? "Invited"
                                        : invitingId === player.id
                                          ? "Sending..."
                                          : "Invite"}
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
