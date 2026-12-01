/**
 * Mots de fin de course, sans DOM : titre qui change d'une belle course à l'autre, phrase qui nomme
 * la performance, prochaine récompense (affichée en dernier), et raison d'une chute.
 */
import { CHARACTERS } from './characters';
import { fmt } from './format';
import { missionText, RANK_MAX, type MissionState } from './missions';
import type { Profile, RunReport } from './profile';
import type { EndCause, RunStats } from './run';

/** Titres d'une course qui a rapporté quelque chose : ils tournent d'une course à l'autre. */
export const TITRES_VICTOIRE = [
  'Quelle fugue !',
  'Les toits sont à toi',
  'Messager de haut vol',
  'Pied léger',
  'La Brume enrage',
  'Ombrelune applaudit',
  'Course de maître',
  'Vent dans le dos',
] as const;
export const TITRE_SOBRE = 'Course terminée';

/** Une course « gagnée » : record, mission accomplie, rang atteint ou défi réussi. */
export function estVictoire(rep: RunReport): boolean {
  return rep.nouveauRecord || rep.missionsFaites.length > 0 || rep.rangAtteint !== null || rep.defiReussi;
}

/** @param courses nombre de courses terminées (celle-ci comprise) : fait tourner les titres. */
export function titreFin(rep: RunReport, courses: number): string {
  if (!estVictoire(rep)) return TITRE_SOBRE;
  return TITRES_VICTOIRE[Math.abs(courses + rep.score) % TITRES_VICTOIRE.length] as string;
}

const pl = (n: number, un: string, plusieurs: string): string => `${fmt(n)} ${n > 1 ? plusieurs : un}`;

/** Une phrase qui nomme ce que le joueur vient de faire. */
export function phrasePerformance(s: RunStats, rep: RunReport): string {
  const m = `${fmt(s.distance)} m`;
  const esquives = pl(s.esquives, 'esquive', 'esquives');
  if (s.distance < 150) return `${m} seulement : la prochaine course ira plus loin.`;
  if (rep.nouveauRecord && rep.recordPrecedent > 0) return `Record battu de ${pl(rep.score - rep.recordPrecedent, 'point', 'points')} : ${m} et ${esquives}.`;
  if (rep.nouveauRecord) return `Premier record : ${m} sur les toits et ${esquives}.`;
  if (s.quartiers >= 2) return `${m} à travers ${s.quartiers} quartiers, ${esquives}.`;
  if (s.fugues > 0) return `${m}, ${pl(s.fugues, 'Fugue déclenchée', 'Fugues déclenchées')} et ${esquives}.`;
  if (s.trebuchements === 0) return `${m} sans un seul trébuchement, ${esquives}.`;
  return `${m} courus, ${esquives} et ${pl(s.plumes, 'plume ramassée', 'plumes ramassées')}.`;
}

/** La mission la plus proche du but, pour dire ce qu'il reste. */
function plusProche(ms: readonly MissionState[]): MissionState | undefined {
  return ms.filter((m) => !m.faite).sort((a, b) => b.progres / b.cible - a.progres / a.cible)[0];
}

/** Ce qui attend le joueur : toujours la dernière ligne de l'écran de fin. */
export function prochaineRecompense(p: Profile, rep: RunReport): string {
  if (p.rang < RANK_MAX) {
    const reste = p.missions.filter((m) => !m.faite).length;
    const rang = p.rang + 1;
    const cadeau = CHARACTERS.find((c) => c.rangRequis === rang && !p.owned.includes(c.id));
    const gain = cadeau ? `${cadeau.nom} rejoint tes messagers` : `score ×${rang + 1} et un sceau de cire`;
    if (rep.rangAtteint !== null) return `Nouvelles missions : au rang ${rang}, ${gain}.`;
    const cible = plusProche(p.missions);
    if (reste === 1 && cible) return `Plus qu'une mission pour le rang ${rang} : « ${missionText(cible)} ».`;
    return `Encore ${reste} missions pour le rang ${rang} : ${gain}.`;
  }
  if (!rep.nouveauRecord && p.meilleurScore > rep.score) return `Encore ${pl(p.meilleurScore - rep.score, 'point', 'points')} pour battre ton record.`;
  return 'Rang maximal : il ne reste que ton propre record à battre.';
}

/** Écran de chute : un titre court, et la règle qui a mis fin à la course. */
export const ECHECS: Record<EndCause, { titre: string; raison: string }> = {
  choc: { titre: 'Aïe, en plein dedans !', raison: 'Un obstacle pris de face arrête la course : saute, glisse dessous ou change de couloir.' },
  brume: { titre: 'La Brume t\'a rattrapé !', raison: 'Deux trébuchements trop rapprochés, et la Brume te rejoint.' },
  chute: { titre: 'Quelle chute !', raison: 'Un trou entre deux toits se franchit en sautant.' },
};

export function echec(cause: EndCause | null): { titre: string; raison: string } {
  return ECHECS[cause ?? 'choc'];
}
