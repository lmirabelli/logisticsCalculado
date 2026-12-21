import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SupabaseService } from '../app/services/service';


export const authGuard: CanActivateFn = async (route, state) => {
  const supabaseService = inject(SupabaseService);
  const router = inject(Router);
  const supabase = supabaseService.getClient();

  // Verificar si hay un usuario logueado en Supabase
  const { data: { user } } = await supabase.auth.getUser();

  if (user) {
    // Si hay usuario, permite el acceso
    return true;
  }

  // Si no hay usuario, redirige al login
  router.navigate(['/login']);
  return false;
};