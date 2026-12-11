# Le Comptoir — écrans (affichage dynamique multi-points de vente)

Système d'écrans repris de celui des Lumières, aux couleurs du Comptoir, avec un seul admin pour toutes les boutiques.
Vite + React 18 + TypeScript. Projet indépendant du site (`../index.html`) : déploiement Vercel séparé, dossier racine `ecrans`.

```bash
npm install
npm run dev      # développement (sans base : mode démonstration dans le navigateur)
npm run build    # build de production (dist/)
```

## Pages
- `/` : admin (code par défaut 2020, à changer dans Réglages).
- `/diffusion.html?e=<id>` : page à ouvrir sur chaque télé (lien et QR code dans l'admin). `/tv` : lien court, la télé choisit son écran.

## Points de vente
- **Points de vente** : une boutique = ses écrans + ses horaires de veille. Nom modifiable à tout moment. « Dupliquer » recrée une boutique avec les mêmes écrans.
- **Écrans** : rangés par point de vente.
- **Playlists** : *communes* (toutes les boutiques) ou *réservées* à une boutique.
- **Prix différents** : dans une playlist commune, chaque visuel peut avoir un visuel de remplacement par point de vente
  (`PlayItem.variants`). La structure reste unique ; seuls les visuels qui changent sont importés en plus.
- **Médiathèque** : partagée ; chaque visuel est rangé « Commun » ou dans une boutique. Supprimer un visuel efface aussi son fichier.

## Base
`supabase/schema.sql` (tables `lc_*`, fonction `lc_now`, stockage `lc-media`), puis `VITE_SUPABASE_URL` et `VITE_SUPABASE_KEY` dans Vercel.
