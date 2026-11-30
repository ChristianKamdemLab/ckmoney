import { RadioItem } from '../../utils/radio';
const author = new URLSearchParams(location.search).get('v')?.includes('author') ?? false;
let items: RadioItem[] = [
  { id: 'r1', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', platform: 'youtube', kind: 'video', embedUrl: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ', title: 'Comment la diaspora finance le continent : le vrai poids des transferts', show: 'Le Débrief Éco', thumbnail: 'https://img.example.com/video.jpg', comment: 'Un commentaire inventé pour la vitrine.', publishedAt: new Date(Date.now() - 3 * 3600_000).toISOString(), by: 'Christian', reactions: { '🔥': 3, '🤯': 1 }, myReaction: '🔥', commentCount: 2 },
  { id: 'r2', url: 'https://open.spotify.com/episode/4rOoJ6Egrf8K2IrywzwOMk', platform: 'spotify', kind: 'podcast', embedUrl: 'https://open.spotify.com/embed/episode/4rOoJ6Egrf8K2IrywzwOMk', title: "L'IA va-t-elle remplacer les auteurs ?", show: 'Génération Do It Yourself', thumbnail: 'https://img.example.com/carre.jpg', comment: 'Un autre commentaire inventé.', publishedAt: new Date(Date.now() - 5 * 86400_000).toISOString(), by: 'Christian', reactions: {}, myReaction: null, commentCount: 0 },
];
const ago = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();
const comments = [
  { id: 'c1', name: 'Membre 1', text: 'Le passage sur les transferts d’argent, incroyable.', at: ago(5), mine: false, canDelete: false, likes: 3, liked: true },
  { id: 'c2', name: 'Membre 2', text: 'Grave, @Christian tu as d’autres épisodes comme ça ?', at: ago(4), mine: false, canDelete: false, likes: 0, liked: false, parentId: 'c1', mentions: [{ uid: 'chris', name: 'Christian' }] },
  { id: 'c3', name: 'Toi', text: 'Je le fais écouter à ma sœur.', at: ago(2), mine: true, canDelete: true, likes: 1, liked: false },
];
export const listRadio = async () => ({ items, author });
export const getRadio = async (id: string) => ({ item: items.find(i => i.id === id)!, comments: id === 'r1' ? comments : [] });
export const previewRadio = async (url: string) => ({ platform: 'youtube', kind: 'video', url, title: 'Titre lu automatiquement', show: 'Une chaîne', thumbnail: '', embedUrl: '' });
export const saveRadio = async () => ({ id: 'r1', notified: 3 });
export const deleteRadio = async () => ({});
export const reactRadio = async (id: string, emoji: string | null) => { const i = items.find(x => x.id === id)!; return { ...i, myReaction: emoji }; };
export const commentRadio = async (_id: string, text: string) => ({ id: 'c' + Date.now(), name: 'Toi', text, at: new Date().toISOString(), mine: true, canDelete: true, likes: 0, liked: false });
export const likeRadioComment = async () => ({ likes: 4, liked: true });
export const deleteRadioComment = async () => ({});

export const radioMembers = async () => [{ uid: 'chris', name: 'Christian' }, { uid: 'i', name: 'Inès' }, { uid: 'y', name: 'Yann' }];
