export const dynamic = "force-dynamic";

const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<title>Entrando</title>
<noscript><meta http-equiv="refresh" content="0;url=/"></noscript>
</head>
<body>
<script>location.replace("/")</script>
</body>
</html>`;

export function GET() {
  return new Response(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "private, no-store, max-age=0, must-revalidate",
    },
  });
}
