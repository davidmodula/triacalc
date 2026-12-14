# Triacalc (PWA)

Application Web Progressive (PWA) hors-ligne pour calculer les triangles rectangles et quelconques, les pentes (`%`, ratio `H:V`, toiture `/12`, chute `mm/m` et `po/pi`), les conversions multi-unités (métrique + impérial fractionnaire `1/16"`) et les élévations de terrain.

## Déploiement rapide sur GitHub + Vercel

1. **Créer un dépôt sur GitHub** (ex. `triacalc`).
2. **Importer les fichiers** de ce dossier à la racine du dépôt GitHub (via GitHub Desktop, `git push`, ou téléversement direct).
3. **Connecter le dépôt à Vercel** (`vercel.com` -> *Add New Project* -> sélectionner `triacalc`).
   - Framework Preset détecté automatiquement : **Vite**
   - Build Command : `npm run build`
   - Output Directory : `dist`
4. **Installer sur téléphone** : ouvre l'URL Vercel dans Chrome (Android) ou Safari (iOS), puis sélectionne **Ajouter à l'écran d'accueil / Installer l'application**. L'app fonctionnera ensuite 100 % hors-ligne.

## Développement local

```bash
npm install
npm run dev
```

## Compilation de production

```bash
npm run build
npm run preview
```
