
export interface Ganancia {
  id: number;
  paquetes_entregados: number;
  paquetes_total: number;
  zona_ruta: string;
  vehiculo?: string;
  minimo_garantizado: number;
  entrega_primer_paquete?: string;
  entrega_ultimo_paquete?: string;
  ganancia_paquete?: number;
  fecha?: string;
  user_id?: string;
}