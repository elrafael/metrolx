import { Module } from '@nestjs/common';
import { MetroController } from './metro.controller';
import { MetroService } from './metro.service';
import { HttpModule } from '@nestjs/axios';
import * as https from 'https';

@Module({
  imports: [
    HttpModule.registerAsync({
      useFactory: () => ({
        baseURL: 'https://api.metrolisboa.pt:8243/estadoServicoML/1.0.1',
        timeout: 5000,
        httpsAgent: new https.Agent({
          rejectUnauthorized: false,
        }),
      }),
    }),
  ],
  controllers: [MetroController],
  providers: [MetroService],
})
export class MetroModule {}
