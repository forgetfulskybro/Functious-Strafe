const require = process.getBuiltinModule('node:module').createRequire(import.meta.url);

const { Router } = require('express');
const { makeRequireApiKey } = require('../middleware.js');

const STRAFE_API = process.env.STRAFE_API_URL || 'https://app.strafe.chat/api';

function oauthRouter(_client, apiKey) {
  const router = Router();
  const requireApiKey = makeRequireApiKey(apiKey);

  router.post('/exchange', requireApiKey, async (req, res) => {
    const { code } = req.body;
    if (!code || typeof code !== 'string') {
      return res.status(400).json({ error: 'Missing code' });
    }

    const redirectUri = process.env.STRAFE_REDIRECT_URI;
    const clientId = process.env.STRAFE_CLIENT_ID || process.env.BOTID;
    const clientSecret = process.env.STRAFE_CLIENT_SECRET;
    const basic = Buffer.from(
      `${encodeURIComponent(clientId)}:${encodeURIComponent(clientSecret)}`
    ).toString('base64');

    try {
      const body = new URLSearchParams();
      body.set('grant_type', 'authorization_code');
      body.set('code', code);
      body.set('redirect_uri', redirectUri);

      const tokenRes = await fetch(`${STRAFE_API}/oauth2/token`, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${basic}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body,
      });

      if (!tokenRes.ok) {
        const text = await tokenRes.text();
        console.error('[API] OAuth exchange failed:', tokenRes.status, text);
        return res.status(502).json({
          error: 'Token exchange failed',
          status: tokenRes.status,
          detail: text,
        });
      }

      const { access_token } = await tokenRes.json();

      const [userRes, spacesRes] = await Promise.all([
        fetch(`${STRAFE_API}/users/@me`, {
          headers: { Authorization: `Bearer ${access_token}` },
        }),
        fetch(`${STRAFE_API}/users/@me/spaces`, {
          headers: { Authorization: `Bearer ${access_token}` },
        }),
      ]);

      if (!userRes.ok) {
        return res.status(502).json({ error: 'Failed to fetch user' });
      }

      const user = await userRes.json();
      const spaces = spacesRes.ok ? await spacesRes.json() : [];

      return res.json({ accessToken: access_token, user, guilds: spaces });
    } catch (err) {
      console.error('[API] OAuth exchange error:', err);
      return res.status(500).json({ error: 'Internal server error' });
    }
  });

  return router;
}

export default oauthRouter;
