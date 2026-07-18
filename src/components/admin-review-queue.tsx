"use client";

import { useEffect, useState } from "react";

type ReviewPlayer = {
    id: string;
    first_name: string;
    last_name: string;
    email: string | null;
    status: string;
    created_at: string;
    review_note: string | null;
    rejection_reason: string | null;
};

export function AdminReviewQueue() {
    const [players, setPlayers] = useState<ReviewPlayer[]>([]);
    const [busyId, setBusyId] = useState<string | null>(null);
    const [notes, setNotes] = useState<Record<string, string>>({});
    const [message, setMessage] = useState("");

    async function responseJson(response: Response) {
        const body = (await response.json()) as { error?: string };
        if (!response.ok)
            throw new Error(body.error ?? "Unable to complete the action.");
        return body;
    }

    useEffect(() => {
        async function loadQueue() {
            const response = await fetch("/api/admin/player-review");
            const body = (await responseJson(response)) as {
                players: ReviewPlayer[];
            };
            setPlayers(body.players ?? []);
        }
        void loadQueue();
    }, []);

    async function decide(
        playerId: string,
        decision: "verified" | "needs_changes" | "rejected",
    ) {
        setBusyId(playerId);
        setMessage("");
        try {
            const response = await fetch("/api/admin/player-review", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({
                    playerId,
                    decision,
                    note: notes[playerId] ?? "",
                }),
            });
            await responseJson(response);
            setPlayers((current) =>
                current.filter((player) => player.id !== playerId),
            );
            setMessage(
                decision === "verified"
                    ? "Player approved and KCA ID issued."
                    : decision === "needs_changes"
                      ? "Player asked to update their application."
                      : "Player rejected.",
            );
        } catch (error) {
            setMessage(
                error instanceof Error
                    ? error.message
                    : "Unable to complete that action.",
            );
        } finally {
            setBusyId(null);
        }
    }

    return (
        <section className="dashboard-panel">
            {message ? <p className="form-success">{message}</p> : null}
            {players.length === 0 ? (
                <p className="form-note">
                    No players are currently waiting for review.
                </p>
            ) : (
                <div
                    className="summary-list"
                    style={{ display: "grid", gap: 16 }}
                >
                    {players.map((player) => (
                        <article key={player.id} className="news-card">
                            <div className="news-content">
                                <div
                                    style={{
                                        display: "flex",
                                        justifyContent: "space-between",
                                        gap: 12,
                                        alignItems: "center",
                                    }}
                                >
                                    <div>
                                        <strong>
                                            {player.first_name}{" "}
                                            {player.last_name}
                                        </strong>
                                        <p className="form-note">
                                            {player.email ?? "No email on file"}
                                        </p>
                                    </div>
                                    <span className="status status-under_review">
                                        Under review
                                    </span>
                                </div>
                                <p className="form-note">
                                    Submitted{" "}
                                    {new Date(
                                        player.created_at,
                                    ).toLocaleDateString("en-IN")}
                                </p>
                                <label
                                    className="field"
                                    style={{ marginTop: 10 }}
                                >
                                    <span>Review note</span>
                                    <textarea
                                        value={notes[player.id] ?? ""}
                                        onChange={(event) =>
                                            setNotes((current) => ({
                                                ...current,
                                                [player.id]: event.target.value,
                                            }))
                                        }
                                        rows={3}
                                        placeholder="Add a note for changes or rejection."
                                    />
                                </label>
                                <div
                                    style={{
                                        display: "flex",
                                        gap: 10,
                                        flexWrap: "wrap",
                                        marginTop: 12,
                                    }}
                                >
                                    <button
                                        className="button button-primary"
                                        type="button"
                                        disabled={busyId === player.id}
                                        onClick={() =>
                                            void decide(player.id, "verified")
                                        }
                                    >
                                        {busyId === player.id
                                            ? "Working…"
                                            : "Approve"}
                                    </button>
                                    <button
                                        className="button button-light"
                                        type="button"
                                        disabled={busyId === player.id}
                                        onClick={() =>
                                            void decide(
                                                player.id,
                                                "needs_changes",
                                            )
                                        }
                                    >
                                        Request changes
                                    </button>
                                    <button
                                        className="button button-light"
                                        type="button"
                                        disabled={busyId === player.id}
                                        onClick={() =>
                                            void decide(player.id, "rejected")
                                        }
                                    >
                                        Reject
                                    </button>
                                </div>
                            </div>
                        </article>
                    ))}
                </div>
            )}
        </section>
    );
}
