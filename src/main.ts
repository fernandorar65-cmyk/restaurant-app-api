import { Logger } from '@nestjs/common';
import { createApp } from './bootstrap.js';

async function bootstrap() {
  const app = await createApp();
  await app.listen(process.env.PORT ?? 3000);
}
// Last resort: an error nobody awaited would otherwise vanish without a trace.
const processLogger = new Logger('Process');
process.on('unhandledRejection', (reason) => {
  processLogger.error(
    'Unhandled promise rejection',
    reason instanceof Error ? reason.stack : String(reason),
  );
});
process.on('uncaughtException', (error) => {
  processLogger.fatal('Uncaught exception', error.stack);
  // Gives the error_logs insert a moment before exiting.
  setTimeout(() => process.exit(1), 1000);
});

await bootstrap();
