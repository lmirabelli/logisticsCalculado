import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { SupabaseService } from '../../services/service';
import { NotificationService } from '../../services/notification';
import { ResumenMensual } from '../../../models/calculos';
import { Ganancia } from '../../../models/ganancias';
import { Gasto } from '../../../models/gastos';
import { ResumenSemanal } from '../../../models/semana';



@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css'
})
export class Dashboard implements OnInit {
  nombreUsuario = signal<string>('');
  resumenMensual = signal<ResumenMensual[]>([]);
  loading = signal<boolean>(true);
  resumenSemanal = signal<ResumenSemanal[]>([]);

  totalGeneralGanancias = signal<number>(0);
  totalGeneralGastos = signal<number>(0);
  totalGeneralBeneficio = signal<number>(0);
  totalHorasTrabajadas = signal<number>(0);
  totalPaquetesEntregados = signal<number>(0);
  totalPaquetesTotales = signal<number>(0);
  promedioGeneralPPH = signal<number>(0);

  constructor(
    private supabaseService: SupabaseService,
    private router: Router,
    private notificationService: NotificationService
  ) {}

  async ngOnInit() {
    await this.cargarDashboard();
  }

  async cargarDashboard() {
    this.loading.set(true);
    const supabase = this.supabaseService.getClient();

    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) {
        this.notificationService.error('Sesión expirada.');
        this.router.navigate(['/login']);
        return;
      }

      const { data: perfil } = await supabase
        .from('perfiles')
        .select('id, nombre, username')
        .eq('user_id', user.id)
        .maybeSingle();

      if (!perfil) {
        this.notificationService.error('No se encontró tu perfil.');
        this.loading.set(false);
        return;
      }

      this.nombreUsuario.set(perfil.nombre || perfil.username || 'Usuario');

      const { data: ganancias, error: errGan } = await supabase
        .from('ganancias')
        .select('*')
        .eq('user_id', user.id)
        .order('fecha', { ascending: true });

      if (errGan) console.error('Error ganancias:', errGan);

      const { data: gastos, error: errGas } = await supabase
        .from('gastos')
        .select('*')
        .eq('usuario_id', perfil.id)
        .order('fecha', { ascending: true });

      if (errGas) console.error('Error gastos:', errGas);

      const resumen = this.procesarDatos(
        ganancias || [],
        gastos || []
      );

