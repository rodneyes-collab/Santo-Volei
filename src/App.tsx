/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, FormEvent, ChangeEvent } from 'react';
import {
  Users,
  Trophy,
  History,
  Sliders,
  Sparkles,
  Plus,
  Trash2,
  Edit2,
  Shield,
  CheckCircle,
  XCircle,
  Copy,
  Share2,
  LogIn,
  LogOut,
  ArrowLeftRight,
  ChevronRight,
  UserPlus,
  TrendingUp,
  Award,
  Crown,
  Search,
  Check,
  Undo,
  BookOpen
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import {
  auth,
  loginWithGoogle,
  logout,
  subscribePlayers,
  subscribeMatches,
  addOrUpdatePlayer,
  savePlayerDirect,
  removePlayer,
  addMatch,
  updateMatchDirect,
  removeMatch
} from './firebase';
import { Player, Match, Position } from './types';
import {
  calculateTechnicalEfficiency,
  getPlayerTier,
  draftPlayers,
  generateBalancedTeams
} from './utils/matchmaker';

export default function App() {
  // Sync state
  const [players, setPlayers] = useState<Player[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [user, setUser] = useState<any>(null);

  // App UI state
  const [activeTab, setActiveTab] = useState<'presence' | 'matchmaker' | 'leaderboard' | 'history' | 'admin' | 'finance' | 'rules'>('presence');
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingMessage, setProcessingMessage] = useState('');
  const [activeMatch, setActiveMatch] = useState<Match | null>(null);
  const [playerToSwap, setPlayerToSwap] = useState<string | null>(null);
  const [auditReport, setAuditReport] = useState<string | null>(null);

  // Score recording states
  const [scoreA, setScoreA] = useState<number | ''>('');
  const [scoreB, setScoreB] = useState<number | ''>('');
  const [winningTeam, setWinningTeam] = useState<'A' | 'B' | null>(null);
  const [losingScore, setLosingScore] = useState<number | ''>('');
  const [showAuditReport, setShowAuditReport] = useState(false);

  // Player search & filter inside lists
  const [searchQuery, setSearchQuery] = useState('');
  const [leaderboardFilter, setLeaderboardFilter] = useState<'efficiency' | 'elo' | 'wins' | 'games'>('efficiency');
  const [leaderboardTierFilter, setLeaderboardTierFilter] = useState<string>('All');

  // WhatsApp reminder formatting helpers
  const [showCopiedAlert, setShowCopiedAlert] = useState(false);
  const [copiedTextType, setCopiedTextType] = useState<'link' | 'whatsapp'>('whatsapp');

  // Custom Confirmation Dialog states
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmText: string;
    cancelText: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: "",
    message: "",
    confirmText: "Confirmar",
    cancelText: "Cancelar",
    onConfirm: () => {},
  });

  // Player Form Modal states
  const [showModal, setShowModal] = useState(false);
  const [playerToEdit, setPlayerToEdit] = useState<Player | null>(null);
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formDataNascimento, setFormDataNascimento] = useState('');
  const [formJerseyNumber, setFormJerseyNumber] = useState<number | ''>('');
  const [formPosition, setFormPosition] = useState<Position>('Ponteira');
  const [formPosition2, setFormPosition2] = useState<Position | ''>('');
  const [formSaque, setFormSaque] = useState(2);
  const [formAtaque, setFormAtaque] = useState(2);
  const [formDefesa, setFormDefesa] = useState(2);
  const [formLevantamento, setFormLevantamento] = useState(2);
  const [formBonus, setFormBonus] = useState(0);
  const [formIsAdmin, setFormIsAdmin] = useState(false);

  // Backup states
  const [notification, setNotification] = useState<{ message: string; type: 'success' | 'error' | 'info' | null }>({
    message: '',
    type: null
  });
  const [playersBackupMetadata, setPlayersBackupMetadata] = useState<{ count: number; dateStr: string; timestamp: number | null }>({
    count: 0,
    dateStr: '',
    timestamp: null
  });

  // Dynamic Wednesday calculator
  const getNextWednesdayDate = () => {
    const today = new Date();
    const dayOfWeek = today.getDay(); // 0 - Sun, 3 - Wed, 4 - Thu
    const daysUntilWednesday = (3 - dayOfWeek + 7) % 7 || 7;
    const nextWednesday = new Date(today);
    nextWednesday.setDate(today.getDate() + daysUntilWednesday);
    const dd = String(nextWednesday.getDate()).padStart(2, '0');
    const mm = String(nextWednesday.getMonth() + 1).padStart(2, '0');
    return `${dd}/${mm}`;
  };

  const nextWednesdayString = getNextWednesdayDate();
  
  const formatPresenceTime = (timestamp: number | null | undefined) => {
    if (!timestamp) return null;
    const date = new Date(timestamp);
    return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  };

  const getPositionTextColor = (pos: string) => {
    switch (pos) {
      case 'Levantadora': return 'text-amber-400';
      case 'Ponteira': return 'text-blue-400';
      case 'Central': return 'text-teal-400';
      case 'Oposta': return 'text-purple-400';
      case 'Libero': return 'text-emerald-400';
      default: return 'text-white/40';
    }
  };

  const getPositionBadgeStyles = (player: Player) => {
    const pos = activeMatch?.roleAssignments?.[player.id] || player.position;
    const initial = pos ? pos.charAt(0).toUpperCase() : 'P';
    switch (pos) {
      case 'Levantadora':
        return { initial: 'L', bg: 'bg-amber-500/10 border-amber-500/30 text-amber-500' };
      case 'Ponteira':
        return { initial: 'P', bg: 'bg-blue-500/10 border-blue-500/30 text-blue-400' };
      case 'Central':
        return { initial: 'C', bg: 'bg-teal-500/10 border-teal-500/30 text-[#2DD4BF]' };
      case 'Oposta':
        return { initial: 'O', bg: 'bg-purple-500/10 border-purple-500/30 text-purple-400' };
      default:
        return { initial, bg: 'bg-white/5 border-white/20 text-white/40' };
    }
  };

  // Firestore Sync & Seed logic
  useEffect(() => {
    const unsubPlayers = subscribePlayers(
      (updatedPlayers) => {
        setPlayers(updatedPlayers);
        if (updatedPlayers.length === 0) {
          const defaultPlayers: (Omit<Player, 'id' | 'createdAt' | 'updatedAt' | 'presenceMarkedAt' | 'isAdmin'> & { presenceMarkedAt?: number | null; isAdmin?: boolean })[] = [
            { name: "Fernanda Medeiros", email: "fernanda@exemplo.com", dataNascimento: "1990-01-01", position: "Ponteira", position2: null, jerseyNumber: 1, financialStatus: 'pending', lastPaymentDate: null, saque: 3, ataque: 3, defesa: 2, levantamento: 2, bonus: 2, elo: 1340, gamesPlayed: 12, wins: 9, losses: 3, present: true },
            { name: "Mariana Costa", email: "mariana@exemplo.com", dataNascimento: "1992-05-15", position: "Levantadora", position2: null, jerseyNumber: 2, financialStatus: 'pending', lastPaymentDate: null, saque: 2, ataque: 2, defesa: 2, levantamento: 3, bonus: 2, elo: 1280, gamesPlayed: 10, wins: 7, losses: 3, present: true },
            { name: "Carol Viana", email: "carol@exemplo.com", dataNascimento: "1995-10-20", position: "Ponteira", position2: null, jerseyNumber: 3, financialStatus: 'pending', lastPaymentDate: null, saque: 2, ataque: 2, defesa: 2, levantamento: 2, bonus: 1, elo: 1190, gamesPlayed: 7, wins: 4, losses: 3, present: true },
            { name: "Patrícia Santos", email: "patricia@exemplo.com", dataNascimento: "1988-03-10", position: "Levantadora", position2: null, jerseyNumber: 4, financialStatus: 'pending', lastPaymentDate: null, saque: 2, ataque: 2, defesa: 2, levantamento: 3, bonus: 2, elo: 1250, gamesPlayed: 9, wins: 6, losses: 3, present: true },
            { name: "Gabriela Souza", email: "gabriela@exemplo.com", dataNascimento: "1993-07-22", position: "Ponteira", position2: null, jerseyNumber: 5, financialStatus: 'pending', lastPaymentDate: null, saque: 3, ataque: 3, defesa: 2, levantamento: 1, bonus: 2, elo: 1420, gamesPlayed: 15, wins: 11, losses: 4, present: true },
            { name: "Rosilene Esmeraldo", email: "rosilene@exemplo.com", dataNascimento: "1991-12-05", position: "Ponteira", position2: null, jerseyNumber: 6, financialStatus: 'pending', lastPaymentDate: null, saque: 2, ataque: 2, defesa: 2, levantamento: 2, bonus: 1, elo: 1200, gamesPlayed: 8, wins: 5, losses: 3, present: true },
            { name: "Amanda Melo", email: "amanda@exemplo.com", dataNascimento: "1996-02-14", position: "Ponteira", position2: null, jerseyNumber: 7, financialStatus: 'pending', lastPaymentDate: null, saque: 1, ataque: 2, defesa: 1, levantamento: 1, bonus: 1, elo: 1050, gamesPlayed: 4, wins: 1, losses: 3, present: true },
            { name: "Jessica Rocha", email: "jessica@exemplo.com", dataNascimento: "1998-09-30", position: "Ponteira", position2: null, jerseyNumber: 8, financialStatus: 'pending', lastPaymentDate: null, saque: 1, ataque: 1, defesa: 2, levantamento: 1, bonus: 1, elo: 1020, gamesPlayed: 3, wins: 0, losses: 3, present: true },
            { name: "Luana Lima", email: "luana@exemplo.com", dataNascimento: "1994-06-18", position: "Ponteira", position2: null, jerseyNumber: 9, financialStatus: 'pending', lastPaymentDate: null, saque: 2, ataque: 2, defesa: 2, levantamento: 1, bonus: 1, elo: 1180, gamesPlayed: 5, wins: 3, losses: 2, present: true },
            { name: "Juliana Neves", email: "juliana@exemplo.com", dataNascimento: "1990-11-12", position: "Ponteira", position2: null, jerseyNumber: 10, financialStatus: 'pending', lastPaymentDate: null, saque: 2, ataque: 2, defesa: 2, levantamento: 2, bonus: 1, elo: 1160, gamesPlayed: 6, wins: 3, losses: 3, present: true },
            { name: "Bruna Ramos", email: "bruna@exemplo.com", dataNascimento: "1997-04-25", position: "Ponteira", position2: null, jerseyNumber: 11, financialStatus: 'pending', lastPaymentDate: null, saque: 2, ataque: 2, defesa: 2, levantamento: 1, bonus: 1, elo: 1140, gamesPlayed: 5, wins: 2, losses: 3, present: true },
            { name: "Daniela Alves", email: "daniela@exemplo.com", dataNascimento: "1992-08-08", position: "Ponteira", position2: null, jerseyNumber: 12, financialStatus: 'pending', lastPaymentDate: null, saque: 2, ataque: 2, defesa: 2, levantamento: 1, bonus: 1, elo: 1130, gamesPlayed: 8, wins: 4, losses: 4, present: true },
            { name: "Beatriz N.", email: "beatriz@exemplo.com", dataNascimento: "1999-01-20", position: "Levantadora", position2: null, jerseyNumber: 13, financialStatus: 'pending', lastPaymentDate: null, saque: 1, ataque: 1, defesa: 2, levantamento: 2, bonus: 1, elo: 1110, gamesPlayed: 4, wins: 2, losses: 2, present: true },
            { name: "Rafaela Paes", email: "rafaela@exemplo.com", dataNascimento: "1995-12-15", position: "Ponteira", position2: null, jerseyNumber: 14, financialStatus: 'pending', lastPaymentDate: null, saque: 2, ataque: 2, defesa: 2, levantamento: 1, bonus: 1, elo: 1210, gamesPlayed: 7, wins: 4, losses: 3, present: true }
          ];
          defaultPlayers.forEach(p => addOrUpdatePlayer(p));
        }
      },
      (err) => console.error("Subscribe players error:", err)
    );

    const unsubMatches = subscribeMatches(
      (updatedMatches) => {
        setMatches(updatedMatches);
        const pending = updatedMatches.find(m => m.status === 'pending');
        setActiveMatch(pending || null);
      },
      (err) => console.error("Subscribe matches error:", err)
    );

    const unsubAuth = auth.onAuthStateChanged((usr) => {
      setUser(usr);
    });

    return () => {
      unsubPlayers();
      unsubMatches();
      unsubAuth();
    };
  }, []);

  // Update backup metadata whenever player list updates
  useEffect(() => {
    updateBackupMetadata();
  }, [players]);

  // Sync Score input when active match changes
  useEffect(() => {
    if (activeMatch) {
      setScoreA(activeMatch.scoreA || '');
      setScoreB(activeMatch.scoreB || '');
      const vA = activeMatch.scoreA || 0;
      const vB = activeMatch.scoreB || 0;
      if (vA > vB) {
        setWinningTeam('A');
        setLosingScore(vB || '');
      } else if (vB > vA) {
        setWinningTeam('B');
        setLosingScore(vA || '');
      } else {
        setWinningTeam(null);
        setLosingScore('');
      }
    } else {
      setScoreA('');
      setScoreB('');
      setWinningTeam(null);
      setLosingScore('');
    }
  }, [activeMatch]);

  // Admin detection
  const currentUser = players.find(p => p.email?.toLowerCase() === user?.email?.toLowerCase());
  const isUserAdmin = !!(currentUser?.isAdmin || user?.email?.toLowerCase() === 'rodneyes@gmail.com');

  // Actions
  const handleUpdatePresence = async (player: Player, status: 'going' | 'not-going') => {
    try {
      const isGoing = status === 'going';
      const isDeclining = status === 'not-going';
      
      const newPresent = isGoing ? !player.present : false;
      const newConfirmedNo = isDeclining ? !player.confirmedNo : false;

      await savePlayerDirect({
        ...player,
        present: newPresent,
        confirmedNo: newConfirmedNo,
        presenceMarkedAt: (newPresent || newConfirmedNo) ? (player.presenceMarkedAt || Date.now()) : null
      });
    } catch (e) {
      console.error(e);
    }
  };

  const handleShareWhatsApp = () => {
    const presentPlayersList = [...players]
      .filter(p => p.present)
      .sort((a, b) => (a.presenceMarkedAt || 0) - (b.presenceMarkedAt || 0))
      .map((p, index) => `${index + 1}. ${p.name} [${formatPresenceTime(p.presenceMarkedAt)}]`)
      .join('\n');
      
    const absentPlayersList = [...players]
      .filter(p => p.confirmedNo)
      .sort((a, b) => (a.presenceMarkedAt || 0) - (b.presenceMarkedAt || 0))
      .map(p => `- ${p.name} [${formatPresenceTime(p.presenceMarkedAt)}]`)
      .join('\n');
    
    let text = `Bora pra lista mais esperada da semana !!!\n\nGuerreiro(a) vamos jogar quarta-feira dia ${nextWednesdayString} ?\n\nConfirmados:\n${presentPlayersList}`;
    
    if (absentPlayersList) {
      text += `\n\nAusências Confirmadas:\n${absentPlayersList}`;
    }
    
    text += `\n\nConfirme a sua presença direto no app: ${window.location.origin}`;
    
    navigator.clipboard.writeText(text);
    setCopiedTextType('whatsapp');
    setShowCopiedAlert(true);
    setTimeout(() => setShowCopiedAlert(false), 3000);
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.origin);
    setCopiedTextType('link');
    setShowCopiedAlert(true);
    setTimeout(() => setShowCopiedAlert(false), 3000);
  };

  const handleClearPresenceList = () => {
    setConfirmDialog({
      isOpen: true,
      title: "Limpar Lista de Presença",
      message: "Tem certeza que deseja limpar a lista de presença? Isso desmarcará a presença de todos os atletas confirmados.",
      confirmText: "Sim, Limpar",
      cancelText: "Voltar",
      onConfirm: async () => {
        setIsProcessing(true);
        setProcessingMessage("Santo Vôlei: Limpando lista de presença...");
        try {
          const listToClear = players.filter(p => p.present || p.confirmedNo);
          await Promise.all(
            listToClear.map(p => 
              savePlayerDirect({
                ...p,
                present: false,
                confirmedNo: false,
                presenceMarkedAt: null
              })
            )
          );
        } catch (error) {
          console.error("Erro ao limpar lista de presença:", error);
        } finally {
          setIsProcessing(false);
          setProcessingMessage("");
        }
      }
    });
  };

  const handleClearHistory = () => {
    setConfirmDialog({
      isOpen: true,
      title: "Limpar Histórico e Estatísticas do Dia",
      message: "Tem certeza que deseja apagar todas as partidas do dia e resetar as estatísticas de ELO, vitórias e derrotas para TODOS os atletas? Esta ação é irreversível.",
      confirmText: "Sim, Limpar Tudo",
      cancelText: "Voltar",
      onConfirm: async () => {
        setIsProcessing(true);
        setProcessingMessage("Santo Vôlei: Limpando histórico e resetando estatísticas...");
        try {
          // 1. Remove all matches
          await Promise.all(matches.map(m => removeMatch(m.id)));

          // 2. Reset player stats
          await Promise.all(players.map(p => 
            savePlayerDirect({
              ...p,
              elo: 1000,
              gamesPlayed: 0,
              wins: 0,
              losses: 0
            })
          ));
        } catch (error) {
          console.error("Erro ao limpar histórico:", error);
        } finally {
          setIsProcessing(false);
          setProcessingMessage("");
          setConfirmDialog(prev => ({ ...prev, isOpen: false }));
        }
      }
    });
  };

  // Santo Vôlei Intelligence matchmaking engine
  const handleGenerateTeams = async () => {
    if (isProcessing) return;
    const presentPlayers = players.filter(p => p.present);
    
    if (presentPlayers.length < 2) {
      alert("É necessário ter pelo menos 2 atletas confirmados na lista de presença para realizar o sorteio!");
      return;
    }

    setIsProcessing(true);
    setProcessingMessage("Santos Vôlei Intelligence: Processando presença...");

    const steps = [
      "Buscando fila de prioridade e banco...",
      "Processando paridade de levantadoras...",
      "Separando atletas bottom-2 em quadras opostas...",
      "Calculando distribuições ABAB de habilidades...",
      "Otimizando entrosamento e paridade tática...",
      "Agente de Auto-Correção simulando 2.000 combinações...",
      "Estruturando times e otimizando ELO..."
    ];

    for (let i = 0; i < steps.length; i++) {
      // await new Promise(resolve => setTimeout(resolve, 300));
      setProcessingMessage(`Santo Vôlei Intelligence: ${steps[i]}`);
    }

    // Draft selection of 12
    const { selected, benched } = draftPlayers(players, matches);

    // Dynamic balanced split
    const balanced = generateBalancedTeams(selected, matches);

    // Call AI auditor (non-blocking)
    fetch('/api/ai/matchmaker-audit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        players: selected,
        teamA: balanced.teamA,
        teamB: balanced.teamB,
        roleAssignments: balanced.roleAssignments,
        anomalies: balanced.anomalies,
        pastMatches: matches
      })
    })
      .then(res => res.json())
      .then(({ auditReport }) => {
        setAuditReport(auditReport);
      })
      .catch(err => {
        console.error("AI audit failed:", err);
      });

    // Create match record
    const matchData = {
      date: new Date().toISOString(),
      teamA: balanced.teamA.map(p => p.id),
      teamB: balanced.teamB.map(p => p.id),
      teamASetters: balanced.teamASetters.map(p => p.id),
      teamBSetters: balanced.teamBSetters.map(p => p.id),
      scoreA: 0,
      scoreB: 0,
      status: 'pending' as const,
      winner: null,
      eloChanges: {},
      roleAssignments: balanced.roleAssignments,
      anomalies: balanced.anomalies
    };

    try {
      await addMatch(matchData);
      setActiveTab('matchmaker');
    } catch (e) {
      console.error(e);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleConfirmVictory = async () => {
    if (!activeMatch) return;
    if (!winningTeam) {
      alert("Por favor, selecione o time vencedor.");
      return;
    }
    if (losingScore === '') {
      alert("Por favor, digite o placar do time perdedor.");
      return;
    }
    const valLosing = Number(losingScore);
    if (isNaN(valLosing) || valLosing < 0) {
      alert("Por favor, insira um placar válido para o time perdedor.");
      return;
    }
    if (valLosing >= 18) {
      alert("O placar do time perdedor deve ser inferior a 18 pontos!");
      return;
    }

    const valA = winningTeam === 'A' ? 18 : valLosing;
    const valB = winningTeam === 'B' ? 18 : valLosing;

    setIsProcessing(true);
    setProcessingMessage("Santo Vôlei Intelligence: Salvando resultado e redistribuindo ELO...");

    const winner: 'A' | 'B' = valA > valB ? 'A' : 'B';
    const eloUpdates: { [id: string]: number } = {};

    try {
      const playerPromises = players.map(p => {
        let isParticipant = false;
        let pWinner = false;

        if (activeMatch.teamA.includes(p.id)) {
          isParticipant = true;
          pWinner = winner === 'A';
        } else if (activeMatch.teamB.includes(p.id)) {
          isParticipant = true;
          pWinner = winner === 'B';
        }

        if (isParticipant) {
          const points = pWinner ? 20 : -20;
          eloUpdates[p.id] = points;

          return savePlayerDirect({
            ...p,
            elo: Math.max(0, p.elo + points),
            wins: p.wins + (pWinner ? 1 : 0),
            losses: p.losses + (pWinner ? 0 : 1),
            gamesPlayed: p.gamesPlayed + 1
          });
        }
        return null;
      }).filter(Boolean);

      await Promise.all(playerPromises);

      const finalizedMatch: Match = {
        ...activeMatch,
        scoreA: valA,
        scoreB: valB,
        winner,
        status: 'finished',
        eloChanges: eloUpdates,
        updatedAt: Date.now()
      };

      await updateMatchDirect(finalizedMatch);
      setActiveMatch(null);
      setActiveTab('matchmaker');
    } catch (err) {
      console.error("Match finalization error", err);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCancelMatch = () => {
    if (!activeMatch) return;
    setConfirmDialog({
      isOpen: true,
      title: "Cancelar Sorteio",
      message: "Deseja realmente cancelar e excluir este sorteio atual? Ele será removido permanentemente.",
      confirmText: "Sim, Cancelar",
      cancelText: "Voltar",
      onConfirm: async () => {
        try {
          await removeMatch(activeMatch.id);
          setActiveMatch(null);
          setAuditReport(null);
          setShowAuditReport(false);
        } catch (e) {
          console.error(e);
        } finally {
          setConfirmDialog(prev => ({ ...prev, isOpen: false }));
        }
      }
    });
  };

  // Player Form Submission
  const handleSubmitPlayer = async (e: FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      alert("Digite o nome do atleta");
      return;
    }

    const payload = {
      name: formName.trim(),
      email: formEmail.trim(),
      dataNascimento: formDataNascimento,
      position: formPosition,
      position2: formPosition2 || null,
      jerseyNumber: Number(formJerseyNumber),
      financialStatus: playerToEdit ? playerToEdit.financialStatus : 'pending',
      lastPaymentDate: playerToEdit ? playerToEdit.lastPaymentDate : null,
      saque: formSaque,
      ataque: formAtaque,
      defesa: formDefesa,
      levantamento: formLevantamento,
      bonus: formBonus,
      isAdmin: formIsAdmin,
      elo: playerToEdit ? playerToEdit.elo : 1000,
      gamesPlayed: playerToEdit ? playerToEdit.gamesPlayed : 0,
      wins: playerToEdit ? playerToEdit.wins : 0,
      losses: playerToEdit ? playerToEdit.losses : 0,
      present: playerToEdit ? playerToEdit.present : false,
      confirmedNo: playerToEdit ? playerToEdit.confirmedNo : false,
      id: playerToEdit?.id
    };

    try {
      setIsProcessing(true);
      setProcessingMessage("Salvando informações da atleta...");
      await addOrUpdatePlayer(payload);
      closePlayerModal();
    } catch (err) {
      console.error(err);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleEditPlayerClick = (p: Player) => {
    setPlayerToEdit(p);
    setFormName(p.name || '');
    setFormEmail(p.email || '');
    setFormDataNascimento(p.dataNascimento || '');
    setFormPosition(p.position || 'Ponteira');
    setFormPosition2(p.position2 || '');
    setFormJerseyNumber(p.jerseyNumber || 0);
    setFormSaque(p.saque || 2);
    setFormAtaque(p.ataque || 2);
    setFormDefesa(p.defesa || 2);
    setFormLevantamento(p.levantamento || 2);
    setFormBonus(p.bonus || 0);
    setFormIsAdmin(p.isAdmin || false);
    setShowModal(true);
  };

  const handleDeletePlayerClick = (id: string, name: string) => {
    setConfirmDialog({
      isOpen: true,
      title: "Excluir Atleta",
      message: `Tem certeza que deseja excluir o atleta "${name}" definitivamente do cadastro?`,
      confirmText: "Sim, Excluir",
      cancelText: "Voltar",
      onConfirm: async () => {
        try {
          await removePlayer(id);
        } catch (err) {
          console.error(err);
        } finally {
          setConfirmDialog(prev => ({ ...prev, isOpen: false }));
        }
      }
    });
  };

  // Backup and Restore utilities
  const triggerNotification = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setNotification({ message, type });
    setTimeout(() => {
      setNotification({ message: '', type: null });
    }, 4000);
  };

  const updateBackupMetadata = () => {
    const raw = localStorage.getItem('santo_volei_players_backup');
    const ts = localStorage.getItem('santo_volei_backup_timestamp');
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const timestamp = ts ? parseInt(ts, 10) : null;
          let dateStr = '';
          if (timestamp) {
            dateStr = new Date(timestamp).toLocaleString('pt-BR');
          }
          setPlayersBackupMetadata({
            count: parsed.length,
            dateStr,
            timestamp
          });
          return;
        }
      } catch (e) {
        console.error('Error parsing backup', e);
      }
    }
    setPlayersBackupMetadata({ count: 0, dateStr: '', timestamp: null });
  };

  const handleBackupLocalStorage = () => {
    if (players.length === 0) {
      triggerNotification('Sem sócios para fazer backup!', 'error');
      return;
    }
    localStorage.setItem('santo_volei_players_backup', JSON.stringify(players));
    localStorage.setItem('santo_volei_backup_timestamp', Date.now().toString());
    updateBackupMetadata();
    triggerNotification('Backup realizado com sucesso no seu navegador!');
  };

  const handleRestoreLocalStorage = () => {
    const raw = localStorage.getItem('santo_volei_players_backup');
    if (!raw) {
      triggerNotification('Nenhum backup encontrado no navegador!', 'error');
      return;
    }

    try {
      const backupPlayers = JSON.parse(raw) as Player[];
      if (!Array.isArray(backupPlayers) || backupPlayers.length === 0) {
        triggerNotification('O backup no navegador está vazio ou corrompido!', 'error');
        return;
      }

      setConfirmDialog({
        isOpen: true,
        title: "Restaurar Backup",
        message: `Deseja restaurar ${backupPlayers.length} sócios a partir do backup salvo no navegador? Eles serão criados ou atualizados no banco de dados.`,
        confirmText: "Sim, Restaurar",
        cancelText: "Voltar",
        onConfirm: async () => {
          setConfirmDialog(prev => ({ ...prev, isOpen: false }));
          setIsProcessing(true);
          setProcessingMessage(`Iniciando restauração de ${backupPlayers.length} sócios...`);
          
          try {
            let count = 0;
            for (const p of backupPlayers) {
              setProcessingMessage(`Restaurando: ${p.name} (${count + 1}/${backupPlayers.length})`);
              
              await addOrUpdatePlayer({
                id: p.id,
                name: p.name,
                email: p.email,
                dataNascimento: p.dataNascimento,
                position: p.position,
                position2: p.position2,
                jerseyNumber: p.jerseyNumber,
                financialStatus: p.financialStatus,
                lastPaymentDate: p.lastPaymentDate,
                saque: p.saque,
                ataque: p.ataque,
                defesa: p.defesa,
                levantamento: p.levantamento,
                bonus: p.bonus,
                elo: p.elo,
                gamesPlayed: p.gamesPlayed,
                wins: p.wins,
                losses: p.losses,
                present: p.present,
                confirmedNo: p.confirmedNo,
                presenceMarkedAt: p.presenceMarkedAt,
                isAdmin: p.isAdmin || false
              });
              count++;
            }
            triggerNotification(`${count} sócios restaurados com sucesso!`);
          } catch (err) {
            console.error('Erro na restauração:', err);
            triggerNotification('Ocorreu um erro ao restaurar os sócios.', 'error');
          } finally {
            setIsProcessing(false);
            setProcessingMessage('');
          }
        }
      });
    } catch (e) {
      console.error(e);
      triggerNotification('Erro ao processar as informações de backup.', 'error');
    }
  };

  const handleExportJSON = () => {
    if (players.length === 0) {
      triggerNotification('Sem sócios para exportar!', 'error');
      return;
    }
    
    try {
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(players, null, 2));
      const downloadAnchor = document.createElement('a');
      downloadAnchor.setAttribute("href", dataStr);
      
      const today = new Date().toISOString().split('T')[0];
      downloadAnchor.setAttribute("download", `backup_socios_santo_volei_${today}.json`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
      
      localStorage.setItem('santo_volei_players_backup', JSON.stringify(players));
      localStorage.setItem('santo_volei_backup_timestamp', Date.now().toString());
      updateBackupMetadata();

      triggerNotification('Arquivo de backup JSON criado e baixado com sucesso!');
    } catch (err) {
      console.error(err);
      triggerNotification('Erro ao exportar arquivo de backup.', 'error');
    }
  };

  const handleImportJSON = (e: ChangeEvent<HTMLInputElement>) => {
    const fileReader = new FileReader();
    const file = e.target.files?.[0];
    if (!file) return;

    fileReader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (!Array.isArray(parsed)) {
          triggerNotification('O formato do arquivo JSON de backup está incorreto!', 'error');
          return;
        }

        if (parsed.length > 0) {
          const sample = parsed[0];
          if (!sample.name || !sample.position) {
            triggerNotification('Arquivo Inválido: Falta campos essenciais como Nome ou Posição.', 'error');
            return;
          }
        }

        setConfirmDialog({
          isOpen: true,
          title: "Importar Arquivo Backup",
          message: `Deseja importar ${parsed.length} sócios do arquivo "${file.name}" para o banco de dados?`,
          confirmText: "Sim, Importar",
          cancelText: "Voltar",
          onConfirm: async () => {
            setConfirmDialog(prev => ({ ...prev, isOpen: false }));
            setIsProcessing(true);
            setProcessingMessage(`Iniciando importação de ${parsed.length} sócios...`);

            try {
              let count = 0;
              for (const p of parsed) {
                setProcessingMessage(`Importando: ${p.name} (${count + 1}/${parsed.length})`);
                await addOrUpdatePlayer({
                  id: p.id,
                  name: p.name,
                  email: p.email,
                  dataNascimento: p.dataNascimento,
                  position: p.position,
                  position2: p.position2 || null,
                  jerseyNumber: p.jerseyNumber,
                  financialStatus: p.financialStatus,
                  lastPaymentDate: p.lastPaymentDate || null,
                  saque: p.saque || 2,
                  ataque: p.ataque || 2,
                  defesa: p.defesa || 2,
                  levantamento: p.levantamento || 2,
                  bonus: p.bonus || 0,
                  elo: p.elo ?? 1000,
                  gamesPlayed: p.gamesPlayed ?? 0,
                  wins: p.wins ?? 0,
                  losses: p.losses ?? 0,
                  present: p.present ?? false,
                  confirmedNo: p.confirmedNo ?? false,
                  presenceMarkedAt: p.presenceMarkedAt || null,
                  isAdmin: p.isAdmin || false
                });
                count++;
              }
              
              localStorage.setItem('santo_volei_players_backup', JSON.stringify(parsed));
              localStorage.setItem('santo_volei_backup_timestamp', Date.now().toString());
              updateBackupMetadata();

              triggerNotification(`${count} sócios importados com sucesso!`);
            } catch (err) {
              console.error('Erro na importação:', err);
              triggerNotification('Erro ao salvar os sócios importados no banco de dados.', 'error');
            } finally {
              setIsProcessing(false);
              setProcessingMessage('');
              e.target.value = '';
            }
          }
        });
      } catch (err) {
        console.error(err);
        triggerNotification('Erro ao processar o arquivo JSON de backup.', 'error');
      }
    };

    fileReader.readAsText(file);
  };

  const openAddPlayerModal = () => {
    setPlayerToEdit(null);
    setFormName('');
    setFormEmail('');
    setFormDataNascimento('');
    setFormPosition('Ponteira');
    setFormPosition2('');
    setFormJerseyNumber('');
    setFormSaque(3);
    setFormAtaque(3);
    setFormDefesa(3);
    setFormLevantamento(3);
    setFormBonus(0);
    setFormIsAdmin(false);
    setShowModal(true);
  };

  const closePlayerModal = () => {
    setShowModal(false);
    setPlayerToEdit(null);
  };

  // Stats / sorting helper
  const getPlayerStatsToday = (playerId: string) => {
    const today = new Date().toDateString();
    const matchesToday = matches.filter(m => 
      m.status === 'finished' && 
      (m.teamA.includes(playerId) || m.teamB.includes(playerId)) && 
      new Date(m.date).toDateString() === today
    );
    
    const wins = matchesToday.filter(m => {
       const isA = m.teamA.includes(playerId);
       const isB = m.teamB.includes(playerId);
       if (isA) return m.winner === 'A';
       if (isB) return m.winner === 'B';
       return false;
    }).length;
    
    const losses = matchesToday.length - wins;
    return { wins, losses, games: matchesToday.length };
  };

  const getPlayerPresenceRank = (playerId: string) => {
    const presentPlayers = players
      .filter(p => p.present)
      .sort((a, b) => (a.presenceMarkedAt || 0) - (b.presenceMarkedAt || 0));
    const rank = presentPlayers.findIndex(p => p.id === playerId);
    return rank !== -1 ? rank + 1 : null;
  };

  const getSortedPlayers = () => {
    return [...players]
      .map(p => ({
        ...p,
        efficiency: calculateTechnicalEfficiency(p),
        winRate: p.gamesPlayed > 0 ? parseFloat(((p.wins / p.gamesPlayed) * 100).toFixed(1)) : 0
      }))
      .filter(p => {
        if (leaderboardTierFilter === 'All') return true;
        return getPlayerTier(p.elo).name === leaderboardTierFilter;
      })
      .sort((a, b) => {
        if (leaderboardFilter === 'efficiency') return b.efficiency - a.efficiency;
        if (leaderboardFilter === 'elo') return b.elo - a.elo;
        if (leaderboardFilter === 'wins') return b.wins - a.wins;
        return b.gamesPlayed - a.gamesPlayed;
      });
  };
  const sortedLeaderboard = getSortedPlayers();

  // Selected & Benched players helper inside Sorteio
  const getDraftSummary = () => {
    if (!activeMatch) return { selected: [], benched: [], teamA: [], teamB: [] };
    const mapped = (idList: string[]) => idList.map(id => players.find(p => p.id === id)).filter(Boolean) as Player[];
    
    const teamA = mapped(activeMatch.teamA);
    const teamB = mapped(activeMatch.teamB);
    const playingIds = [...activeMatch.teamA, ...activeMatch.teamB];
    const benched = players.filter(p => p.present && !playingIds.includes(p.id));
    
    // Sort benched by priority (games played today ascending)
    benched.sort((a, b) => getPlayerStatsToday(a.id).games - getPlayerStatsToday(b.id).games);

    return {
      selected: [...teamA, ...teamB],
      benched,
      teamA,
      teamB
    };
  };

  const handleToggleSwap = (playerId: string) => {
    if (playerToSwap === playerId) {
      setPlayerToSwap(null);
    } else if (playerToSwap === null) {
      setPlayerToSwap(playerId);
    } else {
      if (!activeMatch) return;
      
      const newTeamA = [...activeMatch.teamA];
      const newTeamB = [...activeMatch.teamB];
      
      const p1InA = newTeamA.indexOf(playerToSwap);
      const p1InB = newTeamB.indexOf(playerToSwap);
      const p2InA = newTeamA.indexOf(playerId);
      const p2InB = newTeamB.indexOf(playerId);
      
      // Swap Logic:
      if (p1InA !== -1 && p2InB !== -1) {
        newTeamA[p1InA] = playerId;
        newTeamB[p2InB] = playerToSwap;
      } else if (p1InB !== -1 && p2InA !== -1) {
        newTeamB[p1InB] = playerId;
        newTeamA[p2InA] = playerToSwap;
      } else if (p1InA !== -1 && p2InA !== -1) {
        newTeamA[p1InA] = playerId;
        newTeamA[p2InA] = playerToSwap;
      } else if (p1InB !== -1 && p2InB !== -1) {
        newTeamB[p1InB] = playerId;
        newTeamB[p2InB] = playerToSwap;
      } else {
        // Bench involvement
        if (p1InA !== -1) newTeamA[p1InA] = playerId;
        else if (p1InB !== -1) newTeamB[p1InB] = playerId;
        
        if (p2InA !== -1) newTeamA[p2InA] = playerToSwap;
        else if (p2InB !== -1) newTeamB[p2InB] = playerToSwap;
      }

      updateMatchDirect({
        ...activeMatch,
        teamA: newTeamA,
        teamB: newTeamB,
        updatedAt: Date.now()
      });
      setPlayerToSwap(null);
    }
  };

  const handleExitCourt = (leavingPlayerId: string) => {
    if (!activeMatch) return;
    const player = players.find(p => p.id === leavingPlayerId);
    if (!player) return;

    const { benched } = getDraftSummary();
    
    // Replacement logic: prioritize same position, then first available
    const replacement = benched.find(p => 
      p.position === player.position || p.position2 === player.position
    ) || benched[0];

    if (!replacement) {
      alert("Nenhum reserva disponível para substituição!");
      return;
    }

    const newTeamA = activeMatch.teamA.map(id => id === leavingPlayerId ? replacement.id : id);
    const newTeamB = activeMatch.teamB.map(id => id === leavingPlayerId ? replacement.id : id);

    updateMatchDirect({
      ...activeMatch,
      teamA: newTeamA,
      teamB: newTeamB,
      updatedAt: Date.now()
    });
  };

  const { teamA, teamB, benched: activeBenched } = getDraftSummary();

 const presentCount = players.filter(p => p.present).length;

  return (
    <div className="min-h-screen bg-black text-white selection:bg-blue-600/50 custom-scrollbar overflow-x-hidden font-sans">
      
      {/* Alert Copiado Floating */}
      <AnimatePresence>
        {showCopiedAlert && (
          <motion.div
            initial={{ opacity: 0, y: -50 }}
            animate={{ opacity: 1, y: 16 }}
            exit={{ opacity: 0, y: -50 }}
            className="fixed top-0 left-1/2 -translate-x-1/2 z-55 bg-amber-500 text-black px-6 py-3 rounded-full font-bold shadow-lg flex items-center space-x-2 border border-black/10"
          >
            <CheckCircle className="w-5 h-5 text-black" />
            <span>
              {copiedTextType === 'whatsapp' 
                ? 'Lembrete do WhatsApp copiado!' 
                : 'Link do App copiado com sucesso!'}
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toast Notification for backups */}
      <AnimatePresence>
        {notification.message && (
          <motion.div
            initial={{ opacity: 0, y: -50 }}
            animate={{ opacity: 1, y: 16 }}
            exit={{ opacity: 0, y: -50 }}
            className={`fixed top-0 left-1/2 -translate-x-1/2 z-55 px-6 py-3 rounded-full font-bold shadow-lg flex items-center space-x-2 border border-black/10 text-black ${
              notification.type === 'error' ? 'bg-red-500' : notification.type === 'info' ? 'bg-blue-400' : 'bg-green-400'
            }`}
          >
            {notification.type === 'error' ? (
              <XCircle className="w-5 h-5 text-black" />
            ) : (
              <CheckCircle className="w-5 h-5 text-black" />
            )}
            <span>{notification.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Santo Vôlei Intelligence overlay */}
      <AnimatePresence>
        {isProcessing && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/90 backdrop-blur-md z-50 flex flex-col items-center justify-center p-4 text-center"
          >
            <div className="relative mb-6">
              <div className="w-32 h-32 rounded-full border-4 border-blue-600/20 border-t-amber-500 animate-spin" />
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-black rounded-full p-2">
                <img 
                  src="/src/assets/images/santo_volei_logo_1779895801143.png" 
                  alt="Santo Vôlei Logo" 
                  className="w-20 h-20 object-contain rounded-full"
                  referrerPolicy="no-referrer"
                />
              </div>
            </div>
            
            <h2 className="text-2xl font-black uppercase tracking-widest text-blue-500">
              SANTO VÔLEI <span className="text-amber-500">INTELLIGENCE</span>
            </h2>
            <p className="text-slate-400 font-mono mt-2 select-all h-8 text-sm">
              {processingMessage}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* HEADER PRINCIPAL (Sophisticated Dark) */}
      <header className="border-b border-blue-600/30 bg-black sticky top-0 z-40 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 py-5 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center shadow-[0_0_20px_rgba(37,99,235,0.3)] p-1 overflow-hidden transition-transform duration-300 hover:scale-105">
              <img 
                src="/src/assets/images/santo_volei_logo_1779895801143.png" 
                alt="Santo Vôlei" 
                className="w-full h-full object-contain"
                referrerPolicy="no-referrer"
              />
            </div>
            <h1 className="text-3xl font-black italic tracking-tighter uppercase font-display">
              SANTO <span className="text-blue-600">VÔLEI</span>
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-4 md:gap-6">
            <div className="text-right hidden sm:block">
              <p className="text-[10px] uppercase tracking-widest text-amber-500 font-bold font-mono">Próxima Partida</p>
              <p className="text-sm font-medium font-display uppercase">QUARTA, 19:30 • ARENA CENTRAL</p>
            </div>

            <div className="px-4 py-2 bg-blue-600/10 border border-blue-600/50 rounded-full flex items-center gap-2">
              <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></div>
              <span className="text-xs font-bold uppercase tracking-wider font-mono">Inteligência Ativa</span>
            </div>

            <div className="flex items-center space-x-3">
              {user ? (
                <div className="flex items-center space-x-3 bg-white/5 border border-white/10 px-3 py-1.5 rounded-full text-xs">
                  {user.photoURL ? (
                    <img src={user.photoURL} alt={user.displayName} className="w-6 h-6 rounded-full border border-blue-600" referrerPolicy="no-referrer" />
                  ) : (
                    <span className="w-6 h-6 rounded-full bg-blue-600 font-bold flex items-center justify-center text-white">
                      {user.email?.charAt(0).toUpperCase()}
                    </span>
                  )}
                  <span className="hidden md:inline text-slate-300 font-mono font-medium">{user.displayName || 'Admin'}</span>
                  <button
                    onClick={logout}
                    title="Sair do Firebase"
                    className="p-1 hover:text-rose-500 text-slate-400 transition"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <button
                  onClick={loginWithGoogle}
                  className="flex items-center space-x-2 bg-blue-600 hover:bg-blue-500 text-white font-black px-4 py-2 rounded-full text-xs uppercase tracking-wider transition font-display shadow-[0_0_15px_rgba(37,99,235,0.3)]"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Google Login</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* NAVEGAÇÃO DE ABAS (Sophisticated Dark Style) */}
        <nav className="max-w-7xl mx-auto px-4 flex overflow-x-auto no-scrollbar border-t border-white/10">
          {[
            { id: 'presence', label: 'Lista de Presença', icon: Users },
            { id: 'matchmaker', label: 'Geracao dos Times', icon: Sparkles },
            { id: 'leaderboard', label: 'Ranking & ELO', icon: Trophy },
            { id: 'history', label: 'Histórico', icon: History },
            { id: 'admin', label: 'Gestão de Atletas', icon: Sliders },
            { id: 'finance', label: 'Financeiro', icon: TrendingUp },
            { id: 'rules', label: 'Regras', icon: BookOpen }
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`tab-${tab.id}`}
                onClick={() => {
                  setSearchQuery('');
                  setActiveTab(tab.id as any);
                }}
                className={`py-4 px-6 font-black uppercase text-xs tracking-widest flex items-center space-x-2 border-b-2 transition-all whitespace-nowrap font-display ${
                  active
                    ? 'border-blue-600 text-blue-500 bg-blue-600/10'
                    : 'border-transparent text-white/40 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                {tab.id === 'presence' && presentCount > 0 && (
                  <span className="bg-blue-600 text-white text-[10px] px-1.5 py-0.5 rounded-full font-mono font-bold ml-1">
                    {presentCount}
                  </span>
                )}
                {tab.id === 'matchmaker' && activeMatch && (
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse ml-1" />
                )}
              </button>
            );
          })}
        </nav>
      </header>

      {/* CONTEÚDO PRINCIPAL */}
      <main className="max-w-7xl mx-auto px-4 py-8">
        
        {/* TAB 1: LISTA DE PRESENÇA (SEMANAL) */}
        {activeTab === 'presence' && (
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white/5 p-6 border border-white/10 rounded-[2rem] shadow-[0_0_20px_rgba(255,255,255,0.02)]">
              <div>
                <h2 className="text-xl md:text-2xl font-black uppercase tracking-tight text-white font-display">
                  TREINO DE QUARTA-FEIRA • <span className="text-amber-500">{nextWednesdayString}</span>
                </h2>
                <p className="text-white/60 text-xs mt-1">
                  Confirme sua presença e participe do matchmaking inteligente da semana.
                </p>
                <div className="flex flex-wrap gap-3 mt-4 font-mono text-xs">
                  <div className="bg-black/40 py-1.5 px-3 border border-white/10 rounded-lg text-white/85">
                    Presentes: <strong className="text-blue-500">{presentCount}</strong>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  onClick={handleShareWhatsApp}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs uppercase tracking-widest py-3 px-5 rounded-xl transition flex items-center space-x-2 shadow-[0_0_15px_rgba(16,185,129,0.2)]"
                >
                  <Share2 className="w-4 h-4" />
                  <span>WhatsApp Lembrete</span>
                </button>
                <button
                  onClick={handleCopyLink}
                  className="bg-white/5 border border-white/10 hover:bg-white/10 text-white font-black text-xs uppercase tracking-widest py-3 px-5 rounded-xl transition flex items-center space-x-2"
                >
                  <Copy className="w-4 h-4 text-blue-500" />
                  <span>Copiar Link</span>
                </button>
                {presentCount > 0 && (
                  <button
                    onClick={handleClearPresenceList}
                    className="bg-rose-950/20 border border-rose-500/30 hover:bg-rose-900/30 text-rose-400 font-black text-xs uppercase tracking-widest py-3 px-5 rounded-xl transition flex items-center space-x-2 shadow-[0_0_10px_rgba(244,63,94,0.1)]"
                  >
                    <Trash2 className="w-4 h-4 text-rose-500" />
                    <span>Limpar Lista</span>
                  </button>
                )}
              </div>
            </div>

            {/* SEÇÃO CARDS DE PRESENÇA */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[...players].sort((a, b) => {
                if (a.present && b.present) return (a.presenceMarkedAt || 0) - (b.presenceMarkedAt || 0);
                if (a.present) return -1;
                if (b.present) return 1;
                if (a.confirmedNo && !b.confirmedNo) return 1;
                if (!a.confirmedNo && b.confirmedNo) return -1;
                return a.name.localeCompare(b.name);
              }).map((p) => {
                const efficiency = calculateTechnicalEfficiency(p);
                const tier = getPlayerTier(p.elo);
                const presentPlayersSorted = players
                  .filter(pl => pl.present)
                  .sort((a, b) => (a.presenceMarkedAt || 0) - (b.presenceMarkedAt || 0));
                const rank = p.present ? presentPlayersSorted.findIndex(x => x.id === p.id) + 1 : null;
                return (
                  <motion.div
                    key={p.id}
                    layoutId={`presence-card-${p.id}`}
                    className={`group relative p-4 rounded-2xl bg-black border transition-all ${
                      p.present 
                        ? 'border-blue-600/60 bg-gradient-to-br from-blue-950/15 via-black to-blue-900/5' 
                        : 'border-white/10 hover:border-white/20 hover:bg-white/5'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        {p.present ? (
                          <div className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center text-[10px] font-black shadow-[0_0_12px_rgba(37,99,235,0.8)] border border-blue-400/40 animate-pulse">
                            {rank}
                          </div>
                        ) : p.confirmedNo ? (
                          <div className="w-6 h-6 rounded-full bg-rose-600 text-white flex items-center justify-center shadow-[0_0_8px_#e11d48]">
                            <XCircle className="w-4 h-4" />
                          </div>
                        ) : (
                          <div className="w-3 h-3 rounded-full bg-white/20" />
                        )}
                        <div>
                          <p className="font-bold text-white text-sm font-display flex items-center gap-2">
                            {p.name}
                            <span className={`text-[10px] font-bold ${getPositionTextColor(p.position)}`}>({p.position})</span>
                            <span className="text-[10px] font-normal text-white/20">
                              (<span className="text-emerald-400/60 font-bold">{getPlayerStatsToday(p.id).wins}V</span> - <span className="text-rose-400/60 font-bold">{getPlayerStatsToday(p.id).losses}D</span>)
                            </span>
                          </p>
                          <p className="text-[10px] text-white/50 flex items-center gap-2">
                            <span>{tier.name} • {efficiency} EF</span>
                            {p.present && p.presenceMarkedAt && (
                              <span className="flex items-center gap-1 text-[9px] text-blue-400/70 py-0.5 px-1.5 bg-blue-500/5 rounded border border-blue-500/10">
                                <Check className="w-2.5 h-2.5" />
                                {formatPresenceTime(p.presenceMarkedAt)}
                              </span>
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="flex gap-2">
                        <button
                          onClick={() => handleUpdatePresence(p, 'going')}
                          className={`text-[10px] font-black uppercase tracking-widest py-1.5 px-3 rounded-lg transition border ${
                            p.present 
                              ? 'bg-blue-600 border-blue-400 text-white shadow-lg' 
                              : 'bg-white/5 border-white/10 text-white/60 hover:bg-white/10 hover:text-white'
                          }`}
                        >
                          Vou ✓
                        </button>
                        <button
                          onClick={() => handleUpdatePresence(p, 'not-going')}
                          className={`text-[10px] font-black uppercase tracking-widest py-1.5 px-3 rounded-lg transition border ${
                            p.confirmedNo 
                              ? 'bg-rose-600 border-rose-400 text-white shadow-lg' 
                              : 'bg-white/5 border-white/10 text-white/60 hover:bg-rose-950/20 hover:text-rose-500'
                          }`}
                        >
                          Não ✕
                        </button>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>

            {players.some(p => p.confirmedNo) && (
              <div className="mt-12 space-y-4">
                <h3 className="text-sm font-black uppercase tracking-widest text-white/40 flex items-center gap-2 px-4 italic">
                  <XCircle className="w-4 h-4 text-rose-500" /> Ausências Confirmadas
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                  {[...players]
                    .filter(p => p.confirmedNo)
                    .sort((a, b) => a.name.localeCompare(b.name))
                    .map(p => (
                    <div key={p.id} className="flex items-center justify-between p-3 bg-rose-500/5 border border-rose-500/10 rounded-xl animate-fade-in transition-all hover:bg-rose-500/10">
                      <div className="flex flex-col">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-white/80">{p.name}</span>
                          <span className={`text-[9px] uppercase font-bold font-mono ${getPositionTextColor(p.position)}`}>{p.position}</span>
                        </div>
                        {p.confirmedNo && p.presenceMarkedAt && (
                          <span className="text-[9px] text-rose-500/50 italic">Confirmado às {formatPresenceTime(p.presenceMarkedAt)}</span>
                        )}
                      </div>
                      <button 
                        onClick={() => handleUpdatePresence(p, 'not-going')}
                        className="p-1 hover:bg-rose-500/20 rounded transition text-rose-500/60 hover:text-rose-500"
                        title="Remover confirmação de falta"
                      >
                        <Undo className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {players.length === 0 && (
              <div className="text-center py-16 bg-white/5 rounded-[2rem] border border-white/10">
                <Spinner />
                <p className="mt-4 text-white/60">Puxando atletas do Santo Vôlei...</p>
              </div>
            )}

            {players.length > 0 && (
              <div className="text-center pt-4">
                <button
                  onClick={handleGenerateTeams}
                  disabled={presentCount < 2}
                  className={`bg-blue-600 hover:bg-blue-500 text-white font-black text-xs uppercase tracking-widest py-4 px-8 rounded-xl transition shadow-[0_0_20px_rgba(37,99,235,0.3)] border border-blue-400/20 flex items-center space-x-2 mx-auto ${
                    presentCount < 2 ? 'opacity-40 cursor-not-allowed' : ''
                  }`}
                >
                  <Sparkles className="w-4 h-4 text-amber-500 animate-pulse" />
                  <span>SORTEIO INTELIGENTE ({presentCount} PRESENTES)</span>
                </button>
                {presentCount < 2 && (
                  <p className="text-slate-500 text-xs font-mono mt-2 animate-pulse">
                    Mínimo de 2 atletas presentes para iniciar o balanceamento
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: SORTEIO DE TIMES (MATCHMAKER AO VIVO) */}
        {activeTab === 'matchmaker' && (
          <div className="space-y-8">
            {auditReport && isUserAdmin && (
              <div className="bg-neutral-900/40 border border-amber-500/15 rounded-2xl p-5 flex flex-col items-center justify-between gap-4 sm:flex-row shadow-[0_0_20px_rgba(245,158,11,0.03)] hover:border-amber-500/25 transition">
                <div className="flex items-center space-x-3 text-left">
                  <span className="p-2.5 bg-amber-500/10 border border-amber-500/25 text-amber-500 rounded-xl">
                    <Shield className="w-5 h-5" />
                  </span>
                  <div>
                    <h5 className="text-sm font-black text-white uppercase tracking-tight font-display">Relatório do Agente Corretor</h5>
                    <p className="text-white/40 text-[10px] font-mono leading-none mt-1">Santo Vôlei Intelligence • Diagnóstico Técnico</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAuditReport(!showAuditReport)}
                  className="bg-amber-500 hover:bg-amber-400 text-black font-black text-xs uppercase tracking-widest py-3 px-6 rounded-xl transition font-display w-full sm:w-auto shadow-[0_0_15px_rgba(245,158,11,0.15)]"
                >
                  {showAuditReport ? 'Ocultar Relatório' : 'Solicitar Relatório'}
                </button>
              </div>
            )}

            {auditReport && isUserAdmin && showAuditReport && (
              <div className="bg-white/5 border border-amber-500/30 rounded-2xl p-6 text-white/80 whitespace-pre-wrap font-sans text-sm animate-fade-in">
                 <h4 className="font-bold text-amber-500 mb-2 font-display uppercase tracking-wider text-xs">Relatório do Agente Corretor Santo Vôlei</h4>
                 {auditReport}
              </div>
            )}
            {!activeMatch ? (
              <div className="text-center py-20 bg-white/5 rounded-[2.5rem] border border-white/10 p-8 shadow-[0_0_30px_rgba(255,255,255,0.01)] max-w-3xl mx-auto">
                <Sparkles className="w-16 h-16 text-amber-500 mx-auto animate-bounce mb-5" />
                <h3 className="text-2xl font-black uppercase tracking-tight text-white font-display">Sem Sorteio Ativo</h3>
                <p className="text-white/60 max-w-md mx-auto mt-2 text-sm">
                  Não há escala de time rodando exatamente agora. Marque a presença dos atletas ou realize um novo sorteio balanceado com as atletas presentes!
                </p>
                <div className="mt-8 flex flex-col sm:flex-row gap-4 justify-center items-center">
                  <button
                    onClick={() => setActiveTab('presence')}
                    className="w-full sm:w-auto bg-white/5 hover:bg-white/10 text-white border border-white/15 font-black text-xs uppercase tracking-widest py-3.5 px-7 rounded-xl transition"
                  >
                    Ver Lista de Presença ({presentCount} presentes)
                  </button>
                  {presentCount >= 2 && (
                    <button
                      onClick={handleGenerateTeams}
                      className="w-full sm:w-auto bg-blue-600 hover:bg-blue-500 text-white font-black text-xs uppercase tracking-widest py-3.5 px-7 rounded-xl transition shadow-[0_0_15px_rgba(37,99,235,0.4)] border border-blue-400/20 flex items-center justify-center space-x-2 font-display"
                    >
                      <Sparkles className="w-4 h-4 text-amber-500 animate-pulse" />
                      <span>Sorteio Inteligente</span>
                    </button>
                  )}
                </div>
                {presentCount < 2 && (
                  <p className="text-slate-500 text-xs font-mono mt-4 animate-pulse">
                    Mínimo de 2 atletas presentes para iniciar o balanceamento
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-8">
                {/* Visual Header do Sorteio */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white/5 p-6 border border-white/10 rounded-[2rem] shadow-[0_0_25px_rgba(255,255,255,0.02)]">
                  <div>
                    <span className="font-mono text-amber-500 text-[10px] uppercase tracking-widest font-bold">SESSÃO DE JOGO ATIVA</span>
                    <h3 className="text-xl md:text-2xl font-black uppercase tracking-tight text-white mt-1 font-display">Confronto de Titãs</h3>
                    <p className="text-white/40 text-xs font-mono mt-1">Sorteado às: {new Date(activeMatch.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={handleCancelMatch}
                      className="bg-black hover:bg-white/5 text-rose-500 border border-rose-500/30 font-black text-xs uppercase tracking-widest py-3 px-5 rounded-xl transition"
                    >
                      Cancelar Sorteio
                    </button>
                    <button
                      onClick={handleGenerateTeams}
                      className="bg-blue-600 hover:bg-blue-500 text-white font-black text-xs uppercase tracking-widest py-3 px-5 rounded-xl transition flex items-center gap-1.5 shadow-[0_0_15px_rgba(37,99,235,0.2)] font-display"
                    >
                      <Check className="w-4 h-4" />
                      <span>Nova Escalação</span>
                    </button>
                  </div>
                </div>

                {/* CONTAINER CARD DE TIME A vs TIME B */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  {/* TIME A - AZUL ROYAL */}
                  <div className="bg-black border-2 border-blue-600/40 rounded-[2.5rem] p-6 shadow-[0_0_30px_rgba(37,99,235,0.1)] flex flex-col relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-24 h-24 bg-blue-600/10 rounded-full blur-xl pointer-events-none" />
                    
                    <div className="flex justify-between items-center mb-6 border-b border-white/5 pb-4">
                      <div>
                        <span className="bg-blue-600 text-black text-sm tracking-widest font-black px-6 py-1.5 rounded-full uppercase font-display">
                          Time A
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] uppercase font-mono text-white/40 tracking-wider">Avg ELO & Eficiência</span>
                        <p className="text-xl font-black font-display text-blue-400 mt-1">
                          {teamA.length ? Math.round(teamA.reduce((sum, p) => sum + p.elo, 0) / teamA.length) : 1000} <span className="text-[10px] font-mono font-normal text-white/50 uppercase">ELO</span> • {(teamA.reduce((sum, p) => sum + calculateTechnicalEfficiency(p), 0) / (teamA.length || 1)).toFixed(1)} <span className="text-[10px] font-mono font-normal text-white/50 uppercase">EF</span>
                        </p>
                      </div>
                    </div>

                    <div className="space-y-3">
                      {teamA.map((p) => {
                        const score = calculateTechnicalEfficiency(p);
                        const badge = getPositionBadgeStyles(p);
                        const stats = getPlayerStatsToday(p.id);
                        return (
                          <div key={p.id} className={`flex items-center justify-between p-3 rounded-2xl border transition ${playerToSwap === p.id ? 'bg-blue-600/20 border-blue-600 scale-[1.02]' : 'bg-white/5 border-white/5 hover:border-white/10'}`}>
                            <div className="flex items-center gap-3">
                              <div className={`w-8 h-8 rounded-full border flex items-center justify-center font-bold text-xs font-mono transition-all ${badge.bg}`}>
                                {badge.initial}
                              </div>
                              <div>
                                <span className="font-extrabold text-sm text-white block leading-tight">
                                  {p.name} <span className="text-white/20 font-normal text-[10px]">
                                    (<span className="text-emerald-400 font-bold">{stats.wins}V</span> - <span className="text-rose-400 font-bold">{stats.losses}D</span>)
                                  </span>
                                  <span className="ml-2 px-1.5 py-0.5 bg-blue-500/10 rounded text-[10px] text-blue-400 border border-blue-500/20 font-bold">#{getPlayerPresenceRank(p.id)}</span>
                                  {activeMatch?.roleAssignments?.[p.id] && 
                                   activeMatch.roleAssignments[p.id] === p.position2 && 
                                   !players.some(pl => pl.present && pl.position === activeMatch.roleAssignments[p.id]) && (
                                    <span className="ml-2 px-1.5 py-0.5 bg-amber-500/10 rounded text-[9px] text-amber-500 border border-amber-500/20 font-mono uppercase tracking-tighter shadow-sm">{activeMatch.roleAssignments[p.id]} temp</span>
                                  )}
                                  {activeMatch?.roleAssignments?.[p.id] && 
                                   activeMatch.roleAssignments[p.id] !== p.position && 
                                   activeMatch.roleAssignments[p.id] !== p.position2 && (
                                    <span className="ml-2 px-1.5 py-0.5 bg-rose-500/10 rounded text-[9px] text-rose-500 border border-rose-500/20 font-mono uppercase tracking-tighter shadow-sm animate-pulse">Adaptação</span>
                                  )}
                                </span>
                                <div className="flex items-center gap-2">
                                  <span className="text-[10px] font-mono text-blue-400 uppercase tracking-widest">{getPlayerTier(p.elo).name}</span>
                                  <span className={`text-[9px] font-bold uppercase ${getPositionTextColor(activeMatch?.roleAssignments?.[p.id] || p.position)}`}>
                                    • {activeMatch?.roleAssignments?.[p.id] || p.position}
                                  </span>
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <div className="text-right mr-2 hidden sm:block">
                                <span className="text-blue-400 font-mono text-xs font-bold block">{score} EF</span>
                                <span className="text-white/30 font-mono text-[9px] block leading-none">{p.elo} ELO</span>
                              </div>
                              <div className="flex gap-1">
                                <button
                                  onClick={() => handleToggleSwap(p.id)}
                                  className={`p-2 rounded-lg transition ${playerToSwap === p.id ? 'bg-blue-600 text-white' : 'bg-white/5 text-white/40 hover:bg-white/10 hover:text-white'}`}
                                  title="Trocar Jogador"
                                >
                                  <ArrowLeftRight className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleExitCourt(p.id)}
                                  className="p-2 rounded-lg bg-white/5 text-rose-500/40 hover:bg-rose-500/10 hover:text-rose-500 transition"
                                  title="Sair de Quadra"
                                >
                                  <LogOut className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* TIME B - AMARELO OURO */}
                  <div className="bg-black border-2 border-amber-500/40 rounded-[2.5rem] p-6 shadow-[0_0_30px_rgba(245,158,11,0.1)] flex flex-col relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/10 rounded-full blur-xl pointer-events-none" />
                    
                    <div className="flex justify-between items-center mb-6 border-b border-white/5 pb-4">
                      <div>
                        <span className="bg-amber-500 text-black text-sm tracking-widest font-black px-6 py-1.5 rounded-full uppercase font-display">
                          Time B
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] uppercase font-mono text-white/40 tracking-wider">Avg ELO & Eficiência</span>
                        <p className="text-xl font-black font-display text-amber-500 mt-1">
                          {teamB.length ? Math.round(teamB.reduce((sum, p) => sum + p.elo, 0) / teamB.length) : 1000} <span className="text-[10px] font-mono font-normal text-white/50 uppercase">ELO</span> • {(teamB.reduce((sum, p) => sum + calculateTechnicalEfficiency(p), 0) / (teamB.length || 1)).toFixed(1)} <span className="text-[10px] font-mono font-normal text-white/50 uppercase">EF</span>
                        </p>
                      </div>
                    </div>

                    <div className="space-y-3">
                      {teamB.map((p) => {
                        const score = calculateTechnicalEfficiency(p);
                        const badge = getPositionBadgeStyles(p);
                        const stats = getPlayerStatsToday(p.id);
                        return (
                          <div key={p.id} className={`flex items-center justify-between p-3 rounded-2xl border transition ${playerToSwap === p.id ? 'bg-amber-500/20 border-amber-500 scale-[1.02]' : 'bg-white/5 border-white/5 hover:border-white/10'}`}>
                            <div className="flex items-center gap-3">
                              <div className={`w-8 h-8 rounded-full border flex items-center justify-center font-bold text-xs font-mono transition-all ${badge.bg}`}>
                                {badge.initial}
                              </div>
                              <div>
                                <span className="font-extrabold text-sm text-white block leading-tight">
                                  {p.name} <span className="text-white/20 font-normal text-[10px]">
                                    (<span className="text-emerald-400 font-bold">{stats.wins}V</span> - <span className="text-rose-400 font-bold">{stats.losses}D</span>)
                                  </span>
                                  <span className="ml-2 px-1.5 py-0.5 bg-amber-500/10 rounded text-[10px] text-amber-500 border border-amber-500/20 font-bold">#{getPlayerPresenceRank(p.id)}</span>
                                  {activeMatch?.roleAssignments?.[p.id] && 
                                   activeMatch.roleAssignments[p.id] === p.position2 && 
                                   !players.some(pl => pl.present && pl.position === activeMatch.roleAssignments[p.id]) && (
                                    <span className="ml-2 px-1.5 py-0.5 bg-amber-500/10 rounded text-[9px] text-amber-500 border border-amber-500/20 font-mono uppercase tracking-tighter shadow-sm">{activeMatch.roleAssignments[p.id]} temp</span>
                                  )}
                                  {activeMatch?.roleAssignments?.[p.id] && 
                                   activeMatch.roleAssignments[p.id] !== p.position && 
                                   activeMatch.roleAssignments[p.id] !== p.position2 && (
                                    <span className="ml-2 px-1.5 py-0.5 bg-rose-500/10 rounded text-[9px] text-rose-500 border border-rose-500/20 font-mono uppercase tracking-tighter shadow-sm animate-pulse">Adaptação</span>
                                  )}
                                </span>
                                <div className="flex items-center gap-2">
                                  <span className="text-[10px] font-mono text-amber-500 uppercase tracking-widest">{getPlayerTier(p.elo).name}</span>
                                  <span className={`text-[9px] font-bold uppercase ${getPositionTextColor(activeMatch?.roleAssignments?.[p.id] || p.position)}`}>
                                    • {activeMatch?.roleAssignments?.[p.id] || p.position}
                                  </span>
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <div className="text-right mr-2 hidden sm:block">
                                <span className="text-amber-500 font-mono text-xs font-bold block">{score} EF</span>
                                <span className="text-white/30 font-mono text-[9px] block leading-none">{p.elo} ELO</span>
                              </div>
                              <div className="flex gap-1">
                                <button
                                  onClick={() => handleToggleSwap(p.id)}
                                  className={`p-2 rounded-lg transition ${playerToSwap === p.id ? 'bg-amber-500 text-black' : 'bg-white/5 text-white/40 hover:bg-white/10 hover:text-white'}`}
                                  title="Trocar Jogador"
                                >
                                  <ArrowLeftRight className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleExitCourt(p.id)}
                                  className="p-2 rounded-lg bg-white/5 text-rose-500/40 hover:bg-rose-500/10 hover:text-rose-500 transition"
                                  title="Sair de Quadra"
                                >
                                  <LogOut className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* BANCO DE RESERVAS */}
                {activeBenched.length > 0 && (
                  <div className="bg-white/5 rounded-[2.5rem] p-6 border border-white/10 shadow-[0_0_20px_rgba(255,255,255,0.01)]">
                    <h5 className="font-black uppercase tracking-widest text-[#F59E0B] text-xs mb-4 font-display">
                      BANCO DE RESERVAS DA VEZ ({activeBenched.length})
                    </h5>
                    <div className="flex flex-wrap gap-2.5">
                      {activeBenched.map((p) => {
                        const tier = getPlayerTier(p.elo);
                        const stats = getPlayerStatsToday(p.id);
                        return (
                          <div
                            key={p.id}
                            className={`flex items-center justify-between space-x-3 bg-black py-2.5 px-4 rounded-[1.2rem] border transition ${playerToSwap === p.id ? 'border-amber-500 bg-amber-500/10' : 'border-white/5 hover:border-white/10'}`}
                          >
                            <div className="flex items-center space-x-3">
                              <span className="w-2 h-2 rounded-full bg-slate-500" />
                              <div>
                                <p className="text-xs font-bold text-white">
                                  {p.name} <span className="text-white/20 font-normal text-[10px] ml-1">
                                    (<span className="text-emerald-400 font-bold">{stats.wins}V</span> - <span className="text-rose-400 font-bold">{stats.losses}D</span>)
                                  </span>
                                  <span className="ml-1.5 px-1.5 py-0.5 bg-amber-500/10 rounded text-[10px] text-amber-500 border border-amber-500/20 font-bold">#{getPlayerPresenceRank(p.id)}</span>
                                </p>
                                <div className="flex items-center gap-2">
                                  <span className="text-[9px] font-mono text-white/40 uppercase tracking-wider">{tier.name}</span>
                                  <span className={`text-[9px] font-bold uppercase ${getPositionTextColor(p.position)}`}>• {p.position}</span>
                                </div>
                              </div>
                            </div>
                            <button
                              onClick={() => handleToggleSwap(p.id)}
                              className={`p-1.5 rounded-lg transition ${playerToSwap === p.id ? 'bg-amber-500 text-black' : 'bg-white/5 text-white/40 hover:bg-white/10 hover:text-white'}`}
                              title="Trocar com Titular"
                            >
                              <ArrowLeftRight className="w-3 h-3" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* FORMULÁRIO DE PONTUAÇÃO FINAL */}
                <div className="bg-white/5 border border-white/10 rounded-[2.5rem] p-6 max-w-2xl mx-auto shadow-[0_0_25px_rgba(37,99,235,0.05)]">
                  <div className="text-center pb-4">
                    <h4 className="text-lg font-black uppercase tracking-wider text-amber-500 font-display">
                      REGISTRAR PLACAR DA PARTIDA
                    </h4>
                    <p className="text-white/40 text-xs font-mono mt-1">
                      O time vencedor sempre fecha a partida com 18 pontos. Selecione o vencedor e informe o placar do perdedor!
                    </p>
                  </div>

                  {/* SELEÇÃO DO VENCEDOR */}
                  <div className="grid grid-cols-2 gap-4 my-6">
                    {/* TIME A BUTTON CARD */}
                    <button
                      type="button"
                      onClick={() => {
                        setWinningTeam('A');
                      }}
                      className={`p-5 rounded-2xl border text-center transition flex flex-col items-center justify-center gap-2 ${
                        winningTeam === 'A'
                          ? 'bg-blue-600 border-blue-400 text-white shadow-[0_0_20px_rgba(37,99,235,0.6)]'
                          : 'bg-blue-900/40 border-transparent hover:bg-blue-900/60 text-white/60'
                      }`}
                    >
                      <span className="text-[10px] uppercase tracking-widest font-mono font-bold leading-none">EQUIPE VENCEDORA</span>
                      <span className="text-sm font-black uppercase font-display tracking-tight mt-1">TIME A</span>
                      <span className="text-3xl font-black font-mono mt-1 text-white">
                        18
                      </span>
                    </button>

                    {/* TIME B BUTTON CARD */}
                    <button
                      type="button"
                      onClick={() => {
                        setWinningTeam('B');
                      }}
                      className={`p-5 rounded-2xl border text-center transition flex flex-col items-center justify-center gap-2 ${
                        winningTeam === 'B'
                          ? 'bg-yellow-500 border-yellow-200 text-black shadow-[0_0_20px_rgba(234,179,8,0.6)]'
                          : 'bg-yellow-900/40 border-transparent hover:bg-yellow-900/60 text-white/60'
                      }`}
                    >
                      <span className="text-[10px] uppercase tracking-widest font-mono font-bold leading-none">EQUIPE VENCEDORA</span>
                      <span className="text-sm font-black uppercase font-display tracking-tight mt-1">TIME B</span>
                      <span className="text-3xl font-black font-mono mt-1 text-white">
                        18
                      </span>
                    </button>
                  </div>

                  {/* INPUT PONTOS PERDEDOR */}
                  {winningTeam ? (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="bg-black/40 border border-white/5 rounded-2xl p-4 text-center space-y-3"
                    >
                      <label className="block text-xs font-mono uppercase tracking-wider text-white/50">
                        Pontuação do Time Perdedor ({" "}
                        <strong className={winningTeam === 'A' ? 'text-yellow-500' : 'text-blue-500'}>
                          {winningTeam === 'A' ? 'TIME B' : 'TIME A'}
                        </strong>{" "}
                        )
                      </label>
                      <div className="flex justify-center items-center gap-3">
                        <input
                          type="number"
                          min="0"
                          max="17"
                          placeholder="Ex: 12"
                          value={losingScore === '' ? '' : losingScore}
                          onChange={(e) => {
                            const val = e.target.value === '' ? '' : Math.max(0, parseInt(e.target.value));
                            setLosingScore(val);
                          }}
                          className={`w-28 bg-black text-center font-mono font-black text-3xl p-3 border-2 rounded-2xl focus:outline-none transition ${
                            winningTeam === 'A' ? 'border-amber-500/50 focus:border-amber-500' : 'border-blue-500/50 focus:border-blue-500'
                          } text-white`}
                        />
                        <span className="text-white/30 text-xs font-mono">pontos</span>
                      </div>
                      <p className="text-[10px] font-mono text-white/30">
                        Insira um placar de 0 a 17 (deve ser menor que os 18 pontos do vencedor).
                      </p>
                    </motion.div>
                  ) : (
                    <div className="text-center py-4 bg-white/5 border border-dashed border-white/10 rounded-2xl">
                      <p className="text-xs text-white/40 font-mono">Selecione o time que venceu a partida acima para prosseguir</p>
                    </div>
                  )}

                  <div className="mt-6 flex justify-center">
                    <button
                      onClick={handleConfirmVictory}
                      disabled={!winningTeam || losingScore === ''}
                      className={`bg-amber-500 hover:bg-amber-400 text-black font-black text-xs uppercase tracking-widest py-4 px-8 rounded-xl transition shadow-[0_0_20px_rgba(245,158,11,0.2)] w-full font-display ${
                        (!winningTeam || losingScore === '') ? 'opacity-40 cursor-not-allowed' : ''
                      }`}
                    >
                      CONFIRMAR VITÓRIA & SALVAR ELO
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: LEADERBOARD & RANKINGS */}
        {activeTab === 'leaderboard' && (
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white/5 p-6 border border-white/10 rounded-[2rem] shadow-[0_0_20px_rgba(255,255,255,0.02)]">
              <div>
                <h2 className="text-2xl font-black uppercase tracking-tight text-white font-display">
                  RANKING & EFICIÊNCIA DO CLUBE
                </h2>
                <p className="text-white/60 text-xs mt-1">
                  Atletas ranqueados pela Métrica Soberana de Eficiência Técnica (Confiança μ-3σ) e ELO de carreira.
                </p>
              </div>

              <div className="flex flex-wrap gap-2 w-full md:w-auto">
                {isUserAdmin && (
                  <button
                    onClick={handleClearHistory}
                    className="bg-rose-950/20 border border-rose-500/30 hover:bg-rose-900/30 text-rose-400 font-black text-xs uppercase tracking-widest py-1.5 px-4 rounded-xl transition flex items-center gap-2"
                  >
                    <Trash2 className="w-3 h-3" />
                    Limpar Histórico
                  </button>
                )}
                <div className="bg-black border border-white/10 p-1 rounded-xl flex gap-1 w-full md:w-auto text-[10px] uppercase tracking-wider font-black font-mono">
                  {[
                    { id: 'efficiency', label: 'Eficiência' },
                    { id: 'elo', label: 'Carreira ELO' },
                    { id: 'wins', label: 'Vitórias' },
                    { id: 'games', label: 'Jogos' }
                  ].map((filter) => (
                    <button
                      key={filter.id}
                      onClick={() => setLeaderboardFilter(filter.id as any)}
                      className={`py-1.5 px-3 rounded-lg transition-all ${
                        leaderboardFilter === filter.id 
                          ? 'bg-blue-600 text-white shadow-[0_0_8px_rgba(37,99,235,0.3)]' 
                          : 'text-white/45 hover:text-white'
                      }`}
                    >
                      {filter.label}
                    </button>
                  ))}
                </div>

                <select
                  value={leaderboardTierFilter}
                  onChange={(e) => setLeaderboardTierFilter(e.target.value)}
                  className="bg-black border border-white/10 py-1.5 px-3 rounded-xl font-mono text-xs text-white/90 focus:outline-none focus:border-blue-500"
                >
                  <option value="All">Todas as Patentes</option>
                  <option value="Bronze">Bronze</option>
                  <option value="Prata">Prata</option>
                  <option value="Ouro">Ouro</option>
                  <option value="Platina">Platina</option>
                  <option value="Esmeralda">Esmeralda</option>
                  <option value="Diamante">Diamante</option>
                  <option value="Mestre Supremo">Mestre Supremo</option>
                </select>
              </div>
            </div>

            {/* TABELA DE RANKING */}
            <div className="bg-black border border-white/10 rounded-[2rem] overflow-hidden shadow-[0_0_20px_rgba(255,255,255,0.01)]">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/10 bg-white/2 font-mono text-[10px] uppercase tracking-widest text-[#94A3B8]">
                      <th className="py-4 px-6 text-center w-12">Pos</th>
                      <th className="py-4 px-6">Atleta</th>
                      <th className="py-4 px-4 text-center">Patente</th>
                      <th className="py-4 px-4 text-center">Eficiência</th>
                      <th className="py-4 px-4 text-center">Elo</th>
                      <th className="py-4 px-4 text-center">Jogos</th>
                      <th className="py-4 px-4 text-center">Aproveitamento</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 font-medium">
                    {sortedLeaderboard.map((p, idx) => {
                      const tier = getPlayerTier(p.elo);
                      return (
                        <tr 
                          key={p.id} 
                          className="hover:bg-white/2 transition group border-b border-white/5"
                        >
                          <td className="py-4 px-6 text-center">
                            {idx === 0 ? (
                              <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-amber-500 text-black font-black text-xs shadow-[0_0_10px_rgba(245,158,11,0.3)]">
                                <Crown className="w-4 h-4" />
                              </span>
                            ) : idx === 1 ? (
                              <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-slate-200 text-black font-black text-xs">
                                2
                              </span>
                            ) : idx === 2 ? (
                              <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-amber-700 text-white font-black text-xs">
                                3
                              </span>
                            ) : (
                              <span className="font-mono text-white/40 text-sm">{idx + 1}</span>
                            )}
                          </td>
                          <td className="py-4 px-6">
                            <div className="flex items-center space-x-3">
                              <div>
                                <span className="font-black text-white text-base group-hover:text-blue-400 transition font-display">
                                  {p.name}
                                  <span className={`ml-2 text-[10px] font-bold uppercase tracking-tight ${getPositionTextColor(p.position)}`}>
                                    {p.position}
                                  </span>
                                </span>
                                <div className="flex items-center space-x-1.5 mt-0.5">
                                  {p.position2 && (
                                     <span className={`text-[9px] font-bold ${getPositionTextColor(p.position2)} uppercase font-mono`}>{p.position2}</span>
                                  )}
                                  {p.present && (
                                    <span className="text-[9px] bg-emerald-600/20 text-emerald-400 border border-emerald-500/20 px-1.5 rounded uppercase font-mono">Presente</span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-4 px-4 text-center">
                            <span className={`inline-block text-[9px] uppercase font-mono tracking-widest px-2.5 py-0.5 rounded border ${tier.color} ${tier.bg}`}>
                              {tier.name}
                            </span>
                          </td>
                          <td className="py-4 px-4 text-center font-mono text-amber-500 font-black text-lg">
                            {p.efficiency}
                          </td>
                          <td className="py-4 px-4 text-center font-mono text-white text-sm">
                            {p.elo}
                          </td>
                          <td className="py-4 px-4 text-center font-mono text-[#94A3B8] text-sm">
                            {p.gamesPlayed}
                          </td>
                          <td className="py-4 px-4 text-center font-mono">
                            <div className="inline-flex items-center justify-center">
                              <span className="text-white text-sm font-semibold">{p.winRate}%</span>
                              <span className="text-[10px] text-white/20 ml-1.5">(<span className="text-emerald-400 font-bold">{p.wins}V</span> - <span className="text-rose-400 font-bold">{p.losses}D</span>)</span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {sortedLeaderboard.length === 0 && (
                <div className="text-center py-12 text-white/40">
                  Nenhum atleta encontrado com estas patentes ou filtros.
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: HISTÓRICO DE PARTIDAS */}
        {activeTab === 'history' && (
          <div className="space-y-6">
            <div className="bg-white/5 p-6 border border-white/10 rounded-[2rem] shadow-[0_0_20px_rgba(255,255,255,0.02)] flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-black uppercase tracking-tight text-white font-display">
                  HISTÓRICO DE RODADAS DO CLUBE
                </h2>
                <p className="text-white/60 text-xs mt-1">
                  Linha do tempo das partidas registradas e bônus das flutuações de ELO.
                </p>
              </div>
              {(
                <button
                  onClick={handleClearHistory}
                  className="bg-rose-950/20 border border-rose-500/30 hover:bg-rose-900/30 text-rose-400 font-black text-xs uppercase tracking-widest py-1.5 px-4 rounded-xl transition flex items-center gap-2"
                >
                  <Trash2 className="w-3 h-3" />
                  Limpar Histórico
                </button>
              )}
            </div>

            {/* Listagem de partidas */}
            <div className="space-y-6">
              {matches.filter(m => m.status === 'finished').map((m) => {
                const mapIdToName = (rawIds: string[]) => {
                  return rawIds.map(id => {
                    const p = players.find(x => x.id === id);
                    return p ? p.name : 'Voleador';
                  }).join(', ');
                };

                return (
                  <div 
                    key={m.id}
                    className="bg-black border border-white/10 rounded-[2rem] p-6 text-white hover:border-blue-600/30 transition duration-300 shadow-[0_0_25px_rgba(255,255,255,0.01)]"
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-white/5 pb-4 mb-4 gap-2">
                      <div className="flex items-center space-x-2">
                        <span className="p-1 px-3 bg-white/5 border border-white/5 rounded-full text-[10px] uppercase tracking-wider text-white/60 font-mono">
                          {new Date(m.date).toLocaleDateString()}
                        </span>
                        <span className="p-1 px-2.5 bg-blue-600/10 text-blue-400 border border-blue-600/20 rounded-full text-[10px] font-mono font-bold">
                          {new Date(m.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      
                      <div className="text-[10px] font-mono text-white/30 uppercase tracking-wider">
                        ID: <span className="select-all text-white/40">{m.id}</span>
                      </div>
                    </div>

                    {/* Placar centralizado */}
                    <div className="flex items-center justify-center space-x-4 md:space-x-8 py-4">
                      {/* Azul */}
                      <div className="text-right flex-1 min-w-0">
                        <h5 className="font-black text-sm text-blue-400 uppercase tracking-widest font-display truncate">TEAM BLUE</h5>
                        <p className="text-xs text-white/50 font-mono truncate mt-0.5">{mapIdToName(m.teamA)}</p>
                      </div>

                      <div className="flex items-center space-x-3 bg-white/5 border border-white/5 p-2.5 px-6 rounded-2xl select-none font-mono">
                        <span className={`text-2xl font-black ${m.winner === 'A' ? 'text-blue-500' : 'text-white/30'}`}>
                          {m.scoreA}
                        </span>
                        <span className="text-white/20 font-bold">-</span>
                        <span className={`text-2xl font-black ${m.winner === 'B' ? 'text-amber-500' : 'text-white/30'}`}>
                          {m.scoreB}
                        </span>
                      </div>

                      {/* Destaque Ouro */}
                      <div className="text-left flex-1 min-w-0">
                        <h5 className="font-black text-sm text-amber-500 uppercase tracking-widest font-display truncate">TEAM GOLD</h5>
                        <p className="text-xs text-white/50 font-mono truncate mt-0.5">{mapIdToName(m.teamB)}</p>
                      </div>
                    </div>

                    {/* ELO Changes details */}
                    <div className="mt-4 pt-4 border-t border-white/5">
                      <span className="text-[9px] font-mono uppercase bg-white/5 border border-white/5 text-white/50 font-black px-3 py-1 rounded-full tracking-widest">
                        VARIAÇÕES CARREIRA (ELO +/-)
                      </span>
                      <div className="flex flex-wrap gap-2 mt-3 text-xs font-mono">
                        {Object.entries(m.eloChanges).map(([pId, points]) => {
                          const player = players.find(p => p.id === pId);
                          if (!player) return null;
                          const pts = points as number;
                          const isPositive = pts > 0;
                          return (
                            <span 
                              key={pId}
                              className={`py-1 px-2.5 rounded-lg border ${
                                isPositive 
                                  ? 'bg-emerald-950/20 text-emerald-400 border-emerald-500/20' 
                                  : 'bg-rose-950/20 text-rose-400 border-rose-500/10'
                              }`}
                            >
                              {player.name}: {isPositive ? `+${pts}` : pts}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })}

              {matches.filter(m => m.status === 'finished').length === 0 && (
                <div className="text-center py-16 bg-white/5 rounded-[2rem] border border-white/10 text-white/40">
                  Nenhuma partida registrada e finalizada no banco de dados ainda.
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 5: PAINEL ADMIN - GESTÃO DE ATLETAS */}
        {activeTab === 'admin' && (
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white/5 p-6 border border-white/10 rounded-[2rem] shadow-[0_0_20px_rgba(255,255,255,0.02)]">
              <div>
                <h2 className="text-2xl font-black uppercase tracking-tight text-white font-display">
                  CADASTRO DO CLUBE
                </h2>
                <p className="text-white/60 text-xs mt-1">
                  Gerencie as informações dos guerreiros do vôlei, adicione novos integrantes e configure o bônus de impacto.
                </p>
              </div>

              <button
                onClick={openAddPlayerModal}
                className="bg-blue-600 hover:bg-blue-500 text-white font-black text-xs uppercase tracking-widest py-3 px-6 rounded-xl transition flex items-center space-x-1.5 self-stretch md:self-auto shadow-[0_0_15px_rgba(37,99,235,0.25)] font-display"
              >
                <Plus className="w-4 h-4" />
                <span>Adicionar Atleta</span>
              </button>
            </div>

            {/* CONTAINER DE BACKUP E COPIA LOCAL */}
            <div className="bg-white/5 p-6 border border-white/10 rounded-[2rem] shadow-[0_0_20px_rgba(255,255,255,0.02)] space-y-5">
              <div>
                <h3 className="text-xl font-black uppercase tracking-tight text-white font-display flex items-center gap-2">
                  <Copy className="w-5 h-5 text-blue-500 animate-pulse" /> Cópia e Backup Local de Sócios (Local Host)
                </h3>
                <p className="text-white/60 text-xs mt-1 font-sans">
                  Previna perdas e mantenha cópias de segurança de todos os sócios (atletas) em armazenamento local ou arquivo JSON diretamente em sua máquina.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* 1. Salvar no Navegador */}
                <button
                  type="button"
                  onClick={handleBackupLocalStorage}
                  className="bg-black/60 hover:bg-indigo-600/10 border border-white/10 hover:border-indigo-500/30 text-white font-mono text-xs uppercase tracking-wider py-4 px-4 rounded-xl transition flex flex-col items-center justify-center text-center gap-2.5 group"
                >
                  <Copy className="w-6 h-6 text-indigo-400 group-hover:scale-110 transition duration-300" />
                  <span className="font-bold">Gerar Cópia Local</span>
                  <span className="text-[10px] normal-case text-white/40 font-normal">Salvar no navegador</span>
                </button>

                {/* 2. Recuperar do Navegador */}
                <button
                  type="button"
                  onClick={handleRestoreLocalStorage}
                  className="bg-black/60 hover:bg-amber-600/10 border border-white/10 hover:border-amber-500/30 text-white font-mono text-xs uppercase tracking-wider py-4 px-4 rounded-xl transition flex flex-col items-center justify-center text-center gap-2.5 group"
                >
                  <Undo className="w-6 h-6 text-amber-400 group-hover:scale-110 transition duration-300" />
                  <span className="font-bold">Restaurar Cópia</span>
                  <span className="text-[10px] normal-case text-white/40 font-normal">Carregar do navegador</span>
                </button>

                {/* 3. Exportar arquivo JSON */}
                <button
                  type="button"
                  onClick={handleExportJSON}
                  className="bg-black/60 hover:bg-emerald-600/10 border border-white/10 hover:border-emerald-500/30 text-white font-mono text-xs uppercase tracking-wider py-4 px-4 rounded-xl transition flex flex-col items-center justify-center text-center gap-2.5 group"
                >
                  <Share2 className="w-6 h-6 text-emerald-400 group-hover:rotate-12 transition duration-300" />
                  <span className="font-bold">Exportar JSON</span>
                  <span className="text-[10px] normal-case text-white/40 font-normal">Baixar para o seu PC</span>
                </button>

                {/* 4. Importar arquivo JSON */}
                <label className="bg-black/60 hover:bg-rose-600/10 border border-white/10 hover:border-rose-500/30 text-white font-mono text-xs uppercase tracking-wider py-4 px-4 rounded-xl transition flex flex-col items-center justify-center text-center gap-2.5 cursor-pointer group relative">
                  <span className="flex flex-col items-center justify-center gap-2.5">
                    <UserPlus className="w-6 h-6 text-rose-400 group-hover:scale-110 transition duration-300" />
                    <span className="font-bold">Importar JSON</span>
                    <span className="text-[10px] normal-case text-white/40 font-normal">Carregar do seu PC</span>
                  </span>
                  <input
                    type="file"
                    accept=".json"
                    onChange={handleImportJSON}
                    className="hidden"
                  />
                </label>
              </div>

              {/* Status Indicator */}
              <div className="bg-black/30 p-4 rounded-2xl border border-white/5 flex flex-col sm:flex-row items-center sm:justify-between text-xs font-mono text-white/50 gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 bg-indigo-500 rounded-full animate-pulse" />
                  <span>Cópia em cache local: <strong className="text-white bg-white/5 px-2 py-0.5 rounded border border-white/10">{playersBackupMetadata.count || 0} sócios</strong></span>
                </div>
                {playersBackupMetadata.timestamp && (
                  <div>
                    Último backup: <strong className="text-white bg-white/5 px-2 py-0.5 rounded border border-white/10">{playersBackupMetadata.dateStr}</strong>
                  </div>
                )}
              </div>
            </div>

            {/* BARRA DE PESQUISA */}
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-white/30">
                <Search className="w-5 h-5" />
              </span>
              <input
                type="text"
                placeholder="Pesquisar atleta por nome..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-black border border-white/10 py-3.5 pl-12 pr-4 rounded-xl focus:outline-none focus:border-blue-500 text-white placeholder-white/30 font-display text-sm"
              />
            </div>

            {/* LISTA GESTÃO */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {players
                .filter(p => p.name.toLowerCase().includes(searchQuery.toLowerCase()))
                .map((p) => {
                  const efficiency = calculateTechnicalEfficiency(p);
                  const tier = getPlayerTier(p.elo);
                  return (
                    <div 
                      key={p.id}
                      className="bg-black border border-white/10 hover:border-blue-600/30 hover:bg-white/2 transition rounded-[2rem] p-5 relative overflow-hidden shadow-[0_0_15px_rgba(255,255,255,0.01)]"
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <h4 className="font-black text-lg text-white font-display leading-tight">{p.name}</h4>
                          <div className="flex flex-wrap gap-2 mt-2">
                            <span className={`inline-block text-[9px] uppercase font-mono tracking-widest px-2 py-0.5 rounded border ${tier.color} ${tier.bg}`}>
                              {tier.name}
                            </span>
                            <span className={`inline-block text-[9px] uppercase font-bold tracking-widest px-2 py-0.5 rounded border bg-white/5 border-white/10 ${getPositionTextColor(p.position)}`}>
                              {p.position}
                            </span>
                            {p.position2 && (
                               <span className={`inline-block text-[9px] uppercase font-bold tracking-widest px-2 py-0.5 rounded border bg-white/5 border-white/10 ${getPositionTextColor(p.position2)}`}>
                                 {p.position2}
                               </span>
                            )}
                          </div>
                        </div>

                        <div className="flex gap-1.5">
                          <button
                            onClick={() => handleEditPlayerClick(p)}
                            title="Editar informações do Atleta"
                            className="p-2 bg-white/5 hover:bg-blue-600/10 border border-white/10 rounded-xl hover:text-blue-400 transition"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeletePlayerClick(p.id, p.name)}
                            title="Excluir Atleta do Cadastro"
                            className="p-2 bg-white/5 hover:bg-rose-600/10 border border-white/10 rounded-xl hover:text-rose-400 transition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Skills Spider Mock/Radar representation */}
                      <div className="mt-4 grid grid-cols-2 gap-3 text-xs font-mono bg-black/40 p-3 rounded-2xl border border-white/5">
                        <div>
                          <span className="text-white/40 block text-[9px] uppercase tracking-wider">Saque</span>
                          <span className="text-white font-black">{p.saque} / 5</span>
                        </div>
                        <div>
                          <span className="text-white/40 block text-[9px] uppercase tracking-wider">Ataque</span>
                          <span className="text-white font-black">{p.ataque} / 5</span>
                        </div>
                        <div>
                          <span className="text-white/40 block text-[9px] uppercase tracking-wider">Defesa</span>
                          <span className="text-white font-black">{p.defesa} / 5</span>
                        </div>
                        <div>
                          <span className="text-white/40 block text-[9px] uppercase tracking-wider">Levantamento</span>
                          <span className="text-white font-black">{p.levantamento} / 5</span>
                        </div>
                      </div>

                      <div className="mt-4 pt-3 border-t border-white/5 flex items-center justify-end text-xs font-mono text-white/50">
                        <span>Eficiência: <strong className="text-amber-500 font-bold text-sm font-display">{efficiency}</strong></span>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        )}

        {/* TAB FINANCEIRA */}
        {activeTab === 'finance' && (
          <div className="space-y-6">
            <h2 className="text-2xl font-black uppercase tracking-tight text-white font-display">
              FINANCEIRO DO CLUBE
            </h2>
            
            {/* SUMÁRIO */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-emerald-500/10 border border-emerald-500/20 p-6 rounded-2xl">
                <p className="text-emerald-400 font-bold text-xs uppercase tracking-widest font-mono">Total Pago</p>
                <p className="text-3xl font-black text-white mt-1">{players.filter(p => p.financialStatus === 'paid').length}</p>
              </div>
              <div className="bg-rose-500/10 border border-rose-500/20 p-6 rounded-2xl">
                <p className="text-rose-400 font-bold text-xs uppercase tracking-widest font-mono">Pendentes</p>
                <p className="text-3xl font-black text-white mt-1">{players.filter(p => p.financialStatus === 'pending').length}</p>
              </div>
              <div className="bg-blue-500/10 border border-blue-500/20 p-6 rounded-2xl">
                <p className="text-blue-400 font-bold text-xs uppercase tracking-widest font-mono">Total Atletas</p>
                <p className="text-3xl font-black text-white mt-1">{players.length}</p>
              </div>
            </div>

            <div className="grid gap-4">
              {players.map((p) => (
                <div key={p.id} className="bg-white/5 border border-white/10 p-4 rounded-2xl flex items-center justify-between">
                  <div>
                    <span className="font-bold text-white block">{p.name}</span>
                    <span className="text-white/40 text-xs font-mono">Último pagamento: {p.lastPaymentDate || 'Nunca'}</span>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className={`px-3 py-1 rounded-full text-xs font-black uppercase ${p.financialStatus === 'paid' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'}`}>
                      {p.financialStatus === 'paid' ? 'Pago' : 'Pendente'}
                    </span>
                    <button 
                      onClick={() => savePlayerDirect({
                        ...p, 
                        financialStatus: p.financialStatus === 'paid' ? 'pending' : 'paid', 
                        lastPaymentDate: p.financialStatus === 'paid' ? null : new Date().toISOString().split('T')[0]
                      })}
                      className="text-xs bg-blue-600 hover:bg-blue-500 text-white font-black uppercase tracking-widest py-2 px-4 rounded-xl transition"
                    >
                      Alterar Status
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB REGRAS */}
        {activeTab === 'rules' && (
          <div className="space-y-6">
            <h2 className="text-2xl font-black uppercase tracking-tight text-white font-display">
              Regras do Santo Vôlei
            </h2>
            <div className="text-white/60 text-sm space-y-4">
              <p>O Santo Vôlei utiliza um sistema inteligente para garantir o equilíbrio nas partidas.</p>
              <h3 className="font-bold text-white">Seleção de Jogadoras:</h3>
              <ul className="list-disc pl-5 space-y-2">
                <li>Prioridade total por ordem de chegada na lista de presença.</li>
                <li>Equipes compostas por: 1 <span className={getPositionTextColor('Levantadora')}>Levantadora</span>, 2 <span className={getPositionTextColor('Central')}>Centrais</span>, 2 <span className={getPositionTextColor('Ponteira')}>Ponteiras</span> e 2 <span className={getPositionTextColor('Oposta')}>Opostas</span>.</li>
                <li>Caso não haja atletas suficientes na primeira opção para preencher a quantidade ideal de cada posição, o sistema utiliza a 2ª opção de posição da atleta, priorizando quem tem a posição desejada como principal na lista de presença.</li>
                <li>O "Agente de Auto-Correção" monitora o processo em tempo real para garantir o preenchimento de todas as posições.</li>
              </ul>
            </div>
          </div>
        )}
      </main>

      {/* FOOTER */}
      <footer className="border-t border-white/5 bg-black mt-16 py-10">
        <div className="max-w-7xl mx-auto px-4 text-center space-y-4 font-mono text-xs text-white/40 flex flex-col items-center">
          <img 
            src="/src/assets/images/santo_volei_logo_1779895801143.png" 
            alt="Santo Vôlei Logo" 
            className="h-14 w-auto object-contain opacity-40 grayscale hover:grayscale-0 hover:opacity-100 transition-all duration-300"
            referrerPolicy="no-referrer"
          />
          <div className="space-y-1">
            <p className="tracking-wide">
              Desenvolvido com o rigor e consistência do Santo Vôlei Sport Club.
            </p>
            <p className="text-[10px] text-white/20 uppercase tracking-widest">
              &copy; 2026 Santo Vôlei. Todos os direitos reservados.
            </p>
          </div>
        </div>
      </footer>

      {/* FORM ATLETA MODAL */}
      <AnimatePresence>
        {showModal && (
          <div className="fixed inset-0 bg-black/85 backdrop-blur-md z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-black border border-white/10 rounded-[2.5rem] w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-[0_0_50px_rgba(255,255,255,0.03)] relative"
            >
              <div className="bg-white/2 p-6 border-b border-white/5 flex justify-between items-center">
                <h3 className="text-lg font-black uppercase tracking-widest text-[#F59E0B] font-display">
                  {playerToEdit ? 'EDITAR ATLETA' : 'CADASTRAR ATLETA'}
                </h3>
                <button
                  onClick={closePlayerModal}
                  className="text-white/40 hover:text-white font-black text-xs uppercase tracking-widest font-display transition"
                >
                  ✕ CANCELAR
                </button>
              </div>

              <form onSubmit={handleSubmitPlayer} className="p-6 space-y-5">
                {/* Nome */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-mono uppercase tracking-widest text-white/50 block font-bold">
                    Nome Completo da Atleta
                  </label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="w-full bg-black border border-white/10 py-2.5 px-4 rounded-xl focus:outline-none focus:border-blue-500 text-white font-medium transition"
                    placeholder="Ex: Rosilene Esmeraldo"
                  />
                </div>

                {/* E-mail */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-mono uppercase tracking-widest text-white/50 block font-bold">
                    E-mail
                  </label>
                  <input
                    type="email"
                    required
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    className="w-full bg-black border border-white/10 py-2.5 px-4 rounded-xl focus:outline-none focus:border-blue-500 text-white font-medium transition"
                    placeholder="Ex: rosilene@exemplo.com"
                  />
                </div>

                {/* Data de Nascimento */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-mono uppercase tracking-widest text-white/50 block font-bold">
                    Data de Nascimento (DD/MM/AAAA)
                  </label>
                  <input
                    type="text"
                    required
                    value={formDataNascimento}
                    onChange={(e) => setFormDataNascimento(e.target.value)}
                    className="w-full bg-black border border-white/10 py-2.5 px-4 rounded-xl focus:outline-none focus:border-blue-500 text-white font-medium transition"
                    placeholder="DD/MM/AAAA"
                  />
                </div>

                {/* Posição */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-mono uppercase tracking-widest text-white/50 block font-bold">
                    Posição
                  </label>
                  <select
                    value={formPosition}
                    onChange={(e) => setFormPosition(e.target.value as Position)}
                    className="w-full bg-black border border-white/10 py-2.5 px-4 rounded-xl focus:outline-none focus:border-blue-500 text-white font-medium transition"
                  >
                    <option value="Ponteira">Ponteira</option>
                    <option value="Central">Central</option>
                    <option value="Oposta">Oposta</option>
                    <option value="Levantadora">Levantadora</option>
                  </select>
                </div>

                {/* Posição 2 */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-mono uppercase tracking-widest text-white/50 block font-bold">
                    Posição 2 (Opcional)
                  </label>
                  <select
                    value={formPosition2}
                    onChange={(e) => setFormPosition2(e.target.value as Position | '')}
                    className="w-full bg-black border border-white/10 py-2.5 px-4 rounded-xl focus:outline-none focus:border-blue-500 text-white font-medium transition"
                  >
                    <option value="">Nenhuma</option>
                    <option value="Ponteira">Ponteira</option>
                    <option value="Central">Central</option>
                    <option value="Oposta">Oposta</option>
                    <option value="Levantadora">Levantadora</option>
                  </select>
                </div>

                {/* Número da Camisa */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-mono uppercase tracking-widest text-white/50 block font-bold">
                    Número da Camisa
                  </label>
                  <input
                    type="number"
                    required
                    value={formJerseyNumber === '' ? '' : formJerseyNumber}
                    onChange={(e) => setFormJerseyNumber(e.target.value === '' ? '' : parseInt(e.target.value))}
                    className="w-full bg-black border border-white/10 py-2.5 px-4 rounded-xl focus:outline-none focus:border-blue-500 text-white font-medium transition"
                    placeholder="Ex: 10"
                  />
                </div>

                {/* Admin Toggle */}
                <div className="space-y-1.5 flex items-center gap-4 py-2">
                   <label className="text-[10px] font-mono uppercase tracking-widest text-white/50 block font-bold mt-1">
                     Privilégio de Administrador
                   </label>
                   <input
                     type="checkbox"
                     checked={formIsAdmin}
                     onChange={(e) => setFormIsAdmin(e.target.checked)}
                     className="w-5 h-5 accent-blue-600 cursor-pointer"
                   />
                </div>

                {/* Levantadora */}
                <div className="space-y-1.5 font-display max-w-xs">
                </div>

                {/* Habilidades Práticas de 1 a 5 */}
                <div className="space-y-3 bg-black border border-white/5 p-4 rounded-2xl">
                  <span className="text-[9px] font-mono uppercase tracking-widest text-white/40 block font-bold select-none mb-1">
                    HABILIDADES DE ATLETA (NOTAS 1 A 3)
                  </span>

                  {[
                    { label: 'Saque', val: formSaque, set: setFormSaque },
                    { label: 'Ataque', val: formAtaque, set: setFormAtaque },
                    { label: 'Defesa', val: formDefesa, set: setFormDefesa },
                    { label: 'Levantamento', val: formLevantamento, set: setFormLevantamento }
                  ].map((skill, index) => (
                    <div key={index} className="flex items-center justify-between">
                      <span className="text-xs font-mono text-white/60">{skill.label}</span>
                      <div className="flex gap-1.5">
                        {[1, 2, 3].map((i) => {
                          const isSelected = skill.val === i;
                          return (
                            <button
                              key={i}
                              type="button"
                              onClick={() => skill.set(i)}
                              className={`w-7 h-7 rounded-lg text-xs font-mono font-bold transition ${
                                isSelected 
                                  ? 'bg-blue-600 text-white border border-blue-400/20 shadow-[0_0_8px_rgba(37,99,235,0.3)]' 
                                  : 'bg-white/5 hover:bg-white/10 text-white/50 border border-white/5'
                              }`}
                            >
                              {i}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Bônus de impacto tático */}
                <div className="space-y-1.5">
                  <div className="flex justify-between items-center text-[10px] font-mono text-white/50">
                    <span className="uppercase tracking-widest font-bold">Bônus de Impacto Tático</span>
                    <span className="font-bold text-amber-500">{formBonus} pts</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="10"
                    step="1"
                    value={formBonus}
                    onChange={(e) => setFormBonus(parseInt(e.target.value))}
                    className="w-full accent-amber-500 cursor-pointer h-2 bg-black rounded-lg appearance-none border border-white/5"
                  />
                  <span className="text-[9px] font-mono text-white/30 block">
                    Adiciona bônus fixo de impacto direto na eficácia operacional.
                  </span>
                </div>

                {/* Submissão */}
                <div className="pt-4 border-t border-white/5 w-full">
                  <button
                    type="submit"
                    className="bg-blue-600 hover:bg-blue-500 text-white font-black text-xs uppercase tracking-widest py-3 px-6 rounded-xl transition w-full shadow-[0_0_20px_rgba(37,99,235,0.25)] font-display"
                  >
                    Salvar Cadastro do Atleta
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* CUSTOM CONFIRMATION DIALOG MODAL */}
      <AnimatePresence>
        {confirmDialog.isOpen && (
          <div className="fixed inset-0 bg-black/90 backdrop-blur-md z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-black border border-white/10 rounded-[2rem] w-full max-w-md p-6 overflow-hidden shadow-[0_0_50px_rgba(255,255,255,0.03)] text-center space-y-6"
            >
              <div>
                <span className="inline-block p-3 bg-rose-500/10 border border-rose-500/20 text-rose-500 rounded-full mb-4">
                  <Trash2 className="w-6 h-6" />
                </span>
                <h3 className="text-xl font-black uppercase tracking-tight text-white font-display">
                  {confirmDialog.title}
                </h3>
                <p className="text-white/60 text-sm mt-3 font-sans">
                  {confirmDialog.message}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setConfirmDialog(prev => ({ ...prev, isOpen: false }))}
                  className="w-full sm:w-1/2 bg-white/5 hover:bg-white/10 border border-white/10 text-white font-black text-xs uppercase tracking-widest py-3 px-5 rounded-xl transition"
                >
                  {confirmDialog.cancelText || 'Voltar'}
                </button>
                <button
                  type="button"
                  onClick={confirmDialog.onConfirm}
                  className="w-full sm:w-1/2 bg-rose-600 hover:bg-rose-500 text-white font-black text-xs uppercase tracking-widest py-3 px-5 rounded-xl transition shadow-[0_0_15px_rgba(244,63,94,0.3)] font-display"
                >
                  {confirmDialog.confirmText || 'Confirmar'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Spinner() {
  return (
    <div className="inline-block relative">
      <div className="w-10 h-10 border-4 border-white/10 border-t-amber-500 rounded-full animate-spin" />
    </div>
  );
}
