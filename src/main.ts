import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import helmet from 'helmet';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { Logger } from '@nestjs/common';

async function bootstrap() {
  // Cria a aplicação NestJS
  const app = await NestFactory.create(AppModule);
  // Validações globais para as requisições
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  // Segurança para conexões HTTP
  app.use(helmet());
  app.enableCors({
    origin: ['*'], // Permite requisições de qualquer origem
    credentials: true,
  });
  // Configuração do Swagger para documentação da API
  const config = new DocumentBuilder()
    .setTitle('Veridion API')
    .setDescription('Identity & Access Management for SaaS B2B')
    .setVersion('1.0.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
      'access-token',
    )
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document);
  // Inicia a aplicação na porta definida nas variáveis de ambiente ou na porta 3000
  const port = process.env.PORT ? Number(process.env.PORT) : 3000;
  await app.listen(port);

  const env = process.env.NODE_ENV ?? 'development';
  const baseUrl = `http://localhost:${port}`;

  // Logs informativos sobre o estado da aplicação
  const logger = new Logger('Bootstrap');
  logger.log(`Veridion API started`);
  logger.log(`Environment: ${env}`);
  logger.log(`Listening on port: ${port}`);
  logger.log(`Swagger: ${baseUrl}/docs`);
}
bootstrap();
