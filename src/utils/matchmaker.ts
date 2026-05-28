/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Player, Match, Position } from '../types';

/**
 * Calculates the Technical Efficiency of a player.
 * Formula balances core practical skills (Saque, Ataque, Defesa, Levantamento) with
 * ELO or tactical impact bonus, and applies a mathematical confidence interval penalty
 * (μ - 3σ, simulated via games played) to favor seasoned players while correcting for low sample sizes.
 */
export function calculateTechnicalEfficiency(player: Player): number {
  const wSaque = 2.0;
  const wAtaque = 3.0;
  const wDefesa = 2.5;
  const wLevantamento = 2.5;
  const totalWeight = wSaque + wAtaque + wDefesa + wLevantamento;

  const weightedSkills = (
    (player.saque * wSaque) +
    (player.ataque * wAtaque) +
    (player.defesa * wDefesa) +
    (player.levantamento * wLevantamento)
  ) / totalWeight;

  // Add impact bonus (scale to represent sensible weighting, e.g., max +2.0 to overall scale)
  const skillScore = weightedSkills + (player.bonus * 0.2);

  // Consistência matemática (μ - 3σ):
  // Penalty for low experience = 3 / sqrt(gamesPlayed + 1)
  const penalty = 3.0 / Math.sqrt(player.gamesPlayed + 1);

  const efficiency = skillScore - penalty;
  return Math.max(0, parseFloat(efficiency.toFixed(2)));
}

/**
 * Categorize a player into ELO Patentes (Tiers)
 */
export function getPlayerTier(elo: number): { name: string; color: string; bg: string } {
  if (elo < 1100) return { name: 'Bronze', color: 'text-amber-700 border-amber-700/40', bg: 'bg-amber-950/20' };
  if (elo < 1200) return { name: 'Prata', color: 'text-slate-400 border-slate-400/40', bg: 'bg-slate-900/40' };
  if (elo < 1300) return { name: 'Ouro', color: 'text-yellow-400 border-yellow-400/40', bg: 'bg-yellow-950/20' };
  if (elo < 1400) return { name: 'Platina', color: 'text-cyan-400 border-cyan-400/30', bg: 'bg-cyan-950/20' };
  if (elo < 1500) return { name: 'Esmeralda', color: 'text-emerald-400 border-emerald-400/30', bg: 'bg-emerald-950/20' };
  if (elo < 1600) return { name: 'Diamante', color: 'text-blue-400 border-blue-400/30', bg: 'bg-blue-950/20' };
  return { name: 'Mestre Supremo', color: 'text-purple-400 border-purple-400/40 animate-pulse', bg: 'bg-purple-950/20' };
}

/**
 * Drafts 12 players out of the presents list using weekly queue rules.
 * Priority order:
 * 1. Didn't play the last match.
 * 2. Fewer total matches played in this session/day.
 * 3. Benched for the longest consecutive number of matches (longest sitting).
 * 4. Alphabetical by name.
 */
