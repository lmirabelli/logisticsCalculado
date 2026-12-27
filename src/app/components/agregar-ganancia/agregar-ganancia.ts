import { Component, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { SupabaseService } from '../../services/service';
import { NotificationService } from '../../services/notification';

@Component({
  selector: 'app-agregar-ganancia',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './agregar-ganancia.html',
  styleUrl: './agregar-ganancia.css'
})
export class AgregarGanancia implements OnInit {
  // Signals para cada campo del formulario
  paquetesEntregados = signal<number>(0);
  paquetesTotal = signal<number>(0);
  zonaRuta = signal<string>('');
  vehiculoSeleccionado = signal<string>('');
  minimoGarantizado = signal<number>(0);
  entregaPrimerPaquete = signal<string>('');
  entregaUltimoPaquete = signal<string>('');
  gananciaPaquete = signal<number>(0);
  fecha = signal<string>('');
  perfilId = signal<number | null>(null);
  loading = signal<boolean>(false);
  userId = signal<string>('');

  // Nuevos signals para modo edición
  modoEdicion = signal<boolean>(false);
  idEditando = signal<number | null>(null);
  tituloFormulario = signal<string>('Agregar Ganancia');

  gananciaTotal = computed(() => {

    const gananciasDePaquetes = this.paquetesEntregados() * this.gananciaPaquete()
    let gananciaEstimada = this.minimoGarantizado()
    if(gananciasDePaquetes > this.minimoGarantizado()){
      gananciaEstimada = gananciasDePaquetes
    }
    return gananciaEstimada;
  });

  constructor(
    private supabaseService: SupabaseService,
    private router: Router,
    private route: ActivatedRoute,
    private notificationService: NotificationService
  ) {}

  async ngOnInit() {
    this.fecha.set(this.obtenerFechaHoy());
    await this.obtenerPerfil();

    // Verificar si venimos en modo edición
    this.route.queryParams.subscribe(params => {
      const id = params['id'];
      if (id) {
        this.modoEdicion.set(true);
        this.idEditando.set(Number(id));
        this.tituloFormulario.set('Editar Ganancia');
        this.cargarGanancia(Number(id));
      }
    });
  }

  obtenerFechaHoy(): string {
    const hoy = new Date();
    const year = hoy.getFullYear();
    const month = String(hoy.getMonth() + 1).padStart(2, '0');
    const day = String(hoy.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  async obtenerPerfil() {
    const supabase = this.supabaseService.getClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      this.notificationService.error('Debes iniciar sesión.');
      this.router.navigate(['/login']);
      return;
    }

    this.userId.set(user.id);

    const { data: perfil } = await supabase
      .from('perfiles')
      .select('id')
      .eq('user_id', user.id)
      .maybeSingle();

    if (perfil) {
      this.perfilId.set(perfil.id);
    }
  }

  async cargarGanancia(id: number) {
    this.loading.set(true);
    const supabase = this.supabaseService.getClient();

    const { data, error } = await supabase
      .from('ganancias')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error || !data) {
      this.notificationService.error('No se encontró la ganancia.');
      this.router.navigate(['/resumen']);
      return;
    }

    // Cargar los datos en los signals
    this.paquetesEntregados.set(data.paquetes_entregados || 0);
    this.paquetesTotal.set(data.paquetes_total || 0);
    this.zonaRuta.set(data.zona_ruta || '');
    this.vehiculoSeleccionado.set(data.vehiculo || '');
    this.minimoGarantizado.set(data.minimo_garantizado || 0)
    this.entregaPrimerPaquete.set(data.entrega_primer_paquete || '');
    this.entregaUltimoPaquete.set(data.entrega_ultimo_paquete || '');
    this.gananciaPaquete.set(data.ganancia_paquete || 0);
    this.fecha.set(data.fecha || this.obtenerFechaHoy());

    this.loading.set(false);
  }

  async onSubmit() {
    if (this.paquetesTotal() <= 0) {
      this.notificationService.warning('Los paquetes totales deben ser mayores a 0.');
      return;
    }
    if (this.paquetesEntregados() > this.paquetesTotal()) {
      this.notificationService.warning('Los paquetes entregados no pueden superar el total.');
      return;
    }
    if (!this.zonaRuta().trim()) {
      this.notificationService.warning('Debes indicar la zona/ruta.');
      return;
    }
    if (this.gananciaPaquete() <= 0) {
      this.notificationService.warning('La ganancia por paquete debe ser mayor a 0.');
      return;
    }
    if (!this.fecha()) {
      this.notificationService.warning('Deben seleccionar una fecha.');
      return;
    }
    if(!this.minimoGarantizado()) {
      this.notificationService.warning('Debe tener un minimo garantizado');
      return;
    }
    if(!this.vehiculoSeleccionado()) {
      this.notificationService.warning('No selecciono ningun vehiculo');
      return;
    }

    this.loading.set(true);
    const supabase = this.supabaseService.getClient();

    const payload = {
      paquetes_entregados: this.paquetesEntregados(),
      paquetes_total: this.paquetesTotal(),
      zona_ruta: this.zonaRuta().trim(),
      vehiculo: this.vehiculoSeleccionado(),
      minimo_garantizado: this.minimoGarantizado(), 
      entrega_primer_paquete: this.entregaPrimerPaquete() || null,
      entrega_ultimo_paquete: this.entregaUltimoPaquete() || null,
      ganancia_paquete: this.gananciaPaquete(),
      fecha: this.fecha(),
      user_id: this.userId()
    };

    let error: any = null;

    if (this.modoEdicion() && this.idEditando()) {
      // Modo edición → UPDATE
      const result = await supabase
        .from('ganancias')
        .update(payload)
        .eq('id', this.idEditando());
      error = result.error;
    } else {
      // Modo crear → INSERT
      const result = await supabase.from('ganancias').insert(payload);
      error = result.error;
    }

    if (error) {
      this.notificationService.error('Error al guardar: ' + error.message);
      this.loading.set(false);
      return;
    }

    this.notificationService.success(
      this.modoEdicion() ? '¡Ganancia actualizada correctamente!' : '¡Ganancia registrada correctamente!'
    );
    setTimeout(() => {
      this.router.navigate(['/resumen']);
    }, 1200);
  }

  async onEliminar() {
    if (!this.idEditando()) return;

    const supabase = this.supabaseService.getClient();

    const { error } = await supabase
      .from('ganancias')
      .delete()
      .eq('id', this.idEditando());

    if (error) {
      this.notificationService.error('Error al eliminar: ' + error.message);
      return;
    }

    this.notificationService.success('Ganancia eliminada correctamente.');
    setTimeout(() => {
      this.router.navigate(['/resumen']);
    }, 1200);
  }

  volver() {
    this.router.navigate(['/resumen']);
  }
}