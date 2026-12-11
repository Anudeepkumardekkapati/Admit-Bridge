const app = require("./src/app");
const config = require("./src/config/env");
const { initDb, DB_FILE } = require("./src/config/db");

// Load the JSON database, then start the Express server.
initDb();
console.log(`JSON database: ${DB_FILE}`);

app.listen(config.port, () => {
  console.log(`AdmitBridge server running on http://localhost:${config.port}`);
});