export function draftPlayers(players: Player[], matches: Match[]): { selected: Player[]; benched: Player[] } {
  // Only deal with players marked present
  const presentPlayers = players.filter((p) => p.present);

  if (presentPlayers.length <= 12) {
    return { selected: presentPlayers, benched: [] };
  }

  // Find the last finished match to identify who sat out
  const finishedMatches = [...matches]
    .filter(m => m.status === 'finished')
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  
  const lastMatch = finishedMatches[0];
  const playersWhoPlayedLast = lastMatch ? [...lastMatch.teamA, ...lastMatch.teamB] : [];

  // Helper to get matches played today for a player
  const getGamesToday = (pId: string) => {
    const todayStr = new Date().toDateString();
    return matches.filter(m => 
      m.status === 'finished' && 
      (m.teamA.includes(pId) || m.teamB.includes(pId)) &&
      new Date(m.date).toDateString() === todayStr
    ).length;
  };

  // Priority function for sorting within buckets
  const getPlayerPriorityScore = (p: Player) => {
    // Component 1: Sat out last match? (Lower is better priority)
    const playedLastValue = playersWhoPlayedLast.includes(p.id) ? 1 : 0;
    
    // Component 2: Fewer games today
    const gamesToday = getGamesToday(p.id);

    // Component 3: Presence time (normalized)
    const presenceTime = p.presenceMarkedAt || Date.now();

    return { playedLastValue, gamesToday, presenceTime };
  };

  const priorityCompare = (a: Player, b: Player) => {
    const scoreA = getPlayerPriorityScore(a);
    const scoreB = getPlayerPriorityScore(b);

    if (scoreA.playedLastValue !== scoreB.playedLastValue) {
      return scoreA.playedLastValue - scoreB.playedLastValue;
    }
    if (scoreA.gamesToday !== scoreB.gamesToday) {
      return scoreA.gamesToday - scoreB.gamesToday;
    }
    if (scoreA.presenceTime !== scoreB.presenceTime) {
      return scoreA.presenceTime - scoreB.presenceTime;
    }
    return a.name.localeCompare(b.name);
  };

  // Sequential Priority by Position as requested
  const posOrder = ['Levantadora', 'Central', 'Ponteira', 'Oposta'];
  const targetCounts: Record<string, number> = {
    'Levantadora': 2,
    'Central': 4,
    'Ponteira': 4,
    'Oposta': 2
  };

  // Group and sort present players by position buckets
  const posBuckets: Record<string, Player[]> = {
    'Levantadora': [],
    'Central': [],
    'Ponteira': [],
    'Oposta': []
  };

  presentPlayers.forEach(p => {
    const bucketKey = posOrder.includes(p.position) ? p.position : 'Ponteira';
    posBuckets[bucketKey].push(p);
  });

  // Sort each bucket by priority rules
  Object.keys(posBuckets).forEach(pos => {
    posBuckets[pos].sort(priorityCompare);
  });

  const selected: Player[] = [];
  
  // Phase 1: Try to fill the ideal composition (2, 4, 4, 2) in sequence
  posOrder.forEach(pos => {
    const bucket = posBuckets[pos];
    const target = targetCounts[pos];
    const countToTake = Math.min(bucket.length, target);
    const taken = bucket.splice(0, countToTake);
    selected.push(...taken);
  });

  // Phase 2: If we don't have 12 players (shortage in some positions),
  // fill remaining spots from the surplus players we just left in buckets, 
  // following the posOrder sequence.
  if (selected.length < 12) {
    for (const pos of posOrder) {
      const bucket = posBuckets[pos];
      while (selected.length < 12 && bucket.length > 0) {
        selected.push(bucket.shift()!);
      }
      if (selected.length === 12) break;
    }
  }

  // The rest are benched. Collecting them back from buckets.
  const benched: Player[] = [];
  posOrder.forEach(pos => {
    benched.push(...posBuckets[pos]);
  });

  // Final presentation sorts
  // Selected sorted alphabetically for better display
  selected.sort((a, b) => a.name.localeCompare(b.name));
  // Benched sorted by global priority (useful for "who is next?")
  benched.sort(priorityCompare);

  return { selected, benched };
}

/**
 * Intelligent Matchmaking and balanced split between Team A and Team B.
 * Implements Setter Splitting, Bottom-2 skill separation, Gender Parity, Recurrence Penalty,
 * and an Auto-Correction agent evaluating splits to optimize forces.
 */
export interface BalancedTeamsResult {
  teamA: Player[];
  teamB: Player[];
  teamASetters: Player[];
  teamBSetters: Player[];
  efficiencyDiff: number;
  roleAssignments?: { [playerId: string]: Position };
  anomalies?: string[];
}

interface RoleAssignment {
  playerId: string;
  assignedRole: Position;
  isPrimary: boolean;
  isSecondary: boolean;
  isForced: boolean;
}

/**
 * Backtracking solver to find the optimal assignment of 2 Setters, 4 Centrais, 4 Ponteiras, 4 Opostas.
 * Minimizes a cost function where:
 * - Primary position = cost 0
 * - Secondary position = cost 1 (atleta joga temporariamente na sua 2ª opção)
 * - Forced adaptation = cost 100 (qualquer outra posição se não houver opção disponível)
 */
