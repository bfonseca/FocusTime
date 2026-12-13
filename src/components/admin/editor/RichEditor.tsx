'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import { BubbleMenu } from '@tiptap/react/menus';
import { Sparkles, X, Check, Square } from 'lucide-react';
import { Toolbar } from './Toolbar';
import { createExtensions } from './extensions';
import { streamAI } from '@/lib/ai/stream';

interface RichEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
}

function escapeHtml(text: string) {
  return text.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c] as string));
}

function valueToHtml(value: string): string {
  const v = (value ?? '').trim();
  if (!v) return '<p></p>';
  if (/^\s*</.test(v)) return value; // já é HTML produzido pelo editor
  return v
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br>') || '<br>'}</p>`)
    .join('');
}

interface AIRun {
  from: number;
  to: number;
  mode: 'replace' | 'insert';
  top: number;
  left: number;
  result: string;
  streaming: boolean;
  error: string;
}

export function RichEditor({ value, onChange, placeholder = 'Escreve o conteúdo…' }: RichEditorProps) {
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const lastRef = useRef(value ?? '');

  const [ai, setAi] = useState<AIRun | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [askOpen, setAskOpen] = useState(false);
  const [askPrompt, setAskPrompt] = useState('');

  const editor = useEditor({
    extensions: createExtensions(placeholder),
    content: valueToHtml(value),
    immediatelyRender: false,
    editorProps: { attributes: { class: 'fe-content' } },
    onUpdate: ({ editor }) => {
      const html = editor.getHTML();
      lastRef.current = html;
      onChangeRef.current(html);
    },
  });

  useEffect(() => {
    if (!editor) return;
    if ((value ?? '') === lastRef.current) return;
    lastRef.current = value ?? '';
    editor.commands.setContent(valueToHtml(value ?? ''), { emitUpdate: false } as any);
  }, [value, editor]);

  const startAI = useCallback(
    (command: string, customPrompt?: string, mode: 'replace' | 'insert' = 'replace') => {
      if (!editor) return;
      const { from, to } = editor.state.selection;
      const selected = editor.state.doc.textBetween(from, to, '\n');
      const textForAI =
        command === 'continue' ? editor.state.doc.textBetween(0, from, '\n').slice(-1500) : selected;
      if (!textForAI.trim() && !customPrompt?.trim()) return;

      let coords = { top: 120, left: 120 };
      try {
        coords = editor.view.coordsAtPos(from);
      } catch {
        /* posição inicial */
      }

      const controller = new AbortController();
      abortRef.current = controller;
      setAskOpen(false);
      setAskPrompt('');
      setAi({ from, to, mode, top: coords.top, left: coords.left, result: '', streaming: true, error: '' });

      streamAI({
        command,
        text: textForAI,
        prompt: customPrompt,
        signal: controller.signal,
        onDelta: (chunk) => setAi((prev) => (prev ? { ...prev, result: prev.result + chunk } : prev)),
      })
        .then(() => setAi((prev) => (prev ? { ...prev, streaming: false } : prev)))
        .catch((error) => {
          if (error?.name === 'AbortError') return;
          setAi((prev) =>
            prev ? { ...prev, streaming: false, error: error?.message || 'Erro na IA' } : prev,
          );
        });
    },
    [editor],
  );

  const stopAI = () => {
    abortRef.current?.abort();
    setAi((prev) => (prev ? { ...prev, streaming: false } : prev));
  };

  const applyAI = () => {
    if (!editor || !ai || !ai.result.trim()) return;
    const html = ai.result
      .replace(/\r\n/g, '\n')
      .split(/\n{2,}/)
      .map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br>') || '<br>'}</p>`)
      .join('');
    if (ai.mode === 'insert') editor.chain().focus().insertContentAt(ai.from, html).run();
    else editor.chain().focus().insertContentAt({ from: ai.from, to: ai.to }, html).run();
    setAi(null);
  };

  const closeAI = () => {
    abortRef.current?.abort();
    setAi(null);
  };

  const maxLeft =
    (typeof window !== 'undefined' ? window.innerWidth : 1024) - (typeof window !== 'undefined' && window.innerWidth < 480 ? 24 : 380);
  const overlayLeft = Math.max(8, Math.min(ai ? ai.left : 0, Math.max(8, maxLeft)));

  return (
    <div className="fe-editor">
      <Toolbar editor={editor} onAIContinue={() => startAI('continue', undefined, 'insert')} />
      <div className="fe-body">
        <EditorContent editor={editor} />

        {editor && (
          <BubbleMenu
            editor={editor}
            shouldShow={({ editor: ed, state }) => {
              const { from, to, empty } = state.selection;
              if (empty || from === to) return false;
              // Imagens/nós não têm texto para a IA — só mostrar em seleção de texto.
              return state.doc.textBetween(from, to, '\n').trim().length > 0 && ed.isEditable;
            }}
            options={{ placement: 'top', offset: 8 }}
            className="fe-bubble"
          >
            <button type="button" onClick={() => startAI('improve')}>
              <Sparkles size={13} /> Melhorar
            </button>
            <button type="button" onClick={() => startAI('fix')}>
              Corrigir
            </button>
            <button type="button" onClick={() => startAI('shorten')}>
              Encurtar
            </button>
            <button type="button" onClick={() => startAI('lengthen')}>
              Alongar
            </button>
            <button type="button" className="fe-bubble-ai" onClick={() => setAskOpen((v) => !v)}>
              <Sparkles size={13} /> Pedir à IA
            </button>
          </BubbleMenu>
        )}

        {askOpen && (
          <div className="fe-ask">
            <input
              value={askPrompt}
              onChange={(e) => setAskPrompt(e.target.value)}
              placeholder="O que queres que a IA faça com a seleção?"
              onKeyDown={(e) => {
                if (e.key === 'Enter') startAI('custom', askPrompt);
                if (e.key === 'Escape') setAskOpen(false);
              }}
              autoFocus
            />
            <button type="button" onClick={() => startAI('custom', askPrompt)}>
              Enviar
            </button>
          </div>
        )}

        {ai && (
          <div className="fe-ai-overlay" style={{ top: ai.top + 24, left: overlayLeft }}>
            <div className="fe-ai-card">
              <div className="fe-ai-head">
                <span>
                  <Sparkles size={14} /> IA
                </span>
                <button type="button" onClick={closeAI} aria-label="Fechar">
                  <X size={14} />
                </button>
              </div>
              <div className="fe-ai-body">
                {ai.error ? (
                  <p className="fe-ai-error">{ai.error}</p>
                ) : ai.result ? (
                  <div className="fe-ai-text">{ai.result}</div>
                ) : (
                  <p className="fe-ai-wait">{ai.streaming ? 'A escrever…' : 'Sem resultado.'}</p>
                )}
              </div>
              <div className="fe-ai-actions">
                {ai.streaming ? (
                  <button type="button" onClick={stopAI}>
                    <Square size={13} /> Parar
                  </button>
                ) : (
                  <>
                    <button type="button" onClick={closeAI}>
                      Descartar
                    </button>
                    <button
                      type="button"
                      className="fe-ai-apply"
                      onClick={applyAI}
                      disabled={!ai.result.trim()}
                    >
                      <Check size={14} /> Aplicar
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default RichEditor;
