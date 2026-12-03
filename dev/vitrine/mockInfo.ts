// Données inventées pour la vitrine (format « L'actu en 3 points », 03/12)
const day = (n: number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(Date.now() - n * 86_400_000));
const src = (a: string, b: string) => [{ name: a, url: 'https://example.com/1' }, { name: b, url: 'https://example.com/2' }];
const item = (scope: 'cameroun' | 'afrique' | 'monde', title: string) => ({ scope, title, why: '', zones: [],
  brief: `Une phrase inventée qui résume le sujet ${scope}.`, keep: `Ce qu'il faut retenir, inventé pour la vitrine (${scope}).`,
  summary: "Premier paragraphe inventé : ce qui s'est passé, où et quand.\nDeuxième paragraphe inventé, un peu plus long, pour voir la mise en page : pourquoi ça compte et ce qui va suivre.",
  sources: src('Média A', 'Média B') });
export const listInfo = async () => [0, 1, 2].map(n => ({ date: day(n), items: [
  item('cameroun', 'Sujet camerounais inventé pour la vitrine'),
  item('afrique', 'Sujet africain inventé, avec un titre un peu plus long pour voir le retour à la ligne'),
  item('monde', 'Sujet mondial inventé pour la vitrine'),
] }));
