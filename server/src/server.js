import './config/env.js';
import app from './app.js';
import './jobs/cron.js';

const port = process.env.PORT || 4000;
app.listen(port, () => console.log(`API running on http://localhost:${port}`));