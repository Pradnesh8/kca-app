"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase";
import type {
    Category,
    PlayerDocument,
    PlayerPayment,
    PlayerStatus,
} from "@/lib/types";
import { playerStatusLabels, paymentStatusLabels } from "@/lib/player-status";

type Player = {
    id: string;
    first_name: string;
    last_name: string;
    date_of_birth: string;
    email: string | null;
    shirt_size: string | null;
    category: Category;
    status: PlayerStatus;
    review_note: string | null;
    rejection_reason: string | null;
};
type Props = {
    player: Player | null;
    documents: PlayerDocument[];
    payments: PlayerPayment[];
    mobile: string;
};

const allowedTypes = ["application/pdf", "image/jpeg", "image/png"];
const today = new Date().toISOString().slice(0, 10);

export function PlayerRegistrationForm({
    player,
    documents,
    payments,
    mobile,
}: Props) {
    const [firstName, setFirstName] = useState(player?.first_name ?? "");
    const [lastName, setLastName] = useState(player?.last_name ?? "");
    const [dateOfBirth, setDateOfBirth] = useState(player?.date_of_birth ?? "");
    const [email, setEmail] = useState(player?.email ?? "");
    const [shirtSize, setShirtSize] = useState(player?.shirt_size ?? "");
    const [category, setCategory] = useState<Category>(
        player?.category ?? "all-rounder",
    );
    const [consent, setConsent] = useState(Boolean(player));
    const [proof, setProof] = useState<File | null>(null);
    const [documentType, setDocumentType] = useState<
        "residence_proof" | "identity_proof"
    >("residence_proof");
    const [lastFour, setLastFour] = useState("");
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const editable =
        !player || ["draft", "needs_changes"].includes(player.status);

    async function responseJson(response: Response) {
        const body = (await response.json()) as { error?: string };
        if (!response.ok)
            throw new Error(body.error ?? "Something went wrong.");
        return body;
    }

    async function uploadProof(playerId: string) {
        if (!proof) return;
        if (!allowedTypes.includes(proof.type) || proof.size > 8 * 1024 * 1024)
            throw new Error("Upload a PDF, JPG or PNG smaller than 8 MB.");
        const supabase = createClient();
        if (!supabase)
            throw new Error(
                "Document uploads need a configured Supabase project.",
            );
        const {
            data: { user },
        } = await supabase.auth.getUser();
        if (!user)
            throw new Error("Your session has expired. Please sign in again.");
        const safeName = proof.name.replace(/[^a-zA-Z0-9._-]/g, "-");
        const path = `${user.id}/${Date.now()}-${safeName}`;
        const { error: storageError } = await supabase.storage
            .from("player-documents")
            .upload(path, proof, { contentType: proof.type, upsert: false });
        if (storageError) throw new Error(storageError.message);
        const record = await fetch("/api/player-documents", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ storagePath: path, documentType, lastFour }),
        });
        await responseJson(record);
    }

    async function submit(event: React.FormEvent) {
        event.preventDefault();
        setBusy(true);
        setError("");
        setMessage("");
        try {
            const saved = await fetch("/api/player-registration", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({
                    firstName,
                    lastName,
                    dateOfBirth,
                    email,
                    shirtSize: shirtSize || undefined,
                    category,
                    consent,
                }),
            });
            const result = (await responseJson(saved)) as {
                player: { id: string };
            };
            await uploadProof(result.player.id);
            const submitted = await fetch("/api/player-registration/submit", {
                method: "POST",
            });
            await responseJson(submitted);
            setMessage(
                "Your details and proof have been submitted for KCA review. You will be notified when the review is complete.",
            );
            window.setTimeout(() => window.location.reload(), 2000);
        } catch (submissionError) {
            setError(
                submissionError instanceof Error
                    ? submissionError.message
                    : "Could not submit your registration.",
            );
        } finally {
            setBusy(false);
        }
    }

    if (!editable)
        return (
            <ApplicationSummary
                player={player!}
                documents={documents}
                payments={payments}
            />
        );
    return (
        <div className="dashboard-grid">
            <section className="dashboard-panel form-panel">
                <div className="panel-heading">
                    <div>
                        <div className="eyebrow">Player registry</div>
                        <h2>
                            {player
                                ? "Complete your application"
                                : "Create your player profile"}
                        </h2>
                    </div>
                    {player && <StatusBadge status={player.status} />}
                </div>
                <p className="form-note">
                    Your mobile identity is {mobile}. Upload a private residence
                    or identity proof; never enter a full Aadhaar number.
                </p>
                <form className="registration-form" onSubmit={submit}>
                    <div className="form-grid">
                        <Field label="First name">
                            <input
                                value={firstName}
                                onChange={(e) => setFirstName(e.target.value)}
                                required
                            />
                        </Field>
                        <Field label="Last name">
                            <input
                                value={lastName}
                                onChange={(e) => setLastName(e.target.value)}
                                required
                            />
                        </Field>
                        <Field label="Date of birth">
                            <input
                                type="date"
                                max={today}
                                value={dateOfBirth}
                                onChange={(e) => setDateOfBirth(e.target.value)}
                                required
                            />
                        </Field>
                        <Field label="Email (optional)">
                            <input
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                            />
                        </Field>
                        <Field label="Playing category">
                            <select
                                value={category}
                                onChange={(e) =>
                                    setCategory(e.target.value as Category)
                                }
                            >
                                <option value="batter">Batter</option>
                                <option value="bowler">Bowler</option>
                                <option value="all-rounder">All-rounder</option>
                            </select>
                        </Field>
                        <Field label="T-shirt size (optional)">
                            <select
                                value={shirtSize}
                                onChange={(e) => setShirtSize(e.target.value)}
                            >
                                <option value="">Choose later</option>
                                {["S", "M", "L", "XL", "XXL"].map((size) => (
                                    <option key={size}>{size}</option>
                                ))}
                            </select>
                        </Field>
                    </div>
                    <div className="proof-box">
                        <div>
                            <strong>Residence or identity proof</strong>
                            <p>
                                PDF, JPG or PNG, up to 8 MB. It remains private
                                to you and authorised KCA administrators.
                            </p>
                        </div>
                        <div className="form-grid proof-fields">
                            <Field label="Proof type">
                                <select
                                    value={documentType}
                                    onChange={(e) =>
                                        setDocumentType(
                                            e.target.value as
                                                | "residence_proof"
                                                | "identity_proof",
                                        )
                                    }
                                >
                                    <option value="residence_proof">
                                        Residence proof
                                    </option>
                                    <option value="identity_proof">
                                        Identity proof
                                    </option>
                                </select>
                            </Field>
                            <Field label="Last four digits (optional)">
                                <input
                                    inputMode="numeric"
                                    maxLength={4}
                                    value={lastFour}
                                    onChange={(e) =>
                                        setLastFour(
                                            e.target.value.replace(/\D/g, ""),
                                        )
                                    }
                                    placeholder="1234"
                                />
                            </Field>
                        </div>
                        <input
                            className="file-input"
                            type="file"
                            accept="application/pdf,image/jpeg,image/png"
                            onChange={(e) =>
                                setProof(e.target.files?.[0] ?? null)
                            }
                            required={documents.length === 0}
                        />
                        <small>
                            {proof
                                ? proof.name
                                : documents.length
                                  ? "A private proof is already on file. Upload a replacement only if needed."
                                  : "Choose your proof document."}
                        </small>
                    </div>
                    <label className="consent">
                        <input
                            type="checkbox"
                            checked={consent}
                            onChange={(e) => setConsent(e.target.checked)}
                            required
                        />{" "}
                        <span>
                            I consent to KCA securely using this information to
                            verify my player registration. Private proofs are
                            deleted two years after my last active season.
                        </span>
                    </label>
                    {error && <p className="form-error">{error}</p>}
                    {message && <p className="form-success">{message}</p>}
                    <button
                        className="button button-primary"
                        type="submit"
                        disabled={busy}
                    >
                        {busy ? "Saving…" : "Submit for review"}
                    </button>
                </form>
            </section>
            <aside className="dashboard-panel side-panel">
                <h3>What happens next</h3>
                <ol>
                    <li>Save profile and proof</li>
                    <li>KCA reviews your application</li>
                    <li>Receive your permanent KCA ID</li>
                    <li>Pay registration fee for KPL/team events</li>
                </ol>
                <p className="form-note">
                    A KCA ID is assigned only after verification and is never
                    reused or changed. Registration for player profile is free.
                </p>
            </aside>
        </div>
    );
}

