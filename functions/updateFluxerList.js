import { createRequire } from 'node:module';
import { fileURLToPath as __fileURLToPath } from 'node:url';
import __nodePath from 'node:path';

const require = createRequire(import.meta.url);
const __filename = __fileURLToPath(import.meta.url);
const __dirname = __nodePath.dirname(__filename);
const cron = require("../functions/cron.js");
import * as __req0 from './colorCodes.js';
const color = __req0.default ?? __req0;

const FLUXERLIST_API = "https://fluxerlist.com/api/bots";
const STATS_INTERVAL = "0 */2 * * *";

let refreshCronJob = null;
let clientRef = null;

async function pushStats(client) {
    const token = process.env.FLUXERLIST;
    const botId = client?.user?.id || process.env.BOTID;
    const serverCount = client?.spaces?.cache?.size ?? 0;

    if (!token) return false;

    try {
        const res = await fetch(`${FLUXERLIST_API}/${botId}/stats`, {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${token}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ serverCount }), 
        });

        if (!res.ok) {
            const text = await res.text().catch(() => "");
            console.log(color("%", `%4[FluxerList]%7 :: Stats update rejected (${res.status}) :: ${String(text).slice(0, 200)}`));
            return false;
        }

        await res.json().catch(() => null);
        console.log(color("%", `%2[FluxerList]%7 :: Updated stats :: ${serverCount} server(s)`));
        return true;
    } catch (err) {
        console.log(color("%", `%4[FluxerList]%7 :: Stats update failed :: ${err}`));
        return false;
    }
}

function startCron(client) {
    clientRef = client;

    if (refreshCronJob) {
        refreshCronJob.stop();
    }

    pushStats(client);

    refreshCronJob = cron.schedule(STATS_INTERVAL, async () => {
        await pushStats(clientRef);
    });
}

function stopCron() {
    if (refreshCronJob) {
        refreshCronJob.stop();
        refreshCronJob = null;
    }

    clientRef = null;
}

export default { startCron, stopCron, pushStats };
