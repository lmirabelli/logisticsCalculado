import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { SupabaseService } from '../../services/service';
import { NotificationService } from '../../services/notification';

@Component({
  selector: 'app-agregar-gasto',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './agregar-gasto.html',
  styleUrl: './agregar-gasto.css'
})
export class AgregarGasto implements OnInit {
  motivo = signal<string>('');
  vehiculo = signal<string>('');
  cantidadDinero = signal<number>(0);
  fecha = signal<string>('');
  perfilId = signal<number | null>(null);
  loading = signal<boolean>(false);

  // Nuevos signals para modo edición
  modoEdicion = signal<boolean>(false);
  idEditando = signal<number | null>(null);
  tituloFormulario = signal<string>('Agregar Gasto');

  constructor(
    private supabaseService: SupabaseService,
    private router: Router,
    private route: ActivatedRoute,
    private notificationService: NotificationService
  ) {}

  ngOnInit() {
    this.fecha.set(this.obtenerFechaHoy());
    this.obtenerPerfilId();

    // Verificar si venimos en modo edición
    this.route.queryParams.subscribe(params => {
      const id = params['id'];
      if (id) {
        this.modoEdicion.set(true);
        this.idEditando.set(Number(id));
        this.tituloFormulario.set('Editar Gasto');
        this.cargarGasto(Number(id));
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

  async obtenerPerfilId() {
    const supabase = this.supabaseService.getClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      this.notificationService.error('Debes iniciar sesión.');
      this.router.navigate(['/login']);
      return;
    }

    const { data: perfil } = await supabase
      .from('perfiles')
      .select('id')
      .eq('user_id', user.id)
      .maybeSingle();

    if (perfil) {
      this.perfilId.set(perfil.id);
    } else {
      this.notificationService.error('No se encontró tu perfil.');
      this.router.navigate(['/login']);
    }
  }

  async cargarGasto(id: number) {
    this.loading.set(true);
    const supabase = this.supabaseService.getClient();

    const { data, error } = await supabase
      .from('gastos')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error || !data) {
      this.notificationService.error('No se encontró el gasto.');
      this.router.navigate(['/resumen']);
      return;
    }

    this.motivo.set(data.motivo || '');
    this.vehiculo.set(data.vehiculo || '');
    this.cantidadDinero.set(data.cantidad_dinero || 0);
    this.fecha.set(data.fecha || this.obtenerFechaHoy());

    this.loading.set(false);
  }

  async onSubmit() {
    if (!this.motivo().trim()) {
      this.notificationService.warning('Debes indicar el motivo del gasto.');
      return;
    }
    if (!this.vehiculo().trim()) {
      this.notificationService.warning('Escribe tu vehiculo');
      return;
    }
    if (this.cantidadDinero() <= 0) {
      this.notificationService.warning('La cantidad de dinero debe ser mayor a 0.');
      return;
    }
    if (!this.fecha()) {
      this.notificationService.warning('Debes seleccionar una fecha.');
      return;
    }
    if (!this.perfilId()) {
      this.notificationService.error('Error de perfil. Recargá la página.');
      return;
    }

    this.loading.set(true);
    const supabase = this.supabaseService.getClient();

    const payload = {
      motivo: this.motivo().trim(),
      vehiculo: this.vehiculo().trim(),
      cantidad_dinero: this.cantidadDinero(),
      fecha: this.fecha(),
      usuario_id: this.perfilId()
    };

    let error: any = null;

    if (this.modoEdicion() && this.idEditando()) {
      const result = await supabase
        .from('gastos')
        .update(payload)
        .eq('id', this.idEditando());
      error = result.error;
    } else {
      const result = await supabase.from('gastos').insert(payload);
      error = result.error;
    }

    if (error) {
      this.notificationService.error('Error al guardar: ' + error.message);
      this.loading.set(false);
      return;
    }

    this.notificationService.success(
      this.modoEdicion() ? '¡Gasto actualizado correctamente!' : '¡Gasto registrado correctamente!'
    );
    setTimeout(() => {
      this.router.navigate(['/resumen']);
    }, 1200);
  }

  async onEliminar() {
    if (!this.idEditando()) return;

    const supabase = this.supabaseService.getClient();

    const { error } = await supabase
      .from('gastos')
      .delete()
      .eq('id', this.idEditando());

    if (error) {
      this.notificationService.error('Error al eliminar: ' + error.message);
      return;
    }

    this.notificationService.success('Gasto eliminado correctamente.');
    setTimeout(() => {
      this.router.navigate(['/resumen']);
    }, 1200);
  }
}