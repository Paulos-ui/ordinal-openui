# Release checklist

- [ ] `npm test`, `npm run typecheck`, `npm run lint`, `npm run build` pass
- [ ] Each question type sets the right screen: temporal, comparison, inference, null
- [ ] No secrets tracked: `git ls-files | grep -i env` shows only `.env.example` files
- [ ] `.claude/`, `CLAUDE.md` and `AGENTS.md` are not tracked
- [ ] Vercel env has `ANTHROPIC_API_KEY`; live link tested after deploy
- [ ] Demo video (~1 min): a question burns into a page, the proof sheet, the OpenUI Lang toggle, a follow-up lead
- [ ] Buildathon entry saved: name, one-liner, Application track, repo link, video
- [ ] Public post on X tagging @openuidev with the link, before Dec 20 11:59 PM PT
