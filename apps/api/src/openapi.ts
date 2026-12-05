import { NestFactory } from '@nestjs/core';
import { writeFileSync } from 'node:fs';
import { buildOpenApiDocument, configureApp } from './app.setup.js';

// Writes the OpenAPI document to the path given as the first argument. Preview mode builds the routes without
// creating any provider, so nothing connects to a database; the config validation still wants both URLs.
process.env.DATABASE_URL ??= 'postgresql://localhost/unused';
process.env.MONGODB_URI ??= 'mongodb://localhost/unused';

// Imported after the defaults above: ConfigModule validates the environment when app.module loads.
const { AppModule } = await import('./app.module.js');
const app = await NestFactory.create(AppModule, {
  preview: true,
  logger: false,
});

configureApp(app);
writeFileSync(
  process.argv[2],
  JSON.stringify(buildOpenApiDocument(app), null, 2) + '\n',
);
await app.close();
