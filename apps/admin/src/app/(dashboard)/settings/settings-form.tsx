"use client";

import {
  LLM_MODEL_CATALOG,
  LLM_PROVIDER_ICONS,
  LLM_PROVIDER_LABELS,
  LLM_PROVIDERS,
  PROMPT_CATEGORIES,
  PROMPT_CATEGORY_LABELS,
} from "@fitness/ai";
import type { AiPromptConfig, CalorieConfig, LlmProvider, PromptCategory } from "@fitness/types";
import { PromptCategory as PromptCategories, DEFAULT_ACTIVITY_MULTIPLIERS, DEFAULT_CATEGORY_METS, DEFAULT_GOAL_ADJUSTMENTS, DEFAULT_KCAL_PER_STEP_PER_KG, DEFAULT_REST_MET_FRACTION, DEFAULT_REST_SECONDS, DEFAULT_SECONDS_PER_SET, DEFAULT_MIN_INTAKE } from "@fitness/types";
import { Settings2 } from "lucide-react";
import { useActionState, useState } from "react";

import { AdminDialog } from "@/components/admin-dialog";
import { ConfigurationWorkspace, SummaryMetric } from "@/components/configuration-workspace";
import { CustomDropdown, type CustomDropdownOption } from "@/components/custom-dropdown";
import { CalorieConfigFields } from "./calorie-config-fields";
import { updateSettingsAction, type SettingsState } from "./actions";

const initialState: SettingsState = {};

const CATEGORY_OPTIONS = PROMPT_CATEGORIES.map((value) => ({
  value,
  label: PROMPT_CATEGORY_LABELS[value],
}));

const SERVER_DEFAULT = "";
const CUSTOM_MODEL = "__custom__";

const PROVIDER_OPTIONS: CustomDropdownOption[] = [
  { value: SERVER_DEFAULT, label: "Server default" },
  ...LLM_PROVIDERS.map((provider) => ({
    value: provider,
    label: LLM_PROVIDER_LABELS[provider],
    icon: LLM_PROVIDER_ICONS[provider],
  })),
];

function modelOptionsFor(provider: LlmProvider): CustomDropdownOption[] {
  return [
    ...LLM_MODEL_CATALOG[provider].map((entry) => ({
      value: entry.id,
      label: entry.label,
    })),
    { value: CUSTOM_MODEL, label: "Custom model id…" },
  ];
}

function buildInitialPrompts(configured: AiPromptConfig[]): AiPromptConfig[] {
  return PROMPT_CATEGORIES.map((promptCategory) => {
    const existing = configured.find((entry) => entry.promptCategory === promptCategory);
    return {
      promptCategory,
      prompt: existing?.prompt ?? "",
      provider: existing?.provider,
      model: existing?.model,
    };
  });
}

type SettingsInitial = { freeChatsLimit: number; aiPrompts: AiPromptConfig[]; calorieConfig?: CalorieConfig };

