import { Component, OnInit, signal } from '@angular/core';
import { RouterOutlet, Router, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs';
import { Navbar } from './components/navbar/navbar';

@Component({
  imports: [RouterOutlet, Navbar],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App implements OnInit {
  protected readonly title = signal('LogisticsCalculado');
  mostrarNavbar = signal<boolean>(false);

  // Rutas donde NO debe aparecer el navbar
  private rutasPublicas = ['/', '/login', '/register'];

  constructor(private router: Router) {}

  ngOnInit() {
    // Escuchar cambios de ruta
    this.router.events
      .pipe(filter(event => event instanceof NavigationEnd))
      .subscribe((event: any) => {
        const url = event.urlAfterRedirects || event.url;
        // Extraemos la ruta base (ej: de "/login?algo=1" sacamos "/login")
        const rutaBase = '/' + url.split('/')[1];
        this.mostrarNavbar.set(!this.rutasPublicas.includes(rutaBase));
      });

    // Verificar la ruta inicial al cargar la app
    const rutaBase = '/' + this.router.url.split('/')[1];
    this.mostrarNavbar.set(!this.rutasPublicas.includes(rutaBase));
  }
}