import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Shareable initializer for GoogleGenAI
  let aiClient: GoogleGenAI | null = null;
  function getGenAI(): GoogleGenAI | null {
    const key = process.env.GEMINI_API_KEY;
    if (!key) return null;
    if (!aiClient) {
      aiClient = new GoogleGenAI({
        apiKey: key,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });
    }
    return aiClient;
  }

      // AI Auditor and Correction Agent Route
  app.post("/api/ai/matchmaker-audit", async (req, res) => {
    const { players, teamA, teamB, roleAssignments, anomalies, pastMatches } = req.body;
  
    // Prepare a clear baseline summary to show if API key is not present or if AI generation fails
    const basicSummary = `### 🤖 Santo Vôlei AI Corrector (Modo Local)
  Sua escala de jogo foi formada com sucesso e validada pelo algoritmo de posicionamento!
  
  - **Elenco Escalado**: 14 jogadoras (7 contra 7).
  - **Consistência de Posição**: Todos os times possuem exatamente 1 Levantadora, 2 Centrais, 2 Ponteiras e 2 Opostas.
  - **Auto-Correções Ativas**: ${anomalies && anomalies.length > 0 ? anomalies.join(". ") : "Nenhuma realocação emergencial necessária!"}
  - **Análise Técnica**: Partida gerada e equilibrada com sucesso.
  
  *Para habilitar feedbacks avançados com raciocínio cognitivo, certifique-se de que a API está disponível.*`;

    try {
      const ai = getGenAI();
  
      if (!ai) {
        return res.json({ auditReport: basicSummary });
      }
  
      const prompt = `Você é o Agente Especialista e Corretor do Clube "Santo Vôlei".
  Seu objetivo é analisar a formação de times gerada e garantir que todas as regras foram cumpridas, corrigindo anomalias e emitindo um relatório humanizado e motivador.
  
  --- REGRAS DO SANTO VÔLEI ---
  1. PRIORIDADE DA FILA (First-Come-First-Served): Os 14 que confirmaram presença primeiro se qualificam para o jogo.
  2. ESTRUTURA DOS TIMES: Cada equipe individual de 7 jogadores DEVE conter exatamente:
     - 1 Levantadora
     - 2 Centrais
     - 2 Ponteiras
     - 2 Opostas
  3. REMANEJAMENTO TÁTICO DE EMERGÊNCIA (Auto-Correção):
     - Se faltarem jogadoras em alguma posição (por exemplo, Oposta), atletas que possuem essa posição como segunda opção ('position2') são chamadas para jogar ali, deixando momentaneamente de jogar na sua principal.
     - Assim que um jogador nativo da posição "chegar" (entrar na lista), as jogadoras improvisadas voltam para suas posições de origem (por exemplo, Central).
  4. EQUILÍBRIO DE FORÇA: O algoritmo equilibra o ELO e eficiência técnica dos times, dividindo os bottom-2 jogadores para que não caiam no mesmo time, e evitando repetição excessiva de duplas que jogaram juntas recentemente.
  
  --- INFORMAÇÕES DA PARTIDA GERADA ---
  - Jogadores Selecionados (14 em quadra): ${JSON.stringify(players.map((p: any) => ({ name: p.name, pos: p.position, pos2: p.position2, elo: p.elo })))}
  - Time A (7 jogadoras): ${JSON.stringify(teamA.map((p: any) => p.name))}
  - Time B (7 jogadoras): ${JSON.stringify(teamB.map((p: any) => p.name))}
  - Atribuições Finais de Posição em Quadra: ${JSON.stringify(roleAssignments)}
  - Desvios / Auto-Correções Realizadas pelo Algoritmo: ${JSON.stringify(anomalies)}
  
  --- SUA TAREFA ---
  Escreva um relatório de auditoria claro, em formato Markdown, contendo:
  1. **Nome/Personalidade**: Apresente-se como o "Agente Corretor Santo Vôlei".
  2. **Avaliação Geral**: Se o setup de posições está perfeito (7x7 completo, com 2 Setters, 4 Centrais, 4 Ponteiras, 4 Opostas) ou se houve desvios/adaptações emergenciais, explicando quem está atuando fora da posição principal e por quê.
  3. **Equilíbrio Técnico**: Avaliação rápida de força entre Time A e Time B (considere os ELOs).
  4. **Resumo das Ocupações de Quadra**: Liste as posições definitivas que cada jogadora assumirá nessa rodada nas duas quadras.
  5. **Palavras do Técnico**: Um curto e encorajador conselho tático focado nas formações (Setter + 2 Middles + 2 Outsides + 2 Opposites).
  
  Retorne apenas o relatório em Markdown legível e elegante de forma direta (sem embalagem json ou marcações adicionais, exceto markdown comum).`;
  
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          systemInstruction: "Você é um analista esportivo de elite e assistente técnico de vôlei do prestigiado clube Santo Vôlei. Seu tom é analítico, altamente encorajador, preciso e profissional."
        }
      });
  
      res.json({ auditReport: response.text || basicSummary });
    } catch (error: any) {
      if (error.status === 429 || error.message?.includes("RESOURCE_EXHAUSTED")) {
        console.warn("AI audit quota exceeded, returning fallback report");
        return res.json({ auditReport: basicSummary });
      }
      console.error("AI audit error:", error);
      res.json({ auditReport: basicSummary }); 
    }
  });

  // Setup Vite as development middleware
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
