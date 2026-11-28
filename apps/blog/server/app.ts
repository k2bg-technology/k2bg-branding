import { swaggerUI } from '@hono/swagger-ui';
import { OpenAPIHono } from '@hono/zod-openapi';
import { apiKeyAuth } from './middleware/apiKeyAuth';
import { errorHandler } from './middleware/errorHandler';
import { requestLogger } from './middleware/requestLogger';
import {
  contentRoutes,
  mediaRoutes,
  postRoutes,
  revalidationRoutes,
} from './routes';

const app = new OpenAPIHono().basePath('/api');

app.openAPIRegistry.registerComponent('securitySchemes', 'ApiKeyAuth', {
  type: 'apiKey',
  in: 'header',
  name: 'x-api-key',
});

const PUBLIC_PATHS = ['/api/doc', '/api/doc.json'];

app.use('*', requestLogger);
app.use('*', async (c, next) => {
  if (PUBLIC_PATHS.includes(c.req.path)) {
    return next();
  }
  return apiKeyAuth(c, next);
});

app.route('/', contentRoutes);
app.route('/', postRoutes);
app.route('/', mediaRoutes);
app.route('/', revalidationRoutes);

if (process.env.NODE_ENV !== 'production') {
  app.doc('/doc.json', {
    openapi: '3.1.0',
    info: { title: 'K2BG Blog API', version: '1.0.0' },
    security: [{ ApiKeyAuth: [] }],
  });

  app.get('/doc', swaggerUI({ url: '/api/doc.json' }));
}

app.onError(errorHandler);

export { app };
