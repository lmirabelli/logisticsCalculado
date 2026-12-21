import { Injectable } from '@angular/core';
import Swal from 'sweetalert2';

@Injectable({
  providedIn: 'root'
})
export class NotificationService {
  
  showToast(icon: 'success' | 'error' | 'warning' | 'info', title: string, timer: number = 3000) {
    const Toast = Swal.mixin({
      toast: true,
      position: 'top-end',
      showConfirmButton: false,
      timer: timer,
      timerProgressBar: true,
      customClass: {
        popup: 'custom-toast'
      },
      didOpen: (toast) => {
        toast.addEventListener('mouseenter', Swal.stopTimer);
        toast.addEventListener('mouseleave', Swal.resumeTimer);
      }
    });

    Toast.fire({
      icon: icon,
      title: title
    });
  }

  success(title: string, timer: number = 3000) {
    this.showToast('success', title, timer);
  }

  error(title: string, timer: number = 4000) {
    this.showToast('error', title, timer);
  }

  warning(title: string, timer: number = 3500) {
    this.showToast('warning', title, timer);
  }

  info(title: string, timer: number = 3000) {
    this.showToast('info', title, timer);
  }

  // Para mensajes más largos o importantes
  showAlert(icon: 'success' | 'error' | 'warning' | 'info', title: string, text?: string) {
    Swal.fire({
      icon: icon,
      title: title,
      text: text,
      confirmButtonColor: '#68C9A7',
      background: '#0D0B0E',
      color: '#68C9A7'
    });
  }
}