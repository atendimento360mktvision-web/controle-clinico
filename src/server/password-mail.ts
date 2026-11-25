function escapeHtml(value: string) {
  return value.replace(/[&<>"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char] ?? char);
}

export async function deliverResetLink(email: string, url: string) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (key && from) {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [email],
        subject: "Redefina sua senha do ControleClínico",
        html: `<p>Recebemos um pedido para redefinir a senha da conta <strong>${escapeHtml(email)}</strong>.</p><p>O link vale por 1 hora e só pode ser usado uma vez:</p><p><a href="${escapeHtml(url)}">Redefinir senha</a></p><p>Se você não pediu, ignore este e-mail.</p>`,
      }),
    });
    if (!response.ok) console.error(`[redefinicao] Resend respondeu ${response.status} para ${email}`);
    return;
  }
  console.info(`[redefinicao] sem RESEND_API_KEY; link para ${email}: ${url}`);
}
