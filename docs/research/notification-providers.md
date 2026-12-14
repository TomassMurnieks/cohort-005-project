# Research: notification providers vs. home-grown in-app feed

Answers [#3](https://github.com/TomassMurnieks/cohort-005-project/issues/3) (parent map [#1](https://github.com/TomassMurnieks/cohort-005-project/issues/1)). This file lays out the facts only. The decision belongs to the grilling ticket [#5](https://github.com/TomassMurnieks/cohort-005-project/issues/5).

Sources were read on 2026-12-14. Pricing pages change often, so check the figures again before deciding. Where a vendor's docs are silent on a point, this file says "not documented" and does not guess.

## Local fit: what Cadence already has

- **Stack**: `react-router` / `@react-router/node` **8.3.0** in framework mode with SSR. The ticket and map say "v7", but `package.json` pins 8.3.0. `better-sqlite3` + `drizzle-orm` 0.45 (`package.json`).
- **Database**: a single SQLite file (`data.db`), opened lazily in WAL mode with `foreign_keys = ON` (`app/db/index.ts`). ADR 0006 ("Keep all data in one SQLite file, reached through Drizzle") explains why: one server process, synchronous queries, and no networked database. A consequence it records: *"the app cannot run on more than one machine against the same data."* ADR 0006 is on local `main` but not yet on `origin/main`.
- **Identity**: no real auth. A cookie session holds a numeric `userId`, which the DevUI panel switches (`app/lib/session.ts`). `users` has `id` (integer), `name`, `email` (unique), `role`, and `avatarUrl` (`app/db/schema.ts`). A provider would need the user `id` (and optionally `email`/`name`) mirrored into it, plus a server-signed token or hash for its client widget (see below).
- **Layout**: `app/routes/layout.app.tsx` has a `loader` that already loads the current user, their team-admin status, and course progress for the `Sidebar`. A bell with an unread count fits naturally in that loader's return value.
- **Revalidation**: in framework mode with SSR, *"route loaders are automatically revalidated after all navigations and form submissions"* ([React Router: route module, shouldRevalidate](https://reactrouter.com/start/framework/route-module#shouldrevalidate)). So an unread count computed in the layout loader refreshes on every navigation for free, with no socket.
- **Trigger points**: `comments` (lesson, user, `parentId` one level deep, `deletedAt` soft delete) is the source of the Instructor events. Comment create actions are where a notification row or a provider trigger call would go.
- **Existing "fake channel" precedent**: refund emails are built as `{ to, subject, body }` objects in `app/lib/refunds.server.ts`. On local `main`, a pruned ADR (0010) recorded that they went to the server log. There is no email provider in the app today.

## Comparison

| | **Knock** | **Novu Cloud** | **Novu self-hosted (Community)** | **MagicBell** | **Home-grown SQLite table** |
|---|---|---|---|---|---|
| React feed/inbox UI | `@knocklabs/react`: `KnockProvider`, `KnockFeedProvider`, `NotificationIconButton`, `NotificationFeedPopover`, `NotificationFeed`, `NotificationCell` [K1] | `@novu/react`: `<Inbox />` with `Bell`, `Notifications`, `InboxContent`, `Preferences`. Needs React 18 or later; 19 supported [N1] | Same components as Cloud [N4] | `@magicbell/react`: `ContextProvider`, `Inbox`, `FloatingInbox`, `InboxButton` [M1] | Build it ourselves: a bell in `Sidebar` plus a dropdown or route. shadcn/Radix are already installed |
| Headless / custom UI | JS SDK `@knocklabs/client`, plus headless primitives [K1][K2] | `@novu/js` [N1] | same | JS client; Preact, Svelte, and Web Components variants [M0] | n/a, it's all ours |
| Server trigger | `POST /v1/workflows/{key}/trigger` with `recipients`, `actor`, `data`, `tenant`, `cancellation_key` [K3] | `@novu/api` `novu.trigger({ workflowId, to, payload, transactionId })`, up to 100 recipients [N2] | same API, own host [N3] | `POST /v2/broadcasts` with `recipients` (1–1000, by `external_id`/`email`), Project JWT [M3] | `db.insert(notifications)` in the same action, inside the same SQLite transaction as the comment |
| Delivery | async workflow run (returns `workflow_run_id`) [K3] | async workflow run [N2] | async; needs a worker plus Redis queues [N3] | async broadcast → per-user notifications [M3] | synchronous and atomic with the triggering write |
| Real-time | WebSockets, managed. Needs a CSP change; option to auto-disconnect inactive tabs [K1][K2] | "real time" counts; transport not documented on the overview page. Production socket needs the HMAC hash [N1][N5] | separate WS service you run [N3] | "persistent connection" [M2]; API schema mentions Ably [M3] | none by default: the count refreshes on navigation/action through loader revalidation. Push would need an SSE resource route. A single process (ADR 0006) means in-memory fan-out would work |
| State model | engagement: `seen_at`, `read_at`, `interacted_at`, `link_clicked_at`, `archived_at`; open marks seen by default; badge can count unseen or unread [K1][K4] | read/unread, snooze; archive not on the overview page [N1] | snooze is **Cloud-only** [N4] | `read_at`, `seen_at`, archived (no field named) [M1][M4] | whatever columns we choose (e.g. `readAt`, `archivedAt`) |
| User identity sync | inline upsert of recipient objects at trigger time ("lazy recipient creation"), or `PUT /v1/users/{id}` [K5] | `to` may be a subscriber object; inline creation is documented for `actor`, not explicitly for `to` [N2] | same | user record by `external_id`/`email`; "Save a user" endpoint; implicit creation not documented [M3] | none: `notifications.userId` is a foreign key to `users.id` |
| Client auth in production | public key plus an RS256 JWT (`sub` = user id) signed server-side with `KNOCK_SIGNING_KEY` ("enhanced security mode"). Off by default, so anyone with the feed id can read it [K1][K2] | HMAC-SHA256 of `subscriberId` with the secret key → `subscriberHash`. Inbox won't load without it once enabled [N5] | same | HS256 user JWT signed with the project Secret Key, with `user_external_id`/`user_email` claims [M5] | the existing cookie session, no extra token |
| SSR fit | client widget; no SSR guidance in the docs [K1] | Next.js/React quickstarts only; React Router/SSR not mentioned [N1] | same | not documented | the count and the list come from loaders, so they're in the first HTML paint |
| Pricing at small scale | Free: 10,000 messages/mo, feed included. Starter $250/mo for 50k, then $0.005 per message. One in-app plus one email = 2 messages [P1] | Free: 10K workflow runs/mo, 24h activity retention. Pro $30/mo for 30K, then $1.20/1K. Team $250 [P2] | free (Community). You pay for infra: MongoDB, Redis (AOF), API/worker/WS services, object storage [N3] | Builder free: 1,000 deliveries/mo. Startup $249/mo for 50k, then $0.0025 [P3] | $0 beyond the existing server |
| Self-hosting | no | Enterprise self-host only (sales) [P2] | yes; 1 team member, no SSO/RBAC, no snooze, "infrastructure dependent" limits [N4] | not offered on the pricing page [P3] | inherently |
| Lock-in | workflows, templates, and message state live in Knock. The UI is tied to `@knocklabs/react` | same pattern with Novu | open-source code, but you run a stack much bigger than Cadence | same pattern with MagicBell | none. Data is in `data.db` with our schema |
| Email/push later without re-platforming | yes: multi-channel workflows; each channel delivery is billed as a message [P1] | yes: workflows are multi-channel [N2] | yes | yes: in-app, email, push, etc. are delivery channels [P3] | needs work: add an email provider and our own fan-out/preferences logic. The `notifications` table can stay the in-app source of truth |

## Takeaways (facts, not a decision)

1. **Every provider is client-rendered and token-gated.** Each needs a server-signed credential (Knock JWT, Novu HMAC, MagicBell JWT) in the layout loader, and a client widget that paints after hydration. None documents React Router SSR. A home-grown count comes for free in the existing `layout.app.tsx` loader.
2. **Real time is what the providers actually add.** Each ships a managed socket. A home-grown table gets refresh-on-navigate from loader revalidation at no cost. Live push would mean writing an SSE route. ADR 0006's single process makes that simple (in-memory fan-out), but it is code we'd own.
3. **Atomicity differs.** A home-grown insert can share the SQLite transaction with the comment write. A provider trigger is a network call after the commit: it can fail or be retried separately. Novu's `Idempotency-Key` header is opt-in per organisation (contact support). Knock's trigger page doesn't document one.
4. **Identity sync is light for Knock** (inline upsert at trigger time) and less clear-cut for Novu and MagicBell (inline creation not explicitly documented for recipients).
5. **Free tiers cover a course platform's in-app volume**, except MagicBell's 1,000 deliveries/mo. Paid tiers start at $30 (Novu Pro) or around $250 (Knock Starter, MagicBell Startup, Novu Team). Adding email later roughly doubles metered usage on Knock.
6. **Self-hosted Novu is out of proportion with ADR 0006.** It needs MongoDB, Redis, separate API, worker, and WS services, and object storage, against an app whose ADR rejects even Postgres as "a second service to run."
7. **Stale targets and retention** (from the map's "not yet specified") are handled by us in every option. No provider's docs we read describe deleting or invalidating a notification when its source comment is soft-deleted, or a default retention period. Knock and MagicBell retention is not documented. Novu Free activity-feed retention is 24h, which is the activity log, not necessarily the Inbox contents.
8. **Later email/push is open in every option.** The providers do it out of the box. The home-grown path needs an email sender plus our own routing. Nothing in a `notifications` table blocks that.

## Sources

- [K1] Knock: React feed. https://docs.knock.app/in-app-ui/react/feed
- [K2] Knock: in-app UI overview. https://docs.knock.app/in-app-ui/overview ; security and authentication. https://docs.knock.app/in-app-ui/security-and-authentication
- [K3] Knock: trigger workflow API. https://docs.knock.app/api-reference/workflows/trigger
- [K4] Knock: message statuses. https://docs.knock.app/send-notifications/message-statuses
- [K5] Knock: identifying recipients. https://docs.knock.app/managing-recipients/identifying-recipients
- [P1] Knock pricing. https://knock.app/pricing
- [N1] Novu: Inbox overview. https://docs.novu.co/platform/inbox/overview
- [N2] Novu: trigger event (`@novu/api`). https://docs.novu.co/api-reference/events/trigger-event
- [N3] Novu: self-hosting overview. https://docs.novu.co/community/self-hosting-novu/overview
- [N4] Novu: self-hosted vs Novu Cloud. https://docs.novu.co/community/self-hosted-and-novu-cloud
- [N5] Novu: prepare Inbox for production (HMAC). https://docs.novu.co/platform/inbox/prepare-for-production
- [P2] Novu pricing. https://novu.co/pricing
- [M0] MagicBell docs index. https://www.magicbell.com/docs
- [M1] MagicBell: React library. https://www.magicbell.com/docs/libraries/magicbell-react
- [M2] MagicBell: in-app channel. https://www.magicbell.com/docs/channels/in_app
- [M3] MagicBell: API reference (broadcasts, users). https://www.magicbell.com/docs/api/reference
- [M4] MagicBell: notification primitive. https://www.magicbell.com/docs/primitive/notification
- [M5] MagicBell: user JWT authentication. https://www.magicbell.com/docs/api/authentication/user
- [P3] MagicBell pricing. https://www.magicbell.com/pricing
- React Router: route module / shouldRevalidate. https://reactrouter.com/start/framework/route-module#shouldrevalidate
- Local: `package.json`, `app/db/index.ts`, `app/db/schema.ts`, `app/lib/session.ts`, `app/routes/layout.app.tsx`, `app/lib/refunds.server.ts`. ADR 0006 is on local `main` (`docs/adr/0006-one-sqlite-file-through-drizzle.md`).
