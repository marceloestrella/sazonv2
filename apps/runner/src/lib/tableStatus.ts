const TABLE_STATUS_LABEL: Record<string, string> = {
  available: "Disponible",
  consuming: "Consumo",
  bill_requested: "Cuenta",
  ready_to_serve: "Cocina",
  called: "Llamado",
  settled: "Liquidada"
};

export function tableStatusLabel(status: string) {
  return TABLE_STATUS_LABEL[status.toLowerCase()] ?? status;
}
