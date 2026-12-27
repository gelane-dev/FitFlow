/** Client ID "Web" do Google: é a audiência do id_token que a API valida. Vazio = recurso desligado. */
export function googleClientId(): string {
  return process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim() ?? '';
}

export function googleHabilitado(): boolean {
  return googleClientId() !== '';
}
