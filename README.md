# Next Starship flight

A phone-first page for the next Starship flight: which checkpoints are already done, and what still has to happen.

```bash
npm install
npm test
npm run snapshot
npm run dev
```

`npm run snapshot` saves the latest flight record and X posts into `src/snapshot.json`. The running app refreshes them from `/api/flight`.
