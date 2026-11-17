export type OutboundMessage = {
  to: string;
  body: string;
  clinicId: string;
};

export type ProviderResult = {
  id: string;
  status: "simulated";
  provider: "mock";
};

export interface MessagingProvider {
  readonly name: "mock";
  send(message: OutboundMessage): Promise<ProviderResult>;
}

export class MockMessagingProvider implements MessagingProvider {
  readonly name = "mock" as const;
  readonly sent: OutboundMessage[] = [];

  async send(message: OutboundMessage): Promise<ProviderResult> {
    this.sent.push(message);
    return {
      id: `mock_${crypto.randomUUID()}`,
      status: "simulated",
      provider: "mock",
    };
  }
}

let singleton: MockMessagingProvider | null = null;

export function getMessagingProvider(): MessagingProvider {
  const configured = process.env.MESSAGING_PROVIDER ?? "mock";
  if (configured !== "mock") {
    throw new Error("Somente o provedor mock está disponível. Nenhum envio real é feito.");
  }
  singleton ??= new MockMessagingProvider();
  return singleton;
}

export function reminderBody(input: {
  patientName: string;
  when: string;
  clinicName: string;
  professionalName: string;
}) {
  return `Olá, ${input.patientName}. Lembramos do seu horário em ${input.when} na ${input.clinicName} com ${input.professionalName}. Esta mensagem é simulada e não foi enviada pelo WhatsApp.`;
}
