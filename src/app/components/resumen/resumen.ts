import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { Ganancia } from '../../../models/ganancias';
import { Gasto } from '../../../models/gastos';
import { SupabaseService } from '../../services/service';
import { NotificationService } from '../../services/notification';

// Tipo extendido para ganancias con cálculos
interface GananciaConCalculos extends Ganancia {
  minutosRuta?: number;
  paquetesPorHora?: number;
}

@Component({
  selector: 'app-resumen',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './resumen.html',
  styleUrl: './resumen.css'
})
export class Resumen implements OnInit {
  nombreUsuario = signal<string>('');
  ganancias = signal<GananciaConCalculos[]>([]);
  gastos = signal<Gasto[]>([]);
  loading = signal<boolean>(true);
  totalGanancias = signal<number>(0);
  totalGastos = signal<number>(0);
  minimoGarantizado = signal<number>(0);
  vehiculo = signal<string>('')
  balance = signal<number>(0);

  constructor(
    private supabaseService: SupabaseService,
    private router: Router,
    private notificationService: NotificationService
  ) {}

  async ngOnInit() {
    await this.cargarDatos();
  }

  async cargarDatos() {
    this.loading.set(true);
    const supabase = this.supabaseService.getClient();

    try {
      // 1. Obtener usuario logueado
      const { data: { user }, error: userError } = await supabase.auth.getUser();

      if (userError || !user) {
        this.notificationService.error('Sesión expirada. Inicia sesión nuevamente.');
        this.router.navigate(['/login']);
        return;
      }

      // 2. Obtener perfil del usuario
      const { data: perfil, error: perfilError } = await supabase
        .from('perfiles')
        .select('id, nombre, apellido, username')
        .eq('user_id', user.id)
        .single();

      if (perfilError || !perfil) {
        this.notificationService.error('No se encontró tu perfil.');
        this.loading.set(false);
        return;
      }

      this.nombreUsuario.set(perfil.nombre || perfil.username || 'Usuario');

      // 3. Calcular fecha de hace 7 días (formato YYYY-MM-DD)
      const hoy = new Date();
      const hace7Dias = new Date(hoy);
      hace7Dias.setDate(hoy.getDate() - 7);
      const fechaFiltro = this.formatearFechaISO(hace7Dias);

      // 4. Obtener ganancias de los últimos 7 días, ordenadas del más viejo al más nuevo
      const { data: ganancias, error: gananciasError } = await supabase
        .from('ganancias')
        .select('*')
        .eq('user_id', user.id)
        .gte('fecha', fechaFiltro)
        .order('fecha', { ascending: true });

      if (gananciasError) {
        console.error('Error al cargar ganancias:', gananciasError);
        this.ganancias.set([]);
      } else {
        // Agregar cálculos a cada ganancia
        const gananciasConCalculos: GananciaConCalculos[] = (ganancias || []).map(g => ({
          ...g,
          minutosRuta: this.calcularMinutosRuta(g.entrega_primer_paquete, g.entrega_ultimo_paquete),
          paquetesPorHora: this.calcularPaquetesPorHora(
            g.paquetes_entregados || 0,
            g.entrega_primer_paquete,
            g.entrega_ultimo_paquete
          )
        }));
        this.ganancias.set(gananciasConCalculos);
      }

      // 5. Obtener gastos de los últimos 7 días, ordenados del más viejo al más nuevo
      const { data: gastos, error: gastosError } = await supabase
        .from('gastos')
        .select('*')
        .eq('usuario_id', perfil.id)
        .gte('fecha', fechaFiltro)
        .order('fecha', { ascending: true });

      if (gastosError) {
        console.error('Error al cargar gastos:', gastosError);
        this.gastos.set([]);
      } else {
        this.gastos.set(gastos || []);
      }

      // 6. Calcular totales
      this.calcularTotales();

    } catch (error) {
      this.notificationService.error('Error al cargar los datos.');
      console.error(error);
    } finally {
      this.loading.set(false);
    }
  }

