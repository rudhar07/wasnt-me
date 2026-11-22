import type { Case } from '../src/types';
import { postmortem } from './postmortem';

/**
 * Registry of playable cases. Adding a case = adding a data file next to this one
 * and listing it here. No engine code changes needed.
 */
export const CASES: readonly Case[] = [postmortem];
