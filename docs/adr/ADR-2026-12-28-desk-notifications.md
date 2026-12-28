# ADR: Browser notifications on the Desk while a Desk tab is open

- Status: Accepted
- Date: 2026-12-28
- Decided by: Signor1, 2026-12-28

## In plain words

An auction runs for a day: orders close at 14:00 UTC, rates are revealed until 18:00 UTC, and the auction clears at 18:00 UTC. A loan then has a deadline to repay, and a lender has a day to redeem. Today a user has to keep checking the Desk to know when any of this happens. With this change, a user can switch on browser notifications from the Desk. While any Desk tab is open, even in the background, the browser shows a short notice when something happens to that user's orders, loans or claims, such as "Auction 23 cleared at 5.00%. Your order was matched." Nothing is sent to a server and nothing changes for users who leave it off. Alerts while the browser is closed are a separate, later decision.

## Context

- [ADR-2026-12-26-desk](ADR-2026-12-26-desk.md) decision 3: Desk queries poll only where values move, "never in a hidden tab". Decision 5: a `sonner` toast per transaction, shown only on the page. Decision 7: a manual-reveal order loses its bond if its owner misses the reveal window, and the Desk "reminds the account when its reveal window opens", which today only works while the user is looking at the page.
- The maintainer asked on 28 Dec 2026, while testing two accounts on Testnet, for in-browser notifications of auctions, phases and stages, and chose the open-tab level first.
- Everything a notice needs is already read by the Desk: the account's orders and their status (`GET /v1/accounts/{address}`), each auction's `commitEnd`, `revealEnd` and status (`GET /v1/auctions/{id}`), loans from the chain (`readLoans`), and open sales (`GET /v1/sales`).

## References read

| Source (file and function, or document section)                                                                                                                                                 | What we adopt                                                                                                                           | What we change and why                                                                                                     |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| MDN, Notifications API: "Request notification permission on user gesture"                                                                                                                       | Permission is asked only when the user presses the Desk's "Turn on" button, never on page load                                          | None                                                                                                                       |
| MDN, `Notification()` constructor: it "throws a TypeError when called in nearly all mobile browsers"; use `ServiceWorkerRegistration.showNotification()`                                        | Notices are shown through a service worker registration, so they also work in mobile browsers that allow notifications                  | The service worker only shows notices and opens the Desk when one is clicked; it caches nothing and takes no push messages |
| MDN, `setTimeout`, "Timeouts in inactive tabs": Chrome checks timers in a tab hidden for over 5 minutes once per minute; Firefox for Android allows one every 15 minutes and may unload the tab | A background check every 60 seconds, which is what a hidden tab gets anyway                                                             | The Desk says that a notice can arrive up to a minute late, and that a phone may stop checking a background tab            |
| MDN, Web Locks API (`navigator.locks.request`)                                                                                                                                                  | One lock per account around "check whether this notice was shown, then show it", so two open Desk tabs never show the same notice twice | None                                                                                                                       |
| WebKit blog, "Web Push for Web Apps on iOS and iPadOS" (iOS and iPadOS 16.4): notifications are for web apps added to the Home Screen, and permission is asked from a direct user action        | The iPhone limit stated where the switch is                                                                                             | None                                                                                                                       |
| `features/desk/tx/useTransaction.ts`, `TxToast.tsx` (decision 5 of the Desk ADR)                                                                                                                | The transaction toast and its wording                                                                                                   | When the tab is hidden, a transaction that confirms or fails also raises a notice                                          |
| `features/desk/Positions.tsx` queries, `lib/history.ts` (`account`, `auction`, `sales`)                                                                                                         | The same reads and query keys                                                                                                           | One extra watcher query keeps running in a hidden tab, only for an account that switched notices on                        |

## Options

1. **No notifications; the Positions page's countdown stays the only signal.** Nothing to build, but a manual-reveal user can still lose a bond by missing a window they cannot see.
2. **Open-tab notifications, worked out in the browser from data the Desk already reads.** No server change, no new data leaves the browser. It stops when every Desk tab is closed.
3. **Push notifications through the API and the keeper,** which reach a closed browser. The API stores push subscriptions and keys, and the keeper sends. Far more to build and secure; it can follow on top of option 2's wording and events.

## Decision

Option 2.

1. **Switching it on:** a "Browser notifications" switch in the account menu, and a card on Positions ("Get a notice when your auctions move") with a **Turn on** button, shown until the user turns it on or dismisses it. Pressing it asks the browser for permission. The choice is kept per account in the browser. The Desk shows each state plainly: not supported by this browser, off, on, or blocked in the browser's site settings (with how to unblock).
2. **What raises a notice,** each worked out by a pure function from the previous and the current reading (and the clock, for deadlines):
   - your order's rate was revealed (automatic reveal);
   - a manual-reveal order's reveal window opened, and when one hour is left in it while the order is still sealed;
   - the auction cleared, with the clearing rate and whether your order was matched, part matched or refunded; or it failed and everything was returned;
   - a loan's repayment deadline is 24 hours away, and 1 hour away;
   - a lender's claims can be redeemed;
   - a sale started on your collateral;
   - a transaction you sent confirmed or failed while the tab was hidden.
3. **Wording:** each notice names the auction or loan and the event, and opens the matching Desk page when clicked. It carries no amounts and no addresses, because notices can show on a locked or shared screen.
4. **Checking:** while the switch is on, one watcher query reads the account every 60 seconds, also in a hidden tab (`refetchIntervalInBackground` on this query only). Every other Desk query keeps decision 3 of the Desk ADR unchanged. With the switch off, nothing new runs.
5. **No repeats:** each notice has a key (account, event, auction or loan); the keys already shown are kept in the browser per account, checked and written under one Web Lock, and also used as the notice's `tag`. Opening the Desk after a gap does not replay old events: only events that happened since the last reading, and deadlines still ahead, raise a notice.
6. **Service worker:** one small file, `apps/web/public/desk-sw.js`, registered only after the user turns notices on. It handles the notice click (focus a Desk tab, or open the page) and nothing else.
7. **On the page,** the same events also appear as `sonner` toasts when the tab is visible, so a user with notices off still sees them while looking.

## Consequences

- No new dependency and no server change. One new public file, the service worker.
- A notice can be up to about a minute late in a background tab, and a phone can stop checking a background tab altogether; the Desk says so where the switch is. Safari on iPhone shows web notifications only for a site added to the Home Screen, so most iPhone users get the on-page toasts only.
- Tests: the event function for every event, including no replay after a gap and nothing for an account with no orders; the repeat guard across two tabs; each permission state on screen; a Playwright run with notifications granted that checks the right notices are shown, and none are shown with the switch off.
- Docs: the Desk docs page, the README's list of what works, the tour and the design spec change with it.

## Open items

- How each browser treats a service worker's notices in a tab the browser has discarded is checked on Chrome, Firefox and Safari at build time and recorded here.
