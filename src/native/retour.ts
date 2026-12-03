/** Ce que fait le bouton retour du téléphone. */
export type ActionRetour = 'pause' | 'reprendre' | 'resultat' | 'titre' | 'quitter';

/**
 * Bouton retour : en pleine course il met en pause (jamais de sortie en plein saut), en pause il
 * fait repartir ; après une chute (même pendant l'arrêt sur image) il montre le résultat ; le résultat et les écrans du menu
 * (messagers, missions, défi, réglages) ramènent à l'accueil ; à l'accueil, on quitte l'appli.
 */
export function actionRetour(etat: string, ecran: string): ActionRetour {
  switch (etat) {
    case 'course':
      return 'pause';
    case 'pause':
      return 'reprendre';
    case 'chute':
    case 'relance':
      return 'resultat';
    case 'resultats':
      return 'titre';
    default:
      return ecran === 'titre' ? 'quitter' : 'titre';
  }
}
