# Browser sessions and cookies

Treat signed-in data as reachable only after verifying that the widget request carries an authorized session for the installed web app. L1 cannot inspect the L2 page's `localStorage` or `sessionStorage`, and signing in on a desktop browser, the phone's ordinary browser or another app does not establish the installed app's session.

- Keep the widget endpoint and the L2 route within the installed web app. Use the app's existing HTTPS session and normal server-side authorization to retrieve private data. Keep the installed app's launch identity stable across updates.
- Test with and without the installed app's session. If it is missing or expired, serve a valid signed-out or unavailable HTMLLite fragment. The card should open a useful L2 route where the wearer can sign in. Do not make L1 depend on a redirect to a full login page.
- Do not put credentials in URLs, logs or markup. Do not cache personalized cards in a shared CDN or browser cache; send an appropriate private/no-store policy and test signed-out behavior after a session expires.
- If the target build cannot provide the needed session, use a safe public or static answer or omit the widget. Do not work around unavailable session support by exposing personal data.
