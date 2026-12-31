import type { Demo } from './demo.js';

/** Live examples per element. The markup and script are shown exactly as they run. */
export const DEMOS: Record<string, Demo[]> = {
  'mx-button': [
    {
      title: 'Variants',
      note: 'One primary action per view; secondary for the rest, ghost in toolbars, danger for destructive actions.',
      html: `
        <mx-button variant="primary" icon="plus">New issue</mx-button>
        <mx-button>Cancel</mx-button>
        <mx-button variant="ghost" icon="filter">Filter</mx-button>
        <mx-button variant="danger" icon="trash">Delete</mx-button>
        <mx-button variant="danger" solid>Delete for good</mx-button>`,
    },
    {
      title: 'Sizes, icons, states',
      html: `
        <mx-button size="sm">Small</mx-button>
        <mx-button>Medium</mx-button>
        <mx-button size="lg" variant="primary">Large</mx-button>
        <mx-button size="lg" variant="primary" arrow>Get started</mx-button>
        <mx-button icon="copy" icon-only label="Copy link"></mx-button>
        <mx-button loading>Saving</mx-button>
        <mx-button disabled>Disabled</mx-button>
        <mx-button id="pin" icon="target" toggle pressed>Pinned</mx-button>`,
      js: `
        const pin = document.querySelector('#pin');
        pin.addEventListener('click', () => { pin.pressed = !pin.pressed; });`,
    },
    {
      title: 'In a form',
      note: 'type="submit" and type="reset" act on the form the button belongs to, even from inside a shadow root.',
      layout: 'column',
      html: `
        <form id="rename" style="display:flex;gap:8px;align-items:end;flex-wrap:wrap">
          <mx-input name="title" label="Title" value="Quarterly plan" required></mx-input>
          <mx-button type="reset">Reset</mx-button>
          <mx-button type="submit" variant="primary">Save</mx-button>
        </form>
        <output id="rename-out" style="color:var(--mx-text-muted);font-size:var(--mx-text-sm)">Submit to see the form data.</output>`,
      js: `
        document.querySelector('#rename').addEventListener('submit', (e) => {
          e.preventDefault();
          const data = Object.fromEntries(new FormData(e.target));
          document.querySelector('#rename-out').textContent = 'Submitted: ' + JSON.stringify(data);
        });`,
    },
  ],
  'mx-icon': [
    {
      title: 'The line set',
      note: '16 px, 1.5 px stroke. Decorative unless it has a label. Directional icons mirror under RTL — try the toggle.',
      html: `
        <mx-icon name="inbox"></mx-icon><mx-icon name="issues"></mx-icon><mx-icon name="board"></mx-icon>
        <mx-icon name="calendar"></mx-icon><mx-icon name="search"></mx-icon><mx-icon name="filter"></mx-icon>
        <mx-icon name="chevron-left"></mx-icon><mx-icon name="chevron-right"></mx-icon><mx-icon name="arrow-left"></mx-icon>
        <mx-icon name="undo"></mx-icon><mx-icon name="redo"></mx-icon>
        <mx-icon name="bell" size="24" label="Notifications"></mx-icon>`,
    },
  ],
  'mx-kbd': [
    { title: 'Shortcuts', html: `<span>Open the command menu with <mx-kbd>⌘</mx-kbd> <mx-kbd>K</mx-kbd>, archive with <mx-kbd>E</mx-kbd>.</span>` },
  ],
  'mx-input': [
    {
      title: 'Hints, units, passwords',
      note: 'An error takes the place of the hint. A required field says it is empty after you change and leave it.',
      layout: 'column',
      html: `
        <mx-input label="Name" hint="As in the passport" required></mx-input>
        <mx-input label="Weight" unit="kg" inputmode="decimal" value="12" clearable></mx-input>
        <mx-input label="Password" type="password" value="correct horse"></mx-input>`,
    },
    {
      title: 'Fields',
      layout: 'column',
      html: `
        <mx-input label="Title" placeholder="What needs doing?"></mx-input>
        <mx-input label="Search" icon="search" type="search" placeholder="Issues, people, projects"></mx-input>
        <mx-input label="Email" value="ada@" error="Enter an address like name@example.com"></mx-input>`,
    },
    {
      title: 'Required, in a form',
      note: 'The browser blocks submission and shows kitStrings.valueMissing at the field.',
      layout: 'column',
      html: `
        <form id="f-in" style="display:flex;gap:8px;align-items:end">
          <mx-input name="project" label="Project name" required></mx-input>
          <mx-button type="submit" variant="primary">Create</mx-button>
        </form>`,
      js: `document.querySelector('#f-in').addEventListener('submit', (e) => { e.preventDefault(); alert('Created ' + new FormData(e.target).get('project')); });`,
    },
  ],
  'mx-textarea': [
    {
      title: 'Grows with its text, @mentions',
      note: 'Type @ and a name. ↑ ↓ choose, Enter or Tab insert, Esc closes.',
      layout: 'column',
      html: `<mx-textarea id="comment" label="Comment" placeholder="Write a comment… try @ad"></mx-textarea>`,
      js: `
        document.querySelector('#comment').mentions = [
          { id: 'u1', label: 'Ada Lovelace', hint: 'Engineering', color: '#4cb782' },
          { id: 'u2', label: 'Alan Turing', hint: 'Research', color: '#f25fd0' },
          { id: 'u3', label: 'Grace Hopper', hint: 'Platform', color: '#f2994a' },
        ];`,
    },
  ],
  'mx-select': [
    {
      title: 'Single choice',
      note: 'Focus the field and press ↓, or start typing: the list opens filtered. Bottom sheet on phones.',
      html: `
        <mx-select id="status" label="Status" value="doing" style="width:220px"></mx-select>
        <mx-select id="assignee" label="Assignee" placeholder="Nobody" style="width:220px"></mx-select>`,
      js: `
        document.querySelector('#status').options = [
          { value: 'backlog', label: 'Backlog' }, { value: 'todo', label: 'Todo' },
          { value: 'doing', label: 'In progress' }, { value: 'review', label: 'In review' }, { value: 'done', label: 'Done' },
        ];
        document.querySelector('#assignee').options = ['Ada Lovelace', 'Alan Turing', 'Grace Hopper', 'Edsger Dijkstra',
          'Barbara Liskov', 'Donald Knuth', 'Margaret Hamilton', 'Ken Thompson'].map((n) => ({ value: n, label: n, icon: 'user' }));`,
    },
    {
      title: 'Several values',
      html: `<mx-select id="labels" label="Labels" multiple style="width:260px"></mx-select>`,
      js: `
        const labels = document.querySelector('#labels');
        labels.options = ['Bug', 'Feature', 'Design', 'Docs', 'Performance'].map((l) => ({ value: l.toLowerCase(), label: l }));
        labels.values = ['bug', 'docs'];`,
    },
  ],
  'mx-date-picker': [
    {
      title: 'A day',
      note: 'Arrows move by day and week, PageUp / PageDown by month (Shift: year), Home / End to the week’s ends. Or type a date in the locale’s order.',
      html: `
        <mx-date-picker label="Due" value="2026-11-18" style="width:220px"></mx-date-picker>
        <mx-date-picker label="Start" placeholder="Not set" style="width:220px"></mx-date-picker>`,
    },
    {
      title: 'A range, and a month',
      html: `
        <mx-date-picker id="cycle" label="Cycle" range style="width:260px"></mx-date-picker>
        <mx-date-picker label="Billing month" mode="month" value="2026-11" style="width:200px"></mx-date-picker>`,
      js: `
        const cycle = document.querySelector('#cycle');
        cycle.start = Date.UTC(2026, 10, 2);
        cycle.end = Date.UTC(2026, 10, 15);`,
    },
  ],
  'mx-switch': [
    {
      title: 'Settings',
      layout: 'column',
      html: `
        <mx-switch checked>Email me about mentions</mx-switch>
        <mx-switch>Weekly digest</mx-switch>
        <mx-switch disabled>Desktop notifications (blocked by the browser)</mx-switch>`,
    },
  ],
  'mx-segmented': [
    {
      title: 'View switcher',
      note: 'One Tab stop; arrows (mirrored in RTL), Home and End pick.',
      html: `<mx-segmented id="view" label="View"></mx-segmented> <mx-segmented id="density" label="Density" size="sm"></mx-segmented>`,
      js: `
        const view = document.querySelector('#view');
        view.options = [{ value: 'list', label: 'List', icon: 'list' }, { value: 'board', label: 'Board', icon: 'board' }, { value: 'timeline', label: 'Timeline', icon: 'timeline' }];
        view.value = 'board';
        const density = document.querySelector('#density');
        density.options = [{ value: 'compact', label: 'Compact' }, { value: 'comfy', label: 'Comfortable' }];
        density.value = 'compact';`,
    },
  ],
  'mx-dialog': [
    {
      title: 'confirmDialog(), promptDialog()',
      note: 'Questions without window.confirm(): a promise, a sheet on phones. A dangerous one starts on Cancel.',
      html: `
        <mx-button id="ask-delete" variant="danger" icon="trash">Delete project</mx-button>
        <mx-button id="ask-name" icon="edit">Rename</mx-button>
        <output id="ask-out" style="color:var(--mx-text-muted);font-size:var(--mx-text-sm)"></output>`,
      js: `
        import { confirmDialog, promptDialog } from '@saidmashhud/modx-ui';

        const out = document.querySelector('#ask-out');
        document.querySelector('#ask-delete').addEventListener('click', async () => {
          const yes = await confirmDialog({ heading: 'Delete the project?', message: 'Its 12 issues go too.', confirm: 'Delete', danger: true });
          out.textContent = yes ? 'Deleted' : 'Kept';
        });
        document.querySelector('#ask-name').addEventListener('click', async () => {
          const name = await promptDialog({ heading: 'Rename project', label: 'Name', value: 'Mobile app', required: true });
          out.textContent = name === null ? 'Not renamed' : 'Now: ' + name;
        });`,
    },
    {
      title: 'Modal',
      note: 'Esc, ×, or a click on the backdrop close it; a text selection dragged out of it does not. Focus comes back to the button.',
      html: `
        <mx-button id="open-rename" variant="primary">Rename project</mx-button>
        <mx-dialog id="rename-dialog" heading="Rename project" width="440px">
          <div style="padding:16px;display:grid;gap:12px">
            <mx-input label="Name" value="Mobile app"></mx-input>
            <p style="margin:0;color:var(--mx-text-muted)">Links to the old name keep working.</p>
          </div>
          <mx-button slot="footer" id="cancel-rename">Cancel</mx-button>
          <mx-button slot="footer" variant="primary" id="save-rename">Rename</mx-button>
        </mx-dialog>`,
      js: `
        const dialog = document.querySelector('#rename-dialog');
        document.querySelector('#open-rename').addEventListener('click', () => { dialog.open = true; });
        for (const id of ['#cancel-rename', '#save-rename']) document.querySelector(id).addEventListener('click', () => dialog.close());`,
    },
  ],
  'mx-popover': [
    {
      title: 'Anchored panel',
      note: 'The Popover API: top layer, light dismiss, flips to stay on screen; a bottom sheet on phones.',
      html: `
        <mx-button id="pop-btn" icon-end="chevron-down">Display</mx-button>
        <mx-popover id="pop">
          <div style="padding:12px;display:grid;gap:10px;min-width:220px">
            <mx-switch checked>Show sub-issues</mx-switch>
            <mx-switch>Show empty groups</mx-switch>
          </div>
        </mx-popover>`,
      js: `
        const btn = document.querySelector('#pop-btn');
        btn.addEventListener('click', () => document.querySelector('#pop').show(btn, 'bottom-start'));`,
    },
  ],
  'mx-command-list': [
    {
      title: 'Command menu',
      note: 'Focus stays in the search box; ↑ ↓ Home End move, Enter runs. Fuzzy, grouped.',
      layout: 'tall',
      html: `
        <div style="width:min(420px,100%);border-radius:var(--mx-radius-lg);box-shadow:var(--mx-shadow-popover);background:var(--mx-surface-overlay)">
          <mx-command-list id="cmd" aria-label="Commands" placeholder="Type a command…"></mx-command-list>
        </div>
        <output id="cmd-out" style="color:var(--mx-text-muted);font-size:var(--mx-text-sm)"></output>`,
      js: `
        const cmd = document.querySelector('#cmd');
        cmd.items = [
          { value: 'assign', label: 'Assign to me', group: 'Issue', icon: 'user', shortcut: ['I'] },
          { value: 'status', label: 'Change status', group: 'Issue', icon: 'cycle', shortcut: ['S'] },
          { value: 'label', label: 'Add label', group: 'Issue', icon: 'tag', shortcut: ['L'] },
          { value: 'copy', label: 'Copy link', group: 'Issue', icon: 'link', shortcut: ['⌘', '⇧', ','] },
          { value: 'move', label: 'Move to…', group: 'Issue', icon: 'folder', items: [{ value: 'design', label: 'Design' }, { value: 'web', label: 'Web' }] },
          { value: 'delete', label: 'Delete', group: 'Issue', icon: 'trash', danger: true, separator: true },
          { value: 'theme', label: 'Switch theme', group: 'Settings', icon: 'moon' },
          { value: 'keys', label: 'Keyboard shortcuts', group: 'Settings', icon: 'keyboard', shortcut: ['?'] },
        ];
        cmd.addEventListener('mx-select', (e) => { document.querySelector('#cmd-out').textContent = 'Ran: ' + e.detail.value; });`,
    },
    {
      title: 'openPicker()',
      note: 'One call: a popover with a command list, anchored to any element, focus returned on close.',
      html: `<mx-button id="prio" icon="sliders">Priority: Medium</mx-button>`,
      js: `
        import { openPicker } from '@saidmashhud/modx-ui';

        const b = document.querySelector('#prio');
        const items = ['No priority', 'Urgent', 'High', 'Medium', 'Low'].map((label, i) => ({ value: String(i), label }));
        let current = '3';
        b.addEventListener('click', () => openPicker({
          anchor: b, items, selected: [current], placeholder: 'Set priority…',
          onSelect: (v) => { current = v; b.textContent = 'Priority: ' + items[+v].label; },
        }));`,
    },
  ],
  'mx-tooltip': [
    {
      title: 'Names for icon buttons',
      note: 'Hover or focus; the pointer can move onto it, and the next one along opens at once. The text becomes the trigger’s aria-description unless it only repeats the name; Esc hides it without moving focus.',
      html: `
        <mx-tooltip content="Archive" shortcut="E"><mx-button variant="ghost" icon="inbox" icon-only label="Archive"></mx-button></mx-tooltip>
        <mx-tooltip content="Copy link" shortcut="⌘ ⇧ ,"><mx-button variant="ghost" icon="link" icon-only label="Copy link"></mx-button></mx-tooltip>
        <mx-tooltip content="More actions"><mx-button variant="ghost" icon="more" icon-only label="More"></mx-button></mx-tooltip>`,
    },
  ],
  'mx-toast-region': [
    {
      title: 'Toasts',
      note: 'The app owns the list; the region announces politely and sits at the inline end (left in RTL).',
      html: `
        <mx-button id="toast-info">Archive an issue</mx-button>
        <mx-button id="toast-ok">Save</mx-button>
        <mx-button id="toast-err" variant="danger">Fail to save</mx-button>
        <mx-toast-region id="toasts"></mx-toast-region>`,
      js: `
        const region = document.querySelector('#toasts');
        let id = 0;
        const add = (message, tone, action) => {
          const t = { id: ++id, message, tone, action };
          region.toasts = [...region.toasts, t];
          const leave = () => { if (held) setTimeout(leave, 1000); else region.toasts = region.toasts.filter((x) => x !== t); };
          setTimeout(leave, tone === 'danger' ? 10000 : 5000);
        };
        let held = false; /* the pointer or the focus is on a toast: wait */
        region.addEventListener('mx-toast-hold', (e) => { held = e.detail; });
        region.addEventListener('mx-toast-dismiss', (e) => { region.toasts = region.toasts.filter((t) => t.id !== e.detail); });
        region.addEventListener('mx-toast-action', (e) => { region.toasts = region.toasts.filter((t) => t.id !== e.detail); add('Restored', 'success'); });
        document.querySelector('#toast-info').addEventListener('click', () => add('Issue archived', 'info', { label: 'Undo' }));
        document.querySelector('#toast-ok').addEventListener('click', () => add('Saved', 'success'));
        document.querySelector('#toast-err').addEventListener('click', () => add('Could not reach the server', 'danger'));`,
    },
  ],
  'mx-nav-item': [
    {
      title: 'Sidebar',
      layout: 'column',
      html: `
        <nav aria-label="Workspace" style="width:240px">
          <mx-nav-item href="#inbox" icon="inbox" count="4" active>Inbox</mx-nav-item>
          <mx-nav-item href="#issues" icon="issues">My issues</mx-nav-item>
          <mx-nav-item href="#eng" color="#4ea7fc">Engineering</mx-nav-item>
          <mx-nav-item href="#eng-mobile" depth="1" icon="layers">Mobile</mx-nav-item>
        </nav>`,
    },
  ],
  'mx-breadcrumbs': [
    {
      title: 'Trail with a back button',
      note: 'The back button goes to the parent; on phones only it remains. Chevrons point the reading way in RTL.',
      html: `<mx-breadcrumbs id="crumbs" current="ENG-142"></mx-breadcrumbs>`,
      js: `document.querySelector('#crumbs').items = [{ label: 'Engineering', href: '#eng' }, { label: 'Mobile app', href: '#mobile' }];`,
    },
  ],
  'mx-avatar-group': [
    {
      title: 'People on a task',
      note: 'Past `max` the rest are counted; screen readers hear "and 2 more".',
      html: `<mx-avatar-group id="people" label="Watchers"></mx-avatar-group>`,
      js: `
        document.querySelector('#people').people = [
          { name: 'Ada Byron', color: '#4ea7fc' }, { name: 'Alan Turing', color: '#c2410c' }, { name: 'Grace Hopper', color: '#0f766e' },
          { name: 'Emmy Noether', color: '#b45309' }, { name: 'Max Born' }, { name: 'Kurt Godel' },
        ];`,
    },
  ],
  'mx-avatar': [
    {
      title: 'People',
      html: `
        <mx-avatar name="Ada Lovelace" color="#4cb782"></mx-avatar>
        <mx-avatar name="Alan Turing" color="#f25fd0" size="28"></mx-avatar>
        <mx-avatar name="Grace Hopper" color="#f2994a" size="36"></mx-avatar>
        <mx-avatar></mx-avatar>`,
    },
  ],
  'mx-chip': [
    {
      title: 'Labels and filters',
      html: `
        <mx-chip color="#f2555a">Bug</mx-chip>
        <mx-chip color="#4cb782">Feature</mx-chip>
        <mx-chip id="filter-chip" removable interactive><mx-icon slot="icon" name="user" size="12"></mx-icon>Assignee: Ada</mx-chip>`,
      js: `document.querySelector('#filter-chip').addEventListener('mx-remove', (e) => e.target.remove());`,
    },
  ],
  'mx-stat': [
    {
      title: 'A row of figures',
      html: `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:20px;width:100%">
          <mx-stat label="Open issues">128<span slot="hint">12 more than last week</span></mx-stat>
          <mx-stat label="Cycle time" divided>3.4 d</mx-stat>
          <mx-stat label="Overdue" tone="neg" divided>7</mx-stat>
          <mx-stat label="Shipped" tone="pos" divided>41</mx-stat>
        </div>`,
    },
  ],
  'mx-empty': [
    {
      title: 'Nothing yet',
      layout: 'column',
      html: `
        <mx-empty icon="inbox" heading="Inbox zero">
          New mentions, assignments and reviews show up here.
          <mx-button slot="action" variant="primary" icon="plus">New issue</mx-button>
        </mx-empty>`,
    },
  ],
  'mx-spinner': [
    { title: 'Loading', note: 'For reduced motion it breathes instead of turning.', html: `<mx-spinner></mx-spinner> <mx-spinner size="24"></mx-spinner> <mx-button loading>Saving</mx-button>` },
  ],
  'mx-status-icon': [
    {
      title: 'Workflow states',
      html: `
        <span style="display:inline-flex;gap:8px;align-items:center"><mx-status-icon status="backlog"></mx-status-icon>Backlog</span>
        <span style="display:inline-flex;gap:8px;align-items:center"><mx-status-icon status="todo"></mx-status-icon>Todo</span>
        <span style="display:inline-flex;gap:8px;align-items:center"><mx-status-icon status="in_progress"></mx-status-icon>In progress</span>
        <span style="display:inline-flex;gap:8px;align-items:center"><mx-status-icon status="in_review"></mx-status-icon>In review</span>
        <span style="display:inline-flex;gap:8px;align-items:center"><mx-status-icon status="done"></mx-status-icon>Done</span>
        <span style="display:inline-flex;gap:8px;align-items:center"><mx-status-icon status="canceled"></mx-status-icon>Canceled</span>`,
    },
  ],
  'mx-priority-icon': [
    {
      title: 'Priorities',
      html: `
        <span style="display:inline-flex;gap:8px;align-items:center"><mx-priority-icon priority="1"></mx-priority-icon>Urgent</span>
        <span style="display:inline-flex;gap:8px;align-items:center"><mx-priority-icon priority="2"></mx-priority-icon>High</span>
        <span style="display:inline-flex;gap:8px;align-items:center"><mx-priority-icon priority="3"></mx-priority-icon>Medium</span>
        <span style="display:inline-flex;gap:8px;align-items:center"><mx-priority-icon priority="4"></mx-priority-icon>Low</span>
        <span style="display:inline-flex;gap:8px;align-items:center"><mx-priority-icon priority="0"></mx-priority-icon>None</span>`,
    },
  ],
  'mx-illustration': [
    {
      title: 'Scenes',
      note: 'The kit’s isometric line work: plan (dashed) is not built yet, the bright module is the one that matters.',
      html: `
        <mx-illustration scene="stack"></mx-illustration>
        <mx-illustration scene="plan"></mx-illustration>
        <mx-illustration scene="columns"></mx-illustration>
        <mx-illustration scene="module"></mx-illustration>`,
    },
  ],
  'mx-markdown': [
    {
      title: 'Safe rendering',
      note: 'Every run of text is a text node: the <img onerror> below stays text.',
      layout: 'column',
      html: `<mx-markdown id="md" style="max-width:520px"></mx-markdown>`,
      js: `
        document.querySelector('#md').source = [
          '### Release notes',
          'Ship **RTL** support and the *docs site*; see [the plan](https://github.com/saidmashhud/modx-ui).',
          '',
          '- logical CSS everywhere',
          '- mirrored keys and icons',
          '',
          '> Overlays follow the nearest dir.',
          '',
          '<img src=x onerror=alert(1)>',
        ].join('\\n');`,
    },
  ],
  'mx-checkbox': [
    {
      title: 'Checkboxes',
      note: 'Space toggles; the label is part of the target. A "select all" over a partly chosen list is indeterminate.',
      layout: 'column',
      html: `
        <mx-checkbox id="all" indeterminate>All projects</mx-checkbox>
        <div id="projects" style="display:grid;gap:6px;padding-inline-start:24px">
          <mx-checkbox checked>Mobile app</mx-checkbox>
          <mx-checkbox>Web app</mx-checkbox>
          <mx-checkbox checked>API</mx-checkbox>
        </div>
        <mx-checkbox disabled>Archived (read only)</mx-checkbox>`,
      js: `
        const all = document.querySelector('#all');
        const items = [...document.querySelectorAll('#projects mx-checkbox')];
        const sync = () => {
          const on = items.filter((c) => c.checked).length;
          all.checked = on === items.length;
          all.indeterminate = on > 0 && on < items.length;
        };
        all.addEventListener('mx-change', (e) => { for (const c of items) c.checked = e.detail; });
        for (const c of items) c.addEventListener('mx-change', sync);`,
    },
    {
      title: 'Required, in a form',
      layout: 'column',
      html: `
        <form id="f-terms" style="display:flex;gap:12px;align-items:center;flex-wrap:wrap">
          <mx-checkbox name="terms" value="accepted" required>I accept the terms</mx-checkbox>
          <mx-button type="submit" variant="primary">Continue</mx-button>
        </form>`,
      js: `document.querySelector('#f-terms').addEventListener('submit', (e) => { e.preventDefault(); alert('terms=' + new FormData(e.target).get('terms')); });`,
    },
  ],
  'mx-radio-group': [
    {
      title: 'One of several',
      note: 'One Tab stop; arrows move and choose (mirrored in RTL), skipping disabled radios.',
      html: `
        <mx-radio-group id="prio" label="Priority" value="medium">
          <mx-radio value="low">Low</mx-radio>
          <mx-radio value="medium">Medium</mx-radio>
          <mx-radio value="high">High</mx-radio>
          <mx-radio value="urgent" disabled>Urgent (admins only)</mx-radio>
        </mx-radio-group>
        <mx-radio-group label="View" orientation="horizontal" value="list">
          <mx-radio value="list">List</mx-radio><mx-radio value="board">Board</mx-radio><mx-radio value="timeline">Timeline</mx-radio>
        </mx-radio-group>`,
    },
  ],
  'mx-radio': [
    {
      title: 'Inside a group',
      note: 'A radio does nothing alone: the group owns the value, the keys and the form.',
      html: `
        <mx-radio-group label="Repeat" value="weekly">
          <mx-radio value="daily">Daily</mx-radio><mx-radio value="weekly">Weekly</mx-radio><mx-radio value="monthly">Monthly</mx-radio>
        </mx-radio-group>`,
    },
  ],
  'mx-combobox': [
    {
      title: 'Type to filter',
      note: 'Type in the field; ↓ ↑ move, Enter chooses, Esc puts the chosen label back. Bottom sheet with a search box on phones.',
      html: `<mx-combobox id="who" label="Assignee" clearable style="width:260px"></mx-combobox>`,
      js: `
        document.querySelector('#who').options = ['Ada Lovelace', 'Alan Turing', 'Grace Hopper', 'Edsger Dijkstra', 'Barbara Liskov',
          'Donald Knuth', 'Margaret Hamilton', 'Ken Thompson', 'Frances Allen'].map((n, i) => ({ value: 'u' + i, label: n, icon: 'user' }));`,
    },
    {
      title: 'Async results',
      note: 'manual: the app answers mx-filter (debounced) with new options; loading shows a spinner. The chosen label survives new results.',
      html: `<mx-combobox id="city" label="City" manual debounce="200" placeholder="Search cities" style="width:260px"></mx-combobox>`,
      js: `
        const CITIES = ['Dushanbe', 'Khujand', 'Bokhtar', 'Kulob', 'Istaravshan', 'Tashkent', 'Samarkand', 'Bukhara', 'Almaty', 'Bishkek'];
        const city = document.querySelector('#city');
        city.addEventListener('mx-filter', (e) => {
          const q = e.detail.toLowerCase();
          city.loading = true;
          setTimeout(() => {   // a pretend server
            city.options = CITIES.filter((c) => c.toLowerCase().includes(q)).map((c) => ({ value: c, label: c }));
            city.loading = false;
          }, 400);
        });
        city.options = CITIES.map((c) => ({ value: c, label: c }));`,
    },
  ],
  'mx-multiselect': [
    {
      title: 'Chips, search, select all',
      note: 'The list stays open while you pick; Backspace in the empty box removes the last chip. Select all takes what the search shows.',
      html: `<mx-multiselect id="labels-ms" label="Labels" style="width:320px"></mx-multiselect>`,
      js: `
        const ms = document.querySelector('#labels-ms');
        ms.options = ['Bug', 'Feature', 'Design', 'Docs', 'Performance', 'Security', 'Accessibility', 'Infra']
          .map((l) => ({ value: l.toLowerCase(), label: l }));
        ms.values = ['bug', 'design'];`,
    },
  ],
  'mx-money-input': [
    {
      title: 'Amount and currency',
      note: 'Digits are grouped as you type, in the locale; the value is a decimal string ("1234.50"), minor gives 123450. Try "." or "," for the fraction.',
      layout: 'column',
      html: `
        <mx-money-input id="amt" label="Amount" value="1234.5" style="max-width:280px"></mx-money-input>
        <mx-money-input label="Fee" currencies="USD" value="15" style="max-width:280px"></mx-money-input>
        <output id="amt-out" style="color:var(--mx-text-muted);font-size:var(--mx-text-sm)"></output>`,
      js: `
        const amt = document.querySelector('#amt');
        const show = () => { document.querySelector('#amt-out').textContent = 'value ' + JSON.stringify(amt.value) + ' · minor ' + amt.minor + ' · ' + amt.code; };
        amt.addEventListener('mx-input', show);
        amt.addEventListener('mx-change', show);
        show();`,
    },
    {
      title: 'In a form, with limits',
      layout: 'column',
      html: `
        <form id="f-pay" style="display:flex;gap:8px;align-items:end;flex-wrap:wrap">
          <mx-money-input name="amount" currency-name="currency" label="Transfer" min="1" max="5000" required currency="USD" style="width:240px"></mx-money-input>
          <mx-button type="submit" variant="primary">Send</mx-button>
        </form>`,
      js: `document.querySelector('#f-pay').addEventListener('submit', (e) => { e.preventDefault(); alert(JSON.stringify(Object.fromEntries(new FormData(e.target)))); });`,
    },
  ],
  'mx-date-range-picker': [
    {
      title: 'A period, with presets',
      note: 'Pick the start, then the end; or a preset. Same calendar, keys and typed dates as mx-date-picker.',
      html: `<mx-date-range-picker id="period" label="Period" style="width:280px"></mx-date-range-picker>`,
      js: `
        import { rangePresets } from '@saidmashhud/modx-ui';

        const period = document.querySelector('#period');
        period.presets = rangePresets();
        period.startDay = '2026-11-02';
        period.endDay = '2026-11-15';`,
    },
  ],
  'mx-file-drop': [
    {
      title: 'Drop or choose',
      note: 'accept, max-size and multiple are checked here; refused files are listed. No uploading: read files or the form data. Only the button on touch screens.',
      layout: 'column',
      html: `
        <mx-file-drop id="drop" label="Attachments" accept="image/*,.pdf" max-size="5000000" multiple style="max-width:420px">
          Images or PDF, up to 5 MB each
        </mx-file-drop>
        <output id="drop-out" style="color:var(--mx-text-muted);font-size:var(--mx-text-sm)"></output>`,
      js: `
        document.querySelector('#drop').addEventListener('mx-change', (e) => {
          document.querySelector('#drop-out').textContent = e.detail.length + ' file(s): ' + e.detail.map((f) => f.name).join(', ');
        });`,
    },
  ],
  'mx-drawer': [
    {
      title: 'Side sheet',
      note: 'Focus stays inside; Esc, × or the backdrop close it, and focus comes back. end is the left edge in RTL. On phones a strip of the page stays visible.',
      html: `
        <mx-button id="open-filters" icon="filter">Filters</mx-button>
        <mx-button id="open-sheet">Bottom sheet</mx-button>
        <mx-drawer id="filters" heading="Filters">
          <div style="padding:16px;display:grid;gap:14px">
            <mx-input label="Search" icon="search"></mx-input>
            <mx-checkbox checked>Only issues assigned to me</mx-checkbox>
            <mx-radio-group label="Sort by" value="updated"><mx-radio value="updated">Last updated</mx-radio><mx-radio value="created">Created</mx-radio></mx-radio-group>
          </div>
          <mx-button slot="footer" id="filters-reset">Reset</mx-button>
          <mx-button slot="footer" variant="primary" id="filters-apply">Apply</mx-button>
        </mx-drawer>
        <mx-drawer id="sheet" heading="Share" placement="bottom">
          <div style="padding:16px;display:grid;gap:10px"><mx-input label="Invite by email" type="email"></mx-input></div>
        </mx-drawer>`,
      js: `
        const filters = document.querySelector('#filters');
        document.querySelector('#open-filters').addEventListener('click', () => { filters.open = true; });
        for (const id of ['#filters-reset', '#filters-apply']) document.querySelector(id).addEventListener('click', () => filters.close());
        document.querySelector('#open-sheet').addEventListener('click', () => { document.querySelector('#sheet').open = true; });`,
    },
  ],
  'mx-tabs': [
    {
      title: 'Tabs',
      note: 'One Tab stop; ← → (mirrored in RTL), Home, End. Automatic activation by default.',
      layout: 'column',
      html: `
        <mx-tabs label="Issue" value="activity">
          <mx-tab panel="overview">Overview</mx-tab>
          <mx-tab panel="activity">Activity <mx-badge count="3" tone="neutral"></mx-badge></mx-tab>
          <mx-tab panel="files" disabled>Files</mx-tab>
          <mx-tab panel="links">Links</mx-tab>
          <mx-tab-panel name="overview">The issue’s description and properties.</mx-tab-panel>
          <mx-tab-panel name="activity">Three comments since yesterday.</mx-tab-panel>
          <mx-tab-panel name="files">No files.</mx-tab-panel>
          <mx-tab-panel name="links">Two linked pull requests.</mx-tab-panel>
        </mx-tabs>`,
    },
    {
      title: 'Manual activation, vertical',
      note: 'activation="manual": arrows move focus, Enter or Space select (for panels that are slow to render).',
      layout: 'column',
      html: `
        <mx-tabs label="Settings" activation="manual" orientation="vertical">
          <mx-tab>Profile</mx-tab><mx-tab>Notifications</mx-tab><mx-tab>Security</mx-tab>
          <mx-tab-panel>Name, avatar, time zone.</mx-tab-panel>
          <mx-tab-panel>Email and push.</mx-tab-panel>
          <mx-tab-panel>Password and sessions.</mx-tab-panel>
        </mx-tabs>`,
    },
  ],
  'mx-tab': [
    { title: 'Inside mx-tabs', layout: 'column', html: `<mx-tabs label="Example"><mx-tab>First</mx-tab><mx-tab>Second</mx-tab><mx-tab-panel>One</mx-tab-panel><mx-tab-panel>Two</mx-tab-panel></mx-tabs>` },
  ],
  'mx-tab-panel': [
    { title: 'Inside mx-tabs', layout: 'column', html: `<mx-tabs label="Example"><mx-tab panel="a">A</mx-tab><mx-tab panel="b">B</mx-tab><mx-tab-panel name="a">Panel A</mx-tab-panel><mx-tab-panel name="b">Panel B</mx-tab-panel></mx-tabs>` },
  ],
  'mx-accordion': [
    {
      title: 'One open at a time',
      note: '↓ ↑ Home End move between headings; Enter or Space toggles. Add multiple to let several stay open.',
      layout: 'column',
      html: `
        <mx-accordion style="max-width:520px">
          <mx-accordion-item heading="How does offline editing work?" open>Writes are queued on the device and sent when the network returns.</mx-accordion-item>
          <mx-accordion-item heading="Can two people edit at once?">Yes: changes arrive live, text merges with OT.</mx-accordion-item>
          <mx-accordion-item heading="Where is my data stored?">On your modx-core server; the browser keeps a copy for offline use.</mx-accordion-item>
        </mx-accordion>`,
    },
  ],
  'mx-accordion-item': [
    {
      title: 'A disclosure on its own',
      layout: 'column',
      html: `<mx-accordion-item heading="Advanced options" style="max-width:420px"><mx-checkbox>Send a copy to myself</mx-checkbox></mx-accordion-item>`,
    },
  ],
  'mx-alert': [
    {
      title: 'Tones',
      note: 'Warning and danger are announced (role="alert"); info and success are polite. No coloured stripe: a tinted box and the tone icon.',
      layout: 'column',
      html: `
        <mx-alert heading="Sync runs in the background">Changes appear for everyone within a second.</mx-alert>
        <mx-alert tone="success" dismissible>Project archived.</mx-alert>
        <mx-alert tone="warning" heading="You are offline">3 changes are queued and will be sent when the connection returns.</mx-alert>
        <mx-alert tone="danger" heading="Could not save" dismissible>
          The server refused the change.
          <mx-button slot="actions" size="sm">Retry</mx-button><mx-button slot="actions" size="sm" variant="ghost">Discard</mx-button>
        </mx-alert>`,
    },
  ],
  'mx-progress': [
    {
      title: 'Determinate and indeterminate',
      layout: 'column',
      html: `
        <mx-progress id="up" label="Uploading 3 files" value="0" show-value style="max-width:360px"></mx-progress>
        <mx-progress label="Connecting" style="max-width:360px"></mx-progress>
        <mx-progress value="100" tone="success" label="Done" style="max-width:360px"></mx-progress>`,
      js: `
        const up = document.querySelector('#up');
        setInterval(() => { up.value = (up.value + 7) % 107; }, 600);`,
    },
  ],
  'mx-skeleton': [
    {
      title: 'Loading placeholders',
      note: 'Decorative: put aria-busy on the region it stands in for.',
      layout: 'column',
      html: `
        <div aria-busy="true" style="display:grid;grid-template-columns:auto 1fr;gap:12px;align-items:center;max-width:420px">
          <mx-skeleton variant="circle" width="36px"></mx-skeleton>
          <mx-skeleton lines="2"></mx-skeleton>
          <mx-skeleton variant="rect" height="120px" style="grid-column:1 / -1"></mx-skeleton>
        </div>`,
    },
  ],
  'mx-badge': [
    {
      title: 'Counts and dots',
      note: 'Past max it reads "99+"; label is what assistive tech hears. Around an element it sits on the top inline-end corner.',
      html: `
        <mx-badge count="4"></mx-badge>
        <mx-badge count="128" tone="danger" label="{n} failed checks"></mx-badge>
        <mx-badge count="12" tone="neutral"></mx-badge>
        <mx-badge count="7" label="{n} unread notifications"><mx-button variant="ghost" icon="bell" label="Notifications"></mx-button></mx-badge>
        <mx-badge dot label="New messages"><mx-avatar name="Ada Lovelace" color="#4cb782" size="28"></mx-avatar></mx-badge>`,
    },
  ],
  'mx-sync-indicator': [
    {
      title: 'States',
      note: 'Bind it to a SyncEngine with .engine = sync, or set state yourself (syncIndicatorState() maps a SyncStatus).',
      html: `
        <mx-sync-indicator state="online"></mx-sync-indicator>
        <mx-sync-indicator state="syncing"></mx-sync-indicator>
        <mx-sync-indicator state="offline"></mx-sync-indicator>
        <mx-sync-indicator state="queued" pending="3"></mx-sync-indicator>
        <mx-sync-indicator state="error" error="HTTP 503"></mx-sync-indicator>
        <mx-sync-indicator state="online" compact></mx-sync-indicator>`,
    },
    {
      title: 'Bound to an engine',
      note: 'A pretend engine here; with modx-store pass the SyncEngine itself.',
      html: `<mx-sync-indicator id="live-sync"></mx-sync-indicator> <mx-button id="go-offline" size="sm">Go offline</mx-button> <mx-button id="write" size="sm">Queue a write</mx-button>`,
      js: `
        // stands in for: indicator.engine = new SyncEngine({ ... })
        const subs = new Set();
        let status = 'live', state = { pending: [], error: null };
        const emit = () => subs.forEach((f) => f());
        const engine = {
          status$: { subscribe: (fn) => { const f = () => fn(status); subs.add(f); f(); return { unsubscribe: () => subs.delete(f) }; } },
          store: { select: (sel) => ({ subscribe: (fn) => { const f = () => fn(sel(state)); subs.add(f); f(); return { unsubscribe: () => subs.delete(f) }; } }) },
        };
        document.querySelector('#live-sync').engine = engine;
        document.querySelector('#go-offline').addEventListener('click', (e) => {
          status = status === 'live' ? 'offline' : 'live';
          if (status === 'live') setTimeout(() => { state = { ...state, pending: [] }; emit(); }, 900);
          e.target.textContent = status === 'live' ? 'Go offline' : 'Go online';
          emit();
        });
        document.querySelector('#write').addEventListener('click', () => {
          state = { ...state, pending: [...state.pending, {}] };
          emit();
          if (status === 'live') setTimeout(() => { state = { ...state, pending: state.pending.slice(1) }; emit(); }, 700);
        });`,
    },
  ],
};
