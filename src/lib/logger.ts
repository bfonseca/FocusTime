
export type LogEntry = {
  timestamp: string;
  level: 'info' | 'warn' | 'error';
  message: string;
  details?: any;
};

const MAX_LOGS = 1000;
const logs: LogEntry[] = [];

const originalLog = console.log;
const originalWarn = console.warn;
const originalError = console.error;

function addLog(level: 'info' | 'warn' | 'error', ...args: any[]) {
  let message = '';
  let details: any = null;

  if (args.length > 0) {
    // If last argument is an object/error, treat it as details
    const lastArg = args[args.length - 1];
    if (args.length > 1 && (typeof lastArg === 'object' || lastArg instanceof Error)) {
      details = lastArg instanceof Error ? { name: lastArg.name, message: lastArg.message, stack: lastArg.stack } : lastArg;
      message = args.slice(0, -1).map(arg => String(arg)).join(' ');
    } else {
      message = args.map(arg => 
        typeof arg === 'object' ? JSON.stringify(arg, null, 2) : String(arg)
      ).join(' ');
    }
  }
  
  logs.unshift({
    timestamp: new Date().toISOString(),
    level,
    message,
    details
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
