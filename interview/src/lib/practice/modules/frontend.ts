import {
  PracticeQuestion,
  TRACK_SCORECARD_CRITERIA,
} from "@/lib/practice/questionTypes";

export const FRONTEND_QUESTIONS: PracticeQuestion[] = [
  {
    id: "fe-react-performance",
    title: "React performance & realtime dashboard",
    track: "frontend",
    difficulty: "intermediate",
    durationMin: 25,
    supportedModes: ["ai", "peer"],
    skills: ["React Performance", "Virtualization", "WebSockets", "State Management"],
    companyStyle: "Frontend engineer-style",
    nonSpoilerPreview:
      "Architect a realtime React dashboard displaying 10,000+ rows with 50 WebSocket updates/sec while maintaining a smooth 60fps frame budget.",
    prompt:
      "Architect a high-traffic realtime dashboard in React that renders 10,000+ live rows receiving 50 WebSocket updates per second, while keeping interactions and scrolling at a steady 60fps (<16.6ms per frame). How do you structure state, batching, virtualization, and rendering?",
    interviewerPrompt:
      "You are a Staff Frontend Engineer interviewing a candidate on React rendering performance under strict constraints: 10,000+ rows, 50 WebSocket updates/sec, and a 60fps (<16.6ms) target. Guide them from identifying why naive `setState` on every WebSocket message causes main-thread starvation and full-table re-renders, to concrete solutions: (1) buffering/batching incoming WebSocket frames via `requestAnimationFrame` or fixed-interval flush, (2) normalized external store / atomic subscriptions (`useSyncExternalStore` or selector-based store) so only visible, dirty rows re-render, (3) windowing/virtualization (`react-window` / `@tanstack/react-virtual`) so only ~20–40 DOM rows exist at once, and (4) keeping sorting/filtering off the hot render path (Web Workers or memoized indices) plus accessibility/live-region restraint (not spamming screen readers 50x/sec).",
    reportPrompt:
      "Evaluate the candidate's frontend architecture against the 10,000+ rows, 50 WebSocket updates/sec, and 60fps constraints. Assess whether they: (1) diagnosed reconciliation, layout thrashing, and GC bottlenecks from 50/s state updates, (2) designed WebSocket message batching/coalescing (rAF or throttled buffer), (3) paired DOM virtualization with fine-grained row-level subscriptions, (4) handled sorting/filtering, backpressure, and reconnects without jank, and (5) addressed accessibility (ARIA grid/table, avoiding live-region overload) and Core Web Vitals (INP).",
    followUpProbes: [
      "If 50 WebSocket messages arrive per second and each triggers a React state update on a 10,000-row array, what actually breaks in the 16.6ms frame budget?",
      "If you use virtualization so only 30 rows are mounted, what happens when a user sorts by a rapidly changing column like 'Price' or 'Latency'?",
      "How do you structure your store so updating row #421 doesn't re-render row #422 or the parent table container?",
      "What happens to screen reader users if a live data table updates 50 times a second—how do you keep it accessible without overwhelming assistive tech?",
    ],
    hintsAvailable: true,
    hints: [
      "50 updates/sec leaves ~20ms between messages, and a 60fps frame budget is 16.6ms—batch incoming WebSocket messages in a mutable buffer and flush on `requestAnimationFrame` or a ~100–250ms cadence.",
      "Never render 10,000 DOM nodes; virtualize the viewport so only ~25–40 visible rows mount.",
      "Normalize rows by ID in an external store (`useSyncExternalStore` / Zustand selectors) so each visible row subscribes only to its own slice.",
      "Throttle expensive derived operations (sorting/aggregations) or offload them to a Web Worker, and avoid `aria-live='polite'` on high-frequency cells.",
    ],
    reportCovers: [
      "Frame-budget diagnosis (10k+ rows, 50 updates/sec, 60fps)",
      "WebSocket buffering, coalescing & rAF/throttled flushing",
      "Virtualization & fine-grained row-level state subscriptions",
      "Derived sorting/filtering, INP & accessibility considerations",
    ],
    rubric: [
      "Correctly identifies reconciliation, DOM size, and layout thrashing bottlenecks under 50 updates/sec and 10k+ rows",
      "Buffers and coalesces WebSocket bursts (e.g., rAF or throttled flush) to protect the 16.6ms frame budget",
      "Uses list/table virtualization and normalized per-row subscriptions to isolate re-renders",
      "Addresses sorting/filtering performance (throttled/Worker), backpressure/reconnects, and accessible update cadence",
    ],
    scorecardCriteria: TRACK_SCORECARD_CRITERIA.frontend,
  },
  {
    id: "fe-autocomplete-typeahead",
    title: "Build an accessible autocomplete / typeahead",
    track: "frontend",
    difficulty: "intermediate",
    durationMin: 25,
    supportedModes: ["ai", "peer"],
    skills: ["Async Race Conditions", "Caching", "ARIA Combobox", "Keyboard Navigation"],
    companyStyle: "Frontend engineer-style",
    nonSpoilerPreview:
      "Design a production-grade autocomplete component handling debouncing, out-of-order network responses, caching, and full ARIA combobox accessibility.",
    prompt:
      "Design a production-ready autocomplete / typeahead component in React/TypeScript. Cover input debouncing, preventing async race conditions, client-side caching, keyboard navigation, and full WAI-ARIA combobox accessibility.",
    interviewerPrompt:
      "You are a Senior Frontend Engineer interviewing a candidate on designing an accessible, resilient autocomplete/typeahead component. Guide them through both async data handling and accessibility: (1) debouncing (~150–300ms) vs. immediate cache hits, (2) race-condition prevention when an older slower request resolves after a newer query (using `AbortController` + request sequence/latest-query guards), (3) client-side caching (normalized query map/LRU with TTL, prefix fallback or stale-while-revalidate), (4) full keyboard navigation (`ArrowUp`/`ArrowDown` with wrap-around, `Enter` to select, `Escape` to close/clear, `Home`/`End`, keeping focus on the `<input>` via `aria-activedescendant`), and (5) exact ARIA combobox semantics (`role=\"combobox\"`, `aria-expanded`, `aria-controls`, `aria-autocomplete=\"list\"`, `role=\"listbox\"`, `role=\"option\"`, `aria-selected`, and `aria-live` status announcements for result counts/loading/errors). Probe edge cases like IME composition, blur-vs-click race on option selection, and empty/error states.",
    reportPrompt:
      "Evaluate the candidate's autocomplete/typeahead design. Assess whether they: (1) combined debouncing with instant cache lookup, (2) eliminated out-of-order response bugs using AbortController and/or sequence checks, (3) designed a bounded client cache (LRU/TTL) and clean loading/error/empty states, (4) implemented full keyboard navigation (`ArrowUp`/`ArrowDown`/`Enter`/`Escape`) without stealing focus from the input, and (5) specified accurate WAI-ARIA combobox/listbox attributes and screen-reader announcements.",
    followUpProbes: [
      "A user types 're', then 'rea', then 'reac'. The request for 're' takes 900ms and resolves *after* 'reac' (120ms). How do you guarantee stale results never overwrite the UI?",
      "When the user clicks an option in the dropdown with their mouse, `onBlur` on the input fires before `onClick` on the option and closes the menu. How do you solve that cleanly?",
      "Walk me through the exact ARIA roles and attributes on the input, the dropdown list, and each option—and how screen readers know which option is highlighted as the user presses ArrowDown.",
      "How do you handle IME composition (e.g., Japanese/Chinese input) or fast backspacing to an empty string?",
    ],
    hintsAvailable: true,
    hints: [
      "Check the cache synchronously before scheduling a debounced network fetch so repeat queries feel instant.",
      "Pair `AbortController` with a latest-query/request-ID check before committing state to eliminate race conditions.",
      "Keep DOM focus on the `<input>` and track the highlighted option with `aria-activedescendant` instead of moving focus into the listbox.",
      "Handle `onMouseDown` (`e.preventDefault()`) or pointer-inside checks so clicking an option doesn't lose to input `onBlur`.",
    ],
    reportCovers: [
      "Debouncing & bounded client-side caching",
      "Async race-condition prevention (AbortController / sequence guard)",
      "Keyboard navigation & focus retention",
      "WAI-ARIA combobox semantics, screen reader status & edge cases",
    ],
    rubric: [
      "Balances debouncing with synchronous cache hits and bounded LRU/TTL caching",
      "Prevents out-of-order responses via AbortController and latest-query/sequence validation",
      "Implements complete keyboard navigation (ArrowUp/Down, Enter, Escape) while keeping focus on the input",
      "Applies accurate WAI-ARIA combobox/listbox/option attributes (`aria-activedescendant`, `aria-expanded`, `aria-controls`) and handles blur/IME/error states",
    ],
    scorecardCriteria: TRACK_SCORECARD_CRITERIA.frontend,
  },
  {
    id: "fe-design-system-modal",
    title: "Design a scalable modal & dialog system",
    track: "frontend",
    difficulty: "intermediate",
    durationMin: 20,
    supportedModes: ["ai", "peer"],
    skills: ["Design Systems", "Accessibility", "Focus Management", "Portals"],
    companyStyle: "Frontend engineer-style",
    nonSpoilerPreview:
      "Architect a reusable, accessible modal & dialog system supporting portals, focus trapping, scroll locking, nested stacking, and clean consumer APIs.",
    prompt:
      "Design a scalable modal and dialog system for a component library. Cover component API design, React Portals, focus trapping and restoration, body scroll locking, nested/stacked modals, and full keyboard and screen-reader accessibility.",
    interviewerPrompt:
      "You are a Staff Frontend / Design Systems Engineer interviewing a candidate on building a scalable modal & dialog system. Guide them through: (1) ergonomic, composable API design (controlled vs. uncontrolled, compound components like `Modal.Root`, `Modal.Trigger`, `Modal.Content`, `Modal.Title`, `Modal.Description`, and native `<dialog>` vs. custom portal trade-offs), (2) DOM layering via `createPortal` + stacking context/z-index management for nested modals (e.g., confirmation dialog inside an edit modal), (3) focus lifecycle—saving `document.activeElement` on open, moving focus inside on mount, trapping `Tab`/`Shift+Tab` (or using `inert` on background siblings), and restoring focus to the trigger on close, (4) body scroll lock without layout shift (`scrollbar-gutter` or padding compensation, plus iOS Safari touch-scroll caveats), and (5) accessibility (`role=\"dialog\"` / `aria-modal=\"true\"`, `aria-labelledby`, `aria-describedby`, `Escape` handling only for the topmost modal). Probe what happens when two modals are stacked and the user presses `Escape`.",
    reportPrompt:
      "Evaluate the candidate's modal & dialog system design. Assess whether they: (1) designed a clean, composable API (and weighed native `<dialog>` vs. custom portal), (2) handled DOM rendering via Portals and multi-modal stacking (topmost-only Escape and backdrop click), (3) implemented complete focus management (initial focus, Tab/Shift+Tab trap, `inert` background, focus restoration on close), (4) solved scroll locking without horizontal layout shift, and (5) covered ARIA dialog semantics (`aria-modal`, `aria-labelledby`, `aria-describedby`) and animations/unmounting.",
    followUpProbes: [
      "Suppose Modal A opens Modal B on top of it. When the user presses `Escape` or clicks the backdrop, how do you ensure only Modal B closes and focus returns to Modal A rather than the page body?",
      "Would you build this on top of the native HTML `<dialog>` element with `showModal()`, or a custom `createPortal` implementation? What are the trade-offs?",
      "How do you prevent screen readers from navigating behind the open modal, and how do you avoid breaking scroll position or causing layout shift when locking body scroll?",
      "What happens if the trigger button that opened the modal is unmounted by the time the modal closes?",
    ],
    hintsAvailable: true,
    hints: [
      "Use a central modal stack/manager (or context) so only the topmost modal responds to `Escape` and outside-click.",
      "Use `inert` on the app root (or native `<dialog>.showModal()` top-layer) to block background focus and screen-reader traversal cleanly.",
      "Capture `document.activeElement` before opening and restore focus to it on close (with a safe fallback if the trigger unmounted).",
      "Compensate for scrollbar width when locking `overflow: hidden` on `<body>` so page content doesn't jump horizontally.",
    ],
    reportCovers: [
      "Composable API design & native <dialog> vs. Portal trade-offs",
      "Focus trapping, background inertness & focus restoration",
      "Nested modal stacking (topmost Escape / backdrop) & scroll lock",
      "ARIA dialog semantics & exit animation lifecycle",
    ],
    rubric: [
      "Designs an ergonomic, composable API and articulates native `<dialog>` vs. custom portal trade-offs",
      "Implements full focus lifecycle: initial focus, Tab/Shift+Tab trapping, background `inert`, and focus restoration",
      "Supports stacked/nested modals cleanly (topmost-only Escape and outside-click handling)",
      "Handles body scroll locking without layout shift and applies complete ARIA dialog attributes",
    ],
    scorecardCriteria: TRACK_SCORECARD_CRITERIA.frontend,
  },
];