function Field({
    label,
    children,
}: {
    label: string;
    children: React.ReactNode;
}) {
    return (
        <label className="field">
            <span>{label}</span>
            {children}
        </label>
    );
}
function StatusBadge({ status }: { status: PlayerStatus }) {
    return (
        <span className={`status status-${status}`}>
            {playerStatusLabels[status]}
        </span>
    );
}
function ApplicationSummary({
    player,
    documents,
    payments,
}: {
    player: Player;
    documents: PlayerDocument[];
    payments: PlayerPayment[];
}) {
    return (
        <div className="dashboard-grid">
            <section className="dashboard-panel">
                <div className="panel-heading">
                    <div>
                        <div className="eyebrow">Your application</div>
                        <h2>
                            {player.first_name} {player.last_name}
                        </h2>
                    </div>
                    <StatusBadge status={player.status} />
                </div>
                <p className="summary-copy">
                    {player.status === "under_review"
                        ? "Your application is with the KCA review team. We will verify your details and proof, and you will receive your KCA ID once approved."
                        : player.status === "rejected"
                          ? (player.rejection_reason ??
                            "Your application was not approved. Contact KCA for clarification.")
                          : (player.review_note ??
                            "Your application is being processed.")}
                </p>
                <div className="summary-list">
                    <div>
                        <span>Private proofs</span>
                        <strong>{documents.length} on file</strong>
                    </div>
                    <div>
                        <span>Mobile identity</span>
                        <strong>Protected</strong>
                    </div>
                </div>
            </section>
            <aside className="dashboard-panel side-panel">
                <h3>Need to update something?</h3>
                <p className="form-note">
                    Reply to any KCA request for changes, or contact the
                    association before your review is completed.
                </p>
            </aside>
        </div>
    );
}
