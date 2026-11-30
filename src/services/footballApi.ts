import type { FootballFixturesResponse } from "../types/football";
import type { MatchDetailsData } from "./footballDetailsApi";

const API_BASE_URL = import.meta.env.VITE_FUTPULSE_API_URL?.replace(/\/$/, "") ?? "";

export class FootballApiError extends Error {
  constructor(
    message: string,
    public readonly status: number
  ) {
    super(message);
    this.name = "FootballApiError";
  }
}

export async function getFootballFixtures(date?: string): Promise<FootballFixturesResponse> {
  const query = date ? `date=${encodeURIComponent(date)}` : "next=10";
  const response = await fetch(
    `${API_BASE_URL}/api/v1/football/fixtures?${query}`,
    { headers: { Accept: "application/json" } }
  );

  if (!response.ok) {
    let message = "Impossible de récupérer les rencontres.";
    try {
      const body = await response.json() as { message?: string; error?: string };
      message = body.message ?? body.error ?? message;
    } catch {
      // Keep the default message when the response is not JSON.
    }
    throw new FootballApiError(message, response.status);
  }

  return response.json() as Promise<FootballFixturesResponse>;
}

export async function getManualFixtureEvents(fixtureId: string): Promise<MatchDetailsData> {
  const response = await fetch(`${API_BASE_URL}/api/v1/football/manual-fixtures/${encodeURIComponent(fixtureId)}/events`, {
    headers: { Accept: "application/json" }
  });
  const payload = await response.json().catch(() => ({})) as { data?: MatchDetailsData; error?: string };
  if (!response.ok || !payload.data) throw new FootballApiError(payload.error ?? "Impossible de récupérer les événements du match.", response.status);
  const lineupResponse = await fetch(`${API_BASE_URL}/api/v1/auth/public/manual-fixtures/lineups?fixtureId=${encodeURIComponent(fixtureId)}`, {
    headers: { Accept: "application/json" }
  });
  if (lineupResponse.ok) {
    const lineupPayload = await lineupResponse.json() as {
      lineups?: Array<{
        team: { name: string };
        formation: string;
        starters: Array<{ id: string; name: string; shirtNumber: number | null; position: string; gridRow: number | null; gridColumn: number | null }>;
        substitutes: Array<{ id: string; name: string; shirtNumber: number | null; position: string }>;
      }>;
      availability?: { lineups: boolean };
    };
    const lineups = (lineupPayload.lineups ?? []).map((lineup) => ({
      team: lineup.team,
      formation: lineup.formation,
      startXI: lineup.starters.map((player) => ({
        player: { id: Number.NaN, name: player.name, number: player.shirtNumber, pos: player.position, grid: player.gridRow && player.gridColumn ? `${player.gridRow}:${player.gridColumn}` : null }
      })),
      substitutes: lineup.substitutes.map((player) => ({
        player: { id: Number.NaN, name: player.name, number: player.number, pos: player.position }
      }))
    }));
    payload.data.lineups = lineups;
    payload.data.availability.lineups = Boolean(lineupPayload.availability?.lineups);
  }
  return payload.data;
}
