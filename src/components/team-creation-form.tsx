"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import styles from "./team-creation-form.module.css";

interface TeamCreationFormProps {
    feePaise: number;
    razorpayKeyId: string;
}

export default function TeamCreationForm({
    feePaise,
    razorpayKeyId,
}: TeamCreationFormProps) {
    const router = useRouter();
    const [stage, setStage] = useState<"payment" | "details">("payment");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [orderId, setOrderId] = useState<string | null>(null);

    const [teamData, setTeamData] = useState({
        name: "",
        city: "",
        contactPerson: "",
        logoPath: "",
    });

    const handlePayment = async () => {
        setLoading(true);
        setError(null);

        try {
            const response = await fetch("/api/teams/payment-order", {
                method: "POST",
                headers: { "content-type": "application/json" },
            });

            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.error ?? "Failed to initiate payment");
            }

            const {
                orderId: newOrderId,
                amountPaise,
                keyId,
            } = await response.json();
            setOrderId(newOrderId);

            // Load Razorpay script
            const script = document.createElement("script");
            script.src = "https://checkout.razorpay.com/v1/checkout.js";
            script.async = true;
            script.onload = () => {
                const options = {
                    key: keyId,
                    amount: amountPaise,
                    currency: "INR",
                    order_id: newOrderId,
                    handler: async () => {
                        setStage("details");
                    },
                    prefill: {},
                    theme: { color: "#0e5a43" },
                };
                const checkout = new (window as any).Razorpay(options);
                checkout.open();
            };
            document.body.appendChild(script);
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Payment initiation failed",
            );
        } finally {
            setLoading(false);
        }
    };

    const handleTeamDetailsSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError(null);

        try {
            const response = await fetch("/api/teams", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify(teamData),
            });

            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.error ?? "Failed to create team");
            }

            const { team } = await response.json();
            router.push(`/captain/teams/${team.id}`);
        } catch (err) {
            setError(err instanceof Error ? err.message : "An error occurred");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className={styles.container}>
            {stage === "payment" ? (
                <div className={styles.paymentStage}>
                    <h2>Team Registration Fee</h2>
                    <p className={styles.feeInfo}>
                        Pay <strong>₹{(feePaise / 100).toFixed(2)}</strong> to
                        register your team. This is a one-time fee.
                    </p>
                    {error && <div className={styles.error}>{error}</div>}
                    <button
                        onClick={handlePayment}
                        disabled={loading}
                        className={styles.paymentButton}
                    >
                        {loading ? "Processing..." : "Proceed to Payment"}
                    </button>
                </div>
            ) : (
                <form
                    onSubmit={handleTeamDetailsSubmit}
                    className={styles.form}
                >
                    <h2>Team Details</h2>
                    {error && <div className={styles.error}>{error}</div>}

                    <div className={styles.formGroup}>
                        <label htmlFor="name">Team Name *</label>
                        <input
                            id="name"
                            type="text"
                            value={teamData.name}
                            onChange={(e) =>
                                setTeamData({
                                    ...teamData,
                                    name: e.target.value,
                                })
                            }
                            placeholder="Enter team name"
                            minLength={3}
                            maxLength={100}
                            required
                        />
                    </div>

                    <div className={styles.formGroup}>
                        <label htmlFor="city">City *</label>
                        <input
                            id="city"
                            type="text"
                            value={teamData.city}
                            onChange={(e) =>
                                setTeamData({
                                    ...teamData,
                                    city: e.target.value,
                                })
                            }
                            placeholder="Enter city"
                            minLength={2}
                            maxLength={60}
                            required
                        />
                    </div>

                    <div className={styles.formGroup}>
                        <label htmlFor="contact">Contact Person *</label>
                        <input
                            id="contact"
                            type="text"
                            value={teamData.contactPerson}
                            onChange={(e) =>
                                setTeamData({
                                    ...teamData,
                                    contactPerson: e.target.value,
                                })
                            }
                            placeholder="Enter contact person name"
                            minLength={2}
                            maxLength={100}
                            required
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className={styles.submitButton}
                    >
                        {loading ? "Creating Team..." : "Create Team"}
                    </button>
                </form>
            )}
        </div>
    );
}
