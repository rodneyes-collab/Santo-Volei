/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  deleteDoc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  orderBy,
  updateDoc,
  where
} from 'firebase/firestore';                
import firebaseConfig from '../firebase-applet-config.json';
import { Player, Match, OperationType, FirestoreErrorInfo } from './types';

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid || null,
      email: auth.currentUser?.email || null,
      emailVerified: auth.currentUser?.emailVerified || null,
      isAnonymous: auth.currentUser?.isAnonymous || null,
    },
    operationType,
    path
  };
  console.error('Firestore Error Details:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Helper methods to sign in/out
export async function loginWithGoogle() {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    const user = result.user;
    
    if (user.email && !(await isEmailRegistered(user.email))) {
      await signOut(auth);
      throw new Error("Usuário não autorizado: Email não cadastrado na base do Santo Vôlei.");
    }
    
    return user;
  } catch (error: any) {
    if (error.code === 'auth/popup-closed-by-user') {
      console.warn('Google Auth Login: Popup closed by user.');
      return null;
    }
    console.error('Google Auth Login Error:', error);
    throw error;
  }
}

export async function logout() {
  try {
    await signOut(auth);
  } catch (error) {
    console.error('Logout Error:', error);
    throw error;
  }
}

// Player DB Operations
const PLAYERS_COL = 'players';

export async function addOrUpdatePlayer(player: Omit<Player, 'id' | 'createdAt' | 'updatedAt' | 'presenceMarkedAt' | 'isAdmin'> & { id?: string; presenceMarkedAt?: number | null; isAdmin?: boolean }) {
  const path = PLAYERS_COL;
  try {
    const id = player.id || doc(collection(db, PLAYERS_COL)).id;
    const now = Date.now();
    const playerDoc: Player = {
      ...player,
      id,
      elo: player.elo ?? 1000,
      gamesPlayed: player.gamesPlayed ?? 0,
      wins: player.wins ?? 0,
      losses: player.losses ?? 0,
      present: player.present ?? false,
      presenceMarkedAt: player.presenceMarkedAt ?? null,
      isAdmin: player.isAdmin ?? false, // Default to false
      createdAt: now,
      updatedAt: now,
    };
    await setDoc(doc(db, PLAYERS_COL, id), playerDoc);
    return playerDoc;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${path}/${player.id || 'new'}`);
  }
}

export async function isEmailRegistered(email: string): Promise<boolean> {
  const q = query(collection(db, PLAYERS_COL), where('email', '==', email));
  const querySnapshot = await getDocs(q);
  return !querySnapshot.empty;
}



export async function savePlayerDirect(player: Player) {
  const path = `${PLAYERS_COL}/${player.id}`;
  try {
    const updated = {
      ...player,
      updatedAt: Date.now()
    };
    await setDoc(doc(db, PLAYERS_COL, player.id), updated);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removePlayer(id: string) {
  const path = `${PLAYERS_COL}/${id}`;
  try {
    await deleteDoc(doc(db, PLAYERS_COL, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribePlayers(onUpdate: (players: Player[]) => void, onError?: (err: Error) => void) {
  const path = PLAYERS_COL;
  const q = query(collection(db, PLAYERS_COL), orderBy('name', 'asc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const players: Player[] = [];
      snapshot.forEach((doc) => {
        players.push(doc.data() as Player);
      });
      onUpdate(players);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (err) {
        if (onError && err instanceof Error) onError(err);
      }
    }
  );
}

// Match DB Operations
const MATCHES_COL = 'matches';

export async function addMatch(match: Omit<Match, 'id' | 'createdAt' | 'updatedAt'>) {
  const path = MATCHES_COL;
  try {
    const id = doc(collection(db, MATCHES_COL)).id;
    const now = Date.now();
    const matchDoc: Match = {
      ...match,
      id,
      createdAt: now,
      updatedAt: now,
    };
    await setDoc(doc(db, MATCHES_COL, id), matchDoc);
    return matchDoc;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateMatchDirect(match: Match) {
  const path = `${MATCHES_COL}/${match.id}`;
  try {
    const updated = {
      ...match,
      updatedAt: Date.now()
    };
    await setDoc(doc(db, MATCHES_COL, match.id), updated);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeMatch(id: string) {
  const path = `${MATCHES_COL}/${id}`;
  try {
    await deleteDoc(doc(db, MATCHES_COL, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeMatches(onUpdate: (matches: Match[]) => void, onError?: (err: Error) => void) {
  const path = MATCHES_COL;
  const q = query(collection(db, MATCHES_COL), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const matches: Match[] = [];
      snapshot.forEach((doc) => {
        matches.push(doc.data() as Match);
      });
      onUpdate(matches);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (err) {
        if (onError && err instanceof Error) onError(err);
      }
    }
  );
}
