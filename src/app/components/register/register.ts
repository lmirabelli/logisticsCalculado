import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { SupabaseService } from '../../services/service';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './register.html',
  styleUrl: './register.css'
})
export class Register {
  username = signal<string>('');
  nombre = signal<string>('');
  apellido = signal<string>('');
  email = signal<string>('');
  password = signal<string>('');
  confirmPassword = signal<string>('');
  loading = signal<boolean>(false);
  errorMessage = signal<string>('');
  successMessage = signal<string>('');

  constructor(
    private supabaseService: SupabaseService,
    private router: Router
  ) {}

  async onRegister() {
    this.loading.set(true);
    this.errorMessage.set('');
    this.successMessage.set('');

    // Validaciones locales
    if (!this.username().trim()) {
      this.errorMessage.set('El nombre de usuario es obligatorio.');
      this.loading.set(false);
      return;
    }

    if (!this.nombre().trim() || !this.apellido().trim()) {
      this.errorMessage.set('Nombre y apellido son obligatorios.');
      this.loading.set(false);
      return;
    }

    if (this.password() !== this.confirmPassword()) {
      this.errorMessage.set('Las contraseñas no coinciden.');
      this.loading.set(false);
      return;
    }

    if (this.password().length < 6) {
      this.errorMessage.set('La contraseña debe tener al menos 6 caracteres.');
      this.loading.set(false);
      return;
    }

    const supabase = this.supabaseService.getClient();
    const { error } = await supabase.auth.signUp({
      email: this.email(),
      password: this.password(),
      options: {
        data: {
          username: this.username(),
          nombre: this.nombre(),
          apellido: this.apellido()
        }
      }
    });

    if (error) {
      if (error.message.includes('already registered')) {
        this.errorMessage.set('Este email ya está registrado.');
      } else if (error.message.includes('username')) {
        this.errorMessage.set('Este nombre de usuario ya está en uso.');
      } else {
        this.errorMessage.set('Error al registrarse: ' + error.message);
      }
      this.loading.set(false);
    } else {
      this.successMessage.set('¡Cuenta creada! Revisa tu email para confirmar o inicia sesión.');
      setTimeout(() => {
        this.router.navigate(['/login']);
      }, 3000);
    }
  }

  goToLogin() {
    this.router.navigate(['/login']);
  }
}