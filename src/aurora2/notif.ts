/** Notificações do sistema (pop-up do iPhone/Android). Só pede permissão num toque do usuário. */
export type EstadoNotif = "ativas" | "pedir" | "bloqueada" | "indisponivel";

export function estadoNotif(): EstadoNotif {
  if (typeof window === "undefined" || !("Notification" in window)) return "indisponivel";
  return Notification.permission === "granted" ? "ativas" : Notification.permission === "denied" ? "bloqueada" : "pedir";
}
export async function pedirNotif(): Promise<EstadoNotif> {
  try { await Notification.requestPermission(); } catch { /* navegador sem suporte */ }
  return estadoNotif();
}
export async function mostrarNotif(titulo: string, corpo: string, tag: string, tela?: string): Promise<void> {
  if (estadoNotif() !== "ativas") return;
  const op: NotificationOptions = { body: corpo.slice(0, 140), icon: "/icon-192.png", badge: "/icon-192.png", tag, data: { tela: tela ?? "avisos" } };
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) await reg.showNotification(titulo, op); else new Notification(titulo, op);
  } catch { /* sem permissão ou sem suporte */ }
}
