/* A real terminal in the browser: xterm.js over a WebSocket to the learner's
 * workbench (term-gateway → docker exec → tmux). The learner types every
 * command; the AI coach reads the recent screen through the `ref` handle. */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import { FitAddon } from '@xterm/addon-fit';
import { Terminal } from '@xterm/xterm';
import '@xterm/xterm/css/xterm.css';
import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { api, messageOf } from '../api/client';
import { RefreshIcon } from './icons';

export interface TerminalHandle {
  /** The last `lines` lines of the terminal, oldest first. */
  recentText(lines?: number): string;
  /** Put the cursor in the terminal. */
  focus(): void;
}

type State = 'connecting' | 'open' | 'closed';

const THEME = {
  background: '#0b0f0c',
  foreground: '#d9f2e3',
  cursor: '#fcd116',
  selectionBackground: '#006b3f88',
  black: '#0b0f0c',
  red: '#e2484d',
  green: '#35c47c',
  yellow: '#fcd116',
  blue: '#5aa9e6',
  magenta: '#c678dd',
  cyan: '#56b6c2',
  white: '#d9f2e3',
};

export function wsUrl(path: string, ticket: string, cols: number, rows: number, loc: Location = window.location): string {
  const proto = loc.protocol === 'https:' ? 'wss:' : 'ws:';
  const q = new URLSearchParams({ ticket, cols: String(cols), rows: String(rows) });
  return `${proto}//${loc.host}${path}?${q.toString()}`;
}

export default function LabTerminal({
  labId,
  ref,
  height = 460,
  onOutput,
}: {
  labId: number;
  ref?: Ref<TerminalHandle>;
  height?: number;
  /** Decoded terminal output as it arrives (used to notice when the learner is stuck). */
  onOutput?: (text: string) => void;
}) {
  const outputCb = useRef(onOutput);
  outputCb.current = onOutput;
  const host = useRef<HTMLDivElement>(null);
  const term = useRef<Terminal | null>(null);
  const fit = useRef<FitAddon | null>(null);
  const sock = useRef<WebSocket | null>(null);
  const [state, setState] = useState<State>('connecting');
  const [error, setError] = useState<string | null>(null);

  useImperativeHandle(ref, () => ({
    recentText(lines = 120) {
      const t = term.current;
      if (!t) return '';
      const buf = t.buffer.active;
      const end = buf.length;
      const out: string[] = [];
      // A long command wraps onto several screen rows. xterm flags its own wraps
      // (isWrapped); tmux redraws rows without that flag, so a row filled to the
      // last column also continues on the next row. Re-join both, so the coach
      // sees each command and output line whole.
      let prevFull = false;
      for (let i = Math.max(0, end - lines); i < end; i++) {
        const line = buf.getLine(i);
        const text = line?.translateToString(true) ?? '';
        if (out.length && (line?.isWrapped || prevFull)) out[out.length - 1] += text;
        else out.push(text);
        prevFull = text.length >= t.cols;
      }
      return out.join('\n').replace(/\n+$/, '');
    },
    focus() {
      term.current?.focus();
    },
  }));

  const connect = useCallback(async () => {
    const t = term.current;
    if (!t) return;
    sock.current?.close();
    setError(null);
    setState('connecting');
    try {
      const { path, ticket } = await api.post<{ path: string; ticket: string }>(`/api/labs/instances/${labId}/terminal/`);
      const ws = new WebSocket(wsUrl(path, ticket, t.cols, t.rows));
      ws.binaryType = 'arraybuffer';
      sock.current = ws;
      ws.onopen = () => {
        setState('open');
        ws.send(JSON.stringify({ t: 'r', cols: t.cols, rows: t.rows }));
        t.focus();
      };
      const decoder = new TextDecoder();
      ws.onmessage = (ev) => {
        if (ev.data instanceof ArrayBuffer) {
          const bytes = new Uint8Array(ev.data);
          t.write(bytes);
          outputCb.current?.(decoder.decode(bytes, { stream: true }));
        } else if (typeof ev.data === 'string') {
          t.write(ev.data);
          outputCb.current?.(ev.data);
        }
      };
      ws.onclose = (ev) => {
        if (sock.current !== ws) return;
        setState('closed');
        if (ev.code >= 4000) setError(ev.reason || 'The terminal was refused.');
      };
    } catch (err) {
      setState('closed');
      setError(messageOf(err));
    }
  }, [labId]);

  useEffect(() => {
    if (!host.current) return;
    const t = new Terminal({
      theme: THEME,
      fontFamily: '"JetBrains Mono", "Fira Code", ui-monospace, Menlo, Consolas, monospace',
      fontSize: 14,
      cursorBlink: true,
      scrollback: 5000,
      convertEol: false,
      allowProposedApi: false,
    });
    const f = new FitAddon();
    t.loadAddon(f);
    t.open(host.current);
    term.current = t;
    fit.current = f;
    try {
      f.fit();
    } catch {
      /* not laid out yet */
    }
    const input = t.onData((d) => {
      const ws = sock.current;
      if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ t: 'i', d }));
    });
    const resize = t.onResize(({ cols, rows }) => {
      const ws = sock.current;
      if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ t: 'r', cols, rows }));
    });
    const ro = new ResizeObserver(() => {
      try {
        f.fit();
      } catch {
        /* hidden */
      }
    });
    ro.observe(host.current);
    void connect();
    return () => {
      ro.disconnect();
      input.dispose();
      resize.dispose();
      const ws = sock.current;
      sock.current = null;
      ws?.close();
      t.dispose();
      term.current = null;
    };
  }, [connect]);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Box
        sx={{
          position: 'relative',
          borderRadius: '6px',
          overflow: 'hidden',
          border: '1px solid #1f3b2b',
          backgroundColor: THEME.background,
          p: 1,
          '& .xterm': { height: `${height}px` },
        }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            px: 1,
            pb: 1,
            fontFamily: 'monospace',
            fontSize: 12,
            color: '#8fb8a0',
          }}
        >
          <Box component="span" sx={{ width: 10, height: 10, borderRadius: '50%', backgroundColor: '#e2484d' }} />
          <Box component="span" sx={{ width: 10, height: 10, borderRadius: '50%', backgroundColor: '#fcd116' }} />
          <Box component="span" sx={{ width: 10, height: 10, borderRadius: '50%', backgroundColor: '#35c47c' }} />
          <Box component="span" sx={{ ml: 1 }}>
            learner@workbench — {state === 'open' ? 'connected' : state === 'connecting' ? 'connecting…' : 'disconnected'}
          </Box>
        </Box>
        <div ref={host} role="application" aria-label="Lab terminal. Type commands here." />
      </Box>
      {error && <Alert severity="error">{error}</Alert>}
      {state === 'closed' && (
        <Box>
          <Button size="small" variant="outlined" onClick={() => void connect()}>
            <RefreshIcon /> Reconnect
          </Button>
        </Box>
      )}
    </Box>
  );
}
