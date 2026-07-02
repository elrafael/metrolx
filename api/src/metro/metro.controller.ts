import { Controller, Get } from '@nestjs/common';
import { MetroService } from './metro.service';

@Controller('metro')
export class MetroController {
  constructor(private readonly metroService: MetroService) {}
  @Get('tempo-espera')
  async getTemposEsperaTodos() {
    return this.metroService.getTemposEsperaTodos();
  }
}
