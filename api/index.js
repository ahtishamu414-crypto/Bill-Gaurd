// Vercel serverless entrypoint: re-export the Express app as the function.
// Local dev still runs `node server/index.js` (or `npm run dev` in server/),
// which listens on PORT because process.env.VERCEL is unset there.
import app from '../server/index.js';

export default app;
