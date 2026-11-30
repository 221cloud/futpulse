export type LineupAssistantPlayer = {
  name: string;
  shirtNumber: string;
  position: string;
  role: "starter" | "substitute";
};

export type LineupAssistantResult = {
  formation: string;
  players: LineupAssistantPlayer[];
  notes: string[];
};

const POSITION_ALIASES: Record<string, string> = {
  GB: "GB", GK: "GB", GARDIEN: "GB",
  DG: "DG", LB: "DG",
  DCG: "DCG", LCB: "DCG",
  DCD: "DCD", RCB: "DCD",
  DD: "DD", RB: "DD",
  MDC: "MDC", CDM: "MDC",
  MCG: "MCG", LCM: "MCG",
  MCD: "MCD", RCM: "MCD",
  MG: "MG", LM: "MG",
  MD: "MD", RM: "MD",
  MOC: "MOC", CAM: "MOC",
  AG: "AG", LW: "AG",
  BU: "BU", ST: "BU", ATT: "BU",
  AD: "AD", RW: "AD",
  SA: "SA", SS: "SA"
};

const POSITION_PATTERN = /\b(DCG|DCD|MDC|MCG|MCD|MOC|GB|GK|DG|DD|LB|LCB|RCB|RB|CDM|LCM|RCM|MG|MD|LM|RM|CAM|AG|LW|BU|ST|ATT|AD|RW|SA|SS)\b/i;

function cleanName(value: string): string {
  return value
    .replace(/[|•·;]/g, " ")
    .replace(/\b(titulaire|remplaçant|remplacant|starter|substitute|banc)\b/gi, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s:.,;()\-–—]+|[\s:.,;()\-–—]+$/g, "")
    .trim();
}

export function parseLineupSource(text: string): LineupAssistantResult {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  let currentRole: "starter" | "substitute" = "starter";
  let formation = "";
  const players: LineupAssistantPlayer[] = [];
  const notes: string[] = [];

  for (const rawLine of lines) {
    const line = rawLine.replace(/^[-*•]\s*/, "").trim();
    if (!line) continue;

    if (/\b(remplaçants?|remplacants?|substitutes?|bench|sur le banc|banc)\b/i.test(line)) {
      currentRole = "substitute";
      continue;
    }
    if (/\b(titulaires?|onze de départ|onze de depart|starting\s*xi|starting lineup|composition de départ|composition de depart)\b/i.test(line)) {
      currentRole = "starter";
      continue;
    }

    const formationMatch = line.match(/\b(\d{1,2}(?:-\d{1,2}){2,3})\b/);
    if (formationMatch && !formation) formation = formationMatch[1];

    let candidate = line;
    let shirtNumber = "";

    const leadingNumber = candidate.match(/^\s*(?:#|n[°o.]?\s*)?(\d{1,2})\s*[.)\-:]\s*(.+)$/i);
    if (leadingNumber) {
      shirtNumber = leadingNumber[1];
      candidate = leadingNumber[2];
    }

    const inlineNumber = candidate.match(/(?:#|n[°o.]\s*)(\d{1,2})\b/i);
    if (inlineNumber && !shirtNumber) shirtNumber = inlineNumber[1];
    if (inlineNumber) candidate = candidate.replace(inlineNumber[0], " ");

    const positionMatch = candidate.match(POSITION_PATTERN);
    let position = "";
    if (positionMatch) {
      position = POSITION_ALIASES[positionMatch[1].toUpperCase()] ?? "";
      candidate = candidate.replace(positionMatch[0], " ");
    }

    candidate = candidate
      .replace(/^\s*(?:poste|position)\s*[:=]\s*/i, "")
      .replace(/\s*[-–—,:]\s*$/g, "");
    const name = cleanName(candidate);

    if (name.length < 2 || !/[a-zà-ÿ]/i.test(name)) continue;
    if (/^(composition|formation|équipe|equipe|match|liste|joueurs?)\b/i.test(name)) continue;
    if (players.some((player) => player.name.toLowerCase() === name.toLowerCase() && player.role === currentRole)) continue;

    players.push({ name, shirtNumber, position, role: currentRole });
  }

  if (!players.length) {
    notes.push("Aucun joueur reconnu. Colle une liste avec un joueur par ligne, puis relance l’extraction.");
  } else {
    if (players.filter((player) => player.role === "starter").length !== 11) {
      notes.push("Le nombre de titulaires détectés n’est pas égal à 11 : vérifie la liste.");
    }
    if (players.some((player) => player.role === "starter" && !player.position)) {
      notes.push("Certains titulaires n’ont pas de poste reconnu. Tu pourras les choisir manuellement.");
    }
    if (players.filter((player) => player.role === "substitute").length === 0) {
      notes.push("Aucun remplaçant détecté. Ajoute un titre « Remplaçants » avant la liste du banc si nécessaire.");
    }
  }

  return { formation, players, notes };
}
