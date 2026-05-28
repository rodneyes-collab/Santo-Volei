/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type Position = 'Ponteira' | 'Central' | 'Oposta' | 'Levantadora';

export interface Player {
  id: string;
  name: string;
  email: string;
  dataNascimento: string;
  position: Position;
  position2: Position | null;
  jerseyNumber: number;
  financialStatus: 'paid' | 'pending';
  lastPaymentDate: string | null;
  saque: number;        // scale 1-3
  ataque: number;       // scale 1-3
  defesa: number;       // scale 1-3
  levantamento: number; // scale 1-3
  bonus: number;        // tactical impact bonus, 0-10
  elo: number;          // Career ELO score
  gamesPlayed: number;  // Overall count
  wins: number;
  losses: number;
  present: boolean;     // attendance for upcoming Wednesday game
  confirmedNo?: boolean; // confirmed absence for upcoming game
  presenceMarkedAt: number | null; // Timestamp for first-come-first-served logic
  isAdmin: boolean;     // Admin status
  createdAt: number;
  updatedAt: number;
}

export interface Match {
  id: string;
  date: string;         // ISO date format
  teamA: string[];      // Player IDs in Team A
  teamB: string[];      // Player IDs in Team B
  teamASetters: string[]; // Setter IDs in Team A
  teamBSetters: string[]; // Setter IDs in Team B
  scoreA: number;
  scoreB: number;
  status: 'pending' | 'finished';
  winner: 'A' | 'B' | null;
  eloChanges: { [playerId: string]: number }; // Map of ELO updates, e.g. { "id123": 20, "id456": -20 }
  roleAssignments?: { [playerId: string]: Position };
  anomalies?: string[];
  createdAt: number;
  updatedAt: number;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
  };
}
