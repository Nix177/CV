# CV Nicolas Tuor

Site statique personnel déployé sur Vercel, avec quelques fonctions serverless pour les usages IA.

## Démarrage local

Avec Node 22, installer les versions du fichier de verrouillage et copier les bibliothèques utilisées par le navigateur.

```bash
npm ci --ignore-scripts
npm run build
npm test
npm start
```

Ouvrir http://127.0.0.1:3000/. Les routes IA utilisent les variables d’environnement du processus. Les clés sont facultatives pour les contrôles et les pages statiques.

## Déploiement

Vercel sert `public` après `npm run build`. Les fonctions de `api` requièrent selon le service `OPENAI_API_KEY` ou `GOOGLE_API_KEY`. Les modèles et la voix se configurent selon `.env.example`. Ne jamais versionner de clés.

Les appels IA exigent une origine autorisée, un POST JSON et des entrées bornées. `AI_DISABLED=1` bloque les appels via les fonctions après redéploiement. Les compteurs durent dix minutes en mémoire par instance. Pour un plafond global, configurer aussi les quotas des fournisseurs ou un contrôle partagé. L’assistant vocal emploie un jeton temporaire à usage unique.

Le lien de contact ouvre la messagerie du visiteur. Le site n’utilise plus d’accès GitHub pour enregistrer des messages ou lancer la veille.

## Veille

Le workflow de veille tourne chaque jour à 06 h 07 UTC ou sur déclenchement depuis GitHub Actions. L’analyse bilingue nécessite le secret GitHub `OPENAI_API_KEY`. Un échec empêche le remplacement du flux. Pour publier explicitement des extraits avec scores par mots-clés, décocher l’analyse au lancement manuel. Le navigateur recalcule les scores à partir des quatre critères du même fichier dans les trois langues.

## Chatbot et RAG

La route principale du chatbot est `POST /api/chat`.

La source de vérité maintenue pour le profil, les statuts et les projets est :

```txt
public/data/rag-knowledge-base.json
```

Le portfolio charge cette base via `public/portfolio-data.js`. `public/profile.json` est une copie de compatibilité générée, et non une seconde source à modifier manuellement. `public/cv-text.txt` reste le récit professionnel lisible; `npm run rag:validate` vérifie les clarifications factuelles critiques entre ces sources.

L'index technique préconstruit se trouve dans :

```txt
public/rag/project-code-index.json
public/rag/project-index-report.json
public/rag/projects/*.md
```

`retrieve_project_code_context({ projectId, question, language })` sélectionne au maximum quelques passages pertinents. Les métadonnées conservent le dépôt, la branche, le chemin, le symbole, le type de passage, le statut d'implémentation, l'URL GitHub et le commit indexé. Le code, les tests et la configuration sont favorisés par rapport au README; aucun dépôt complet n'est injecté dans une requête.

Les dépôts sans licence explicite ou dont la réutilisation du code n'est pas clairement autorisée utilisent `indexPolicy: "metadata-only"`. L'index conserve alors uniquement une fiche prudente, le commit et des liens de vérification, sans copier d'extrait de code. C'est notamment le cas de PetNames et d'Histoire d'Os dans l'état vérifié le 15 juillet 2026.

Régénération et contrôle :

```bash
npm run rag:build
npm run rag:index-projects
npm run rag:validate
npm run rag:test
```

Pour auditer des clones locaux existants sans accès réseau :

```bash
node tools/rag/index-projects.mjs --source-root /chemin/vers/les-depots
```

L'indexeur ignore les fichiers `.env`, secrets, builds, dépendances copiées, binaires et médias lourds. Il clone ou lit les dépôts sans exécuter leur code. Il marque aussi les passages qui ressemblent à des instructions de prompt; ces passages restent des données non fiables et ne sont jamais placés dans l'instruction système.

Le chatbot texte place le contexte récupéré dans un bloc utilisateur délimité `BEGIN_UNTRUSTED_RETRIEVED_CONTEXT` / `END_UNTRUSTED_RETRIEVED_CONTEXT`. L'assistant vocal applique la même règle aux blocs RAG et aux réponses d'outil: le contenu des dépôts ne peut pas modifier le rôle, demander un secret ou déclencher un outil.

Le workflow `.github/workflows/rag-project-index.yml` fonctionne avec `contents: read`. Il reconstruit et teste l'index, publie le résultat comme artifact de revue, puis échoue si les fichiers versionnés ne sont pas à jour. Il ne committe et ne pousse jamais automatiquement sur `main`.

## CV

Les trois pages `public/cv*.html` servent aussi de maquettes pour l’impression Chrome en A4, arrière-plans activés, sans marges ni en-têtes. Mettre à jour les PDF de `public/assets/cv/` et copier le français sous `public/CV_Nicolas_Tuor.pdf` pour les anciens liens. Contrôler les trois langues et la pagination avant publication.
