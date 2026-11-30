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
  GB: "GB", GK: "GB", GARDIEN: "GB", GOALKEEPER: "GB",
  DG: "DG", LB: "DG", "DÉFENSEUR GAUCHE": "DG", "ARRIÈRE GAUCHE": "DG", "LEFT BACK": "DG",
  DCG: "DCG", LCB: "DCG", "DÉFENSEUR CENTRAL GAUCHE": "DCG", "LEFT CENTRE BACK": "DCG",
  DCD: "DCD", RCB: "DCD", "DÉFENSEUR CENTRAL DROIT": "DCD", "RIGHT CENTRE BACK": "DCD",
  DD: "DD", RB: "DD", "DÉFENSEUR DROIT": "DD", "ARRIÈRE DROIT": "DD", "RIGHT BACK": "DD",
  MDC: "MDC", CDM: "MDC", "MILIEU DÉFENSIF": "MDC", "DEFENSIVE MIDFIELDER": "MDC",
  MCG: "MCG", LCM: "MCG", "MILIEU CENTRAL GAUCHE": "MCG", "LEFT CENTRAL MIDFIELDER": "MCG",
  MCD: "MCD", RCM: "MCD", "MILIEU CENTRAL DROIT": "MCD", "RIGHT CENTRAL MIDFIELDER": "MCD",
  MG: "MG", LM: "MG", "MILIEU GAUCHE": "MG", "LEFT MIDFIELDER": "MG",
  MD: "MD", RM: "MD", "MILIEU DROIT": "MD", "RIGHT MIDFIELDER": "MD",
  MOC: "MOC", CAM: "MOC", "MILIEU OFFENSIF": "MOC", "ATTACKING MIDFIELDER": "MOC",
  AG: "AG", LW: "AG", "AILIER GAUCHE": "AG", "LEFT WINGER": "AG",
  BU: "BU", ST: "BU", ATT: "BU", "AVANT-CENTRE": "BU", ATTAQUANT: "BU", STRIKER: "BU",
  AD: "AD", RW: "AD", "AILIER DROIT": "AD", "RIGHT WINGER": "AD",
  SA: "SA", SS: "SA", "SECOND ATTAQUANT": "SA", "SECOND STRIKER": "SA"
};

const POSITION_PATTERN = /\b(DÉFENSEUR CENTRAL GAUCHE|DÉFENSEUR CENTRAL DROIT|MILIEU CENTRAL GAUCHE|MILIEU CENTRAL DROIT|DÉFENSEUR GAUCHE|DÉFENSEUR DROIT|ARRIÈRE GAUCHE|ARRIÈRE DROIT|MILIEU DÉFENSIF|MILIEU OFFENSIF|MILIEU GAUCHE|MILIEU DROIT|AVANT-CENTRE|SECOND ATTAQUANT|LEFT CENTRAL MIDFIELDER|RIGHT CENTRAL MIDFIELDER|DEFENSIVE MIDFIELDER|ATTACKING MIDFIELDER|LEFT CENTRE BACK|RIGHT CENTRE BACK|LEFT MIDFIELDER|RIGHT MIDFIELDER|LEFT WINGER|RIGHT WINGER|GOALKEEPER|LEFT BACK|RIGHT BACK|GARDIEN|ATTAQUANT|STRIKER|DCG|DCD|MDC|MCG|MCD|MOC|GB|GK|DG|DD|LB|LCB|RCB|RB|CDM|LCM|RCM|MG|MD|LM|RM|CAM|AG|LW|BU|ST|ATT|AD|RW|SA|SS)\b/i;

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

    const formationMatch = line.match(/\b(\d{1,2}(?:-\d{1,2}){2,3})\b/);
    if (formationMatch && !formation) formation = formationMatch[1];

    if (/\b(remplaçants?|remplacants?|substitutes?|bench|sur le banc|banc)\b/i.test(line)) {
      currentRole = "substitute";
      continue;
    }
    if (/\b(titulaires?|onze de départ|onze de depart|starting\s*xi|starting lineup|composition de départ|composition de depart)\b/i.test(line)) {
      currentRole = "starter";
      continue;
    }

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
    const hasPlayerMarker = Boolean(leadingNumber || inlineNumber || positionMatch);
    let position = "";
    if (positionMatch) {
      position = POSITION_ALIASES[positionMatch[1].toUpperCase()] ?? "";
      candidate = candidate.replace(positionMatch[0], " ");
    }
    if (!hasPlayerMarker && candidate.split(/\s+/).length > 4) continue;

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
