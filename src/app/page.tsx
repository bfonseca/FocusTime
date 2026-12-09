'use client';

import Link from 'next/link';
import { Timer, CheckCircle, FolderKanban, Users, BarChart3 } from 'lucide-react';
import { useThemeProvider } from '@/components/providers/theme-provider';
import { TimerControls } from '@/components/ui/TimerControls';
import { useAnonymousStore, useAnonymousTasks } from '@/lib/anonymous-store';

export default function HomePage() {
  const { study, theme, setStudy, setTheme, studies, themes } = useThemeProvider();
  const tasks = useAnonymousTasks();
  const { addTask, updateTask, deleteTask } = useAnonymousStore();

  const handleCreateTask = async (name: string, projectName: string) => {
    const taskId = addTask({
      name,
      projectName,
      clientName: undefined,
      estimatedSeconds: 25 * 60,
    });
    return taskId;
  };

  const handleTaskSelect = (taskId: string) => {
    console.log('Task selected for timer:', taskId);
  };

  return (
    <div className="min-h-screen flex flex-col" data-study={study} data-theme={theme}>
      {/* App Shell Wrapper — corresponds to Stitch design */}
      <div className="max-w-[1280px] mx-auto px-4 md:px-6 lg:px-8 py-4 lg:py-6 pb-28 lg:pb-6 flex flex-col justify-between gap-4 lg:gap-6 w-full">

        {/* Top Navigation Bar */}
        <header className="surface-nav rounded-full px-4 lg:px-6 py-3 flex items-center justify-between gap-4">
          <Link href="#foco" className="font-headline text-title-lg tracking-tight whitespace-nowrap">
            tempo / studio
          </Link>

          <nav aria-label="Navegação principal" className="hidden lg:flex items-center gap-6">
            <Link href="#foco" className="font-label text-label-lg text-accent whitespace-nowrap">Foco</Link>
            <Link href="#tarefas" className="font-label text-label-lg text-muted hover:opacity-80 whitespace-nowrap">Tarefas</Link>
            <Link href="#projetos" className="font-label text-label-lg text-muted hover:opacity-80 whitespace-nowrap">Projetos</Link>
            <Link href="#equipa" className="font-label text-label-lg text-muted hover:opacity-80 whitespace-nowrap">Equipa</Link>
            <Link href="#relatorios" className="font-label text-label-lg text-muted hover:opacity-80 whitespace-nowrap">Relatórios</Link>
          </nav>

          <div className="flex items-center gap-2.5">
            {/* Study Switcher */}
            <div role="group" aria-label="Estudo visual" className="hidden md:flex pill-track rounded-full p-1 items-center gap-0.5">
              {studies.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  data-study-btn={s.id}
                  className={`px-3 py-1 rounded-full font-label text-label-sm transition-colors ${study === s.id ? 'btn-accent' : 'text-muted'}`}
                  onClick={() => setStudy(s.id)}
                >
                  {s.label}
                </button>
              ))}
            </div>

            {/* Workspace Scope Toggle */}
            <button id="scope-toggle" type="button" className="hidden lg:block pill-track px-3.5 py-1.5 rounded-full font-label text-label-sm whitespace-nowrap">
              Pessoal / Equipa
            </button>

            {/* Light / Dark Toggle */}
            <div role="group" aria-label="Tema" className="pill-track rounded-full p-1 flex items-center gap-0.5">
              {themes.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  data-theme-btn={t.id}
                  className={`px-3 py-1 rounded-full font-label text-label-sm transition-colors ${theme === t.id ? 'btn-accent' : 'text-muted'}`}
                  onClick={() => setTheme(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        </header>

        {/* Page Header */}
        <section className="flex items-end justify-between gap-4 pt-1">
          <div className="flex flex-col gap-1">
            <span className="font-label text-label-sm uppercase text-accent">
              O TEU TEMPO. A TUA ATENÇÃO.
            </span>
            <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-balance">
              Uma coisa de cada vez.
            </h1>
          </div>
          <span className="hidden md:block font-body text-body-md text-muted whitespace-nowrap">
            {new Date().toLocaleDateString('pt-PT', { weekday: 'short', day: 'numeric', month: 'short' })}
          </span>
        </section>

        {/* Main Workspace — 12 cols desktop, stacked below lg */}
        <main className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-stretch flex-1">
          {/* Left 8 Columns: Focus Timer Card */}
          <section id="timer-card" className="lg:col-span-8 surface-card rounded-lg p-4 md:p-6 lg:p-8 flex flex-col justify-between min-h-[420px] lg:min-h-[520px] animate-fade-in">
            <TimerControls
              onTaskSelect={handleTaskSelect}
              onCreateTask={handleCreateTask}
            />

            {/* Card Bottom Row */}
            <div className="flex items-center justify-between gap-4 pt-4 border-t border-border-subtle mt-6">
              <button type="button" className="font-body text-body-sm text-muted hover:opacity-80">
                Som desligado
              </button>
              <button type="button" className="inline-flex items-center gap-1 font-body text-body-sm text-muted hover:opacity-80">
                Modo imersivo
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">north_east</span>
              </button>
            </div>
          </section>

          {/* Right 4 Columns: Daily Task Plan */}
          <aside id="plan-panel" className="lg:col-span-4 surface-panel rounded-lg p-4 md:p-6 flex flex-col gap-4 animate-slide-up">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-headline text-headline-md">O teu plano de hoje</h2>
              <button
                type="button"
                className="font-label text-label-lg text-accent hover:opacity-80 whitespace-nowrap"
                onClick={() => {
                  // Quick add form will be handled by client-side state
                }}
              >
                + Tarefa
              </button>
            </div>

            {/* Quick Add Task Form (hidden by default) */}
            <form className="hidden flex-col gap-2 p-3 rounded-md pill-track" id="new-task-form">
              <input
                id="new-task-input"
                type="text"
                placeholder="Nome da tarefa..."
                className="w-full bg-transparent border-0 p-0 text-body-md focus:ring-0"
                autoFocus
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  id="cancel-task-btn"
                  className="font-label text-label-sm text-muted px-2 py-1"
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-accent font-label text-label-sm px-3 py-1 rounded-full">
                  Adicionar
                </button>
              </div>
            </form>

            {/* Task Items */}
            <div id="task-list" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 gap-2">
              {tasks.map((task) => (
                <div
                  key={task.id}
                  role="button"
                  tabIndex={0}
                  data-task-item
                  data-title={task.name}
                  data-project={task.projectName}
                  className={`task-card rounded-md p-4 cursor-pointer transition-opacity ${
                    task.accumulatedSeconds > 0 ? 'surface-card' : 'hover:opacity-85'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className={`font-label text-label-sm ${task.accumulatedSeconds > 0 ? 'text-accent' : 'text-muted'}`}>
                      {String(task.position + 1).padStart(2, '0')}
                    </span>
                    <span className="font-body text-body-sm text-muted">
                      {task.accumulatedSeconds > 0 ? 'Em foco' : task.estimatedSeconds ? `${Math.floor(task.estimatedSeconds / 60)} min` : 'Sem estimativa'}
                    </span>
                  </div>
                  <h3 className="font-title text-title-sm">{task.name}</h3>
                  <p className="font-body text-body-sm text-muted">{task.projectName}</p>
                </div>
              ))}
            </div>
          </aside>
        </main>

        {/* Bottom 3 Summary Metrics */}
        <footer className="grid grid-cols-1 sm:grid-cols-3 gap-3 lg:gap-6">
          <MetricCard
            value="03:45"
            label="TEMPO REGISTADO"
            subtitle="de 6 h planeadas"
          />
          <MetricCard
            value="02:15"
            label="TEMPO DE FOCO"
            subtitle="3 sessões concluídas"
          />
          <MetricCard
            value="06 / 09"
            label="TAREFAS CONCLUÍDAS"
            subtitle="Bom ritmo!"
          />
        </footer>
      </div>

      {/* Mobile Bottom Navigation Dock */}
      <nav aria-label="Navegação mobile" className="fixed bottom-0 left-0 right-0 z-40 bottom-dock px-3 py-2 lg:hidden">
        <div className="max-w-[390px] mx-auto grid grid-cols-5 gap-1 text-center">
          <Link href="#foco" className="flex flex-col items-center gap-0.5 text-accent">
            <Timer className="text-[20px]" aria-hidden="true" />
            <span className="font-label text-label-sm">Foco</span>
          </Link>
          <Link href="#tarefas" className="flex flex-col items-center gap-0.5 text-muted">
            <CheckCircle className="text-[20px]" aria-hidden="true" />
            <span className="font-label text-label-sm">Tarefas</span>
          </Link>
          <Link href="#projetos" className="flex flex-col items-center gap-0.5 text-muted">
            <FolderKanban className="text-[20px]" aria-hidden="true" />
            <span className="font-label text-label-sm">Projetos</span>
          </Link>
          <Link href="#equipa" className="flex flex-col items-center gap-0.5 text-muted">
            <Users className="text-[20px]" aria-hidden="true" />
            <span className="font-label text-label-sm">Equipa</span>
          </Link>
          <Link href="#relatorios" className="flex flex-col items-center gap-0.5 text-muted">
            <BarChart3 className="text-[20px]" aria-hidden="true" />
            <span className="font-label text-label-sm">Relatórios</span>
          </Link>
        </div>
      </nav>
    </div>
  );
}

function MetricCard({ value, label, subtitle }: { value: string; label: string; subtitle: string }) {
  return (
    <div className="surface-metric rounded-full px-6 py-3.5 flex items-center gap-4">
      <span className="font-metric text-metric-lg tabular-nums">{value}</span>
      <div className="flex flex-col">
        <span className="font-label text-label-sm uppercase text-muted">{label}</span>
        <span className="font-body text-body-sm text-muted">{subtitle}</span>
      </div>
    </div>
  );
}