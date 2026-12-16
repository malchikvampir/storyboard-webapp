"use client";

import {
  ChangeEvent,
  DragEvent,
  FormEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

type Detail = {
  id: string;
  title: string;
  text: string;
};

type Card = {
  id: string;
  title: string;
  description: string;
  details: Detail[];
  params: Record<string, string>;
};

type EditorState = Card;

type TemplateParameter = {
  id: string;
  label: string;
  options: string[];
};

type ProjectTemplate = {
  id: string;
  label: string;
  description: string;
  parameters: TemplateParameter[];
};

type ProjectData = {
  rules: Rule[];
  fillCards: boolean;
  version: 2;
  projectTypeId: string;
  cards: Card[];
};

type IconName =
  | "plus"
  | "upload"
  | "download"
  | "pdf"
  | "grip"
  | "tag"
  | "layers"
  | "close"
  | "trash"
  | "film"
  | "chevron"
  | "save";

const STORAGE_KEY = "semantic-cards-next:state:v2";

const iconPaths: Record<IconName, React.ReactNode> = {
  plus: <><path d="M12 5v14M5 12h14" /></>,
  upload: <><path d="M12 16V4" /><path d="m7 9 5-5 5 5" /><path d="M4 20h16" /></>,
  download: <><path d="M12 4v12" /><path d="m7 11 5 5 5-5" /><path d="M4 20h16" /></>,
  pdf: <><path d="M14 3H6v18h12V7l-4-4Z" /><path d="M14 3v5h4M9 12h6m-6 4h6" /></>,
  grip: <><circle cx="8" cy="7" r="1" /><circle cx="16" cy="7" r="1" /><circle cx="8" cy="12" r="1" /><circle cx="16" cy="12" r="1" /><circle cx="8" cy="17" r="1" /><circle cx="16" cy="17" r="1" /></>,
  tag: <><path d="m20 13-7 7-9-9V4h7l9 9Z" /><circle cx="8" cy="8" r="1.2" /></>,
  layers: <><path d="m12 4 8 4-8 4-8-4 8-4Z" /><path d="m4 12 8 4 8-4" /><path d="m4 16 8 4 8-4" /></>,
  close: <><path d="m7 7 10 10M17 7 7 17" /></>,
  trash: <><path d="M5 7h14M10 11v6M14 11v6" /><path d="M8 7l1-3h6l1 3M7 7l1 13h8l1-13" /></>,
  film: <><rect x="4" y="5" width="16" height="14" rx="2" /><path d="M8 5v14M16 5v14M4 9h4M16 9h4M4 15h4M16 15h4" /></>,
  chevron: <path d="m7 10 5 5 5-5" />,
  save: <><path d="M5 4h11l3 3v13H5z" /><path d="M8 4v6h8V4M8 20v-6h8v6" /></>,
};

function Icon({
  name,
  size = 18,
  strokeWidth = 1.8,
}: {
  name: IconName;
  size?: number;
  strokeWidth?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {iconPaths[name]}
    </svg>
  );
}

const templates: ProjectTemplate[] = [
  {
    id: "general",
    label: "Обычные карточки",
    description: "Заметки, идеи и произвольные детали",
    parameters: [],
  },
  {
    id: "film-planning",
    label: "Кинопланирование",
    description: "Кадр, ракурс, объектив и движение камеры",
    parameters: [
      {
        id: "shot",
        label: "Shot",
        options: [
          "Wide Shot (WS)",
          "Full Shot (FS)",
          "Medium Wide Shot (MWS)",
          "Medium Shot (MS)",
          "Medium Close-Up (MCU)",
          "Close-Up (CU)",
          "Extreme Close-Up (ECU)",
          "Insert",
        ],
      },
      {
        id: "angle",
        label: "Angle",
        options: [
          "Eye Level",
          "High Angle",
          "Low Angle",
          "Dutch Angle",
          "Overhead",
          "Worm's-Eye",
        ],
      },
      {
        id: "lens",
        label: "Lens",
        options: ["18mm", "24mm", "28mm", "35mm", "50mm", "85mm", "135mm"],
      },
      {
        id: "movement",
        label: "Movement",
        options: [
          "Static",
          "Pan",
          "Tilt",
          "Dolly In",
          "Dolly Out",
          "Truck / Track",
          "Crane / Jib",
          "Handheld",
          "Push-In",
          "Pull-Out",
          "Whip Pan",
        ],
      },
    ],
  },
];

const getTemplate = (id: string) =>
  templates.find((template) => template.id === id) ?? templates[0];

const createParams = (template: ProjectTemplate, source?: Record<string, string>) =>
  Object.fromEntries(
    template.parameters.map((parameter) => [
      parameter.id,
      source?.[parameter.id] ?? "",
    ]),
  );

const newEditor = (template: ProjectTemplate): EditorState => ({
  id: crypto.randomUUID(),
  title: "",
  description: "",
  details: [],
  params: createParams(template),
});

function cloneCard(card: Card): Card {
  return {
    ...card,
    details: card.details.map((detail) => ({ ...detail })),
    params: { ...card.params },
  };
}

function normalizeCard(item: unknown, index: number): Card {
  if (!item || typeof item !== "object") {
    throw new Error(`Карточка №${index + 1} имеет неверный формат.`);
  }

  const source = item as Record<string, unknown>;

  if (typeof source.title !== "string" || !source.title.trim()) {
    throw new Error(`У карточки №${index + 1} отсутствует title.`);
  }

  const rawDetails = Array.isArray(source.details) ? source.details : [];
  const details = rawDetails.map((detail) => {
    if (!detail || typeof detail !== "object") {
      return { id: crypto.randomUUID(), title: "", text: "" };
    }

    const sourceDetail = detail as Record<string, unknown>;
    return {
      id:
        typeof sourceDetail.id === "string"
          ? sourceDetail.id
          : crypto.randomUUID(),
      title: typeof sourceDetail.title === "string" ? sourceDetail.title : "",
      text: typeof sourceDetail.text === "string" ? sourceDetail.text : "",
    };
  });

  const rawParams =
    source.params && typeof source.params === "object"
      ? (source.params as Record<string, unknown>)
      : {};

  const params = Object.fromEntries(
    Object.entries(rawParams).filter(
      ([, value]) => typeof value === "string",
    ) as [string, string][],
  );

  return {
    id: typeof source.id === "string" ? source.id : crypto.randomUUID(),
    title: source.title.trim(),
    description:
      typeof source.description === "string" && source.description.trim()
        ? source.description.trim()
        : "—",
    details,
    params,
  };
}

function migrateStoredState(raw: unknown): ProjectData {
  if (Array.isArray(raw)) {
    return {
      version: 2,
      projectTypeId: "general",
      cards: raw.map(normalizeCard),
      rules: [],
      fillCards: false,
    };
  }

  if (!raw || typeof raw !== "object") {
    throw new Error("Некорректные данные.");
  }

  const source = raw as Record<string, unknown>;
  const rawCards = Array.isArray(source.cards) ? source.cards : [];

  return {
    version: 2,
    projectTypeId:
      typeof source.projectTypeId === "string" &&
      templates.some((template) => template.id === source.projectTypeId)
        ? source.projectTypeId
        : "general",
    cards: rawCards.map(normalizeCard),
    rules: Array.isArray(source.rules) ? source.rules.filter(isRule) : [],
    fillCards: source.fillCards === true,
  };
}

const detailKey = (title: string) => title.trim().toLocaleLowerCase("ru");

function moveCardToIndex(cards: Card[], id: string, index: number) {
  const source = cards.findIndex((card) => card.id === id);
  if (source < 0 || source === index) return cards;

  const reordered = [...cards];
  const [moved] = reordered.splice(source, 1);
  reordered.splice(index, 0, moved);
  return reordered;
}

export default function Home() {
  const [cards, setCards] = useState<Card[]>([]);
  const [projectTypeId, setProjectTypeId] = useState("general");
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [rules, setRules] = useState<Rule[]>([]);
  const [fillCards, setFillCards] = useState(false);
  const [drag, setDrag] = useState<{ id: string; index: number } | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const template = getTemplate(projectTypeId);
  const catalog = useMemo(() => buildCatalog(cards), [cards]);
  const filters = rules.filter(rule => !rule.color);
  const highlights = rules.filter(rule => rule.color);
  const matchesFilter = (card: Card) => filters.every(rule => matches(card, rule));
  const visibleCards = cards.filter(matchesFilter);
  const previewPositions = drag
    ? new Map(moveCardToIndex(visibleCards, drag.id, drag.index).map((card, index) => [card.id, index]))
    : null;

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const state = migrateStoredState(JSON.parse(stored));
        setProjectTypeId(state.projectTypeId);
        setCards(state.cards);
        setRules(state.rules);
        setFillCards(state.fillCards);
      }
    } catch (error) {
      console.warn("Не удалось восстановить состояние из LocalStorage", error);
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;

    const state: ProjectData = {
      version: 2,
      projectTypeId,
      cards,
      rules,
      fillCards,
    };

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [cards, projectTypeId, rules, fillCards, hydrated]);

  useEffect(() => {
    const handleShortcut = (event: globalThis.KeyboardEvent) => {
      if (event.ctrlKey && event.key === "Enter") {
        event.preventDefault();

        if (editor) {
          if (editor.title.trim()) saveCard();
          return;
        }

        startAdd();
      }
    };

    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [editor, projectTypeId]);

  const startAdd = () => {
    if (!editor) setEditor(newEditor(template));
  };

  function saveCard() {
    if (!editor || !editor.title.trim()) return;

    const nextCard: Card = {
      id: editor.id,
      title: editor.title.trim(),
      description: editor.description.trim() || "—",
      details: editor.details
        .filter((detail) => detail.title.trim() || detail.text.trim())
        .map((detail) => ({
          ...detail,
          title: detail.title.trim(),
          text: detail.text.trim(),
        })),
      params: { ...editor.params },
    };

    setCards((current) => {
      const exists = current.some((card) => card.id === nextCard.id);
      return exists
        ? current.map((card) => (card.id === nextCard.id ? nextCard : card))
        : [...current, nextCard];
    });

    setEditor(null);
  }

  const handleSubmit = (event?: FormEvent) => {
    event?.preventDefault();
    saveCard();
  };

  const editCard = (card: Card) => {
    setEditor({
      ...cloneCard(card),
      params: createParams(template, card.params),
    });
  };

  const deleteCard = (card: Card) => {
    if (!window.confirm(`Удалить карточку «${card.title}»? Это действие нельзя отменить.`)) return;
    setCards(current => current.filter(item => item !== card));
  };

  const handleProjectTypeChange = (nextId: string) => {
    if (editor) setEditor(null);
    setProjectTypeId(nextId);
  };

  const addDetail = () => {
    setEditor((current) =>
      current
        ? {
            ...current,
            details: [
              ...current.details,
              { id: crypto.randomUUID(), title: "", text: "" },
            ],
          }
        : current,
    );
  };

  const updateDetail = (
    id: string,
    field: "title" | "text",
    value: string,
  ) => {
    setEditor((current) =>
      current
        ? {
            ...current,
            details: current.details.map((detail) =>
              detail.id === id ? { ...detail, [field]: value } : detail,
            ),
          }
        : current,
    );
  };

  const removeDetail = (id: string) => {
    setEditor((current) =>
      current
        ? {
            ...current,
            details: current.details.filter((detail) => detail.id !== id),
          }
        : current,
    );
  };

  const updateParam = (id: string, value: string) => {
    setEditor((current) =>
      current
        ? { ...current, params: { ...current.params, [id]: value } }
        : current,
    );
  };

  const handleDragStart = (event: DragEvent<HTMLElement>, id: string, index: number) => {
    if (editor) {
      event.preventDefault();
      return;
    }

    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", id);
    setDrag({ id, index });
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!drag) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";

    for (const slot of event.currentTarget.querySelectorAll<HTMLElement>("[data-card-index]")) {
      const { left, right, top, bottom } = slot.getBoundingClientRect();
      if (event.clientX >= left && event.clientX <= right && event.clientY >= top && event.clientY <= bottom) {
        const index = Number(slot.dataset.cardIndex);
        if (index !== drag.index) setDrag({ ...drag, index });
        break;
      }
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    if (!drag) return;
    event.preventDefault();
    const reordered = moveCardToIndex(visibleCards, drag.id, drag.index);
    if (reordered !== visibleCards) {
      let nextIndex = 0;
      setCards(cards.map((card) => matchesFilter(card) ? reordered[nextIndex++] : card));
    }
    setDrag(null);
  };

  const exportPdf = async () => {
    setExportingPdf(true);
    try {
      const { downloadCardsPdf } = await import("./cards-pdf");
      await downloadCardsPdf(visibleCards, template.parameters);
    } catch (error) {
      console.error("Не удалось создать PDF", error);
      window.alert("Не удалось создать PDF. Попробуйте ещё раз.");
    } finally {
      setExportingPdf(false);
    }
  };

  const exportJson = () => {
    const data: ProjectData = {
      version: 2,
      projectTypeId,
      cards,
      rules,
      fillCards,
    };
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `cards-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const importJson = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    try {
      const parsed: unknown = JSON.parse(await file.text());
      const imported = migrateStoredState(parsed);
      setProjectTypeId(imported.projectTypeId);
      setCards(imported.cards);
      setEditor(null);
      setDrag(null);
      setRules(imported.rules);
      setFillCards(imported.fillCards);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Неизвестная ошибка.";
      window.alert(`Не удалось загрузить JSON.\n\n${message}`);
    }
  };

  if (!hydrated) {
    return <div className="loading-screen">Загрузка проекта…</div>;
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-logo">
            <Icon name="layers" size={21} strokeWidth={2} />
          </div>
          <div>
            <div className="brand-name">Мои карточки</div>
            <div className="brand-caption">Локальная коллекция заметок и сцен</div>
          </div>
        </div>

        <div className="toolbar">
          <button
            className="button button-primary button-add"
            type="button"
            disabled={Boolean(editor)}
            onClick={startAdd}
            title="Добавить карточку: Ctrl + Enter"
          >
            <Icon name="plus" size={18} strokeWidth={2} />
            <span>Добавить карточку</span>
            <kbd>Ctrl + Enter</kbd>
          </button>

          <button className="button" type="button" onClick={() => fileInputRef.current?.click()}>
            <Icon name="upload" size={17} />
            Загрузить
          </button>

          <button className="button" type="button" onClick={exportJson} disabled={!cards.length}>
            <Icon name="download" size={17} />
            Выгрузить
          </button>

          <button
            className="button"
            type="button"
            onClick={exportPdf}
            disabled={!visibleCards.length || exportingPdf}
            title="Скачать карточки в PDF"
          >
            <Icon name="pdf" size={17} />
            {exportingPdf ? "PDF…" : "PDF"}
          </button>

          <input
            ref={fileInputRef}
            className="file-input"
            type="file"
            accept=".json,application/json"
            onChange={importJson}
          />
        </div>
      </header>

      <main className="workspace">
        <div className="workspace-head">
          <div>
            <div className="eyebrow">PROJECT BOARD</div>
            <h1>Карточки</h1>
          </div>

          <div className="project-controls">
            <label className="template-picker">
              <span>Характер проекта</span>
              <div className="select-wrap">
                <Icon name="film" size={15} />
                <select
                  value={projectTypeId}
                  disabled={Boolean(editor)}
                  onChange={(event) => handleProjectTypeChange(event.target.value)}
                >
                  {templates.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
                <Icon name="chevron" size={15} />
              </div>
            </label>

            {cards.length > 0 && (
              <div className="count-pill">
                {filters.length > 0
                  ? `${visibleCards.length} из ${cards.length}`
                  : `${cards.length} ${cards.length === 1 ? "карточка" : "карточек"}`}
              </div>
            )}
          </div>
        </div>

        <RuleBar catalog={catalog} rules={rules} setRules={setRules}
          disabled={Boolean(editor || drag)} fillCards={fillCards} setFillCards={setFillCards} />

        <div className="template-note">
          <div className="template-note-icon"><Icon name={template.id === "film-planning" ? "film" : "layers"} size={16} /></div>
          <div>
            <strong>{template.label}</strong>
            <span>{template.description}</span>
          </div>
          {template.parameters.length > 0 && (
            <div className="template-tags">
              {template.parameters.map((parameter) => (
                <span key={parameter.id}>{parameter.label}</span>
              ))}
            </div>
          )}
        </div>

        {cards.length === 0 && !editor ? (
          <EmptyState onAdd={startAdd} template={template} />
        ) : (
          <div
            className={drag ? "card-grid card-grid-dragging" : "card-grid"}
            onDragOver={handleDragOver}
            onDrop={handleDrop}
          >
            {editor && !cards.some((card) => card.id === editor.id) && (
              <EditorCard
                editor={editor}
                template={template}
                catalog={catalog}
                setEditor={setEditor}
                onSubmit={handleSubmit}
                onAddDetail={addDetail}
                onUpdateDetail={updateDetail}
                onRemoveDetail={removeDetail}
                onUpdateParam={updateParam}
              />
            )}

            {visibleCards.map((card, index) => {
              const marks = highlights.filter(rule => matches(card, rule));
              return editor?.id === card.id ? (
                <EditorCard
                  key={card.id}
                  editor={editor}
                  template={template}
                  catalog={catalog}
                  setEditor={setEditor}
                  onSubmit={handleSubmit}
                  onAddDetail={addDetail}
                  onUpdateDetail={updateDetail}
                  onRemoveDetail={removeDetail}
                  onUpdateParam={updateParam}
                />
              ) : (
                <div
                  key={card.id}
                  className={drag?.id === card.id ? "card-slot card-slot-placeholder" : "card-slot"}
                  style={previewPositions ? { order: (previewPositions.get(card.id) ?? index) - visibleCards.length } : undefined}
                  data-card-index={previewPositions?.get(card.id) ?? index}
                >
                  <article
                    className={editor ? "card card-disabled" : "card"}
                    style={{ backgroundColor: fillCards ? marks[0]?.color : undefined }}
                    draggable={!editor}
                    onDoubleClick={() => editCard(card)}
                    onDragStart={(event) => handleDragStart(event, card.id, index)}
                    onDragEnd={() => setDrag(null)}
                  >
                    <div className="card-topline">
                      <div className="drag-handle" title="Перетащить"><Icon name="grip" size={16} /></div>
                      <button
                        className="card-menu delete-card"
                        type="button"
                        title="Удалить карточку"
                        aria-label={`Удалить карточку «${card.title}»`}
                        disabled={Boolean(editor || drag)}
                        onDoubleClick={event => event.stopPropagation()}
                        onClick={() => deleteCard(card)}
                      >
                        <Icon name="trash" size={16} />
                      </button>
                      <div className="card-marks">
                        {marks.map((rule, i) => (
                          <span key={i} className="rule-dot" style={{ backgroundColor: rule.color }}
                            role="img" aria-label={ruleLabel(rule)} title={ruleLabel(rule)} />
                        ))}
                      </div>
                    </div>
                    <CardContent card={card} template={template} />
                  </article>
                </div>
              );
            })}

            <AddCardTile disabled={Boolean(editor)} onClick={startAdd} />
          </div>
        )}
      </main>

      <section className="print-cards" aria-label="Карточки для печати">
        {Array.from({ length: Math.ceil(visibleCards.length / 3) }, (_, row) => (
          <div className="print-row" key={row}>
            {visibleCards.slice(row * 3, row * 3 + 3).map((card) => (
              <article className="card" key={card.id}>
                <CardContent card={card} template={template} />
              </article>
            ))}
          </div>
        ))}
      </section>

      <div className="statusbar">
        <span><Icon name="grip" size={15} /> Перетаскивайте карточки, чтобы изменить порядок</span>
        <span className="status-separator">•</span>
        <span>Двойной клик — редактирование</span>
        <span className="status-separator">•</span>
        <span>Сохраняется автоматически в LocalStorage</span>
      </div>
    </div>
  );
}

function CardContent({ card, template }: { card: Card; template: ProjectTemplate }) {
  return (
      <div className="card-content">
        <h2>{card.title}</h2>
        <p className="card-description">{card.description}</p>

        {template.parameters.length > 0 && (
          <div className="param-list">
            {template.parameters.map((parameter) => (
              <div className="param-row" key={parameter.id}>
                <span className="param-label">{parameter.label}</span>
                <span className={card.params[parameter.id] ? "param-value" : "param-value param-empty"}>
                  {card.params[parameter.id] || "—"}
                </span>
              </div>
            ))}
          </div>
        )}

        {card.details.length > 0 && (
          <div className="details">
            {card.details.map((detail, index) => (
              <div className="detail-row" key={detail.id}>
                <div className="detail-icon"><Icon name={index % 2 === 0 ? "tag" : "layers"} size={14} /></div>
                <div className="detail-copy">
                  <div className="detail-label">{detail.title || "Без названия"}</div>
                  <div className="detail-value">{detail.text || "—"}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
  );
}

function EditorCard({
  editor,
  template,
  catalog,
  setEditor,
  onSubmit,
  onAddDetail,
  onUpdateDetail,
  onRemoveDetail,
  onUpdateParam,
}: {
  editor: EditorState;
  template: ProjectTemplate;
  catalog: Catalog;
  setEditor: React.Dispatch<React.SetStateAction<EditorState | null>>;
  onSubmit: (event?: FormEvent) => void;
  onAddDetail: () => void;
  onUpdateDetail: (id: string, field: "title" | "text", value: string) => void;
  onRemoveDetail: (id: string) => void;
  onUpdateParam: (id: string, value: string) => void;
}) {
  const usedDetails = new Set(editor.details.map((detail) => detailKey(detail.title)));
  const suggestionsId = `detail-titles-${editor.id}`;

  return (
    <form className="card editor-card" onSubmit={onSubmit}>
      <div className="card-topline">
        <div className="editor-label"><span>Редактирование</span></div>
        <button className="card-menu" type="button" aria-label="Отменить редактирование" onClick={() => setEditor(null)}>
          <Icon name="close" size={18} />
        </button>
      </div>

      <div className="editor-content">
        <div className="field">
          <label htmlFor={`title-${editor.id}`}>Заголовок <span>*</span></label>
          <input
            id={`title-${editor.id}`}
            required
            autoFocus
            value={editor.title}
            placeholder="Введите заголовок"
            onChange={(event) => setEditor((current) => current ? { ...current, title: event.target.value } : current)}
          />
        </div>

        <div className="field">
          <label htmlFor={`desc-${editor.id}`}>Описание</label>
          <textarea
            id={`desc-${editor.id}`}
            rows={4}
            value={editor.description}
            placeholder="Введите описание (по умолчанию — «—»)"
            onChange={(event) => setEditor((current) => current ? { ...current, description: event.target.value } : current)}
          />
        </div>

        {template.parameters.length > 0 && (
          <div className="parameters-editor">
            <div className="section-title">
              <span>Параметры кадра</span>
              <span className="section-muted">выберите значение</span>
            </div>

            <div className="parameter-fields">
              {template.parameters.map((parameter) => (
                <label className="parameter-field" key={parameter.id}>
                  <span>{parameter.label}</span>
                  <div className="select-wrap select-wrap-editor">
                    <select
                      value={editor.params[parameter.id] ?? ""}
                      onChange={(event) => onUpdateParam(parameter.id, event.target.value)}
                    >
                      <option value="">— Не выбрано —</option>
                      {parameter.options.map((option) => (
                        <option key={option} value={option}>{option}</option>
                      ))}
                    </select>
                    <Icon name="chevron" size={14} />
                  </div>
                </label>
              ))}
            </div>
          </div>
        )}

        <div className="details-editor">
          <datalist id={suggestionsId}>
            {[...catalog.keys()].filter(title => !usedDetails.has(detailKey(title))).map(title => (
              <option key={title} value={title} />
            ))}
          </datalist>
          <div className="section-title">
            <span>Детали</span>
            <span className="section-muted">необязательно</span>
          </div>

          {editor.details.map((detail, index) => (
            <div className="detail-form" key={detail.id}>
              <div className="detail-form-index">{index + 1}</div>
              <div className="detail-form-fields">
                <input
                  placeholder="Название детали"
                  value={detail.title}
                  list={suggestionsId}
                  aria-label={`Название детали ${index + 1}`}
                  onChange={(event) => onUpdateDetail(detail.id, "title", event.target.value)}
                />
                <DetailValue detail={detail} index={index} values={valuesFor(catalog, detail.title)}
                  onChange={value => onUpdateDetail(detail.id, "text", value)} />
              </div>
              <button className="icon-action icon-action-danger" type="button" title="Удалить деталь" aria-label="Удалить деталь" onClick={() => onRemoveDetail(detail.id)}>
                <Icon name="trash" size={15} />
              </button>
            </div>
          ))}

          <button className="add-detail-button" type="button" onClick={onAddDetail}>
            <Icon name="plus" size={15} />
            Добавить деталь
          </button>
        </div>

        <div className="editor-actions">
          <button className="button" type="button" onClick={() => setEditor(null)}>Отмена</button>
          <button className="button button-primary" type="submit" disabled={!editor.title.trim()}>
            <Icon name="save" size={15} />
            Сохранить
          </button>
        </div>

        <div className="editor-shortcut"><kbd>Ctrl</kbd> + <kbd>Enter</kbd><span>сохранить</span></div>
      </div>
    </form>
  );
}

function AddCardTile({ disabled, onClick }: { disabled: boolean; onClick: () => void }) {
  return (
    <button className="add-card-tile" type="button" disabled={disabled} onClick={onClick}>
      <span className="add-card-icon"><Icon name="plus" size={24} strokeWidth={1.7} /></span>
      <span className="add-card-title">Добавить карточку</span>
      <span className="add-card-caption">Новая карточка с параметрами</span>
    </button>
  );
}

function EmptyState({ onAdd, template }: { onAdd: () => void; template: ProjectTemplate }) {
  return (
    <section className="empty-state">
      <div className="empty-hero">
        <div className="empty-icon"><Icon name={template.id === "film-planning" ? "film" : "layers"} size={25} /></div>
        <div>
          <div className="eyebrow">EMPTY BOARD</div>
          <h2>Здесь пока ничего нет</h2>
          <p>
            Создайте первую карточку. Данные автоматически сохраняются в браузере, а выбранный характер проекта задаёт набор полей для новых карточек.
          </p>
        </div>
      </div>

      <div className="empty-actions">
        <button className="button button-primary" type="button" onClick={onAdd}>
          <Icon name="plus" size={18} />
          Добавить первую карточку
        </button>
        <div className="shortcut-chip"><kbd>Ctrl</kbd><span>+</span><kbd>Enter</kbd></div>
      </div>
    </section>
  );
}

const palette = [
  ["Голубой", "#c5e3ff"], ["Розовый", "#ffcfe1"], ["Жёлтый", "#fff1ab"],
  ["Зелёный", "#c8efd1"], ["Золотистый", "#ffda91"], ["Песочный", "#eee0bf"],
  ["Лососёвый", "#ffbead"], ["Сиреневый", "#e0d1ff"],
];

type Rule = { title: string; value: string; color: string };
type Catalog = Map<string, string[]>;

function isRule(rule: unknown): rule is Rule {
  if (!rule || typeof rule !== "object") return false;
  const { title, value, color } = rule as Partial<Rule>;
  return typeof title === "string" && !!title.trim() && typeof value === "string" &&
    (color === "" || palette.some(([, hex]) => hex === color));
}

function buildCatalog(cards: Card[]): Catalog {
  const groups = new Map<string, { title: string; values: Map<string, string> }>();
  for (const card of cards) {
    for (const { title, text } of card.details) {
      const key = detailKey(title);
      if (!key) continue;
      if (!groups.has(key)) groups.set(key, { title: title.trim(), values: new Map() });
      const values = groups.get(key)!.values;
      const value = detailKey(text);
      if (value && !values.has(value)) values.set(value, text.trim());
    }
  }
  const compare = (a: string, b: string) => a.localeCompare(b, "ru", { numeric: true });
  return new Map([...groups.values()].sort((a, b) => compare(a.title, b.title))
    .map(({ title, values }) => [title, [...values.values()].sort(compare)]));
}

function valuesFor(catalog: Catalog, title: string) {
  const name = [...catalog.keys()].find(item => detailKey(item) === detailKey(title));
  return name ? catalog.get(name)! : [];
}

function matches(card: Card, rule: Rule) {
  return card.details.some(detail => detailKey(detail.title) === detailKey(rule.title) &&
    (!rule.value || detailKey(detail.text) === detailKey(rule.value)));
}

function ruleLabel(rule: Rule) {
  return rule.value ? `${rule.title}: ${rule.value}` : rule.title;
}

function RuleBar({ catalog, rules, setRules, disabled, fillCards, setFillCards }: {
  catalog: Catalog;
  rules: Rule[];
  setRules: (rules: Rule[]) => void;
  disabled: boolean;
  fillCards: boolean;
  setFillCards: (fill: boolean) => void;
}) {
  const [draft, setDraft] = useState<(Rule & { original?: Rule }) | null>(null);
  useEffect(() => { setDraft(null); }, [catalog, disabled]);
  if (!catalog.size && !rules.length) return null;
  const titles = [...catalog.keys()];
  const values = draft ? valuesFor(catalog, draft.title) : [];
  const nextColor = palette.find(([, hex]) => !rules.some(rule => rule.color === hex))?.[1] ?? palette[0][1];
  const duplicate = draft && rules.some(rule => rule !== draft.original &&
    detailKey(rule.title) === detailKey(draft.title) && detailKey(rule.value) === detailKey(draft.value)
    && Boolean(rule.color) === Boolean(draft.color));

  return (
    <section className="rule-panel" aria-label="Фильтры и подсветка">
      <div className="rule-row">
        <button type="button" className="button" disabled={disabled || !titles.length}
          onClick={() => setDraft({ title: titles[0], value: "", color: "" })}>
          <Icon name="plus" size={16} /> Добавить условие
        </button>
        {rules.map((rule, i) => (
          <div className="rule-badge" key={i} style={{ backgroundColor: rule.color || undefined }}>
            <button type="button" disabled={disabled} title={`${rule.color ? "Подсветка" : "Фильтр"} · ${ruleLabel(rule)}`}
              onClick={() => setDraft({ ...rule, original: rule })}>
              <Icon name="tag" size={14} /><span>{ruleLabel(rule)}</span>
            </button>
            <button type="button" disabled={disabled} aria-label={`Удалить условие ${ruleLabel(rule)}`}
              onClick={() => { setRules(rules.filter(item => item !== rule)); setDraft(null); }}>
              <Icon name="close" size={14} />
            </button>
          </div>
        ))}
        <label className="fill-switch" title="При нескольких совпадениях фон задаёт первое цветовое условие">
          <input type="checkbox" role="switch" checked={fillCards}
            onChange={event => setFillCards(event.target.checked)} />
          Заливать фон карточек
        </label>
      </div>
      {draft && !disabled && (
        <form className="rule-editor" onKeyDown={event => { if (event.key === "Escape") setDraft(null); }}
          onSubmit={event => {
            event.preventDefault();
            if (duplicate) return;
            const { original, ...rule } = draft;
            setRules(original ? rules.map(item => item === original ? rule : item) : [...rules, rule]);
            setDraft(null);
          }}>
          <div className="rule-mode">
            <button type="button" aria-pressed={!draft.color} onClick={() => setDraft({ ...draft, color: "" })}>Фильтр</button>
            <button type="button" aria-pressed={!!draft.color}
              onClick={() => setDraft({ ...draft, color: draft.color || draft.original?.color || nextColor })}>Подсветка</button>
          </div>
          <label>Деталь
            <select autoFocus value={draft.title} onChange={event => setDraft({ ...draft, title: event.target.value, value: "" })}>
              {[...new Set([ ...titles, draft.title ])].map(title => <option key={title} value={title}>{title}</option>)}
            </select>
          </label>
          <label>Значение
            <select value={draft.value} onChange={event => setDraft({ ...draft, value: event.target.value })}>
              <option value="">Любое значение</option>
              {[...new Set([...values, draft.value])].filter(Boolean).map(value =>
                <option key={value} value={value}>{value}</option>)}
            </select>
          </label>
          {draft.color && <div className="palette">
            {palette.map(([name, color]) => (
              <button key={color} type="button" style={{ backgroundColor: color }} title={name}
                aria-label={name} aria-pressed={draft.color === color}
                onClick={() => setDraft({ ...draft, color })}>{draft.color === color && "✓"}</button>
            ))}
          </div>}
          <button type="submit" className="button button-primary" disabled={!!duplicate}>
            {duplicate ? "Уже добавлено" : draft.original ? "Сохранить" : "Добавить"}
          </button>
          <button type="button" className="button" onClick={() => setDraft(null)}>Отмена</button>
        </form>
      )}
    </section>
  );
}

function DetailValue({ detail, index, values, onChange }: {
  detail: Detail; index: number; values: string[]; onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const query = detailKey(detail.text);
  const options = open ? values.filter(value => detailKey(value).includes(query) && value !== detail.text).slice(0, 8) : [];
  function choose(value: string) {
    onChange(value);
    setOpen(false);
  }
  return (
    <div className="value-picker">
      <textarea rows={2} placeholder="Текст детали" value={detail.text}
        aria-label={`Текст детали ${index + 1}`} aria-autocomplete="list"
        onFocus={() => { setOpen(true); setActive(-1); }}
        onBlur={() => setOpen(false)}
        onChange={event => { onChange(event.target.value); setOpen(true); setActive(-1); }}
        onKeyDown={event => {
          if (!options.length) return;
          if (event.key === "Escape") setOpen(false);
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setActive(event.key === "ArrowDown" ? (active + 1) % options.length : active <= 0 ? options.length - 1 : active - 1);
          }
          if (event.key === "Enter" && !event.ctrlKey && !event.shiftKey && options[active]) {
            event.preventDefault();
            choose(options[active]);
          }
        }} />
      {!!options.length && <div className="value-options" role="listbox" aria-label="Существующие значения">
        {options.map((value, i) => (
          <button key={value} type="button" tabIndex={-1} role="option" aria-selected={active === i}
            title={value} onMouseDown={event => event.preventDefault()} onClick={() => choose(value)}>{value}</button>
        ))}
      </div>}
    </div>
  );
}
