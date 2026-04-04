# Project Error Report

Source: backend startup logs captured locally on 2026-04-04 by running `npm run start --prefix backend`

## 1. MongoDB Atlas Connection Error
- Error Title: MongoDB Atlas server selection failure
- Error Message (short): `Failed to connect to MongoDB: Could not connect to any servers in your MongoDB Atlas cluster.`
- Cause: The backend reached `mongoose.connect()` but could not establish a usable connection to the Atlas cluster. The message explicitly points to Atlas network access as a likely cause, which usually means the current machine IP is not allowlisted, the cluster is paused, the URI is wrong, or outbound network access is blocked. This is emitted from [backend/config/db.js](/d:/New%20C/New%20folder/Web%20Auth%20System/backend/config/db.js#L65).
- Impact: Database-backed authentication flows break. Login, signup, token storage, OTP flows, and any route that needs MongoDB will fail or behave unpredictably while the server is still running.
- Fix: Verify the `MONGO_URI` value in `backend/.env`, confirm the Atlas cluster is running, and allowlist the current public IP in Atlas Network Access. Test the same URI from this machine. If you want startup to fail instead of running in a degraded state, update [backend/server.js](/d:/New%20C/New%20folder/Web%20Auth%20System/backend/server.js#L27) to exit when `connectDB()` returns `false`.

```js
const databaseConnected = await connectDB();

if (!databaseConnected) {
  console.error("Database connection is required at startup.");
  process.exit(1);
}
```

## 2. MongoDB TLS/SSL Handshake Error
- Error Title: MongoDB TLS handshake failure
- Error Message (short): `MongoDB connection error: ... tlsv1 alert internal error ... SSL alert number 80`
- Cause: The TCP connection reached a TLS negotiation step, but the handshake failed. In practice this points to a certificate/TLS compatibility problem, a proxy/VPN interfering with TLS, an invalid Atlas endpoint, or a network/security appliance terminating the session. This is emitted by the Mongoose connection error listener in [backend/config/db.js](/d:/New%20C/New%20folder/Web%20Auth%20System/backend/config/db.js#L44).
- Impact: MongoDB never reaches a stable connected state, so the backend cannot reliably read or write application data.
- Fix: Confirm the Atlas URI hostname is correct, disable any proxy/VPN temporarily, verify system clock and CA certificates, and make sure the installed Node.js version is supported by your environment. If the URI is for Atlas, it should normally use `mongodb+srv://...`. Do not suppress TLS verification as a permanent fix.

## 3. Degraded Startup Without Database
- Error Title: Server started without active MongoDB connection
- Error Message (short): `Starting server without an active MongoDB connection.`
- Cause: The startup flow intentionally continues even when `connectDB()` fails. That behavior is defined in [backend/server.js](/d:/New%20C/New%20folder/Web%20Auth%20System/backend/server.js#L27).
- Impact: The API appears online, but database-dependent routes are effectively broken. This can produce confusing frontend behavior because health checks may pass while auth requests fail later.
- Fix: Prefer fail-fast startup for this app unless you have a deliberate degraded-mode design. Exit the process when MongoDB is unavailable, or gate all DB-dependent routes behind a readiness check.

```js
if (!databaseConnected) {
  throw new Error("MongoDB is required before accepting requests.");
}
```

## 4. Port Binding Error
- Error Title: Port `5000` already in use
- Error Message (short): `Uncaught exception: Error: listen EADDRINUSE: address already in use :::5000`
- Cause: Another process was already listening on port `5000` when Express called `app.listen(env.PORT)`. The current machine confirms a `node.exe` process is already bound to that port. The failure originates at [backend/server.js](/d:/New%20C/New%20folder/Web%20Auth%20System/backend/server.js#L33).
- Impact: The backend process crashes during startup and cannot accept requests from the frontend.
- Fix: Stop the existing process on port `5000`, or change `PORT` in `backend/.env` to an unused value such as `5001`. On PowerShell:

```powershell
Get-NetTCPConnection -LocalPort 5000 -State Listen |
  Select-Object LocalAddress, LocalPort, OwningProcess

Stop-Process -Id <PID>
```

If you want a code-level safeguard, add a specific `server.on("error")` handler for `EADDRINUSE` and log a clearer startup failure before exit.

## 5. Runtime Shutdown Trigger
- Error Title: Uncaught exception shutdown
- Error Message (short): `Received uncaughtException. Shutting down gracefully.`
- Cause: The process-level `uncaughtException` handler in [backend/server.js](/d:/New%20C/New%20folder/Web%20Auth%20System/backend/server.js#L43) was triggered by the port binding failure above. This is not the primary bug; it is the shutdown path reacting to `EADDRINUSE`.
- Impact: The process exits immediately after startup failure.
- Fix: Treat this as a secondary symptom. Resolve the port conflict first. After that, keep the shutdown handler, but consider handling known startup errors closer to `app.listen()` so the logs are more precise.

## 6. Rate Limiter Configuration Warning
- Error Title: In-memory rate limiter in use
- Error Message (short): `Rate limiting is using the in-memory store. Replace it with a shared store in production deployments.`
- Cause: `RATE_LIMIT_STORE` currently resolves to `memory`, so the application is using the built-in `Map`-based store from [backend/middleware/rateLimitMiddleware.js](/d:/New%20C/New%20folder/Web%20Auth%20System/backend/middleware/rateLimitMiddleware.js#L80). That works for local development but does not share state across processes or servers.
- Impact: In production, rate limiting becomes inconsistent across restarts, replicas, or scaled instances. Abuse protection is weaker than expected.
- Fix: Keep `memory` for local development only. For production, switch to a shared store such as Redis and wire it through a store implementation that satisfies the existing `increment(key, windowMs)` contract.

## 7. Other Issues
- Warning: `MongoDB disconnected.`
- Warning: `MongoDB unavailable. Retrying in 5000ms.`
- Cause: These are expected follow-on warnings from the failed MongoDB connection path in [backend/config/db.js](/d:/New%20C/New%20folder/Web%20Auth%20System/backend/config/db.js#L20) and [backend/config/db.js](/d:/New%20C/New%20folder/Web%20Auth%20System/backend/config/db.js#L48).
- Impact: The service repeatedly retries MongoDB while remaining in a degraded or failed startup state.
- Fix: Resolve the underlying Atlas/TLS issue. Optionally increase observability by logging the active database host, retry count, and current connection state without exposing secrets.

## Final Summary
- Critical issue 1: MongoDB connectivity is failing before the app reaches a healthy state.
- Critical issue 2: The MongoDB connection also reports a TLS handshake error, which suggests a network or TLS compatibility problem in addition to simple connectivity failure.
- Critical issue 3: Port `5000` is already occupied by another Node process, so this backend instance cannot start successfully.
- Operational issue 4: The server is currently allowed to start without a database connection, which creates a misleading partial-up state.
- Operational issue 5: Production rate limiting is not ready if the app is deployed with the in-memory store.

Recommended fix order:
1. Free port `5000` or change `PORT` so the backend can start cleanly.
2. Verify `MONGO_URI`, Atlas cluster status, credentials, and Atlas IP allowlist.
3. If Atlas still fails, investigate the TLS handshake path by checking VPN/proxy/network security layers and Node.js compatibility.
4. Change backend startup to fail fast when MongoDB is unavailable.
5. Replace the in-memory rate-limit store before production deployment.