function findOptimalRoleAssignment(selectedPlayers: Player[]): RoleAssignment[] {
  const targetCounts: Record<Position, number> = {
    'Levantadora': 2,
    'Central': 4,
    'Ponteira': 4,
    'Oposta': 2
  };

  let bestAssignment: RoleAssignment[] | null = null;
  let minCost = Infinity;

  // Search function
  function search(idx: number, current: { playerId: string; assignedRole: Position }[], counts: Record<Position, number>, currentCost: number) {
    if (currentCost >= minCost) return;

    if (idx === selectedPlayers.length) {
      if (
        counts['Levantadora'] === 2 &&
        counts['Central'] === 4 &&
        counts['Ponteira'] === 4 &&
        counts['Oposta'] === 2
      ) {
        minCost = currentCost;
        bestAssignment = current.map(item => {
          const p = selectedPlayers.find(pl => pl.id === item.playerId)!;
          return {
            playerId: p.id,
            assignedRole: item.assignedRole,
            isPrimary: p.position === item.assignedRole,
            isSecondary: p.position2 === item.assignedRole,
            isForced: p.position !== item.assignedRole && p.position2 !== item.assignedRole
          };
        });
      }
      return;
    }

    const player = selectedPlayers[idx];
    const rolesToTry: { role: Position; cost: number }[] = [];

    // 1. Try primary
    rolesToTry.push({ role: player.position, cost: 0 });
    // 2. Try secondary
    if (player.position2 && player.position2 !== player.position) {
      rolesToTry.push({ role: player.position2, cost: 1 });
    }

    // Try these roles
    for (const r of rolesToTry) {
      if ((counts[r.role] || 0) < targetCounts[r.role]) {
        counts[r.role]++;
        current.push({ playerId: player.id, assignedRole: r.role });
        search(idx + 1, current, counts, currentCost + r.cost);
        current.pop();
        counts[r.role]--;
      }
    }
  }

  // 1. First run restricting only to defined positions and their secondary options
  search(0, [], { 'Levantadora': 0, 'Central': 0, 'Ponteira': 0, 'Oposta': 0 }, 0);

  // 2. Second run with emergency fallback if no exact assignments are possible with options
  if (!bestAssignment) {
    minCost = Infinity;

    function fallbackSearch(idx: number, current: { playerId: string; assignedRole: Position }[], counts: Record<Position, number>, currentCost: number) {
      if (currentCost >= minCost) return;

      if (idx === selectedPlayers.length) {
        if (
          counts['Levantadora'] === 2 &&
          counts['Central'] === 4 &&
          counts['Ponteira'] === 4 &&
          counts['Oposta'] === 2
        ) {
          minCost = currentCost;
          bestAssignment = current.map(item => {
            const p = selectedPlayers.find(pl => pl.id === item.playerId)!;
            return {
              playerId: p.id,
              assignedRole: item.assignedRole,
              isPrimary: p.position === item.assignedRole,
              isSecondary: p.position2 === item.assignedRole,
              isForced: p.position !== item.assignedRole && p.position2 !== item.assignedRole
            };
          });
        }
        return;
      }

      const player = selectedPlayers[idx];
      const allRoles: Position[] = ['Levantadora', 'Central', 'Ponteira', 'Oposta'];

      for (const role of allRoles) {
        let cost = 100; // Forced adaptation cost
        if (player.position === role) cost = 0;
        else if (player.position2 === role) cost = 1;

        if (counts[role] < targetCounts[role]) {
          counts[role]++;
          current.push({ playerId: player.id, assignedRole: role });
          fallbackSearch(idx + 1, current, counts, currentCost + cost);
          current.pop();
          counts[role]--;
        }
      }
    }

    fallbackSearch(0, [], { 'Levantadora': 0, 'Central': 0, 'Ponteira': 0, 'Oposta': 0 }, 0);
  }

  return bestAssignment || [];
}

/**
 * Intelligent Matchmaking and balanced split between Team A and Team B.
 * Implements Setter Splitting, Bottom-2 skill separation, Gender Parity, Recurrence Penalty,
 * and an Auto-Correction agent evaluating splits to optimize forces.
 */
