/**
 * The daily game by email: one short game a day from the pit.world games network (pit.world/games).
 * A plain form that posts to pit.world, which sends a confirmation link first (newsletter source
 * games.pit.world). Works with JavaScript off; next.config.mjs allows pit.world in form-action.
 */
export const DAILY_GAME_SUBSCRIBE = "https://pit.world/subscribe";

export function DailyGameSignup() {
  return (
    <section className="rss-bar daily-game" aria-labelledby="daily-game-title">
      <div>
        <div className="rss-title" id="daily-game-title">Get the daily game by email</div>
        <div className="rss-copy">
          One short game a day from <a href="https://pit.world/games">pit.world games</a>. We send a confirmation link
          first; every game email has a one-click unsubscribe.
        </div>
      </div>
      <form className="daily-game-form" action={DAILY_GAME_SUBSCRIBE} method="post">
        <input type="email" name="email" placeholder="you@example.com" aria-label="Email address" autoComplete="email" maxLength={254} required />
        <input type="hidden" name="site" value="games.pit.world" />
        <input className="hp" name="website" type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" />
        <button className="btn btn-primary" type="submit">Send me the daily game</button>
      </form>
    </section>
  );
}
