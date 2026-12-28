"use client";

import {
  LLM_MODEL_CATALOG, LLM_PROVIDER_ICONS, LLM_PROVIDER_LABELS,
  LLM_PROVIDERS, PROMPT_CATEGORIES, PROMPT_CATEGORY_LABELS,
} from "@fitness/ai";
import type { AiPromptConfig, CalorieConfig, LlmProvider } from "@fitness/types";
import { Pencil } from "lucide-react";
import { useActionState, useState } from "react";

import { AdminDialog } from "@/components/admin-dialog";
import { CustomDropdown, type CustomDropdownOption } from "@/components/custom-dropdown";
import { TableAction } from "@/components/table-action";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { updateSettingsAction, type SettingsState } from "./actions";
import { CALORIE_GROUPS, calorieOverride, type CalorieSetting } from "./calorie-settings";

type SettingsInitial = { freeChatsLimit: number; aiPrompts: AiPromptConfig[]; calorieConfig?: CalorieConfig };
type Editor = { kind: "freeChats"; value: number }
  | { kind: "prompt"; entry: AiPromptConfig }
  | { kind: "calorie"; field: CalorieSetting; value: number | undefined };

const PROVIDER_OPTIONS: CustomDropdownOption[] = [
  { value: "", label: "Server default" },
  ...LLM_PROVIDERS.map(provider => ({
    value: provider, label: LLM_PROVIDER_LABELS[provider], icon: LLM_PROVIDER_ICONS[provider],
  })),
];
const CUSTOM_MODEL = "__custom__";

function modelOptionsFor(provider: LlmProvider): CustomDropdownOption[] {
  return [
    { value: "", label: "Provider default" },
    ...LLM_MODEL_CATALOG[provider].map(entry => ({ value: entry.id, label: entry.label })),
    { value: CUSTOM_MODEL, label: "Custom model ID…" },
  ];
}

function buildInitialPrompts(configured: AiPromptConfig[]): AiPromptConfig[] {
  return PROMPT_CATEGORIES.map(promptCategory =>
    configured.find(entry => entry.promptCategory === promptCategory) ?? { promptCategory, prompt: "" },
  );
}

function editorLabel(editor: Editor) {
  switch (editor.kind) {
    case "freeChats": return "Free AI chats per user";
    case "prompt": return PROMPT_CATEGORY_LABELS[editor.entry.promptCategory];
    case "calorie": return editor.field.label;
  }
}

function EditAction({ label, onClick }: { label: string; onClick: () => void }) {
  return <TableAction label={`Edit ${label}`} onClick={onClick}><Pencil aria-hidden="true" size={16} /></TableAction>;
}

function PromptFields({ entry }: { entry: AiPromptConfig }) {
  const [provider, setProvider] = useState<LlmProvider | undefined>(entry.provider);
  const [model, setModel] = useState(entry.model ?? "");
  const [prompt, setPrompt] = useState(entry.prompt);
  const [custom, setCustom] = useState(Boolean(entry.provider && entry.model && !LLM_MODEL_CATALOG[entry.provider].some(item => item.id === entry.model)));

  return <>
    <Input type="hidden" name="category" value={entry.promptCategory} />
    <Input type="hidden" name="provider" value={provider ?? ""} />
    <Input type="hidden" name="model" value={provider ? model : ""} />
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-2">
        <Label>Model provider</Label>
        <CustomDropdown ariaLabel="Model provider" options={PROVIDER_OPTIONS} value={provider ?? ""} onChange={value => {
          setProvider(value ? value as LlmProvider : undefined);
          setModel("");
          setCustom(false);
        }} />
      </div>
      <div className="space-y-2">
        <Label>Model</Label>
        {provider ? <>
          <CustomDropdown ariaLabel="Model" options={modelOptionsFor(provider)} value={custom ? CUSTOM_MODEL : model} onChange={value => {
            setCustom(value === CUSTOM_MODEL);
            setModel(value === CUSTOM_MODEL ? "" : value);
          }} />
          {custom && <Input aria-label="Custom model ID" value={model} onChange={event => setModel(event.target.value)} maxLength={100} required autoComplete="off" placeholder="e.g. gpt-4.1-nano…" />}
        </> : <p className="flex min-h-10 items-center rounded-md border border-dashed px-3 text-sm text-muted-foreground">Server default</p>}
      </div>
    </div>
    <div className="space-y-2">
      <Label htmlFor="setting-prompt">Prompt</Label>
      <Textarea id="setting-prompt" name="prompt" value={prompt} onChange={event => setPrompt(event.target.value)} rows={10} placeholder="Leave blank to use the built-in prompt…" />
    </div>
  </>;
}