  // Formatea una fecha a formato YYYY-MM-DD para comparar con la BD
  private formatearFechaISO(fecha: Date): string {
    const year = fecha.getFullYear();
    const month = String(fecha.getMonth() + 1).padStart(2, '0');
    const day = String(fecha.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  // Calcula los minutos entre la primera y última entrega
  private calcularMinutosRuta(inicio?: string, fin?: string): number | undefined {
    if (!inicio || !fin) return undefined;

    const minutosInicio = this.horaAMinutos(inicio);
    const minutosFin = this.horaAMinutos(fin);

    if (minutosInicio === null || minutosFin === null) return undefined;

    // Si fin es menor que inicio, asumimos que pasó de medianoche (ej: 23:00 a 01:00)
    let diferencia = minutosFin - minutosInicio;
    if (diferencia < 0) {
      diferencia += 24 * 60; // Sumamos 24 horas en minutos
    }

    return diferencia;
  }

  // Convierte "HH:MM:SS" o "HH:MM" a minutos totales desde medianoche
  private horaAMinutos(hora: string): number | null {
    const partes = hora.split(':');
    if (partes.length < 2) return null;

    const horas = parseInt(partes[0], 10);
    const minutos = parseInt(partes[1], 10);

    if (isNaN(horas) || isNaN(minutos)) return null;

    return horas * 60 + minutos;
  }

  // Calcula paquetes entregados por hora
  private calcularPaquetesPorHora(
    paquetesEntregados: number,
    inicio?: string,
    fin?: string
  ): number | undefined {
    const minutos = this.calcularMinutosRuta(inicio, fin);
    if (minutos === undefined || minutos === 0) return undefined;

    const horas = minutos / 60;
    return paquetesEntregados / horas;
  }

  calcularTotales() {
    const totalGan = this.ganancias().reduce((sum, g) => {
      const gananciaEstimada = (g.ganancia_paquete || 0) * (g.paquetes_entregados || 0) > g.minimo_garantizado ? (g.ganancia_paquete || 0) * (g.paquetes_entregados || 0) : g.minimo_garantizado
      return sum + gananciaEstimada;
    }, 0);

    const totalGas = this.gastos().reduce((sum, g) => {
      return sum + (g.cantidad_dinero || 0);
    }, 0);

    this.totalGanancias.set(totalGan);
    this.totalGastos.set(totalGas);
    this.balance.set(totalGan - totalGas);
  }

  async onLogout() {
    const supabase = this.supabaseService.getClient();
    await supabase.auth.signOut();
    this.notificationService.success('Sesión cerrada correctamente.');
    this.router.navigate(['/login']);
  }

  formatFecha(fecha: string): string {
    if (!fecha) return '';
    const [year, month, day] = fecha.split('-');
    return `${day}/${month}/${year}`;
  }

  // Formatea minutos a formato "Xh Ym"
  formatMinutos(minutos?: number): string {
    if (minutos === undefined) return '—';
    const h = Math.floor(minutos / 60);
    const m = minutos % 60;
    if (h === 0) return `${m}m`;
    if (m === 0) return `${h}h`;
    return `${h}h ${m}m`;
  }

  // Formatea paquetes por hora con 1 decimal
  formatPaquetesPorHora(pph?: number): string {
    if (pph === undefined) return '—';
    return `${pph.toFixed(1)} p/h`;
  }

  agregarGanancia() {
    this.router.navigate(['/addGanancia']);
  }

  agregarGasto() {
    this.router.navigate(['/addGasto']);
  }

  editarGanancia(id?: number) {
    if (!id) {
      this.notificationService.warning('No se puede editar este registro.');
      return;
    }
    this.router.navigate(['/addGanancia'], { queryParams: { id } });
  }

  editarGasto(id?: number) {
    if (!id) {
      this.notificationService.warning('No se puede editar este registro.');
      return;
    }
    this.router.navigate(['/addGasto'], { queryParams: { id } });
  }

  calcularGananciaDiaria = (entregados: number, beneficioUnitario: number, minimo: number) => {

    let gEstimada = minimo
    let impresionTexto = "--- MINIMO GARANTIZADO ---"

    if(entregados * beneficioUnitario > minimo){
      gEstimada = entregados * beneficioUnitario
      impresionTexto = ""
    }

    return {gananciaEst: gEstimada, texto:impresionTexto }

  }
}