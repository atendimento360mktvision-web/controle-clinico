export const PASSWORD_RULES = [
  "No mínimo 8 caracteres.",
  "A confirmação precisa ser igual à senha.",
];

export function passwordIssues(password: string, confirm?: string) {
  const issues: string[] = [];
  if (password.length < 8) issues.push("Use pelo menos 8 caracteres.");
  if (confirm !== undefined && password !== confirm) issues.push("A confirmação não confere com a senha.");
  return issues;
}
