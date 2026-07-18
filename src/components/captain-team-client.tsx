"use client";

import { useState } from "react";
import TeamRoster from "@/components/team-roster";
import InvitePlayerModal from "@/components/invite-player";

interface CaptainTeamClientProps {
    teamId: string;
    captainPlayerId: string;
}

export default function CaptainTeamClient({
    teamId,
    captainPlayerId,
}: CaptainTeamClientProps) {
    const [showInviteModal, setShowInviteModal] = useState(false);
    const [rosterRefreshKey, setRosterRefreshKey] = useState(0);

    const handleInviteSent = () => {
        setRosterRefreshKey((prev) => prev + 1);
    };

    return (
        <>
            <TeamRoster
                key={rosterRefreshKey}
                teamId={teamId}
                captainPlayerId={captainPlayerId}
                isCaptain={true}
                onInviteClick={() => setShowInviteModal(true)}
            />

            {showInviteModal && (
                <InvitePlayerModal
                    teamId={teamId}
                    teamStatus="active"
                    onClose={() => setShowInviteModal(false)}
                    onInviteSent={handleInviteSent}
                />
            )}
        </>
    );
}