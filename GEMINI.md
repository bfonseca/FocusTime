# Instruções Gemini: FocusTime

## Contexto de IA
- O FocusTime utiliza IA para gerar "Mission Briefings" e analisar o "Sync Score" dos grupos.
- Ao gerar conteúdo via Gemini, manter o tom: **Autoritário, Técnico, Conciso e Motivador (focado em performance)**.

## Padrões de Prompt
- **Geração de Missões**: Quando solicitado para criar uma missão, o prompt para o Gemini deve incluir o `contexto industrial` e sugerir objetivos de "Deep Work".
- **Análise de Foco**: Utilizar modelos que suportem raciocínio lógico para calcular o desvio padrão de foco entre participantes baseado nos tempos de atividade.

## Segurança
- Nunca expor a estrutura interna da base de dados em prompts para o utilizador final.
- Sanitizar sempre os inputs de utilizadores antes de enviar para o modelo para evitar injeções de prompt no motor de missões.
