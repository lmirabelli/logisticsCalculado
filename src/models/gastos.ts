export interface Gasto {
  id: number;
  motivo: string;
  cantidad_dinero: number;
  fecha?: string;
  usuario_id?: number;
}