function SettingEditor({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const [state, formAction, pending] = useActionState(async (previous: SettingsState, data: FormData) => {
    const result = await updateSettingsAction(previous, data);
    if (result.success) onClose();
    return result;
  }, {});
  const label = editorLabel(editor);
  const [value, setValue] = useState(editor.kind === "prompt" ? "" : String(editor.value ?? ""));

  return <AdminDialog title={`Edit ${label}`} busy={pending} wide={editor.kind === "prompt"} onClose={onClose}>
    <form action={formAction}>
      <div className="space-y-4 px-5 py-5 sm:px-6">
        <Input type="hidden" name="kind" value={editor.kind} />
        {editor.kind === "prompt" ? <PromptFields entry={editor.entry} /> : editor.kind === "freeChats" ? <div className="space-y-2">
          <Label htmlFor="setting-value">{label}</Label>
          <Input id="setting-value" name="value" type="number" inputMode="numeric" min={0} max={Number.MAX_SAFE_INTEGER} step={1} required value={value} onChange={event => setValue(event.target.value)} autoComplete="off" />
        </div> : <div className="space-y-2">
          <Input type="hidden" name="field" value={editor.field.id} />
          <Label htmlFor="setting-value">{label}</Label>
          <Input id="setting-value" name="value" type="number" inputMode={editor.field.integer ? "numeric" : "decimal"} min={editor.field.min} max={editor.field.max} step={editor.field.integer ? 1 : "any"} value={value} onChange={event => setValue(event.target.value)} autoComplete="off" placeholder={String(editor.field.fallback)} aria-describedby="setting-hint" />
          <p id="setting-hint" className="text-sm text-muted-foreground">Default: {editor.field.fallback}. Clear the field to restore the default.{editor.field.hint ? ` ${editor.field.hint}` : ""}</p>
        </div>}
        {state.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
      </div>
      <div className="admin-dialog-actions">
        <Button variant="outline" type="button" disabled={pending} onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save changes"}</Button>
      </div>
    </form>
  </AdminDialog>;
}

export function SettingsForm({ initial }: { initial: SettingsInitial }) {
  const prompts = buildInitialPrompts(initial.aiPrompts);
  const [editor, setEditor] = useState<Editor | null>(null);

  return <div className="space-y-6">
    <section aria-labelledby="general-heading" className="space-y-3">
      <h2 id="general-heading" className="font-semibold">General</h2>
      <Card className="min-w-0">
        <div className="flex items-center justify-between gap-4 p-4">
          <div className="min-w-0">
            <p className="text-sm font-medium">Free AI chats per user</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{initial.freeChatsLimit}</p>
          </div>
          <EditAction label="Free AI chats per user" onClick={() => setEditor({ kind: "freeChats", value: initial.freeChatsLimit })} />
        </div>
      </Card>
    </section>

    <section aria-labelledby="ai-heading" className="space-y-3">
      <h2 id="ai-heading" className="font-semibold">AI prompts &amp; models</h2>
      <Card className="min-w-0 overflow-hidden">
        <Table aria-label="AI prompts and models" className="table-fixed">
          <TableHeader className="bg-muted/50"><TableRow>
            <TableHead className="w-[38%] px-3 sm:px-4">Feature</TableHead>
            <TableHead>Model</TableHead>
            <TableHead className="w-14 text-right"><span className="sr-only">Actions</span></TableHead>
          </TableRow></TableHeader>
          <TableBody>{prompts.map(entry => <TableRow key={entry.promptCategory}>
            <TableCell className="px-3 py-3 sm:px-4">
              <div className="font-medium whitespace-normal break-words">{PROMPT_CATEGORY_LABELS[entry.promptCategory]}</div>
              <div className="text-xs whitespace-normal text-muted-foreground">{entry.prompt.trim() ? "Custom prompt" : "Built-in prompt"}</div>
            </TableCell>
            <TableCell className="whitespace-normal break-all text-sm">
              {entry.provider ? <><div className="font-medium">{LLM_PROVIDER_LABELS[entry.provider]}</div><div className="text-xs text-muted-foreground">{entry.model || "Provider default"}</div></> : <Badge variant="outline" className="max-w-full whitespace-normal">Server default</Badge>}
            </TableCell>
            <TableCell className="text-right"><EditAction label={PROMPT_CATEGORY_LABELS[entry.promptCategory]} onClick={() => setEditor({ kind: "prompt", entry })} /></TableCell>
          </TableRow>)}</TableBody>
        </Table>
      </Card>
    </section>

    <section aria-labelledby="calorie-heading" className="space-y-3">
      <h2 id="calorie-heading" className="font-semibold">Calorie calculation</h2>
      <Card className="min-w-0 overflow-hidden">
        <Table aria-label="Calorie calculation settings" className="table-fixed">
          <colgroup>
            <col />
            <col className="w-[25%] sm:w-[20%]" />
            <col className="w-[76px] sm:w-28" />
            <col className="w-12 sm:w-14" />
          </colgroup>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead scope="col" className="px-3 sm:px-4">Setting</TableHead>
              <TableHead scope="col" className="px-2 text-right sm:px-4">Value</TableHead>
              <TableHead scope="col" className="px-2 sm:px-4">Status</TableHead>
              <TableHead scope="col"><span className="sr-only">Actions</span></TableHead>
            </TableRow>
          </TableHeader>
          {CALORIE_GROUPS.map(group => <TableBody key={group.title}>
            <TableRow className="border-y bg-muted/40 hover:bg-muted/40">
              <TableHead scope="rowgroup" colSpan={4} className="h-9 px-3 text-xs font-semibold text-foreground sm:px-4">{group.title}</TableHead>
            </TableRow>
            {group.fields.map(field => {
              const value = calorieOverride(initial.calorieConfig, field);
              return <TableRow key={field.id}>
                <TableHead scope="row" className="h-auto px-3 py-2 font-normal whitespace-normal break-words sm:px-4">{field.label}</TableHead>
                <TableCell className="px-2 py-2 text-right tabular-nums sm:px-4">
                  <span className="block font-medium whitespace-normal break-all">{field.key === "kcalPerStepPerKg" ? (value ?? field.fallback).toFixed(6) : value ?? field.fallback}</span>
                </TableCell>
                <TableCell className="px-2 py-2 sm:px-4">
                  <div className="flex items-center"><Badge variant={value === undefined ? "outline" : "secondary"}>{value === undefined ? "Default" : "Custom"}</Badge></div>
                </TableCell>
                <TableCell className="px-1.5 py-2 sm:px-2">
                  <div className="flex items-center justify-end"><EditAction label={field.label} onClick={() => setEditor({ kind: "calorie", field, value })} /></div>
                </TableCell>
              </TableRow>;
            })}
          </TableBody>)}
        </Table>
      </Card>
    </section>
    {editor && <SettingEditor editor={editor} onClose={() => setEditor(null)} />}
  </div>;
}
