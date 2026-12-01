/** Nombre entier à la française, avec des espaces fines insécables remplacées par des espaces simples. */
export function fmt(n: number): string {
  return Math.floor(n).toLocaleString('fr-FR').replace(/[  ]/g, ' ');
}
