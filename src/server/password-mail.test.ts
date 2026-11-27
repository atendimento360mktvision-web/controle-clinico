import { afterEach, describe, expect, it, vi } from "vitest";
import { deliverResetLink } from "./password-mail";

describe("deliverResetLink", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("envia pelo Resend quando as variáveis existem", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_teste");
    vi.stubEnv("EMAIL_FROM", "ControleClínico <nao-responda@exemplo.invalid>");
    const fetchMock = vi.fn(async () => new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await deliverResetLink("pessoa@exemplo.invalid", "https://app.exemplo/redefinir-senha?token=abc");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer re_teste");
    const body = JSON.parse(String(init.body));
    expect(body.to).toEqual(["pessoa@exemplo.invalid"]);
    expect(body.from).toContain("nao-responda@exemplo.invalid");
    expect(body.html).toContain("https://app.exemplo/redefinir-senha?token=abc");
  });

  it("sem as variáveis não chama serviço externo", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    vi.stubEnv("EMAIL_FROM", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "info").mockImplementation(() => {});
    await deliverResetLink("pessoa@exemplo.invalid", "https://app.exemplo/x");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
