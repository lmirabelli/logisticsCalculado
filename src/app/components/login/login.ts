import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { SupabaseService } from '../../services/service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './login.html',
  styleUrl: './login.css'
})

export class Login {
  email = signal<string>('');
  password = signal<string>('');
  loading = signal<boolean>(false);
  errorMessage = signal<string>('');

  constructor(
    private supabaseService: SupabaseService,
    private router: Router
  ) {}

  async onLogin() {
    this.loading.set(true);
    this.errorMessage.set('');

    const supabase = this.supabaseService.getClient();
    const { error } = await supabase.auth.signInWithPassword({
      email: this.email(),
      password: this.password()
    });

    if (error) {
      this.errorMessage.set('Credenciales incorrectas. Intenta de nuevo.');
      this.loading.set(false);
    } else {
      this.router.navigate(['/resumen']);
    }
  }

  onRecoverPassword() {
    // Aquí irá la lógica de recuperación
    console.log('Recuperar contraseña');
  }

  onRegister() {
    this.router.navigate(['/register']);
  }
}