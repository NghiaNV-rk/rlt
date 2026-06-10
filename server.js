import express from 'express';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { loadConfig, findUser } from './config.js';
import { logTime, getActivities } from './redmine.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3939;

app.use(express.json());
app.use(express.static(join(__dirname, 'public')));

app.get('/api/config', (_req, res) => {
  const { redmineUrl, users } = loadConfig();
  res.json({
    redmineUrl,
    users: users.map(({ name, displayName }) => ({ name, displayName })),
  });
});

app.get('/api/activities', async (req, res) => {
  try {
    const { redmineUrl: configUrl, users } = loadConfig();
    const user = findUser(users, req.query.user);
    const baseUrl = req.query.url || configUrl;
    if (!baseUrl) return res.status(400).json({ error: 'Redmine URL is required' });
    const activities = await getActivities({ baseUrl, apiKey: user.apiKey });
    res.json(activities);
  } catch (e) {
    const detail = e.response?.data ?? e.message;
    res.status(400).json({ error: detail });
  }
});

app.post('/api/logtime', async (req, res) => {
  try {
    const { redmineUrl: configUrl, users } = loadConfig();
    const { redmineUrl: bodyUrl, user: userName, issueId, hours, date, comment, activityId, customFields } = req.body;
    const baseUrl = bodyUrl || configUrl;
    if (!baseUrl) return res.status(400).json({ error: 'Redmine URL is required' });
    const user = findUser(users, userName);
    const entry = await logTime({ baseUrl, apiKey: user.apiKey, issueId, hours, date, comment, activityId, customFields });
    res.json(entry);
  } catch (e) {
    const detail = e.response?.data ?? e.message;
    res.status(400).json({ error: detail });
  }
});

app.listen(PORT, () => {
  console.log(`redmine-logtime UI  →  http://localhost:${PORT}`);
});
