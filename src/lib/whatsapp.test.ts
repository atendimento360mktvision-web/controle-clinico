import { afterEach, describe, expect, it, vi } from "vitest";
import { MockMessagingProvider, reminderBody } from "./whatsapp";

describe("provedor de mensagens", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("simula o envio sem chamar a rede", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const provider = new MockMessagingProvider();
    const result = await provider.send({
      to: "19991001001",
      body: "teste",
      clinicId: "clinic",
    });
    expect(result.status).toBe("simulated");
    expect(result.provider).toBe("mock");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(provider.sent).toHaveLength(1);
  });

  it("deixa explícito que o lembrete não sai de verdade", () => {
    expect(
      reminderBody({
        patientName: "Ana",
        when: "18/11/2026 09:00",
        clinicName: "Clínica Horizonte Centro",
        professionalName: "Helena Martins",
      }),
    ).toMatch(/não foi enviada/);
  });
});