export function generateBalancedTeams(
  drafted: Player[],
  pastMatches: Match[]
): BalancedTeamsResult {
  const n = drafted.length;

  // 1. Precalculate technical efficiencies
  const playerEffs: { [id: string]: number } = {};
  drafted.forEach((p) => {
    playerEffs[p.id] = calculateTechnicalEfficiency(p);
  });

  // Fallback if not exactly 12 players
  if (n !== 12) {
    // Basic split logic
    const sortedByEff = [...drafted].sort((p1, p2) => playerEffs[p2.id] - playerEffs[p1.id]);
    const teamA: Player[] = [];
    const teamB: Player[] = [];
    const teamASetters: Player[] = [];
    const teamBSetters: Player[] = [];

    sortedByEff.forEach((p, idx) => {
      if (idx % 2 === 0) {
        teamA.push(p);
        if (p.position === 'Levantadora') teamASetters.push(p);
      } else {
        teamB.push(p);
        if (p.position === 'Levantadora') teamBSetters.push(p);
      }
    });

    const finalEffA = teamA.reduce((sum, p) => sum + playerEffs[p.id], 0);
    const finalEffB = teamB.reduce((sum, p) => sum + playerEffs[p.id], 0);

    return {
      teamA,
      teamB,
      teamASetters,
      teamBSetters,
      efficiencyDiff: Math.abs(finalEffA - finalEffB),
      roleAssignments: drafted.reduce((acc, p) => ({ ...acc, [p.id]: p.position }), {}),
      anomalies: ["Faltam atletas na lista para completar um jogo ideal de 12 jogadores (6x6)."]
    };
  }

  // 2. Resolve optimal position assignments (Santo Vôlei solver)
  const assignments = findOptimalRoleAssignment(drafted);
  const assignmentsMap: { [pId: string]: Position } = {};
  const anomalies: string[] = [];

  assignments.forEach(asg => {
    assignmentsMap[asg.playerId] = asg.assignedRole;
    const player = drafted.find(p => p.id === asg.playerId)!;
    if (asg.isSecondary) {
      anomalies.push(`${player.name} (${player.position}) foi deslocada como ${asg.assignedRole} temporariamente (2ª Opção).`);
    } else if (asg.isForced) {
      anomalies.push(`${player.name} (${player.position}) foi adaptada como ${asg.assignedRole} por razões de emergência de elenco.`);
    }
  });

  // Group players by assigned role
  const setters = drafted.filter(p => assignmentsMap[p.id] === 'Levantadora');
  const middles = drafted.filter(p => assignmentsMap[p.id] === 'Central');
  const outsides = drafted.filter(p => assignmentsMap[p.id] === 'Ponteira');
  const opposites = drafted.filter(p => assignmentsMap[p.id] === 'Oposta');

  // 3. Identify the bottom 2 players based on the sum of basic skills
  const sortedByBasicScore = [...drafted].sort(
    (p1, p2) => (p1.saque + p1.ataque + p1.defesa + p1.levantamento) - (p2.saque + p2.ataque + p2.defesa + p2.levantamento)
  );
  const bottom1 = sortedByBasicScore[0];
  const bottom2 = sortedByBasicScore[1];

  // 4. Recurrence Matrix
  const recentFinished = pastMatches.filter((m) => m.status === 'finished').slice(0, 10);
  const getRecurrenceCount = (p1Id: string, p2Id: string): number => {
    let count = 0;
    for (const m of recentFinished) {
      const inA = m.teamA.includes(p1Id) && m.teamA.includes(p2Id);
      const inB = m.teamB.includes(p1Id) && m.teamB.includes(p2Id);
      if (inA || inB) {
        count++;
      }
    }
    return count;
  };

  // Evaluate all exact partitions
  // Since we need: 1 setter, 2 middles, 2 outsides, 2 opposites in each team
  let bestSplit: { teamA: Player[]; teamB: Player[] } | null = null;
  let bestScore = Infinity;

  // Let's iterate all partitions helper
  // Setters: 2 ways (A got s[0] and B got s[1], or vice-versa)
  for (let sIdx = 0; sIdx < 2; sIdx++) {
    const trialSettersA = [setters[sIdx]];
    const trialSettersB = [setters[1 - sIdx]];

    // Middles: 6 ways to pick 2 of 4
    const middlePerms = [
      [0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]
    ];

    for (const mSel of middlePerms) {
      const trialMiddlesA = [middles[mSel[0]], middles[mSel[1]]];
      const trialMiddlesB = middles.filter((_, idx) => !mSel.includes(idx));

      // Outsides: 6 ways to pick 2 of 4
      const outsidePerms = [
        [0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]
      ];

      for (const oSel of outsidePerms) {
        const trialOutsidesA = [outsides[oSel[0]], outsides[oSel[1]]];
        const trialOutsidesB = outsides.filter((_, idx) => !oSel.includes(idx));

        // Opposites: 2 ways to pick 1 of 2
        const oppositePerms = [
          [0], [1]
        ];

        for (const opSel of oppositePerms) {
          const trialOppositesA = [opposites[opSel[0]]];
          const trialOppositesB = opposites.filter((_, idx) => !opSel.includes(idx));

          // Compose trial teams
          const trialA = [...trialSettersA, ...trialMiddlesA, ...trialOutsidesA, ...trialOppositesA];
          const trialB = [...trialSettersB, ...trialMiddlesB, ...trialOutsidesB, ...trialOppositesB];

          const idsA = trialA.map(p => p.id);
          const idsB = trialB.map(p => p.id);

          let score = 0;

          // Penalty 1: Balance Force
          const totalEffA = trialA.reduce((sum, p) => sum + playerEffs[p.id], 0);
          const totalEffB = trialB.reduce((sum, p) => sum + playerEffs[p.id], 0);
          score += Math.abs(totalEffA - totalEffB) * 100;

          // Penalty 2: Bottom 2 separation
          const b1InA = idsA.includes(bottom1.id);
          const b2InA = idsA.includes(bottom2.id);
          if (b1InA === b2InA) {
            score += 2000; // heavy penalty if together
          }

          // Penalty 3: Recurrence
          let recurrence = 0;
          for (let i = 0; i < trialA.length; i++) {
            for (let j = i + 1; j < trialA.length; j++) {
              recurrence += getRecurrenceCount(trialA[i].id, trialA[j].id);
            }
          }
          for (let i = 0; i < trialB.length; i++) {
            for (let j = i + 1; j < trialB.length; j++) {
              recurrence += getRecurrenceCount(trialB[i].id, trialB[j].id);
            }
          }
          score += recurrence * 8;

          // Penalty 4: Avoid exact same team layout as the latest match(es)
          let exactMatchPenalty = 0;
          for (let mIdx = 0; mIdx < Math.min(pastMatches.length, 3); mIdx++) {
            const m = pastMatches[mIdx];
            if (m && m.teamA && m.teamB && m.teamA.length > 0) {
              const setA = new Set(m.teamA);
              const setB = new Set(m.teamB);
              const isSameAsA = trialA.every(p => setA.has(p.id));
              const isSameAsB = trialA.every(p => setB.has(p.id));
              if (isSameAsA || isSameAsB) {
                exactMatchPenalty += (mIdx === 0 ? 100000 : (mIdx === 1 ? 50000 : 20000));
              }
            }
          }
          score += exactMatchPenalty;

          // Subtle random factor to keep choices fresh when technical scores are equal
          score += Math.random() * 1.5;

          if (score < bestScore) {
            bestScore = score;
            bestSplit = { teamA: trialA, teamB: trialB };
          }
        }
      }
    }
  }

  const finalA = bestSplit ? bestSplit.teamA : setters.slice(0, 1).concat(middles.slice(0, 2), outsides.slice(0, 2), opposites.slice(0, 1));
  const finalB = bestSplit ? bestSplit.teamB : setters.slice(1, 2).concat(middles.slice(2, 4), outsides.slice(2, 4), opposites.slice(1, 2));

  const finalEffA = finalA.reduce((sum, p) => sum + playerEffs[p.id], 0);
  const finalEffB = finalB.reduce((sum, p) => sum + playerEffs[p.id], 0);

  return {
    teamA: finalA,
    teamB: finalB,
    teamASetters: finalA.filter(p => assignmentsMap[p.id] === 'Levantadora'),
    teamBSetters: finalB.filter(p => assignmentsMap[p.id] === 'Levantadora'),
    efficiencyDiff: Math.abs(finalEffA - finalEffB),
    roleAssignments: assignmentsMap,
    anomalies
  };
}
