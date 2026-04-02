import { setCwd } from './utils/cwd.js';
import { startServer } from './server.js';
import { tools } from './tools/index.js';

const cwd = process.argv[2] || process.cwd();
setCwd(cwd);

startServer(tools).catch((error) => {
  process.stderr.write(`remote-cc: fatal error: ${error}\n`);
  process.exit(1);
});
