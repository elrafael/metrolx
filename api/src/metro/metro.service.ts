import { HttpService } from '@nestjs/axios';
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { AxiosError } from 'axios';
import { catchError, firstValueFrom } from 'rxjs';
import { MetroApiResponse } from 'src/shared/interfaces/metroApiResponse.interface';
import { TempoEsperaMetro } from 'src/shared/interfaces/tempoEsperaMetro.interface';
import { MetroTokenResponse } from 'src/shared/interfaces/token.interface';

@Injectable()
export class MetroService implements OnModuleInit {
  private readonly logger = new Logger(MetroService.name);
  private cachedToken: string | null = null;
  private tokenExpiresAt: number = 0;

  private readonly consumerKey = process.env.CONSUMER_KEY;
  private readonly consumerSecret = process.env.CONSUMER_SECRET;

  constructor(private readonly httpService: HttpService) {}

  onModuleInit() {
    const axiosInstance = this.httpService.axiosRef;

    // Interceptor que roda ANTES de cada request feito pela API
    axiosInstance.interceptors.request.use(
      async (config) => {
        // Ignora a verificação se o request for para o próprio endpoint de token
        if (config.url?.includes('/token')) {
          return config;
        }

        // Se não tem token ou se já expirou (com margem de segurança de 10 segundos)
        if (!this.cachedToken || Date.now() >= this.tokenExpiresAt - 10000) {
          this.logger.log(
            'Token expirado ou inexistente. A solicitar novo token...',
          );
          await this.renewAccessToken();
        }

        // Injeta o token atualizado nos headers
        config.headers['Authorization'] = `Bearer ${this.cachedToken}`;
        config.headers['Accept'] = 'application/json';

        return config;
      },
      // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors
      (error) => Promise.reject(error),
    );
  }

  private async renewAccessToken(): Promise<void> {
    try {
      // O Postman mostra que o /token está na mesma base_url mas usa POST e Basic Auth
      // Gerar a hash base64 para o header "Authorization: Basic ..."
      const credentials = Buffer.from(
        `${this.consumerKey}:${this.consumerSecret}`,
      ).toString('base64');

      const body = new URLSearchParams();
      body.append('grant_type', 'client_credentials');

      const tokenUrl = 'https://api.metrolisboa.pt:8243/token';

      const response = await firstValueFrom(
        this.httpService.post<MetroTokenResponse>(tokenUrl, body, {
          headers: {
            Authorization: `Basic ${credentials}`, // Conforme o padrão deles
            'Content-Type': 'application/x-www-form-urlencoded',
          },
        }),
      );

      this.cachedToken = response.data.access_token;
      // Define o timestamp absoluto de quando expira (converter segundos para ms)
      this.tokenExpiresAt = Date.now() + response.data.expires_in * 1000;

      this.logger.log('Novo token obtido com sucesso!');
    } catch (error) {
      this.logger.error('Falha crítica ao renovar o token do Metro de Lisboa');
      throw error;
    }
  }

  async getTemposEsperaTodos(): Promise<MetroApiResponse<TempoEsperaMetro[]>> {
    const { data } = await firstValueFrom(
      this.httpService
        .get<MetroApiResponse<TempoEsperaMetro[]>>('/tempoEspera/Estacao/todos')
        .pipe(
          catchError((error: AxiosError) => {
            this.logger.error(error.message);
            throw new Error('An error happened!');
          }),
        ),
    );
    return data;
  }
}
