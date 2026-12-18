import type { Metadata } from 'next';
import Link from 'next/link';
import { AppHeader } from '@/components/ui/AppHeader';
import { AppDock } from '@/components/ui/AppDock';
import { getOpenApiSpec } from '@/lib/openapi';

export const metadata: Metadata = {
  title: 'API pública · focustime',
  description: 'Documentação da API pública do focustime para agentes e integrações.',
  robots: { index: true, follow: true },
};

const METHOD_STYLES: Record<string, string> = {
  GET: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300',
  POST: 'bg-sky-500/15 text-sky-600 dark:text-sky-300',
};

export default function ApiDocsPage() {
  const spec = getOpenApiSpec();
  const paths = Object.entries(spec.paths);
  return (
    <div className="min-h-screen relative z-10">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 py-5 pb-28 lg:pb-10 flex flex-col gap-5 safe-top-mobile">
        <AppHeader />
        <header className="flex flex-col gap-1">
          <p className="font-label text-label-sm text-accent uppercase tracking-wider">Desenvolvedores</p>
          <h1 className="font-display text-display-lg-mobile lg:text-display-lg">API pública</h1>
          <p className="font-body text-body-lg text-muted max-w-2xl">
            Integra o focustime no teu próprio agente ou automação. Cria uma chave em{' '}
            <Link href="/account" className="text-accent underline underline-offset-2">Conta → Chaves de API</Link>{' '}
            e envia-a no header <code className="font-metric">Authorization: Bearer &lt;chave&gt;</code>.
          </p>
        </header>

        <section className="surface-card rounded-lg p-4 flex flex-col gap-3">
          <h2 className="font-title text-title-md">Base e autenticação</h2>
          <div className="flex flex-col gap-2 font-body text-body-sm text-muted">
            <p>
              URL base: <code className="font-metric text-foreground">/api/v1</code>
            </p>
            <p>
              Alternativa ao header: <code className="font-metric text-foreground">X-API-Key: &lt;chave&gt;</code>.
              As chaves têm âmbitos <strong>read</strong> e <strong>write</strong>, podem ser revogadas a qualquer momento
              e estão limitadas à tua conta e ao teu plano.
            </p>
            <p>
              Especificação OpenAPI 3.1:{' '}
              <a href="/api/v1/openapi" className="text-accent underline underline-offset-2">
                /api/v1/openapi
              </a>
            </p>
          </div>
          <div className="rounded-lg p-3 bg-[color:var(--bg-card-subtle)] overflow-x-auto">
            <pre className="font-metric text-[12px] leading-relaxed">{`curl -H "Authorization: Bearer ft_live_..." \\\n  ${spec.servers[0].url}/me`}</pre>
          </div>
        </section>

        <section className="surface-card rounded-lg p-4 flex flex-col gap-3">
          <h2 className="font-title text-title-md">Endpoints</h2>
          <div className="flex flex-col gap-3">
            {paths.map(([path, methods]) => (
              <div key={path} className="rounded-lg border border-[color:var(--border-subtle)] p-3 flex flex-col gap-2">
                <code className="font-metric text-[13px]">/api/v1{path}</code>
                {Object.entries(methods as Record<string, { summary?: string; requestBody?: unknown }>).map(
                  ([method, operation]) => (
                    <div key={method} className="flex items-start gap-2">
                      <span className={`font-label text-[10px] px-2 py-0.5 rounded-full shrink-0 ${METHOD_STYLES[method] ?? 'bg-slate-500/15'}`}>
                        {method.toUpperCase()}
                      </span>
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <span className="font-body text-body-sm">{operation.summary}</span>
                        {operation.requestBody ? (
                          <span className="font-label text-[10px] text-muted">Body JSON (ver OpenAPI para campos)</span>
                        ) : null}
                      </div>
                    </div>
                  )
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="surface-card rounded-lg p-4 flex flex-col gap-2">
          <h2 className="font-title text-title-md">Exemplo: criar projeto a partir de um modelo</h2>
          <div className="rounded-lg p-3 bg-[color:var(--bg-card-subtle)] overflow-x-auto">
            <pre className="font-metric text-[12px] leading-relaxed">{`curl -X POST ${spec.servers[0].url}/projects/from-template \\\n  -H "Authorization: Bearer ft_live_..." \\\n  -H "Content-Type: application/json" \\\n  -d '{"templateName":"Projeto web","projectName":"Site novo","clientName":"Cliente X"}'`}</pre>
          </div>
          <p className="font-body text-body-sm text-muted">
            As respostas de erro seguem o formato <code className="font-metric">{'{ "error": "…", "code": "…" }'}</code>.
            Em limites de plano devolve <code className="font-metric">402</code> com <code className="font-metric">paywall: true</code>.
          </p>
        </section>
      </div>
      <AppDock />
    </div>
  );
}
