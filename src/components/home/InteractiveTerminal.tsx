import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import { ArrowRight, CornerDownLeft, Wine } from 'lucide-react';
import { Link } from 'react-router-dom';
import { weddingDrinks } from '@/data/houseMenuData';
import './interactive-terminal.css';

type Command = 'help' | 'whoami' | 'alias' | 'id' | 'manifesto' | 'projects' | 'writing' | 'timeline' | 'about' | 'pour' | 'tarot' | 'egg' | 'unknown';
interface TerminalEntry { id: number; input: string; command: Command; egg?: string }

const INITIAL_ENTRIES: TerminalEntry[] = [
  { id: 1, input: 'whoami', command: 'whoami' },
  { id: 2, input: 'alias me', command: 'alias' },
  { id: 3, input: 'id', command: 'id' },
  { id: 4, input: 'cat ~/manifesto.md', command: 'manifesto' },
];

const COMMANDS: Record<string, Command> = {
  help: 'help', whoami: 'whoami', alias: 'alias', 'alias me': 'alias', id: 'id',
  manifesto: 'manifesto', 'cat ~/manifesto.md': 'manifesto', projects: 'projects',
  writing: 'writing', timeline: 'timeline', about: 'about', pour: 'pour', bar: 'pour',
  menu: 'pour', tarot: 'tarot',
};

const HELP_COMMANDS = [
  { command: 'whoami', description: 'The short version' },
  { command: 'projects', description: 'Things I’ve built' },
  { command: 'writing', description: 'Notes and write-ups' },
  { command: 'timeline', description: 'How I got here' },
  { command: 'about', description: 'The longer version' },
  { command: 'pour', description: 'The wedding menu' },
  { command: 'tarot', description: 'The cocktail deck' },
  { command: 'clear', description: 'Clear this window' },
];

const ROUTE_RESPONSES = {
  projects: { path: '/projects', copy: 'Things I’ve built and experiments that escaped the notebook.', label: 'View projects' },
  writing: { path: '/blog', copy: 'Write-ups from the security side of the desk.', label: 'Read the writing' },
  timeline: { path: '/timeline', copy: 'The route here had a few side quests.', label: 'View the timeline' },
  about: { path: '/about', copy: 'The slightly longer version of whoami.', label: 'About me' },
  tarot: { path: '/tarot', copy: 'Greek mythology, cocktails, and a full deck to play with.', label: 'Explore the tarot deck' },
};

// Hidden easter eggs — not listed in help. Matched by matchEgg() before the
// regular command table, so they shadow nothing a visitor is told about. The
// prompt line already echoes (and React-escapes) whatever was typed, so these
// are just the punchlines.
const EGGS: Record<string, ReactNode> = {
  sl: (
    <>
      <p>🚂 💨 &middot; &middot; &middot; 🚃 &middot; &middot; 🚃 &mdash; woo woo!</p>
      <p>(you typed <span className="interactive-terminal__bright">sl</span>; you meant <span className="interactive-terminal__bright">ls</span>. the train is the penalty.)</p>
    </>
  ),
  sudo: <>Sorry, user <span className="interactive-terminal__bright">yup.eng</span> is not allowed to execute that as root on this host. This attempt has been mailed to <span className="interactive-terminal__gold">0x1EA7BEEF</span>. (Try <span className="interactive-terminal__bright">sudo -l</span>.)</>,
  sudol: (
    <div className="interactive-terminal__file">
      <div className="interactive-terminal__file-c">Matching Defaults entries for yup.eng on this host:</div>
      <div className="interactive-terminal__file-c">&nbsp;&nbsp;&nbsp;&nbsp;env_reset, mail_badpass, lecture=once, mailto=soc@0x1ea7beef</div>
      <div>&nbsp;</div>
      <div>User yup.eng may run the following commands on this host:</div>
      <div>&nbsp;&nbsp;&nbsp;&nbsp;(root) NOPASSWD: <span className="interactive-terminal__gold">make me a sandwich</span></div>
      <div>&nbsp;&nbsp;&nbsp;&nbsp;(root) NOPASSWD: <span className="interactive-terminal__gold">pour</span></div>
    </div>
  ),
  sandwich: <>Okay. <span className="interactive-terminal__bright">🥪</span></>,
  'sandwich-plain': <>What? Make it yourself.</>,
  sudopour: <>Escalating privileges to the top shelf&hellip; <span className="interactive-terminal__gold">🥃</span> <span className="interactive-terminal__gold">the bar is `pour`.</span></>,
  xss: <>Rendered as text, never executed &mdash; output encoding works. <span className="interactive-terminal__bright">&#10003;</span></>,
  passwd: (
    <div className="interactive-terminal__file">
      <div>root:x:0:0:root:/root:/bin/zsh</div>
      <div>yup:x:1337:1000:does not su to root on principle:/home/yup:/bin/zsh</div>
      <div>recruiter:x:1001:1001:please use the contact form:/dev/null:/usr/sbin/nologin</div>
    </div>
  ),
  secrets: (
    <div className="interactive-terminal__file">
      <div className="interactive-terminal__file-c"># you really thought it would be in here?</div>
      <div>API_KEY=not-committed-i-promise</div>
      <div>DB_PASSWORD=hunter2</div>
      <div>AWS_SECRET_ACCESS_KEY=&#9608;&#9608;&#9608;&#9608;&#9608;&#9608;&#9608;&#9608;  <span className="interactive-terminal__file-c"># rotated the moment you read this</span></div>
      <div className="interactive-terminal__file-c"># TODO: move these to a vault, like I tell every client</div>
    </div>
  ),
  flag: (
    <>
      <p><span className="interactive-terminal__gold">{'flag{the_real_flag_was_the_bugs_we_filed_along_the_way}'}</span></p>
      <p>Nice. There are a few more hidden in here.</p>
    </>
  ),
};

