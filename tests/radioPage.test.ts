import { describe, it, expect } from 'vitest';
import { radioPage } from '../api/_lib/radioPage';

const reco = { url: 'https://open.spotify.com/episode/abc', platform: 'spotify', kind: 'podcast', title: 'Un épisode inventé', show: 'Une émission', thumbnail: 'https://img.example.com/a.jpg', comment: 'Premier paragraphe.\n\nSecond <b>paragraphe</b>.', authorName: 'Christian Kamdem' };

describe('Page publique d’une reco Radio CK (/r/ID)', () => {
  it('titre, émission, bouton vers la plateforme, avis de Christian, aperçu', () => {
    const h = radioPage('https://ck-money.vercel.app', 'r1', reco);
    expect(h).toContain('<h1>Un épisode inventé</h1>');
    expect(h).toContain('Écouter sur Spotify');
    expect(h).toContain('Pourquoi Christian le recommande');
    expect(h).toContain('<p>Premier paragraphe.</p>');
    expect(h).toContain('og:image" content="https://img.example.com/a.jpg"');
    expect(h).toContain('href="/?radio=r1"');
    expect(h).not.toContain('<b>paragraphe'); // le texte est échappé
  });
  it('reco disparue : page propre, sans lien', () => {
    const h = radioPage('https://ck-money.vercel.app', 'x', null);
    expect(h).toContain('Recommandation introuvable');
    expect(h).not.toContain('class="listen"');
  });
});
