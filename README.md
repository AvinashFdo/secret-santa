# Secret Santa card

Next.js (App Router, TypeScript) build of `design_handoff_secret_santa_card/`.

```bash
npm install
npm run dev
```

Open http://localhost:3000. It redirects to the demo link `/santa/demo`.

## Where things live

- `src/lib/assignment.ts` (server-only): the data layer, currently backed by mock data.
  - `getAssignmentForUser(token)` returns the employee's name, plus the recipient only if they have already revealed.
  - `revealAssignment(token, index)` locks the pick in (first pick wins) and returns the recipient.
  - Swap the real API or database calls in here. The reveal lock is an in-memory **placeholder**: it resets when the server restarts.
- `src/app/santa/[token]/actions.ts`: the `revealPick` Server Action. It is the only path that sends the recipient to a client that hasn't revealed yet.
- `src/components/secret-santa-card/useRevealGame.ts`: the game rules (open once, pick once, show the recipient after the crack animation and the server's answer).
- `src/components/santa-tree/`: the reusable 3D tree. It only renders and reports clicks; see `SantaTreeProps`.

To replay a pick, restart the dev server, or open a different link such as `/santa/another-token`.