function matchEgg(normalized: string): string | null {
  if (normalized === 'sl') return 'sl';
  if (normalized === 'sudo make me a sandwich') return 'sandwich';
  if (normalized === 'make me a sandwich') return 'sandwich-plain';
  if (normalized === 'sudo pour' || normalized === 'sudo bar' || normalized === 'sudo menu') return 'sudopour';
  if (normalized === 'sudo -l' || normalized === 'sudo --list' || normalized === 'sudo -ll') return 'sudol';
  if (normalized === 'sudo' || normalized.startsWith('sudo ')) return 'sudo';
  if (normalized === 'cat /etc/passwd') return 'passwd';
  if (normalized === 'cat secrets.env' || normalized === 'cat .env' || normalized === 'cat secrets') return 'secrets';
  if (normalized === 'flag' || normalized === 'cat flag.txt' || normalized === 'cat flag' || normalized === 'getflag') return 'flag';
  if (normalized.includes('<script')) return 'xss';
  return null;
}

const MAX_ENTRIES = 12;
const MAX_HISTORY = 32;

export default function InteractiveTerminal() {
  const uniqueId = useId();
  const [entries, setEntries] = useState<TerminalEntry[]>(INITIAL_ENTRIES);
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const inputElement = useRef<HTMLInputElement>(null);
  const outputElement = useRef<HTMLDivElement>(null);
  const latestEntry = useRef<HTMLDivElement>(null);
  const nextId = useRef(INITIAL_ENTRIES.length + 1);
  const draft = useRef('');
  const shouldScroll = useRef(false);

  useEffect(() => {
    if (!shouldScroll.current || !outputElement.current) return;
    shouldScroll.current = false;
    // Scroll the transcript without moving the page or stealing input focus.
    outputElement.current.scrollTop = latestEntry.current?.offsetTop ?? 0;
  }, [entries]);

  function runCommand(value: string) {
    const entered = value.trim();
    if (!entered) return;
    const normalized = entered.toLowerCase().replace(/\s+/g, ' ');
    setInput('');
    setHistoryIndex(null);
    draft.current = '';
    setHistory((previous) => previous[previous.length - 1] === entered ? previous : [...previous, entered].slice(-MAX_HISTORY));
    shouldScroll.current = true;

    if (normalized === 'clear') {
      setEntries([]);
      setAnnouncement('Terminal cleared. The command prompt and shortcuts are still available.');
      return;
    }

    const eggKey = matchEgg(normalized);
    const command = eggKey
      ? 'egg'
      : (Object.prototype.hasOwnProperty.call(COMMANDS, normalized) ? COMMANDS[normalized] : 'unknown');
    const entry: TerminalEntry = { id: nextId.current++, input: entered, command, egg: eggKey ?? undefined };
    setEntries((previous) => [...previous, entry].slice(-MAX_ENTRIES));
    if (command === 'pour') setAnnouncement('Wedding menu shown: five drinks, with a link to their ingredients and stories.');
    else if (command === 'help') setAnnouncement('Available commands shown. You can tap a command or type it below.');
    else if (command === 'unknown') setAnnouncement('Command not found. Try help for the available commands.');
    else setAnnouncement(`${entered}: response added to the terminal output.`);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const restorePrompt = submitter instanceof HTMLButtonElement && document.activeElement !== inputElement.current;
    runCommand(input);
    if (restorePrompt) requestAnimationFrame(() => inputElement.current?.focus({ preventScroll: true }));
  }

  function browseHistory(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing || event.altKey || event.ctrlKey || event.metaKey || !history.length) return;
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    if (event.key === 'ArrowDown' && historyIndex === null) return;
    event.preventDefault();

    let next: number | null;
    if (event.key === 'ArrowUp') {
      if (historyIndex === null) draft.current = input;
      next = historyIndex === null ? history.length - 1 : Math.max(0, historyIndex - 1);
    } else {
      next = historyIndex! + 1 >= history.length ? null : historyIndex! + 1;
    }
    const recalled = next === null ? draft.current : history[next];
    setHistoryIndex(next);
    setInput(recalled);
    requestAnimationFrame(() => inputElement.current?.setSelectionRange(recalled.length, recalled.length));
  }

  function response(entry: TerminalEntry) {
    if (entry.command === 'egg') return entry.egg ? EGGS[entry.egg] : null;
    const command = entry.command;
    if (command in ROUTE_RESPONSES) {
      const route = ROUTE_RESPONSES[command as keyof typeof ROUTE_RESPONSES];
      return <><p>{route.copy}</p><Link className="interactive-terminal__link" to={route.path}>{route.label}<ArrowRight size={13} aria-hidden="true" /></Link></>;
    }
    switch (command) {
      case 'whoami': return <span className="interactive-terminal__bright">yup.eng</span>;
      case 'alias': return <>me=<span className="interactive-terminal__bright">'vificatem'</span></>;
      case 'id': return <>uid=1337(<span className="interactive-terminal__bright">yup.eng</span>) gid=1000(security) groups=security,entrepreneur,f&amp;b</>;
      case 'manifesto': return <>I break and harden systems by day, and build the things I wish existed by night.</>;
      case 'help': return <>
        <p>Pick a command. The bar is under <span className="interactive-terminal__gold">pour</span>.</p>
        <div className="interactive-terminal__help">
          {HELP_COMMANDS.map((item) => <button key={item.command} type="button" onClick={(event) => {
            runCommand(item.command);
            if (item.command === 'clear' && event.detail === 0) requestAnimationFrame(() => inputElement.current?.focus({ preventScroll: true }));
          }} className={item.command === 'pour' ? 'interactive-terminal__bar-command' : undefined}>
            <span>{item.command}</span><small>{item.description}</small>
          </button>)}
        </div>
      </>;
      case 'pour': return <section className="interactive-terminal__menu" aria-label="Wedding menu preview">
        <h3><Wine size={15} aria-hidden="true" />Wedding menu <span>· five drinks</span></h3>
        <ul>{weddingDrinks.map((drink) => <li key={drink.id}>{drink.name}</li>)}</ul>
        <Link className="interactive-terminal__link" to="/bar">Ingredients &amp; stories<ArrowRight size={13} aria-hidden="true" /></Link>
      </section>;
      case 'unknown': return <>Not on the menu. Try <button type="button" className="interactive-terminal__inline-command" onClick={() => runCommand('help')}>help</button>.</>;
      default: return null;
    }
  }

  return (
    <section className="interactive-terminal" aria-label="Explore the site through the terminal">
      <div ref={outputElement} className="interactive-terminal__output" role="region" aria-label="Terminal output" tabIndex={0}>
        {entries.map((entry, index) => <div key={entry.id} ref={index === entries.length - 1 ? latestEntry : undefined} className="interactive-terminal__entry">
          <div className="interactive-terminal__command"><span aria-hidden="true">$</span> <span>{entry.input}</span></div>
          <div className="interactive-terminal__response">{response(entry)}</div>
        </div>)}
        {entries.length === 0 && <p className="interactive-terminal__empty">A clean slate. Try <span>help</span> or <span>pour</span>.</p>}
      </div>
      <form className="interactive-terminal__prompt" onSubmit={submit}>
        <span className="interactive-terminal__dollar" aria-hidden="true">$</span>
        <label htmlFor={`${uniqueId}-command`} className="sr-only">Terminal command</label>
        <input ref={inputElement} id={`${uniqueId}-command`} name="command" type="text" value={input} onChange={(event) => { setInput(event.target.value); setHistoryIndex(null); }} onKeyDown={browseHistory} placeholder="Try help or pour" maxLength={120} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="go" aria-describedby={`${uniqueId}-hint`} />
        <button type="submit" aria-label="Run command" disabled={!input.trim()}><CornerDownLeft size={17} aria-hidden="true" /></button>
      </form>
      <p id={`${uniqueId}-hint`} className="sr-only">Enter a command, or use a shortcut below. Up and down recall your command history. Tab moves between controls.</p>
      <div className="interactive-terminal__shortcuts" role="group" aria-label="Terminal shortcuts">
        <span>Try:</span>
        {['help', 'projects', 'pour', 'tarot'].map((command) => <button key={command} type="button" onClick={() => runCommand(command)} className={command === 'pour' ? 'interactive-terminal__bar-command' : undefined}>{command === 'pour' && <Wine size={13} aria-hidden="true" />}{command}</button>)}
      </div>
      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">{announcement}</p>
    </section>
  );
}
