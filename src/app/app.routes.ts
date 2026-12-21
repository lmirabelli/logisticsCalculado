import { Routes } from '@angular/router';
import { Login } from './components/login/login';
import { Register } from './components/register/register';
import { Resumen } from './components/resumen/resumen';
import { authGuard } from '../guards/auth';
import { AgregarGanancia } from './components/agregar-ganancia/agregar-ganancia';
import { AgregarGasto } from './components/agregar-gasto/agregar-gasto';
import { Dashboard } from './components/dashboard/dashboard';

export const routes: Routes = [
  { path: '', component: Login },
  { path: 'login', component: Login },
{ path: 'register', component: Register },
{ path: 'resumen', component: Resumen,canActivate: [authGuard] },
{ path: 'addGanancia', component: AgregarGanancia,canActivate: [authGuard] },
{ path: 'addGasto', component: AgregarGasto,canActivate: [authGuard] },
{ path: 'dashboard', component: Dashboard,canActivate: [authGuard] },
  { path: '**', component: Login },
];