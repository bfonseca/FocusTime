export type AICommand = 'improve' | 'fix' | 'shorten' | 'lengthen' | 'continue' | 'custom';

export interface AIMessages {
  system: string;
  user: string;
}

const BASE =
  'És um assistente de escrita dentro de um editor de texto. Responde sempre no mesmo idioma do texto do utilizador. Devolve APENAS o texto final, sem comentários, sem HTML e sem Markdown.';

export function buildMessages(command: AICommand, text: string, prompt?: string): AIMessages {
  switch (command) {
    case 'improve':
      return {
        system: BASE + ' Melhora a clareza, fluidez e estilo do texto, mantendo o sentido e o idioma.',
        user: `Texto:\n${text}`,
      };
    case 'fix':
      return {
        system:
          BASE +
          ' Corrige erros ortográficos, gramaticais e de pontuação. Não alteres o sentido nem o conteúdo.',
        user: `Texto:\n${text}`,
      };
    case 'shorten':
      return {
        system: BASE + ' Torna o texto mais curto e direto, sem perder a informação essencial.',
        user: `Texto:\n${text}`,
      };
    case 'lengthen':
      return {
        system: BASE + ' Desenvolve o texto com mais detalhe e exemplos, mantendo o tom original.',
        user: `Texto:\n${text}`,
      };
    case 'continue':
      return {
        system:
          BASE +
          ' Continua o texto a partir do que já existe, com coerência e continuidade. Não repitas o que já está escrito.',
        user: `Texto escrito até aqui:\n${text}`,
      };
    case 'custom':
    default:
      return {
        system: BASE,
        user: `${prompt ? `Instrução: ${prompt}\n\n` : ''}Texto:\n${text}`,
      };
  }
}
