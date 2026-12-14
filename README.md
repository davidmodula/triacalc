# Triacalc (PWA)

Application Web Progressive (PWA) hors-ligne pour calculer les triangles rectangles et quelconques, les pentes (`%`, ratio `H:V` / `V:H`, toiture `/12`, chute `mm/m`, `cm/m`, `po/pi`), les conversions multi-unités (métrique + impérial fractionnaire au `1/8"`, `1/16"` ou `1/32"`) et les élévations de terrain.

## Saisie impériale (pi-po)

| Saisie | Lu comme |
| --- | --- |
| `14' 6 3/8"`, `14'6 3/8`, `14'-6 3/8"`, `14' - 6"` | 14 pi 6 3/8 po (le trait d'union est un séparateur) |
| `14 6 3/8`, `14 6` | 14 pi 6 3/8 po, 14 pi 6 po (pouces < 12) |
| `6 3/8`, `6-3/8`, `3/4`, `3/4"` | pouces (une fraction désigne toujours des pouces) |
| `14''` (deux apostrophes) | 14 po |
| `14,5` ou `14.5` | 14,5 pi |
| `1 250` | refusé (ambigu) plutôt que mal interprété |

Les guillemets typographiques d'iOS (`’ ” ‘ “`) sont acceptés. Un aperçu (« 14' 6 3/8" = 4,4291 m ») s'affiche sous le champ actif.

## Comportements importants

- **Changer une unité convertit la valeur** (côté, préréglage m/pi/pi-po, unité de chute, unité d'angle, notation H:V/V:H). La valeur exacte est conservée en mémoire, même si le texte affiché est arrondi.
- **Trop de données** : la saisie la plus ancienne est libérée automatiquement, avec un message.
- **Saisies sauvegardées** en continu : rien n'est perdu si le téléphone ferme l'app en arrière-plan.
- **Mises à jour** : un bandeau « Nouvelle version disponible — Recharger » apparaît ; la mise à jour n'est jamais imposée en pleine saisie.

## Déploiement (GitHub + Vercel)

1. Pousser le dépôt sur GitHub.
2. Vercel : *Add New Project* → dépôt `triacalc` → preset **Vite**, build `npm run build`, sortie `dist`.
3. Sur téléphone : ouvrir l'URL dans Chrome (Android) ou Safari (iOS) → **Installer / Ajouter à l'écran d'accueil**.

## Développement

```bash
npm install
npm run dev      # serveur local
npm test         # tests Vitest (géométrie, unités, conversions)
npm run build    # compilation de production
npm run preview  # tester le build (service worker actif)
```
