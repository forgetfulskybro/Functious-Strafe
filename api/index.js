const require = process.getBuiltinModule('node:module').createRequire(import.meta.url);

const express = require('express');
const cors = require('cors');
const http = require('node:http');
const { WebSocketServer } = require('ws');

const reactionRolesRouter = require('./routes/reactionRoles.js').default;
const tempChannelsRouter = require('./routes/tempchannels.js').default;
const giveawaysRouter = require('./routes/giveaways.js').default;
const guildsRouter = require('./routes/guilds.js').default;
const eventsRouter = require('./routes/events.js').default;
const formsRouter = require('./routes/forms.js').default;
const oauthRouter = require('./routes/oauth.js').default;
const pollsRouter = require('./routes/polls.js').default;
const usersRouter = require('./routes/users.js').default;
const channelsRouter = require('./routes/channels.js').default;

function getBotStatus(client, apiPrefix = '') {
  return {
    ok: true,
    online: client.isReady ? client.isReady() : false,
    uptime: process.uptime(),
    spaces: client.spaces?.cache?.size ?? 0,
    bot: 'strafe',
    prefix: apiPrefix || '/',
    timestamp: Date.now(),
  };
}

export default function createApiServer(client) {
  const app = express();
  const port =
    Number(process.env.API_PORT) || Number(process.env.PORT) || 4001;
  const apiKey = process.env.API_KEY;
  const allowedOrigin = process.env.WEBSITE_URL || 'http://localhost:3000';

  app.use(express.json({ limit: '10mb' }));
  app.use(
    cors({
      origin: allowedOrigin,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    })
  );

  const routers = [
    ['/api/oauth', oauthRouter(client, apiKey)],
    ['/api/guilds', guildsRouter(client, apiKey)],
    ['/api/guilds/:guildId/events', eventsRouter(client, apiKey)],
    ['/api/guilds/:guildId/forms', formsRouter(client, apiKey)],
    ['/api/guilds/:guildId/polls', pollsRouter(client, apiKey)],
    ['/api/guilds/:guildId/giveaways', giveawaysRouter(client, apiKey)],
    ['/api/guilds/:guildId/tempchannels', tempChannelsRouter(client, apiKey)],
    ['/api/guilds/:guildId/reactionroles', reactionRolesRouter(client, apiKey)],
    ['/api/users', usersRouter(client, apiKey)],
    ['/api/channels', channelsRouter(client, apiKey)],
  ];

  const apiPrefix = (process.env.API_PREFIX ?? '/strafe').replace(/\/+$/, '');
  const bases = apiPrefix ? ['', apiPrefix] : [''];

  for (const base of bases) {
    app.get(`${base}/health`, (_req, res) => {
      res.json(getBotStatus(client, apiPrefix));
    });

    for (const [mountPath, router] of routers) {
      app.use(`${base}${mountPath}`, router);
    }
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });
  const wsPaths = new Set([
    '/health/ws',
    ...(apiPrefix ? [`${apiPrefix}/health/ws`] : []),
  ]);

  server.on('upgrade', (req, socket, head) => {
    let pathname = '';
    try {
      pathname = new URL(req.url ?? '/', 'http://localhost').pathname.replace(/\/+$/, '');
    } catch {
      pathname = '';
    }
    if (!wsPaths.has(pathname)) {
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  });

  wss.on('connection', (ws) => {
    try {
      ws.send(JSON.stringify(getBotStatus(client, apiPrefix)));
    } catch (err) {
      console.error('[API] :: Failed to send initial WS status:', err);
    }

    const interval = setInterval(() => {
      if (ws.readyState === ws.OPEN) {
        try {
          ws.send(JSON.stringify(getBotStatus(client, apiPrefix)));
        } catch (err) {
          console.error('[API] :: Failed to send WS status:', err);
          clearInterval(interval);
        }
      }
    }, 5000);

    ws.on('close', () => clearInterval(interval));
    ws.on('error', (err) => {
      console.error('[API] :: WebSocket client error:', err);
      clearInterval(interval);
    });
  });

  wss.on('error', (err) => {
    console.error('[API] :: WebSocketServer error:', err);
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`[API] :: Port ${port} is already in use`);
    } else if (err.code === 'EACCES') {
      console.error(`[API] :: Permission denied binding to port ${port}`);
    } else {
      console.error('[API] :: Server error:', err);
    }
  });

  server.listen(port, '0.0.0.0', () => {
    const addr = server.address();
    console.log(`[API] :: Listening on ${addr.address}:${addr.port}`);
  });

  return { app, server, wss };
}
