import type { EngineSettings, Vars } from '../engine/calc';
import type { Block } from '../ui/Blocks';
export interface Field { key: string; label: string; kind?: 'expr' | 'text' | 'number' | 'area' | 'select' | 'matrix' | 'data' | 'date'; def?: string; options?: [string, string][]; ph?: string; hint?: string; showIf?: (v: Record<string, string>) => boolean }
export interface ToolCtx { st: EngineSettings; vars: Vars }
export interface ToolDef { id: string; title: string; desc: string; fields: Field[]; run: (v: Record<string, string>, ctx: ToolCtx) => Block[] | Promise<Block[]>; examples?: { label: string; values: Record<string, string> }[]; help?: string }
export interface SectionDef { id: string; title: string; intro?: string; tools: ToolDef[] }
export class UserErr extends Error {}
