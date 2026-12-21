import { Component, OnInit, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { SupabaseService } from '../../services/service';
import { NotificationService } from '../../services/notification';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive],
  templateUrl: './navbar.html',
  styleUrl: './navbar.css'
})
export class Navbar implements OnInit {
  nombreUsuario = signal<string>('');
  menuAbierto = signal<boolean>(false);

  private supabaseService = inject(SupabaseService);
  private notificationService = inject(NotificationService);
  private router = inject(Router);

  ngOnInit() {
    this.cargarPerfil();
  }

  async cargarPerfil() {
    const supabase = this.supabaseService.getClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) return;

    const { data: perfil } = await supabase
      .from('perfiles')
      .select('nombre, username')
      .eq('user_id', user.id)
      .maybeSingle();

    if (perfil) {
      this.nombreUsuario.set(perfil.nombre || perfil.username || 'Usuario');
    }
  }

  toggleMenu() {
    this.menuAbierto.update(v => !v);
  }

  async onLogout() {
    const supabase = this.supabaseService.getClient();
    await supabase.auth.signOut();
    this.notificationService.success('Sesión cerrada correctamente.');
    this.router.navigate(['/login']);
  }
}