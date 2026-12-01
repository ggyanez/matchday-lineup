import { randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import type { InStatement } from "@libsql/client";
import type { FormationName } from "@/lib/domain/formation";
import type { InjuryStatus, MembershipStatus, Player, PreferredFoot } from "@/lib/domain/player";
import type { Position } from "@/lib/domain/position";
import type { Team } from "@/lib/domain/team";
import type { User } from "@/lib/domain/user";
import { DEMO_SESSION, DEMO_TEAM_ID } from "@/lib/demo";

/**
 * Sample team for the demo deployment: an amateur squad with a realistic
 * mix of positions, a couple of injuries and a guest, so the lineup
 * algorithm has something to work around. Names are made up.
 */

type DemoPlayer = [
  name: string,
  primary: Position[],
  secondary: Position[],
  foot: PreferredFoot | null,
  injury: InjuryStatus,
  membership: MembershipStatus,
  notes?: string,
];

const PLAYERS: DemoPlayer[] = [
  ["Martín Ferreyra", ["ARQ"], [], "right", "healthy", "regular"],
  ["Lucas Benítez", ["ARQ"], ["DFC"], "right", "healthy", "guest", "Viene solo si no está Martín"],
  ["Nicolás Ríos", ["DFC"], ["LD"], "right", "healthy", "regular"],
  ["Tomás Aguirre", ["DFC"], ["MCD"], "left", "healthy", "regular"],
  ["Facundo Paz", ["LD"], ["CAD", "MDD"], "right", "minor", "regular", "Molestia en el tobillo"],
  ["Ezequiel Moreno", ["LI"], ["CAI"], "left", "healthy", "regular"],
  ["Julián Sosa", ["DFC", "LI"], [], "both", "healthy", "regular"],
  ["Santiago Vera", ["MCD"], ["MC", "DFC"], "right", "healthy", "regular"],
  ["Matías Godoy", ["MC"], ["MCO", "MCD"], "right", "healthy", "regular"],
  ["Agustín Romero", ["MC", "MCO"], [], "left", "healthy", "regular"],
  ["Ignacio Luna", ["MDD", "EXD"], ["LD"], "right", "healthy", "regular"],
  ["Federico Castro", ["MDI", "EXI"], [], "left", "major", "regular", "Desgarro, vuelve en un mes"],
  ["Gonzalo Medina", ["MCO"], ["SD"], "both", "healthy", "regular"],
  ["Bruno Herrera", ["EXI"], ["MDI", "SD"], "left", "healthy", "regular"],
  ["Diego Molina", ["EXD"], ["MDD"], "right", "healthy", "guest"],
  ["Pablo Giménez", ["DC"], ["SD"], "right", "healthy", "regular"],
  ["Leandro Acosta", ["SD", "DC"], ["MCO"], "right", "healthy", "regular"],
];

const FAVORITE_FORMATIONS: FormationName[] = ["4-4-2", "4-3-3", "4-2-3-1"];

/** Statements that wipe the demo's documents and load the sample team. Run as one write batch. */
export async function demoResetStatements(now = new Date()): Promise<InStatement[]> {
  const createdAt = now.toISOString();
  // Nobody logs in to the demo; the hashes just keep the documents well-formed.
  const unusable = () => bcrypt.hash(randomBytes(24).toString("hex"), 4);

  const team: Team = { id: DEMO_TEAM_ID, name: DEMO_SESSION.teamName, createdAt };
  const users: User[] = [
    { id: DEMO_SESSION.userId, teamId: DEMO_TEAM_ID, username: DEMO_SESSION.username, passwordHash: await unusable(), createdAt },
    { id: "demo-assistant", teamId: DEMO_TEAM_ID, username: "ayudante", passwordHash: await unusable(), createdAt },
  ];
  const players: Player[] = PLAYERS.map(([name, primary, secondary, foot, injury, membership, notes], i) => ({
    id: `demo-player-${i + 1}`,
    name,
    primaryPositions: primary,
    secondaryPositions: secondary,
    preferredFoot: foot,
    injuryStatus: injury,
    membershipStatus: membership,
    ...(notes ? { notes } : {}),
    createdAt,
    updatedAt: createdAt,
  }));

  const documents: Record<string, unknown> = {
    "teams.json": { teams: [team] },
    "users.json": { users },
    [`teams/${DEMO_TEAM_ID}/players.json`]: { players },
    [`teams/${DEMO_TEAM_ID}/formation-favorites.json`]: { formations: FAVORITE_FORMATIONS },
  };

  return [
    "DELETE FROM json_documents",
    ...Object.entries(documents).map(([path, body]) => ({
      sql: "INSERT INTO json_documents (path, body, version, updated_at) VALUES (?, ?, 1, ?)",
      args: [path, JSON.stringify(body), createdAt],
    })),
  ];
}
