
type LogEntry = {
  timestamp: string;
  level: 'info' | 'warn' | 'error';
  message: string;
};

const MAX_LOGS = 1000;
const logs: LogEntry[] = [];

const originalLog = console.log;
const originalWarn = console.warn;
const originalError = console.error;

function addLog(level: 'info' | 'warn' | 'error', ...args: any[]) {
  const message = args.map(arg => 
    typeof arg === 'object' ? JSON.stringify(arg, null, 2) : String(arg)
  ).join(' ');
  
  logs.unshift({
    timestamp: new Date().toISOString(),
    level,
    message
  });
  
  if (logs.length > MAX_LOGS) {
    logs.pop();
  }
}

console.log = (...args) => {
  addLog('info', ...args);
  originalLog(...args);
};

console.warn = (...args) => {
  addLog('warn', ...args);
  originalWarn(...args);
};

console.error = (...args) => {
  addLog('error', ...args);
  originalError(...args);
};

export const getLogs = () => logs;
