import { createApp } from "./app";
import { connectDatabase } from "./config/db";
import { env } from "./config/env";
import { logger } from "./utils/logger";
import { seedCities } from "./services/location.service";

async function main(): Promise<void> {
  await connectDatabase();

  await seedCities();

  const app = createApp();

  const server = app.listen(env.port, () => {
    logger.info(`Server listening on port ${env.port} [${env.nodeEnv}]`);
    logger.info(
      env.s3.bucket ? `[uploads] Storing images in S3 bucket ${env.s3.bucket} (${env.s3.region})` : "[uploads] S3_BUCKET not set — storing images on local disk"
    );
  });

  const shutdown = (signal: string) => {
    logger.info(`${signal} received, shutting down gracefully`);
    server.close(() => {
      process.exit(0);
    });
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

main().catch((err) => {
  logger.error("Failed to start server", err);
  process.exit(1);
});
