/**
 * Les jalons des toits (version 1.7) : des banderoles « par avion » tendues au-dessus du toit tous les
 * 100 m disent le chemin parcouru, comme les panneaux de distance des grands jeux de course. La première,
 * à 50 m, se voit dès le départ et se franchit vers la cinquième seconde. Le record du joueur est une
 * banderole rouge à couronne, plantée à sa meilleure distance : la franchir la déchire en confettis.
 * Fonctions pures, testées dans tests/unit/jalons.test.ts ; scene.ts les dessine, app.ts les franchit.
 */

/** Écart (m) entre deux banderoles de distance. */
export const JALON_PAS = 100;
/** Première banderole, toute proche : elle se franchit vers la cinquième seconde. */
export const PREMIER_JALON = 50;
/** En dessous de cette distance, le record n'a pas sa banderole (premières courses). */
export const RECORD_MIN = 60;
/** Une banderole de distance trop proche du record s'efface devant lui. */
const ECART_RECORD = 14;

export interface Jalon {
  z: number;
  record: boolean;
  texte: string;
}

const espace = (n: number) => String(Math.floor(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

/** Banderoles entre z0 (exclu) et z1 (inclus), de la plus proche à la plus lointaine. */
export function jalons(z0: number, z1: number, record: number): Jalon[] {
  const out: Jalon[] = [];
  const avecRecord = record >= RECORD_MIN;
  const zs: number[] = [];
  if (PREMIER_JALON > z0 && PREMIER_JALON <= z1) zs.push(PREMIER_JALON);
  for (let k = Math.floor(z0 / JALON_PAS) + 1; k * JALON_PAS <= z1; k++) zs.push(k * JALON_PAS);
  for (const z of zs) {
    if (avecRecord && Math.abs(z - record) < ECART_RECORD) continue;
    out.push({ z, record: false, texte: `${espace(z)} m` });
  }
  if (avecRecord && record > z0 && record <= z1) out.push({ z: record, record: true, texte: `Record ${espace(record)} m` });
  return out.sort((a, b) => a.z - b.z);
}

/** Banderoles franchies entre deux positions du messager (pour l'effet au passage). */
export function franchis(avant: number, apres: number, record: number): Jalon[] {
  return apres > avant ? jalons(avant, apres, record) : [];
}

/** Ondulation de la banderole (radians) : elle flotte, et claque plus fort juste après le passage. */
export function flotte(t: number, depuisPassage: number): number {
  const claque = depuisPassage >= 0 && depuisPassage < 0.6 ? (1 - depuisPassage / 0.6) * 0.5 : 0;
  return Math.sin(t * 3.1) * 0.06 + Math.sin(t * 7.3) * claque;
}
