# UniQuest research (Code Collective)
backend/ goes to Render, frontend/ goes to Vercel. Push this whole folder to one GitHub repo.

1. Render: New > Blueprint > pick the repo. Enter ADMIN_PASSWORD (long and unique). Enter any placeholder for CORS_ORIGIN.
2. Copy the API URL into frontend/config.js, commit and push.
3. Vercel: New Project > same repo > Root Directory `frontend` > Framework "Other" > Deploy.
4. Render > service > Environment: set CORS_ORIGIN to the Vercel URL (e.g. https://name.vercel.app). Redeploy.
5. Submit a test response, then check it at /admin on the Vercel site.

Check Render's free-plan limits (sleep and database expiry) before collecting data, and export CSV regularly.