function SettingsEditor({ initial, onCancel, onSaved }: { initial: SettingsInitial; onCancel: () => void; onSaved: () => void }) {
  const [state, formAction, isPending] = useActionState(async (previous: SettingsState, data: FormData) => {
    const result = await updateSettingsAction(previous, data);
    if (result.success) onSaved();
    return result;
  }, initialState);
  const [prompts, setPrompts] = useState<AiPromptConfig[]>(() =>
    buildInitialPrompts(initial.aiPrompts),
  );
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [draftPrompts, setDraftPrompts] = useState<AiPromptConfig[]>(prompts);
  const [selectedCategory, setSelectedCategory] = useState<PromptCategory>(
    PromptCategories.QuoteOfTheDay,
  );
  // Whether the model field is showing the freeform text input — set whenever
  // the stored model isn't one of the current provider's catalog entries.
  const [customModelEntry, setCustomModelEntry] = useState(false);

  const selectedDraft =
    draftPrompts.find((entry) => entry.promptCategory === selectedCategory) ??
    draftPrompts[0];

  const openModal = () => {
    setDraftPrompts(prompts);
    const firstCategory = prompts[0]?.promptCategory ?? PromptCategories.QuoteOfTheDay;
    setSelectedCategory(firstCategory);
    const first = prompts.find((entry) => entry.promptCategory === firstCategory);
    setCustomModelEntry(
      Boolean(
        first?.provider &&
          first.model &&
          !LLM_MODEL_CATALOG[first.provider].some((entry) => entry.id === first.model),
      ),
    );
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
  };

  const applyModal = () => {
    setPrompts(draftPrompts);
    setIsModalOpen(false);
  };

  const selectCategory = (category: PromptCategory) => {
    setSelectedCategory(category);
    const entry = draftPrompts.find((item) => item.promptCategory === category);
    setCustomModelEntry(
      Boolean(
        entry?.provider &&
          entry.model &&
          !LLM_MODEL_CATALOG[entry.provider].some((option) => option.id === entry.model),
      ),
    );
  };

  const updateSelectedPrompt = (prompt: string) => {
    setDraftPrompts((current) =>
      current.map((item) =>
        item.promptCategory === selectedCategory ? { ...item, prompt } : item,
      ),
    );
  };

  const updateSelectedProvider = (value: string) => {
    const provider = value === SERVER_DEFAULT ? undefined : (value as LlmProvider);
    setCustomModelEntry(false);
    setDraftPrompts((current) =>
      current.map((item) =>
        item.promptCategory === selectedCategory
          ? { ...item, provider, model: undefined }
          : item,
      ),
    );
  };

  const updateSelectedModel = (value: string) => {
    if (value === CUSTOM_MODEL) {
      setCustomModelEntry(true);
      setDraftPrompts((current) =>
        current.map((item) =>
          item.promptCategory === selectedCategory ? { ...item, model: "" } : item,
        ),
      );
      return;
    }
    setDraftPrompts((current) =>
      current.map((item) =>
        item.promptCategory === selectedCategory ? { ...item, model: value } : item,
      ),
    );
  };

  return (
    <>
      <form action={formAction} className="flex flex-col gap-6 rounded-xl border border-neutral-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
        <section>
          <h2 className="mb-1 text-sm font-semibold text-neutral-900">Free AI chats per user</h2>
          <p className="mb-3 text-sm text-neutral-500">
            How many AI-generated chat responses a user gets before hitting the paywall.
          </p>
          <input
            type="number"
            aria-label="Free AI chats per user"
            name="freeChatsLimit"
            min={0}
            defaultValue={initial.freeChatsLimit}
            className="w-full max-w-[12rem] cursor-text rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 placeholder:text-neutral-400 outline-none focus:border-neutral-900"
          />
        </section>

        <section>
          <div className="mb-3 flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-neutral-900">AI prompts &amp; models</h2>
              <p className="text-sm text-neutral-500">
                Per-feature system prompt and LLM. Leave on server default to use the
                built-in fallback and the LLM_PROVIDER/LLM_MODEL env vars.
              </p>
            </div>
            <button
              type="button"
              onClick={openModal}
              className="cursor-pointer inline-flex items-center gap-2 rounded-lg border border-neutral-300 px-3 py-2 text-sm font-medium text-neutral-800 hover:bg-neutral-50"
            >
              <Settings2 size={16} />
              Configure
            </button>
          </div>

          <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white">
            {prompts.map((entry) => {
              const isCustomPrompt = entry.prompt.trim().length > 0;
              return (
                <div
                  key={entry.promptCategory}
                  className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-100 px-4 py-3 last:border-0"
                >
                  <div>
                    <p className="text-sm font-medium text-neutral-900">
                      {PROMPT_CATEGORY_LABELS[entry.promptCategory]}
                    </p>
                    <p className="text-xs text-neutral-500">
                      {isCustomPrompt ? "Custom prompt configured" : "Using built-in fallback"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {entry.provider ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-2.5 py-1 text-xs font-medium text-neutral-700">
                        <img
                          src={LLM_PROVIDER_ICONS[entry.provider]}
                          alt=""
                          className="h-3.5 w-3.5"
                        />
                        {entry.model ?? "default model"}
                      </span>
                    ) : (
                      <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-medium text-neutral-500">
                        Server default
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
        </div>

        <details className="rounded-xl border border-neutral-200 bg-neutral-50 p-4" onInvalid={(event) => { event.currentTarget.open = true; }}>
          <summary className="cursor-pointer font-semibold text-neutral-900">Calorie calculation overrides <span className="ml-2 text-xs font-normal text-neutral-500">Expand to edit</span></summary>
          <div className="mt-4"><CalorieConfigFields initial={initial.calorieConfig} /></div>
        </details>

        <input type="hidden" name="aiPrompts" value={JSON.stringify(prompts)} />

        {state.error ? <p role="alert" className="text-sm text-red-600">{state.error}</p> : null}
        {state.success ? <p className="text-sm text-green-600">Settings saved.</p> : null}

        <div className="flex flex-wrap items-center gap-3 border-t border-neutral-200 pt-4">
        <button type="button" disabled={isPending} onClick={onCancel} className="admin-secondary-button">Cancel</button>
        <button
          type="submit"
          disabled={isPending}
          className="w-fit cursor-pointer rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isPending ? "Saving…" : "Save changes"}
        </button>
        </div>
      </form>

      {isModalOpen && selectedDraft ? (
        <AdminDialog title="Configure AI feature" onClose={closeModal}>
            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-neutral-700">Category</label>
                <CustomDropdown ariaLabel="AI feature category"
                  options={CATEGORY_OPTIONS}
                  value={selectedCategory}
                  onChange={(value) => selectCategory(value as PromptCategory)}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-neutral-700">Model provider</label>
                  <CustomDropdown ariaLabel="Model provider"
                    options={PROVIDER_OPTIONS}
                    value={selectedDraft.provider ?? SERVER_DEFAULT}
                    onChange={updateSelectedProvider}
                    placeholder="Server default"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-neutral-700">Model</label>
                  {!selectedDraft.provider ? (
                    <div className="flex h-[42px] items-center rounded-xl border border-dashed border-neutral-200 px-3.5 text-xs text-neutral-400">
                      Pick a provider first
                    </div>
                  ) : customModelEntry ? (
                    <input
                      type="text"
                      aria-label="Custom model ID"
                      value={selectedDraft.model ?? ""}
                      onChange={(event) => updateSelectedModel(event.target.value)}
                      placeholder="e.g. gpt-4.1-nano"
                      className="w-full cursor-text rounded-xl border border-neutral-300 bg-white px-3.5 py-2.5 text-sm text-neutral-900 outline-none focus:border-neutral-900"
                    />
                  ) : (
                    <CustomDropdown ariaLabel="Model"
                      options={modelOptionsFor(selectedDraft.provider)}
                      value={selectedDraft.model ?? ""}
                      onChange={updateSelectedModel}
                      placeholder="Provider default"
                    />
                  )}
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-neutral-700">Prompt</label>
                <textarea
                  aria-label="Prompt"
                  value={selectedDraft.prompt}
                  onChange={(event) => updateSelectedPrompt(event.target.value)}
                  rows={8}
                  className="w-full cursor-text rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-neutral-900"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-neutral-100 px-6 py-4">
              <button
                type="button"
                onClick={closeModal}
                className="cursor-pointer rounded-lg border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={applyModal}
                className="cursor-pointer rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
              >
                Apply
              </button>
            </div>
        </AdminDialog>
      ) : null}
    </>
  );
}

const humanize = (key: string) => key.replace(/([A-Z])/g, " $1").replaceAll("_", " ").replace(/^./, (letter) => letter.toUpperCase());
function CalorieSummary({ config }: { config?: CalorieConfig }) {
  const groups = [
    { title: "Exercise MET", defaults: DEFAULT_CATEGORY_METS, overrides: config?.categoryMets },
    { title: "Activity multipliers", defaults: DEFAULT_ACTIVITY_MULTIPLIERS, overrides: config?.activityMultipliers },
    { title: "Goal adjustments", defaults: DEFAULT_GOAL_ADJUSTMENTS, overrides: config?.goalAdjustments },
    { title: "Other constants", defaults: { kcalPerStepPerKg: DEFAULT_KCAL_PER_STEP_PER_KG, secondsPerSet: DEFAULT_SECONDS_PER_SET, defaultRestSeconds: DEFAULT_REST_SECONDS, restMetFraction: DEFAULT_REST_MET_FRACTION, minIntakeMale: DEFAULT_MIN_INTAKE.male, minIntakeFemale: DEFAULT_MIN_INTAKE.female }, overrides: config ? { kcalPerStepPerKg: config.kcalPerStepPerKg, secondsPerSet: config.secondsPerSet, defaultRestSeconds: config.defaultRestSeconds, restMetFraction: config.restMetFraction, minIntakeMale: config.minIntakeMale, minIntakeFemale: config.minIntakeFemale } : undefined },
  ];
  return <section className="space-y-3"><div><h3 className="font-semibold text-neutral-900">Calorie calculation</h3><p className="mt-1 text-sm text-neutral-500">Current effective values. Default labels distinguish built-in constants from overrides.</p></div>
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">{groups.map((group) => <div key={group.title} className="min-w-0 rounded-xl border border-neutral-200 bg-white p-4 shadow-sm"><h4 className="text-sm font-semibold">{group.title}</h4><dl className="mt-3 divide-y divide-neutral-100">{Object.entries(group.defaults).map(([key, fallback]) => { const override = (group.overrides as Record<string, number | undefined> | undefined)?.[key]; return <div key={key} className="flex items-center justify-between gap-3 py-2 text-sm"><dt className="min-w-0 break-words text-neutral-600">{humanize(key)}</dt><dd className="flex min-w-0 flex-wrap items-center justify-end gap-1.5 text-right font-medium tabular-nums">{override ?? fallback}<span className={override === undefined ? "shrink-0 rounded bg-neutral-100 px-1.5 py-0.5 text-xs font-normal text-neutral-600" : "shrink-0 rounded bg-orange-50 px-1.5 py-0.5 text-xs font-normal text-orange-800"}>{override === undefined ? "Default" : "Custom"}</span></dd></div>; })}</dl></div>)}</div>
  </section>;
}

export function SettingsForm({ initial }: { initial: SettingsInitial }) {
  const prompts = buildInitialPrompts(initial.aiPrompts);
  return <ConfigurationWorkspace title="App configuration" description="Review settings as they are saved. Edit only when you need to make changes." editLabel="Edit settings"
    renderEditor={(actions) => <SettingsEditor initial={initial} {...actions} />}
    summary={<div className="space-y-6">
      <dl className="grid gap-3 sm:grid-cols-2"><SummaryMetric label="Free AI chats per user" value={initial.freeChatsLimit} /><SummaryMetric label="AI features with custom prompts" value={`${prompts.filter((entry) => entry.prompt.trim()).length} / ${prompts.length}`} /></dl>
      <section><div className="mb-3"><h3 className="font-semibold text-neutral-900">AI prompts &amp; models</h3><p className="mt-1 text-sm text-neutral-500">Models and prompt configuration currently in use.</p></div><div className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm">{prompts.map((entry) => <div key={entry.promptCategory} className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 px-4 py-3 last:border-0"><div className="min-w-0"><p className="text-sm font-semibold text-neutral-900">{PROMPT_CATEGORY_LABELS[entry.promptCategory]}</p><p className="text-xs text-neutral-500">{entry.prompt.trim() ? "Custom prompt configured" : "Built-in fallback"}</p></div><span className="max-w-full break-words rounded-lg bg-neutral-100 px-3 py-1.5 text-xs font-medium text-neutral-700">{entry.provider ? `${LLM_PROVIDER_LABELS[entry.provider]} · ${entry.model || "Default model"}` : "Server default"}</span></div>)}</div></section>
      <CalorieSummary config={initial.calorieConfig} />
    </div>}
  />;
}
