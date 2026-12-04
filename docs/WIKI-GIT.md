# 📚 Wiki Git — Musée des Réussites

## 1. Branches
| Branche | Rôle |
|---|---|
| `main` | Version stable, celle qui est mise en ligne. On n'y pousse jamais directement. |
| `develop` | Intégration : toutes les fonctionnalités terminées y arrivent. |
| `feat/<sujet>` | Une nouvelle fonctionnalité (ex. `feat/camera-verticale`). |
| `fix/<sujet>` | Une correction de bug (ex. `fix/plafond`). |
| `docs/<sujet>` | Documentation uniquement. |

## 2. Démarrer
```bash
git clone <url-du-depot>
cd nuit-de-info
git switch develop
python -m http.server 8765   # puis ouvrir http://localhost:8765
```

## 3. Cycle de travail
```bash
git switch develop && git pull          # partir d'une base à jour
git switch -c feat/mon-sujet            # créer sa branche
# ... coder ...
git status                              # voir ce qui a changé
git add <fichiers>                      # préparer (éviter `git add .` à l'aveugle)
git commit -m "feat: ajoute la caméra verticale"
git push -u origin feat/mon-sujet       # publier la branche
```
Puis ouvrir une **Pull Request** `feat/mon-sujet → develop`, la faire relire, fusionner.
Pour une mise en ligne : PR `develop → main`.

## 4. Messages de commit (Conventional Commits)
`<type>: <description à l'impératif>`
- `feat:` nouvelle fonctionnalité · `fix:` correction · `perf:` performance
- `style:` CSS / mise en forme · `refactor:` réorganisation sans changement visible
- `docs:` documentation · `chore:` outillage, config

Exemples : `fix: découpe le plafond en dalles pour supprimer le clignotement`, `perf: réduit les calques 3D`.

## 5. Rester à jour / conflits
```bash
git switch feat/mon-sujet
git fetch origin
git merge origin/develop       # ou : git rebase origin/develop (branche non partagée)
```
En cas de conflit : ouvrir les fichiers marqués `<<<<<<< ======= >>>>>>>`, garder la bonne version, puis
`git add <fichier>` et `git commit` (ou `git rebase --continue`).

## 6. Annuler sans paniquer
| Besoin | Commande |
|---|---|
| Jeter les modifs d'un fichier non commité | `git restore <fichier>` |
| Retirer un fichier de l'index | `git restore --staged <fichier>` |
| Corriger le dernier commit (non poussé) | `git commit --amend` |
| Annuler un commit déjà poussé | `git revert <hash>` |
| Mettre de côté son travail | `git stash` puis `git stash pop` |
| Retrouver un commit « perdu » | `git reflog` |

⚠️ Pas de `git push --force` sur `main` ou `develop`.

## 7. Bonnes pratiques
- Petits commits, un sujet chacun ; tester dans le navigateur avant de pousser.
- Ne jamais commiter de secrets (`.env`, clés) — voir `.gitignore`.
- Relire son diff : `git diff --staged`.
- Taguer les versions publiées : `git tag v1.0.0 && git push --tags`.

## 8. Aide-mémoire
```bash
git log --oneline --graph --all   # historique visuel
git branch -a                     # toutes les branches
git diff                          # changements non indexés
git blame <fichier>               # qui a écrit quelle ligne
```