      this.resumenMensual.set(resumen);
      this.calcularTotalesGenerales(resumen);
      this.resumenSemanal.set(this.procesarSemanas(ganancias || []));

    } catch (error) {
      this.notificationService.error('Error al cargar el dashboard.');
      console.error(error);
    } finally {
      this.loading.set(false);
    }
  }

  private procesarDatos(ganancias: Ganancia[], gastos: Gasto[]): ResumenMensual[] {
    const mapaMeses = new Map<string, ResumenMensual>();

    for (const g of ganancias) {
      if (!g.fecha) continue;
      const key = this.obtenerKeyMes(g.fecha);
      const info = this.obtenerInfoMes(g.fecha);

      if (!mapaMeses.has(key)) {
        mapaMeses.set(key, {
          mes: info.nombre,
          anio: info.anio,
          mesNumero: info.mes,
          totalGanancias: 0,
          totalGastos: 0,
          beneficio: 0,
          minutosTrabajados: 0,
          horasTrabajadas: 0,
          paquetesEntregados: 0,
          paquetesTotales: 0,
          porcentajeEntregas: 0,
          promedioPaquetesPorHora: 0,
          cantidadRutas: 0,
          cantidadGastos: 0
        });
      }

      const r = mapaMeses.get(key)!;
      const gananciaRuta = (g.ganancia_paquete || 0) * (g.paquetes_entregados || 0);
      r.totalGanancias += gananciaRuta;
      r.paquetesEntregados += g.paquetes_entregados || 0;
      r.paquetesTotales += g.paquetes_total || 0;
      r.cantidadRutas += 1;

      const minutos = this.calcularMinutosRuta(
        g.entrega_primer_paquete,
        g.entrega_ultimo_paquete
      );
      if (minutos !== undefined) {
        r.minutosTrabajados += minutos;
      }
    }

    for (const g of gastos) {
      if (!g.fecha) continue;
      const key = this.obtenerKeyMes(g.fecha);

      if (!mapaMeses.has(key)) {
        const info = this.obtenerInfoMes(g.fecha);
        mapaMeses.set(key, {
          mes: info.nombre,
          anio: info.anio,
          mesNumero: info.mes,
          totalGanancias: 0,
          totalGastos: 0,
          beneficio: 0,
          minutosTrabajados: 0,
          horasTrabajadas: 0,
          paquetesEntregados: 0,
          paquetesTotales: 0,
          porcentajeEntregas: 0,
          promedioPaquetesPorHora: 0,
          cantidadRutas: 0,
          cantidadGastos: 0
        });
      }

      const r = mapaMeses.get(key)!;
      r.totalGastos += g.cantidad_dinero || 0;
      r.cantidadGastos += 1;
    }

    const resultado: ResumenMensual[] = [];
    mapaMeses.forEach(r => {
      r.beneficio = r.totalGanancias - r.totalGastos;
      r.horasTrabajadas = r.minutosTrabajados / 60;
      r.porcentajeEntregas = r.paquetesTotales > 0
        ? (r.paquetesEntregados / r.paquetesTotales) * 100
        : 0;
      r.promedioPaquetesPorHora = r.horasTrabajadas > 0
        ? r.paquetesEntregados / r.horasTrabajadas
        : 0;
      resultado.push(r);
    });

    resultado.sort((a, b) => {
      if (a.anio !== b.anio) return b.anio - a.anio;
      return b.mesNumero - a.mesNumero;
    });

    return resultado;
  }

  private procesarSemanas(ganancias: Ganancia[]): ResumenSemanal[] {
    const hoy = new Date();
    const lunesActual = new Date(
      hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - ((hoy.getDay() + 6) % 7)
    );

    const semanas: ResumenSemanal[] = Array.from({ length: 8 }, (_, i) => {
      const inicio = new Date(lunesActual);
      inicio.setDate(inicio.getDate() - i * 7);
      const fin = new Date(inicio);
      fin.setDate(fin.getDate() + 6);
      const cobro = new Date(inicio)
      cobro.setDate(cobro.getDate() + 9)
      return { inicio, fin, cobro, total: 0, rutas: 0, porcentaje: 0 };
    });

    for (const g of ganancias) {
      if (!g.fecha) continue;
      const [y, m, d] = g.fecha.slice(0, 10).split('-').map(Number);
      const fecha = new Date(y, m - 1, d);
      const semana = semanas.find(s => fecha >= s.inicio && fecha <= s.fin);
      if (!semana) continue;
      semana.total += (g.ganancia_paquete || 0) * (g.paquetes_entregados || 0);
      semana.rutas += 1;
    }

    const maximo = Math.max(...semanas.map(s => s.total));
    for (const s of semanas) {
      s.porcentaje = maximo > 0 ? (s.total / maximo) * 100 : 0;
    }
    return semanas;
  }

  private obtenerKeyMes(fecha: string): string {
    const [year, month] = fecha.split('-');
    return `${year}-${month}`;
  }

  private obtenerInfoMes(fecha: string): { nombre: string; mes: number; anio: number } {
    const [year, month] = fecha.split('-').map(Number);
    const nombres = [
      'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
      'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
    ];
    return {
      nombre: `${nombres[month - 1]} ${year}`,
      mes: month,
      anio: year
    };
  }

  private calcularMinutosRuta(inicio?: string, fin?: string): number | undefined {
    if (!inicio || !fin) return undefined;
    const minInicio = this.horaAMinutos(inicio);
    const minFin = this.horaAMinutos(fin);
    if (minInicio === null || minFin === null) return undefined;
    let diff = minFin - minInicio;
    if (diff < 0) diff += 24 * 60;
    return diff;
  }

  private horaAMinutos(hora: string): number | null {
    const partes = hora.split(':');
    if (partes.length < 2) return null;
    const h = parseInt(partes[0], 10);
    const m = parseInt(partes[1], 10);
    if (isNaN(h) || isNaN(m)) return null;
    return h * 60 + m;
  }

  private calcularTotalesGenerales(meses: ResumenMensual[]) {
    this.totalGeneralGanancias.set(meses.reduce((s, m) => s + m.totalGanancias, 0));
    this.totalGeneralGastos.set(meses.reduce((s, m) => s + m.totalGastos, 0));
    this.totalGeneralBeneficio.set(meses.reduce((s, m) => s + m.beneficio, 0));
    this.totalHorasTrabajadas.set(meses.reduce((s, m) => s + m.horasTrabajadas, 0));
    this.totalPaquetesEntregados.set(meses.reduce((s, m) => s + m.paquetesEntregados, 0));
    this.totalPaquetesTotales.set(meses.reduce((s, m) => s + m.paquetesTotales, 0));

    const totalHoras = this.totalHorasTrabajadas();
    const totalEntregados = this.totalPaquetesEntregados();
    this.promedioGeneralPPH.set(totalHoras > 0 ? totalEntregados / totalHoras : 0);
  }

  formatMoneda(valor: number): string {
    return `$${valor.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  formatHoras(minutos: number): string {
    const h = Math.floor(minutos / 60);
    const m = Math.round(minutos % 60);
    if (h === 0) return `${m}m`;
    if (m === 0) return `${h}h`;
    return `${h}h ${m}m`;
  }

  formatPPH(pph: number): string {
    return `${pph.toFixed(1)} p/h`;
  }

  formatPorcentaje(p: number): string {
    return `${p.toFixed(1)}%`;
  }

  getClaseBeneficio(valor: number): string {
    return valor >= 0 ? 'positivo' : 'negativo';
  }

  getClasePorcentaje(p: number): string {
    if (p >= 90) return 'excelente';
    if (p >= 70) return 'bueno';
    if (p >= 50) return 'regular';
    return 'malo';
  }
}